import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { Account } from "@/models/Account";
import { NextRequest, NextResponse } from "next/server";

async function getGitHubToken(userId: string) {
  await connectDB();
  const account = await Account.findOne({
    userId,
    provider: "github",
  }).lean();
  return account?.access_token ?? null;
}

interface RestRepo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  visibility: string;
  private: boolean;
  owner: { login: string };
}

interface MappedRepo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  visibility: string;
  owner: { login: string };
  source: string;
  contributed: boolean;
}

const restHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
  Accept: "application/vnd.github+json",
});

// Fetch all pages from a paginated GitHub REST endpoint
async function fetchAllPages(url: string, token: string): Promise<RestRepo[]> {
  const all: RestRepo[] = [];
  let nextUrl: string | null = url;

  while (nextUrl) {
    const response: Response = await fetch(nextUrl, { headers: restHeaders(token) });
    if (!response.ok) break;
    const data = await response.json();
    all.push(...data);

    // Parse Link header for next page
    const link = response.headers.get("link");
    const next = link?.match(/<([^>]+)>;\s*rel="next"/);
    nextUrl = next ? next[1] : null;
  }

  return all;
}

// Fetch unique repo full_names from user events (PRs, pushes, issues, etc.)
async function fetchEventRepos(username: string, token: string): Promise<string[]> {
  const repoNames = new Set<string>();
  // Events API returns max 10 pages of 30 events (300 events, last ~90 days)
  for (let page = 1; page <= 10; page++) {
    const res = await fetch(
      `https://api.github.com/users/${username}/events?per_page=100&page=${page}`,
      { headers: restHeaders(token) }
    );
    if (!res.ok) break;
    const events = await res.json();
    if (events.length === 0) break;
    for (const event of events) {
      if (event.repo?.name) {
        repoNames.add(event.repo.name);
      }
    }
  }
  return Array.from(repoNames);
}

function mapRestRepo(repo: RestRepo, source: string, contributed = false): MappedRepo {
  return {
    id: repo.id,
    name: repo.name,
    full_name: repo.full_name,
    description: repo.description,
    html_url: repo.html_url,
    language: repo.language,
    stargazers_count: repo.stargazers_count,
    forks_count: repo.forks_count,
    visibility: repo.private ? "private" : "public",
    owner: { login: repo.owner.login },
    source,
    contributed,
  };
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const token = await getGitHubToken(session.user.id);
  if (!token) {
    return NextResponse.json({ connected: false });
  }

  // 1. Get username
  const userRes = await fetch("https://api.github.com/user", {
    headers: restHeaders(token),
  });
  if (!userRes.ok) {
    const err = await userRes.text();
    return NextResponse.json({ error: `GitHub API error: ${err}` }, { status: userRes.status });
  }
  const userData = await userRes.json();
  const username = userData.login;

  // 2. Fetch all sources in parallel
  const [affiliatedRepos, starredRepos, eventRepoNames] = await Promise.all([
    // Owner + collaborator + org member repos
    fetchAllPages(
      "https://api.github.com/user/repos?per_page=100&type=all&sort=updated",
      token
    ),
    // Starred repos
    fetchAllPages(
      "https://api.github.com/user/starred?per_page=100",
      token
    ),
    // Repos from recent events (PRs, pushes, issues)
    fetchEventRepos(username, token),
  ]);

  // 3. Build a set of repos the user personally interacted with (from events)
  // Also include all repos owned by the user (owner === username)
  const eventRepoSet = new Set(eventRepoNames);

  // 4. Build map keyed by repo id to deduplicate
  const repoMap = new Map<number, MappedRepo>();

  for (const repo of affiliatedRepos) {
    const isContributed =
      repo.owner.login === username || eventRepoSet.has(repo.full_name);
    repoMap.set(repo.id, mapRestRepo(repo, "affiliated", isContributed));
  }

  for (const repo of starredRepos) {
    if (!repoMap.has(repo.id)) {
      const isContributed = eventRepoSet.has(repo.full_name);
      repoMap.set(repo.id, mapRestRepo(repo, "starred", isContributed));
    }
  }

  // 5. For event repos not already in the map, fetch their details
  const missingEventRepos = eventRepoNames.filter(
    (name) => !Array.from(repoMap.values()).some((r) => r.full_name === name)
  );

  // Fetch missing repos in batches
  const batchSize = 10;
  for (let i = 0; i < missingEventRepos.length; i += batchSize) {
    const batch = missingEventRepos.slice(i, i + batchSize);
    const results = await Promise.allSettled(
      batch.map((name) =>
        fetch(`https://api.github.com/repos/${name}`, {
          headers: restHeaders(token),
        }).then((r) => (r.ok ? r.json() : null))
      )
    );
    for (const result of results) {
      if (result.status === "fulfilled" && result.value) {
        const repo = result.value as RestRepo;
        if (!repoMap.has(repo.id)) {
          repoMap.set(repo.id, mapRestRepo(repo, "activity", true));
        }
      }
    }
  }

  const repos = Array.from(repoMap.values());

  return NextResponse.json({ connected: true, username, repos });
}

export async function DELETE(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { owner, repo, action } = await req.json();
  if (!owner) {
    return NextResponse.json({ error: "owner is required" }, { status: 400 });
  }

  const token = await getGitHubToken(session.user.id);
  if (!token) {
    return NextResponse.json({ error: "GitHub not connected" }, { status: 403 });
  }

  const hdrs = restHeaders(token);

  // Get current username
  const userRes = await fetch("https://api.github.com/user", { headers: hdrs });
  if (!userRes.ok) {
    return NextResponse.json({ error: "Failed to get user" }, { status: 500 });
  }
  const userData = await userRes.json();
  const username = userData.login;

  if (action === "leave") {
    if (!repo) {
      return NextResponse.json({ error: "repo is required" }, { status: 400 });
    }
    // Remove self as collaborator from the specific repo
    // Works for both org repos and personal repos
    const res = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/collaborators/${username}`,
      { method: "DELETE", headers: hdrs }
    );
    if (res.status === 204) {
      return NextResponse.json({ success: true });
    }
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(
      { error: data.message || "Failed to leave repository" },
      { status: res.status }
    );
  }

  // Default: delete repo
  if (!repo) {
    return NextResponse.json({ error: "repo is required" }, { status: 400 });
  }

  const res = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
    method: "DELETE",
    headers: hdrs,
  });

  if (res.status === 204) {
    return NextResponse.json({ success: true });
  }

  const data = await res.json().catch(() => ({}));
  return NextResponse.json(
    { error: data.message || "Failed to delete repository" },
    { status: res.status }
  );
}

"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Star, GitFork, Loader2, Trash2, LogOut, X } from "lucide-react";

interface Repo {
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
  source?: string;
  contributed?: boolean;
}

const langColors: Record<string, string> = {
  TypeScript: "#3178c6", JavaScript: "#f1e05a", Python: "#3572A5",
  Java: "#b07219", Go: "#00ADD8", Rust: "#dea584", Ruby: "#701516",
  PHP: "#4F5D95", "C++": "#f34b7d", C: "#555555", "C#": "#178600",
  Swift: "#F05138", Kotlin: "#A97BFF", HTML: "#e34c26", CSS: "#563d7c",
  Shell: "#89e051", Vue: "#41b883", Dart: "#00B4AB",
};

type Filter = "all" | "public" | "private" | "contributed";

function ConfirmModal({
  title,
  description,
  confirmLabel,
  confirmText,
  onClose,
  onConfirm,
  loading,
}: {
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  confirmText?: string;
  onClose: () => void;
  onConfirm: () => void;
  loading: boolean;
}) {
  const [typed, setTyped] = useState("");
  const needsTyping = !!confirmText;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-background border rounded-lg shadow-lg p-6 w-full max-w-md mx-4">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-muted-foreground hover:text-foreground"
        >
          <X className="w-4 h-4" />
        </button>
        <h3 className="text-lg font-semibold text-destructive mb-2">{title}</h3>
        <div className="text-sm text-muted-foreground mb-4">{description}</div>
        {needsTyping && (
          <>
            <label className="text-sm font-medium block mb-2">
              Type <strong>{confirmText}</strong> to confirm:
            </label>
            <input
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="w-full border rounded-md px-3 py-2 text-sm mb-4 bg-background"
              placeholder={confirmText}
            />
          </>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            size="sm"
            disabled={(needsTyping && typed !== confirmText) || loading}
            onClick={onConfirm}
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin mr-1" />}
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function RepoList() {
  const [repos, setRepos] = useState<Repo[]>([]);
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("contributed");
  const [deleteTarget, setDeleteTarget] = useState<Repo | null>(null);
  const [leaveTarget, setLeaveTarget] = useState<Repo | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    fetch("/api/github/repos")
      .then((res) => res.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else {
          setRepos(data.repos);
          setUsername(data.username || "");
        }
      })
      .catch(() => setError("Failed to load repositories"))
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = useCallback(async () => {
    if (!deleteTarget) return;
    setActionLoading(true);
    try {
      const res = await fetch("/api/github/repos", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          owner: deleteTarget.owner.login,
          repo: deleteTarget.name,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setRepos((prev) => prev.filter((r) => r.id !== deleteTarget.id));
        setDeleteTarget(null);
      } else {
        setError(data.error || "Failed to delete repository");
        setDeleteTarget(null);
      }
    } catch {
      setError("Failed to delete repository");
      setDeleteTarget(null);
    } finally {
      setActionLoading(false);
    }
  }, [deleteTarget]);

  const handleLeave = useCallback(async () => {
    if (!leaveTarget) return;
    setActionLoading(true);
    try {
      const res = await fetch("/api/github/repos", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          owner: leaveTarget.owner.login,
          repo: leaveTarget.name,
          action: "leave",
        }),
      });
      const data = await res.json();
      if (data.success) {
        setRepos((prev) => prev.filter((r) => r.id !== leaveTarget.id));
        setLeaveTarget(null);
      } else {
        setError(data.error || "Failed to leave");
        setLeaveTarget(null);
      }
    } catch {
      setError("Failed to leave");
      setLeaveTarget(null);
    } finally {
      setActionLoading(false);
    }
  }, [leaveTarget]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return <p className="text-center text-destructive py-20">{error}</p>;
  }

  const filtered =
    filter === "all"
      ? repos
      : filter === "contributed"
        ? repos.filter((r) => r.contributed)
        : repos.filter((r) => r.visibility === filter);
  const buttons: { label: string; value: Filter }[] = [
    { label: "All", value: "all" },
    { label: "Contributed", value: "contributed" },
    { label: "Public", value: "public" },
    { label: "Private", value: "private" },
  ];

  return (
    <>
      <h1 className="text-3xl font-bold mb-2">GitHub Repositories</h1>
      <div className="flex items-center justify-between mb-8">
        <p className="text-muted-foreground">{filtered.length} repositories</p>
        <div className="flex gap-1 border rounded-lg p-1">
          {buttons.map((btn) => (
            <button
              key={btn.value}
              onClick={() => setFilter(btn.value)}
              className={`px-3 py-1 text-sm rounded-md transition-colors ${
                filter === btn.value
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((repo) => {
          const isOwner = repo.owner.login === username;
          return (
            <Card key={repo.id} className="h-full hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <a
                    href={repo.html_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="truncate hover:underline"
                  >
                    <CardTitle className="text-base truncate">{repo.full_name}</CardTitle>
                  </a>
                  <div className="flex items-center gap-1 shrink-0 ml-2">
                    <Badge variant="outline" className="text-xs">
                      {repo.visibility}
                    </Badge>
                    {isOwner ? (
                      <button
                        onClick={() => setDeleteTarget(repo)}
                        className="text-muted-foreground hover:text-destructive transition-colors p-1 rounded"
                        title="Delete repository"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        onClick={() => setLeaveTarget(repo)}
                        className="text-muted-foreground hover:text-orange-500 transition-colors p-1 rounded"
                        title="Leave repository / organization"
                      >
                        <LogOut className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
                {repo.description && (
                  <p className="text-sm text-muted-foreground line-clamp-2">{repo.description}</p>
                )}
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  {repo.language && (
                    <span className="flex items-center gap-1">
                      <span
                        className="w-3 h-3 rounded-full inline-block"
                        style={{ backgroundColor: langColors[repo.language] || "#8b8b8b" }}
                      />
                      {repo.language}
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <Star className="w-3.5 h-3.5" />
                    {repo.stargazers_count}
                  </span>
                  <span className="flex items-center gap-1">
                    <GitFork className="w-3.5 h-3.5" />
                    {repo.forks_count}
                  </span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      {deleteTarget && (
        <ConfirmModal
          title="Delete Repository"
          description={
            <p>
              This action <strong>cannot be undone</strong>. This will permanently delete{" "}
              <strong>{deleteTarget.full_name}</strong> and all its contents.
            </p>
          }
          confirmLabel="Delete"
          confirmText={deleteTarget.full_name}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
          loading={actionLoading}
        />
      )}
      {leaveTarget && (
        <ConfirmModal
          title={`Leave ${leaveTarget.full_name}?`}
          description={
            <p>
              You will lose push and pull access to{" "}
              <strong>{leaveTarget.full_name}</strong>. Your commits won&apos;t be lost,
              but you will not be able to view this repository anymore.
            </p>
          }
          confirmLabel="Leave"
          onClose={() => setLeaveTarget(null)}
          onConfirm={handleLeave}
          loading={actionLoading}
        />
      )}
    </>
  );
}

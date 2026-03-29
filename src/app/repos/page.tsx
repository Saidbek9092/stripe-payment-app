import { auth, signIn } from "@/lib/auth";
import { redirect } from "next/navigation";
import { connectDB } from "@/lib/mongodb";
import { Account } from "@/models/Account";
import { RepoList } from "@/components/RepoList";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
    </svg>
  );
}

export default async function ReposPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/auth/signin");
  }

  await connectDB();
  const githubAccount = await Account.findOne({
    userId: session.user.id,
    provider: "github",
  }).lean();

  if (!githubAccount?.access_token) {
    return (
      <div className="p-8">
        <div className="max-w-md mx-auto mt-20">
          <Card>
            <CardHeader className="text-center">
              <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-2">
                <GitHubIcon className="w-8 h-8 text-muted-foreground" />
              </div>
              <CardTitle>Connect to GitHub</CardTitle>
              <CardDescription>
                Link your GitHub account to view your repositories.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex justify-center">
              <form
                action={async () => {
                  "use server";
                  await signIn("github", { redirectTo: "/repos" });
                }}
              >
                <Button type="submit" size="lg">
                  <GitHubIcon className="w-5 h-5 mr-2" />
                  Connect to GitHub
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-end mb-4">
          <form
            action={async () => {
              "use server";
              await signIn("github", { redirectTo: "/repos" });
            }}
          >
            <Button type="submit" variant="outline" size="sm">
              <GitHubIcon className="w-4 h-4 mr-2" />
              Reconnect GitHub
            </Button>
          </form>
        </div>
        <RepoList />
      </div>
    </div>
  );
}

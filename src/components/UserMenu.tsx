import { auth, signOut } from "@/lib/auth";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export async function UserMenu() {
  const session = await auth();

  if (!session?.user) {
    return (
      <Link href="/auth/signin">
        <Button variant="outline">Sign In</Button>
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-4">
      <Link href="/repos" className="text-sm hover:underline">
        Repositories
      </Link>
      <Link href="/orders" className="text-sm hover:underline">
        My Orders
      </Link>
      <div className="flex items-center gap-2">
        {session.user.image ? (
          <Image
            src={session.user.image}
            alt={session.user.name || "User"}
            width={32}
            height={32}
            className="rounded-full"
          />
        ) : (
          <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-medium">
            {session.user.name?.charAt(0)?.toUpperCase() || "?"}
          </div>
        )}
        <span className="text-sm">{session.user.name}</span>
      </div>
      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/" });
        }}
      >
        <Button type="submit" variant="ghost" size="sm">
          Sign Out
        </Button>
      </form>
    </div>
  );
}

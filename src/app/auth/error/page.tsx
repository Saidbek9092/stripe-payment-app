import Link from "next/link";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default async function AuthErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  const errorMessages: Record<string, string> = {
    Configuration: "There is a problem with the server configuration.",
    AccessDenied: "You do not have access to this resource.",
    Verification: "The verification link may have expired or already been used.",
    OAuthAccountNotLinked: "This email is already associated with another sign-in method. Please use your original sign-in provider.",
    Default: "An error occurred during authentication.",
  };

  const errorKey = error || "Default";
  const message = errorMessages[errorKey] || errorMessages.Default;

  return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <CardTitle className="text-2xl text-red-600">
            Authentication Error
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">{message}</p>
        </CardContent>
        <CardFooter className="justify-center">
          <Link href="/auth/signin">
            <Button>Try Again</Button>
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}

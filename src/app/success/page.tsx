import Link from "next/link";
import Stripe from "stripe";
import { auth } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { Order } from "@/models/Order";
import { Button } from "@/components/ui/button";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface SuccessPageProps {
  searchParams: Promise<{ session_id?: string }>;
}

export default async function SuccessPage({ searchParams }: SuccessPageProps) {
  const { session_id } = await searchParams;
  const session = await auth();
  let order = null;

  if (session_id && session?.user?.id) {
    await connectDB();

    // Verify payment status with Stripe and update order
    try {
      const stripeSession = await stripe.checkout.sessions.retrieve(session_id);
      if (stripeSession.payment_status === "paid") {
        await Order.findOneAndUpdate(
          { stripeSessionId: session_id, userId: session.user.id, status: "pending" },
          {
            status: "completed",
            stripePaymentIntentId: stripeSession.payment_intent as string,
          }
        );
      }
    } catch (err) {
      console.error("Failed to verify Stripe session:", err);
    }

    const orderDoc = await Order.findOne({
      stripeSessionId: session_id,
      userId: session.user.id,
    }).lean();

    if (orderDoc) {
      order = {
        ...orderDoc,
        _id: orderDoc._id.toString(),
      };
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-8">
      <Card className="max-w-md w-full text-center">
        <CardHeader>
          <div className="flex justify-center mb-4">
            <Badge
              variant="outline"
              className="text-yellow-600 border-yellow-600"
            >
              Test Mode
            </Badge>
          </div>
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
              <svg
                className="w-8 h-8 text-green-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <h1 className="text-2xl font-bold text-green-600 mb-2">
            Payment Successful!
          </h1>
          <p className="text-muted-foreground mb-4">
            Thank you for your purchase. Your payment has been processed
            successfully.
          </p>
          {order && (
            <div className="bg-muted p-4 rounded-lg text-left">
              <p className="text-sm font-medium">Order Details:</p>
              {order.products.map((product, idx) => (
                <p key={idx} className="text-sm text-muted-foreground">
                  {product.name} - ${(product.price / 100).toFixed(2)}
                </p>
              ))}
              <p className="text-sm font-bold mt-2">
                Total: ${(order.amount / 100).toFixed(2)}
              </p>
            </div>
          )}
        </CardContent>
        <CardFooter className="flex justify-center gap-4">
          <Link href="/">
            <Button>Back to Home</Button>
          </Link>
          {session && (
            <Link href="/orders">
              <Button variant="outline">View Orders</Button>
            </Link>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}

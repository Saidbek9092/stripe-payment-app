import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { connectDB } from "@/lib/mongodb";
import { Order } from "@/models/Order";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

export async function POST(request: NextRequest) {
  // Webhook is disabled if no secret is configured
  if (!webhookSecret) {
    console.log("Webhook disabled: STRIPE_WEBHOOK_SECRET not configured");
    return NextResponse.json(
      { message: "Webhook disabled" },
      { status: 200 }
    );
  }

  const body = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature header" },
      { status: 400 }
    );
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err) {
    console.error("Webhook signature verification failed:", err);
    return NextResponse.json(
      { error: "Webhook signature verification failed" },
      { status: 400 }
    );
  }

  await connectDB();

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;

      await Order.findOneAndUpdate(
        { stripeSessionId: session.id },
        {
          status: "completed",
          stripePaymentIntentId: session.payment_intent as string,
        }
      );

      console.log(`Order completed: ${session.id}`);
      break;
    }

    case "checkout.session.expired": {
      const session = event.data.object as Stripe.Checkout.Session;

      await Order.findOneAndUpdate(
        { stripeSessionId: session.id },
        { status: "failed" }
      );

      console.log(`Order expired: ${session.id}`);
      break;
    }

    case "payment_intent.payment_failed": {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;

      await Order.findOneAndUpdate(
        { stripePaymentIntentId: paymentIntent.id },
        { status: "failed" }
      );

      console.log(`Payment failed: ${paymentIntent.id}`);
      break;
    }

    case "charge.refunded": {
      const charge = event.data.object as Stripe.Charge;

      if (charge.payment_intent) {
        await Order.findOneAndUpdate(
          { stripePaymentIntentId: charge.payment_intent as string },
          { status: "refunded" }
        );

        console.log(`Order refunded: ${charge.payment_intent}`);
      }
      break;
    }

    default:
      console.log(`Unhandled event type: ${event.type}`);
  }

  return NextResponse.json({ received: true });
}

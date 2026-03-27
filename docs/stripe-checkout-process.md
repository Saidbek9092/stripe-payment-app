# Stripe Checkout Process

## Flow Diagram

```
Browser                    Your Server                Stripe
  │                            │                         │
  │──── click "Buy Now" ──────>│                         │
  │                            │── create checkout ──────>│
  │                            │   session               │
  │                            │<── session URL ─────────│
  │                            │── save Order (pending)   │
  │<─── redirect to Stripe ────│   to MongoDB            │
  │                            │                         │
  │─────────────────────────── enter card details ──────>│
  │                            │                         │
  │<──────────────────── redirect to /success ───────────│
  │                            │   ?session_id=cs_xxx    │
  │──── load success page ────>│                         │
  │                            │── retrieve session ─────>│
  │                            │<── payment_status ──────│
  │                            │── update Order           │
  │                            │   (pending → completed)  │
  │<─── show confirmation ─────│                         │
```

## Step-by-Step Explanation

### Step 1: User Clicks "Buy Now"

The `ProductCard` component (`src/components/ProductCard.tsx`) is a client component with a "Buy Now" button. When clicked, it sends a POST request to your server:

```
POST /api/checkout
Body: { "productName": "Pro Plan", "price": 29 }
```

If the user is not signed in, the API returns 401 and the browser redirects to `/auth/signin`.

### Step 2: Your Server Creates a Checkout Session

The `/api/checkout` route (`src/app/api/checkout/route.ts`) does two things:

**a) Creates a Stripe Checkout Session** — Your server makes a server-to-server call to Stripe's API with:

- **`line_items`** — What the user is buying (name, price in cents, quantity)
- **`success_url`** — Where to redirect after payment: `/success?session_id={CHECKOUT_SESSION_ID}`. The `{CHECKOUT_SESSION_ID}` placeholder is replaced by Stripe with the actual session ID
- **`cancel_url`** — Where to redirect if the user cancels: `/cancel`
- **`customer_email`** — Pre-fills the email on Stripe's checkout page
- **`metadata`** — Your custom data (userId, productName) attached to the session for reference

Stripe responds with a `checkoutSession` object containing a **hosted checkout URL** (e.g., `https://checkout.stripe.com/c/pay/cs_test_xxx`).

**b) Saves a Pending Order** — Before redirecting the user, your server creates an Order document in MongoDB with `status: "pending"`. This is important because:

- You have a record of the purchase attempt before the user even pays
- If anything goes wrong (browser crash, network error), you still know what happened
- The `stripeSessionId` links your Order to Stripe's session

The API returns the checkout URL to the browser:

```json
{ "url": "https://checkout.stripe.com/c/pay/cs_test_xxx" }
```

### Step 3: Browser Redirects to Stripe

The `ProductCard` receives the URL and does `window.location.href = data.url`. The user **leaves your app entirely** and lands on Stripe's hosted checkout page.

This is similar to OAuth — you send the user to a third party. You never see or handle their card details. Stripe's page is PCI compliant and handles all the sensitive payment data.

### Step 4: User Enters Card Details on Stripe

The user fills in their card number, expiry, CVC on Stripe's page. For testing, use Stripe's test card:

```
Card:  4242 4242 4242 4242
Exp:   Any future date (e.g., 12/34)
CVC:   Any 3 digits (e.g., 123)
```

Stripe processes the payment. Your server has **zero involvement** at this point — it's between the user's browser and Stripe.

### Step 5: Stripe Redirects Back to Your App

After successful payment, Stripe redirects the browser to your `success_url`:

```
http://localhost:3000/success?session_id=cs_test_abc123
```

The `{CHECKOUT_SESSION_ID}` placeholder in the URL is now replaced with the actual session ID.

If the user clicks "Back" or closes the page instead of paying, Stripe redirects to your `cancel_url` (`/cancel`).

### Step 6: Success Page Verifies and Updates

The success page (`src/app/success/page.tsx`) is a **server component**. When it loads:

**a) Retrieves the Stripe session** — Your server calls Stripe's API:

```
stripe.checkout.sessions.retrieve("cs_test_abc123")
```

This returns the full session object, including `payment_status: "paid"`.

**b) Updates the Order** — If payment is confirmed, the Order in MongoDB is updated:

```
status: "pending" → "completed"
stripePaymentIntentId: "pi_xxx"  (added for reference)
```

The query filter includes `status: "pending"` so it only updates once — if the user refreshes the success page, the update is skipped because the status is already "completed".

**c) Displays confirmation** — The page shows the order details (product name, price, total) from the updated Order document.

## Alternative: Webhook Flow (Optional)

For production apps, Stripe recommends using webhooks as a more reliable way to confirm payments. The webhook (`src/app/api/webhook/route.ts`) listens for events that Stripe sends directly to your server — no browser involved.

```
Stripe ── POST /api/webhook ──> Your Server
           │
           ├── checkout.session.completed  → status: "completed"
           ├── checkout.session.expired    → status: "failed"
           ├── payment_intent.payment_failed → status: "failed"
           └── charge.refunded             → status: "refunded"
```

**Why webhooks are more reliable:** If the user closes their browser after paying but before reaching the success page, the success page verification never runs. Webhooks fire regardless — Stripe sends the event directly to your server.

**In this app**, webhooks are optional. The success page handles the status update. To enable webhooks, set `STRIPE_WEBHOOK_SECRET` in `.env.local`. Without it, the webhook endpoint returns 200 and does nothing.

### Webhook Signature Verification

When a webhook is enabled, the process is:

1. Stripe sends a POST to `/api/webhook` with the event payload
2. Stripe includes a `stripe-signature` header
3. Your server calls `stripe.webhooks.constructEvent(body, signature, webhookSecret)` to verify the request actually came from Stripe (not an attacker)
4. If valid, the event is processed and the Order is updated

## MongoDB Order Document

```json
{
  "_id": "ObjectId(...)",
  "userId": "ObjectId(...)",
  "stripeSessionId": "cs_test_abc123",
  "stripePaymentIntentId": "pi_xxx",
  "amount": 2900,
  "currency": "usd",
  "status": "completed",
  "products": [
    {
      "name": "Pro Plan",
      "price": 2900,
      "quantity": 1
    }
  ],
  "customerEmail": "saidbek@gmail.com",
  "createdAt": "2026-03-27T...",
  "updatedAt": "2026-03-27T..."
}
```

Note: All amounts are in **cents** (2900 = $29.00). This is Stripe's convention to avoid floating-point issues.

## Security Model

```
Browser                    Your Server                Stripe
  │                            │                         │
  │  never sees card data      │  never sees card data    │  handles all
  │  only carries session_id   │  only has API keys       │  payment data
  │                            │                         │
  │  ← redirect URLs →         │  ← server-to-server →   │
  │  (public, safe)            │  (secret key, private)   │
```

- **Your browser** never handles card numbers — Stripe's hosted page does
- **Your server** never sees card data — it only talks to Stripe via API with your secret key
- **Stripe** handles PCI compliance, fraud detection, and payment processing
- The `STRIPE_SECRET_KEY` never leaves your server (similar to OAuth's `client_secret`)

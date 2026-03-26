# Stripe Payment Testing App

A simple Next.js 14 application for testing Stripe Checkout integration. Features a product listing page with "Buy Now" buttons that redirect to Stripe Checkout, with success and cancel result pages.

## Tech Stack

- Next.js 14 (App Router)
- TypeScript
- Tailwind CSS
- shadcn/ui components
- Stripe Node.js SDK

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Create a `.env.local` file in the root directory (or edit the existing one):

```env
STRIPE_SECRET_KEY=sk_test_YOUR_KEY_HERE
NEXT_PUBLIC_BASE_URL=http://localhost:3000
```

**To get your Stripe test keys:**

1. Go to [Stripe Dashboard](https://dashboard.stripe.com/)
2. Make sure you're in **Test Mode** (toggle in the top-right)
3. Go to **Developers** > **API keys**
4. Copy the **Secret key** (starts with `sk_test_`)

### 3. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage

1. Browse the product cards on the home page
2. Click "Buy Now" on any product
3. You'll be redirected to Stripe Checkout
4. Use test card number: `4242 4242 4242 4242`
   - Any future expiry date (e.g., 12/34)
   - Any 3-digit CVC
   - Any billing address
5. After payment, you'll be redirected to the success or cancel page

## Project Structure

```
src/
├── app/
│   ├── api/
│   │   └── checkout/
│   │       └── route.ts    # Stripe checkout API endpoint
│   ├── success/
│   │   └── page.tsx        # Success page after payment
│   ├── cancel/
│   │   └── page.tsx        # Cancel page for failed/cancelled payments
│   ├── page.tsx            # Home page with product grid
│   ├── layout.tsx
│   └── globals.css
├── components/
│   ├── ui/                 # shadcn/ui components
│   └── ProductCard.tsx     # Product card component
└── lib/
    └── utils.ts
```

## Test Cards

| Card Number | Description |
|-------------|-------------|
| 4242 4242 4242 4242 | Successful payment |
| 4000 0000 0000 0002 | Declined card |
| 4000 0000 0000 9995 | Insufficient funds |

See [Stripe Testing Documentation](https://stripe.com/docs/testing) for more test card numbers.

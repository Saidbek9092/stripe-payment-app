# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # Start development server (http://localhost:3000)
npm run build    # Build for production
npm run lint     # Run ESLint
```

No test framework is configured. Validate changes with `npm run build` and `npm run lint`.

## Environment Variables

Required in `.env.local`:
- `STRIPE_SECRET_KEY` - Stripe test/live secret key
- `STRIPE_WEBHOOK_SECRET` - (Optional) For webhook signature verification
- `MONGODB_URI` - MongoDB connection string
- `AUTH_SECRET` - NextAuth secret (generate with `openssl rand -base64 32`)
- `AUTH_URL` - NextAuth URL (default: http://localhost:3000)
- `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` - Google OAuth credentials
- `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` - GitHub OAuth credentials
- `NEXT_PUBLIC_BASE_URL` - Base URL for redirects (default: http://localhost:3000)

## Tech Stack

- Next.js 14 (App Router), TypeScript, Tailwind CSS, shadcn/ui
- NextAuth v5 (beta), Stripe SDK, MongoDB (native driver + Mongoose)
- Path alias: `@/*` maps to `./src/*`

## Architecture

### Authentication Flow
- NextAuth v5 (Auth.js) with database session strategy via MongoDB adapter
- Configured in `src/lib/auth.ts` with Google and GitHub providers
- Session includes user ID through custom callback (`src/types/next-auth.d.ts` extends the Session type)
- Middleware (`middleware.ts`) protects routes - redirects unauthenticated users to `/auth/signin`

### MongoDB Setup
- Two connection patterns coexist (both required):
  - `src/lib/mongodb-client.ts` - Native MongoClient for NextAuth adapter only
  - `src/lib/mongodb.ts` - Mongoose connection with `connectDB()` for application models/API routes
- Both use global caching to prevent connection exhaustion during HMR

### Stripe Checkout Flow
1. User clicks "Buy Now" → `POST /api/checkout` creates Stripe session and pending Order
2. User completes payment on Stripe → redirects to `/success?session_id=...`
3. Stripe webhook (`/api/webhook`) updates Order status based on events:
   - `checkout.session.completed` → status: "completed"
   - `checkout.session.expired` → status: "failed"
   - `payment_intent.payment_failed` → status: "failed"
   - `charge.refunded` → status: "refunded"

### Models (`src/models/`)
- `Order` - Tracks purchases with userId, stripeSessionId, amount, status (`pending`|`completed`|`failed`|`refunded`), and products array. Indexed on userId+createdAt and stripeSessionId (unique).
- `User` - Extends NextAuth user with optional `stripeCustomerId`
- `Account`, `Session` - Managed by NextAuth adapter, do not modify directly

### API Routes
- `POST /api/checkout` - Creates Stripe checkout session + pending Order (requires auth)
- `POST /api/webhook` - Stripe webhook handler (no auth, verifies signature)
- `GET /api/orders` - List user's orders (requires auth)
- `GET /api/orders/[id]` - Get single order (requires auth)
- `GET /api/user/profile` - User profile with order stats via aggregation (requires auth)

### Route Protection
Public routes: `/`, `/auth/signin`, `/auth/error`, `/success`, `/cancel`, `/api/auth/*`, `/api/webhook`, `/api/checkout`

All other routes require authentication.

### UI Components
- `src/components/ProductCard.tsx` - Client component ("use client") with Buy Now button that calls `/api/checkout`
- `src/components/UserMenu.tsx` - Server component showing auth state
- `src/components/ui/` - shadcn/ui primitives (button, card, badge)

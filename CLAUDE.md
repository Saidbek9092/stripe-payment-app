# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # Start development server (http://localhost:3000)
npm run build    # Build for production
npm run lint     # Run ESLint
```

## Environment Variables

Required in `.env.local`:
- `STRIPE_SECRET_KEY` - Stripe test/live secret key
- `STRIPE_WEBHOOK_SECRET` - (Optional) For webhook signature verification
- `MONGODB_URI` - MongoDB connection string
- `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` - Google OAuth credentials
- `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` - GitHub OAuth credentials
- `NEXT_PUBLIC_BASE_URL` - Base URL for redirects (default: http://localhost:3000)

## Architecture

### Authentication Flow
- NextAuth v5 (Auth.js) with database session strategy via MongoDB adapter
- Configured in `src/lib/auth.ts` with Google and GitHub providers
- Session includes user ID through custom callback (`src/types/next-auth.d.ts` extends the Session type)
- Middleware (`middleware.ts`) protects routes - redirects unauthenticated users to `/auth/signin`

### MongoDB Setup
- Two connection patterns coexist:
  - `src/lib/mongodb-client.ts` - Native MongoClient for NextAuth adapter
  - `src/lib/mongodb.ts` - Mongoose connection with `connectDB()` for application models
- Both use global caching to prevent connection exhaustion during HMR

### Stripe Checkout Flow
1. User clicks "Buy Now" → `POST /api/checkout` creates Stripe session and pending Order
2. User completes payment on Stripe → redirects to `/success?session_id=...`
3. Stripe webhook (`/api/webhook`) updates Order status based on events:
   - `checkout.session.completed` → status: "completed"
   - `checkout.session.expired` → status: "failed"
   - `payment_intent.payment_failed` → status: "failed"
   - `charge.refunded` → status: "refunded"

### Models
- `Order` - Tracks purchases with userId, stripeSessionId, amount, status, and products array
- Auth models (User, Account, Session) are managed by NextAuth adapter

### Route Protection
Public routes: `/`, `/auth/signin`, `/auth/error`, `/success`, `/cancel`, `/api/auth/*`, `/api/webhook`, `/api/checkout`

All other routes require authentication.

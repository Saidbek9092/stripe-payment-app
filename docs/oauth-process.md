# OAuth Authentication Process

## Flow Diagram

```
Browser                    Your Server                Google
  │                            │                         │
  │──── click sign in ────────>│                         │
  │<─── redirect to google ────│                         │
  │─────────────────────────── authenticate ────────────>│
  │<──────────────────── redirect with CODE ─────────────│
  │──── code (in URL) ───────>│                         │
  │                            │── exchange code+secret ─>│
  │                            │<── tokens ──────────────│
  │                            │── fetch profile ────────>│
  │                            │<── user info ───────────│
  │                            │── save to MongoDB        │
  │<─── set cookie ───────────│                         │
```

## Step-by-Step Explanation

### Step 1: Click Sign In

You click "Continue with Google". The form sends a request to **your own server** (NextAuth handles it).

### Step 2: Redirect to Google

Your server responds with an HTTP redirect (status 302). The browser sees this and **navigates away from your app entirely** to a Google URL. You literally leave `localhost:3000` and go to `accounts.google.com`.

Think of it like this: your server says "I can't authenticate you — go ask Google, here's the address." The browser obeys and opens Google's login page.

### Step 3: Authenticate on Google

You're now on Google's website. You enter your email/password (or you're already logged in). Google asks "Do you want to allow this app to see your name and email?" You click Allow.

Your app has **zero involvement** here. This is between the user and Google.

### Step 4: Google redirects back with a CODE

Google says "OK, this user is legit." But Google doesn't send your user's data directly. Instead, it redirects the browser **back to your app** with a short-lived **authorization code** in the URL:

```
http://localhost:3000/api/auth/callback/google?code=abc123
```

This code is like a **one-time pickup ticket**. It proves the user authenticated, but it's useless on its own — you can't get user data with just this code.

### Step 5: Your server exchanges the code for tokens

Now your server takes that code and makes a **private, server-to-server call** to Google. The browser is not involved. Your server sends:

- The **code** (the pickup ticket)
- Your **client_secret** (proof that you're the app owner)

This is like showing up at the counter with the ticket AND your ID. Google verifies both and gives back **access tokens** — the real keys to get user data.

**Why not just send tokens directly in step 4?** Because step 4 goes through the browser (visible in the URL bar, browser history, network logs). Anyone could see it. The code is useless without your secret, which never leaves your server.

### Step 6: Fetch the user's profile

Your server uses the access token to call Google's API: "Give me this user's name, email, and photo." Google responds with the profile data.

### Step 7: Save to MongoDB and set cookie

Your server creates the user/account/session documents in MongoDB, then sends back a **session cookie** to the browser. From now on, every request includes this cookie, and your middleware looks it up in MongoDB to know who's logged in.

## MongoDB Collections

- **`users`** — The user record (name, email, image). Created once on first sign-in.
- **`accounts`** — Links a user to an OAuth provider (Google, GitHub). Stores the provider's tokens. One per provider per user.
- **`sessions`** — Active login sessions. Contains a random `sessionToken` UUID and expiry date. Deleted on sign-out.

## Key Security Insight

The browser acts as a **messenger** bouncing between your app and Google, but it never gets to see the sensitive stuff (secret key, access tokens). It only carries the disposable code and the session cookie.

## Common Errors

### OAuthAccountNotLinked

Happens when you clear `sessions` and `accounts` from MongoDB but leave the `users` document. NextAuth finds the existing user (by email) but no matching account, and blocks the sign-in for security. **Fix:** Delete all three collections together (`users`, `accounts`, `sessions`).

### Consent Screen Not Showing Again

Google remembers that you already approved the app. Clearing your database doesn't affect this — the consent is stored on Google's side. To see it again, revoke access at [myaccount.google.com/permissions](https://myaccount.google.com/permissions).

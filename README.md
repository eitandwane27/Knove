# Knove

**Build what you love with what you know.**

Knove helps students and recent graduates find a web development project for their portfolio. Tell Knove what you’ve built, what interests you, and how much time you have. You’ll get a project idea with a concrete first step.

## Find a project that fits

- **Take a short skills quiz.** Choose Beginner, then answer three questions tailored to your level. Each question includes an example so you can decide what you’ve done on your own, tried with help, or have yet to try.
- **Pick a topic and a timeline.** Choose an available interest such as Fitness, Personal Finance, Music or Education and set aside one weekend, a few weeks, or a month or more.
- **Explore another idea.** Keep your answers and ask for a different project, or change your preferences to explore a new direction.

## Know what to build first

Each project brief describes who would use the project and how it would work. It outlines a first version, suggests a visual direction, and gives you one task to start with.

Expand the brief to see how to test your work, which skills you’ll practice, and what you could add once the first version works.

## Keep track of your projects

You can take the quiz and explore ideas without an account. Sign in to save a project, reopen its full brief from your profile, and update its status as you build.

Beginner recommendations always come from the reviewed library. The API randomly selects an unseen project that matches the skill tier, interest and time budget. Beginner requests never call DeepSeek, even when a key is configured.

## Add a Beginner interest

Copy the approved review export into `backend/models/beginner/` as a single file such as `cooking.json`. Keep drafts in `docs/research/beginner/`. The next normal build or restart of the npm development servers registers the category in the quiz and API. No import edits are needed.

Use the full review JSON array with 100 Keep decisions, public source URLs and one interest slug. The four groups of 25 use stable review numbers 001–025 for Guided, 026–050 for Page, 051–075 for Click and 076–100 for Update. Preserve IDs when reordering. Give replacements fresh numbers starting at 101.

For custom labels, artwork, AI guidance, excluded terms or themes, use [Music](backend/models/beginner/music.json) as the example of the expanded format. Use one file per interest. The browser receives only category metadata.

## Configure Clerk on dev

1. Create a development application in the [Clerk dashboard](https://dashboard.clerk.com/).
   Enable Google for everyone under **SSO connections**. Enable email and password
   sign-in with email code verification at signup. Leave usernames and other
   required fields off. Both Sign in and Sign up offer Google and email with password. Production requires your own
   [Google OAuth credentials](https://clerk.com/docs/guides/configure/auth-strategies/social-connections/google).
   Serve the frontend at /sso-callback as well as / for the OAuth return.
2. In `frontend/.env`, set `VITE_CLERK_PUBLISHABLE_KEY` to the development
   publishable key (`pk_test_...`). Restart Vite after changing it. With no key
   the quiz works and the account forms are disabled.
3. In `backend/.env` for Node or root `.dev.vars` for Wrangler, set
   `CLERK_ISSUER` to the Clerk Frontend API URL (such as
   `https://your-instance.clerk.accounts.dev`) and `CLERK_AUTHORIZED_PARTIES`
   to the comma-separated exact browser origins, including ports. For local use,
   see `backend/.env.example`. Set `MONGODB_URI` for project storage.
   The API verifies session tokens with the instance's public signing keys.
   No Clerk secret key is needed. Use separate settings for production.
4. Run `npm --prefix frontend ci` and `npm --prefix frontend run dev`.
   Vite proxies `/api` to port 3001. Run `npm --prefix backend start` or
   `npm run dev:worker -- --port 3001` there.

To check the live flow, save a guest brief and continue with Google. Confirm
the welcome dialog suggests your first name. Save a nickname and check My
profile for the brief. Edit the name, sign out and return with the same account.
The name should persist and onboarding should stay closed. A second account
should have its own welcome dialog and empty library.

MongoDB stores display names in profiles keyed by Clerk issuer and user ID.
Clerk handles Google, email and password, verification, recovery and sessions. New projects use the verified Clerk issuer
and user ID. Legacy MongoDB accounts and projects are untouched and inaccessible
via Clerk until separately migrated with proof of ownership. Never link by username.

## Run Knove in Cloudflare Workers locally

Use Node 24. From the repository root, run the following commands.

```sh
npm ci
npm --prefix backend ci
npm --prefix frontend ci
npm --prefix backend test
npm run test:worker
npm run check:worker
npm run dev:worker
```

The local Worker serves the built site and API at the URL Wrangler prints.
Add that exact origin to `CLERK_AUTHORIZED_PARTIES` in `.dev.vars` for local sign-in.
The smoke test checks the site, callback route and API with database and AI credentials disabled.
The bundle check is a dry run. Neither command publishes the Worker.

For integration testing, put a staging `MONGODB_URI` and `DEEPSEEK_API_KEY` in an ignored
`.dev.vars` file at the repository root. Use a separate staging cluster because the
backend selects the `knove` database and creates indexes. For hosted testing use
Worker runtime secrets. Keep production credentials separate.

## Deploy a test build from GitHub

Use the repository root on `dev`, Worker name `knove`, build command
`npm run build:cloudflare` and deploy command `npx wrangler deploy`.
Set `VITE_CLERK_PUBLISHABLE_KEY` in the **build** variables before building.
Without it, sign-in is disabled until a rebuild.

In Worker **runtime** settings, set `CLERK_ISSUER` for the same Clerk instance
and `CLERK_AUTHORIZED_PARTIES` to the exact deployed HTTPS origin without a trailing slash.
Add `MONGODB_URI` as a secret and optionally `DEEPSEEK_API_KEY` for AI recommendations.
Local env files are ignored by Git. Verify the hosted Worker can reach Atlas
before relying on saved projects. The developer machine's IP rule only covers local access.

Before release, verify Atlas connectivity, signup, login, saved projects and live
recommendations on staging. Local Workers testing does not enforce the hosted
free CPU budget. Check CPU usage on protected project requests with Clerk enabled.

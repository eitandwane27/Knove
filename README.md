# Knove

**Build what you love with what you know.**

Knove helps students and recent graduates find a web development project for their portfolio. Tell Knove what you’ve built, what interests you, and how much time you have. You’ll get a project idea with a concrete first step.

## Find a project that fits

- **Take a short skills quiz.** Choose Beginner, then answer three questions tailored to your level. Each question includes an example so you can decide what you’ve done on your own, tried with help, or have yet to try.
- **Pick a topic and a timeline.** Choose Fitness or Personal Finance and set aside one weekend, a few weeks, or a month or more.
- **Explore another idea.** Keep your answers and ask for a different project, or change your preferences to explore a new direction.

## Know what to build first

Each project brief describes who would use the project and how it would work. It outlines a first version, suggests a visual direction, and gives you one task to start with.

Expand the brief to see how to test your work, which skills you’ll practice, and what you could add once the first version works.

## Keep track of your projects

You can take the quiz and explore ideas without an account. Sign in to save a project, reopen its full brief from your profile, and update its status as you build.

## Run the staging API in Cloudflare Workers locally

Use Node 24. From the repository root, run the following commands.

```sh
npm ci
npm --prefix backend ci
npm --prefix backend test
npm run test:worker
npm run check:worker
npm run dev:worker
```

The local Worker serves the API only. Check `/api/health` on the URL Wrangler prints.
The smoke test uses empty credentials and exercises curated recommendations.
The bundle check is a dry run. Neither command publishes the Worker.

For integration testing, put a staging `MONGODB_URI` and `DEEPSEEK_API_KEY` in an ignored
`.dev.vars` file at the repository root. Use a separate staging cluster because the
backend selects the `knove` database and creates indexes. For hosted testing use
Worker runtime secrets on `knove-dev`. Keep production credentials separate.

Before release, verify Atlas connectivity, signup, login, saved projects and live
recommendations on staging. Local Workers testing does not enforce the hosted
free CPU budget. Check CPU usage on signup and login with the existing scrypt settings.

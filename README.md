# Knove

**Build what you love with what you know.**

Knove combines **know** and **love**. It helps fresh IT and CS graduates choose a web development portfolio project based on what they’ve built before, what they’re interested in, and how much time they have.

## How it works

1. **Choose a path and rate your skills.** Use a quick checklist or answer guided questions with examples. Both paths cover building a webpage, using an API, building an API, saving data in a database, adding sign-in, and deploying an app. Rate each task as new, done with help, or done on your own.
2. **Review your starting point.** See your answers grouped by skill level and edit them before continuing.
3. **Set your project preferences.** Choose how much of a challenge you want, pick a topic such as sports, gaming, or travel, and say how much time you have.
4. **Get a project brief.** See why the idea fits, who it could help, what to build first, and the result you can show in a demo. Save plans you want to revisit.

For example, a sports fan with a weekend might build a page that helps a club volunteer see which equipment kits are available using sample data. With a month and API and database experience, a learner could build a checkout and return workflow that keeps the club's inventory accurate after a reload.

## Tech stack

| Layer | Technology | Role |
| --- | --- | --- |
| Frontend | React, Vite, CSS | Render onboarding, the quiz, the recap, and the project brief. |
| Backend | Node.js, Express | Validate quiz answers and set the project scope from the skill ratings and time budget. |
| Database | MongoDB Atlas | Store project briefs that users choose to save. |
| AI | DeepSeek API | Generate a structured brief using the interest, skill ratings, and scope set by the backend. |
| Hosting | GitHub, Vercel | Keep the frontend and API in one repository and deploy them as two Vercel projects. |

## Local development

Run these commands from the repository root in separate terminals.

```sh
npm --prefix backend run dev
```

```sh
npm --prefix frontend run dev
```

Open the URL Vite prints. The quiz submits through Vite's proxy to Express on port 3001. If dependencies are missing, run `npm ci` in each folder first.

Recommendations require DeepSeek. Copy `backend/.env.example` to `backend/.env`, set `DEEPSEEK_API_KEY`, and restart the backend. If generation is unavailable, the quiz keeps the learner's answers and displays a retry message. Run `npm --prefix backend test` to check profile validation, scope selection, and DeepSeek response handling with a mocked model.

Set `MONGODB_URI` in `backend/.env` to enable account creation and saving. Express uses the `knove` database and initializes the collections and indexes on first use. Database permissions must include reading and writing in that database. The quiz and recommendations are available to guests.

## API and deployment

- `POST /api/recommend` accepts six skill ratings, a `framework` (`none`, `react`, `nextjs`, `vue`, `svelte`, `angular`, or `other`), a `challengePreference`, an interest, and a time budget. Older requests can omit `framework` and still use `experienceLevel` in place of `challengePreference`. The optional `recentIdeas` array contains the titles and first versions of up to three recent briefs.
- DeepSeek generates a project from the learner's skills, interest, time, and challenge preference. The prompt draws workflow patterns from inventory and shopping cart exercises, expense summaries, and reservation rules. [The Odin Project](https://www.theodinproject.com/lessons/node-path-nodejs-inventory-application) · [roadmap.sh Projects](https://roadmap.sh/projects)
- Each successful response contains `source: "deepseek"` and a `brief` with a title, why it fits, a `realLifeExample`, the first version, a `firstTask`, a `demoTarget`, `portfolioProof`, a skill to practice, and a stretch feature. Older saved briefs can still use `source: "sample"` and omit the newer fields. Guest quiz progress, answers, and the completed brief stay in the current tab's `sessionStorage`.
- `POST /api/auth/signup` and `POST /api/auth/login` accept a username and password and start a cookie-backed session. `POST /api/auth/logout` ends it.
- `POST /api/projects` saves the current brief under the signed-in account. `GET /api/projects` returns that account's private saved briefs. `PATCH /api/projects/:id` updates the project status for its owner.
- Deploy `frontend/` as a Vite project and `backend/` as an Express project. Forward `/api/*` from the frontend to the Express deployment so users have one public app URL.
- Set `DEEPSEEK_API_KEY` and `MONGODB_URI` as server-side environment variables in Vercel.

## Status

The React app offers guided questions for beginners and a quick checklist for people who have built web projects. Both paths lead to an editable skills recap, then the interest and time questions and recommendation API. Users can create an account to save a brief, reopen it, and update its status in My profile. Quiz steps and saved briefs have their own hash routes, so browser Back, Forward, and reload work with static hosting. Project finder resumes the current tab’s quiz when you return from My profile.

[View the Figma prototype](https://www.figma.com/design/9t0GK2wWjGOU8f66ZVFnss/projectPicker?node-id=7-342&autoplay-code-preview=7-342)

const { AsyncLocalStorage } = require("node:async_hooks");
const context = new AsyncLocalStorage();
const track = (attempts, run) => context.run(attempts, run);

function checkLimit(limit) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw Error("Use --limit=1 through --limit=100");
}

async function withCallLimit(limit, run) {
  checkLimit(limit);
  const send = globalThis.fetch;
  const budget = { calls: 0 };
  globalThis.fetch = async (url, request) => {
    if (budget.calls >= limit) throw Error("Preview cap reached");
    const attempt = { call: ++budget.calls };
    context.getStore()?.push(attempt);
    const start = Date.now();
    try {
      const [system, user] = JSON.parse(request.body).messages;
      attempt.retry = system.content.match(/Previous attempt failed validation: (.*)/)?.[1];
      if (user?.content.startsWith("{")) {
        const data = JSON.parse(user.content);
        if (data.selection?.row) {
          attempt.retry = data.rejection;
          attempt.conceptId = data.selection.conceptId;
          attempt.directionId = data.selection.directionId;
        }
      }
      const response = await send(url, request);
      attempt.status = response.status;
      if (response.ok) {
        const data = await response.clone().json().catch(() => null);
        attempt.model = data?.model;
        attempt.usage = data?.usage;
      }
      return response;
    } finally {
      attempt.ms = Date.now() - start;
    }
  };
  try {
    await run(budget);
  } finally {
    globalThis.fetch = send;
  }
}

module.exports = { checkLimit, withCallLimit, track };

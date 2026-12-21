export function rememberDirection(seen, { conceptId, directionId }) {
  if (!conceptId || !directionId) return seen;
  return [{ conceptId, directionId }, ...seen].slice(0, 32);
}

export async function requestRecommendation(profile, signal, recentIdeas = [], seen = [], usedFormats = []) {
  let response;
  try {
    response = await fetch("/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...profile, ...(recentIdeas.length && { recentIdeas }), ...(seen.length && { seen }),
        ...(usedFormats.length && { usedFormats }) }),
      signal,
    });
  } catch {
    throw new Error("Could not reach the recommendation API. Try again.");
  }

  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.brief) {
    throw Object.assign(new Error(result?.error || "Could not generate a project idea. Try again."), {
      code: result?.code,
    });
  }

  return result;
}

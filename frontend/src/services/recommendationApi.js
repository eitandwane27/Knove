export function rememberDirection(seen, { conceptId, directionId }, limit = 32) {
  if (!conceptId || !directionId) return seen;
  return [{ conceptId, directionId }, ...seen].slice(0, limit);
}

export async function requestRecommendation(profile, signal, recentIdeas = [], seen = [], usedFormats = [], session) {
  const headers = { "Content-Type": "application/json" };
  if (session) {
    const token = await session.getToken().catch(() => null);
    if (!token) throw new Error("Could not verify your sign-in. Please sign in again.");
    headers.Authorization = "Bearer " + token;
  }
  let response;
  try {
    const body = { ...profile,
      ...(profile.level === "beginner" && { framework: "none" }),
      ...(recentIdeas.length && { recentIdeas: recentIdeas.slice(0, 12).map(s => s.slice(0, 600)) }),
      ...(seen.length && { seen }), ...(usedFormats.length && { usedFormats }) };
    // Keep the identity list intact. Escaping and UTF-8 can exceed one byte per character.
    const encoder = new TextEncoder();
    let json = JSON.stringify(body);
    while (body.recentIdeas?.length && encoder.encode(json).length > 32 * 1024) {
      body.recentIdeas.pop();
      json = JSON.stringify(body);
    }
    response = await fetch("/api/recommend", {
      method: "POST",
      headers,
      body: json,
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

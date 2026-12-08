export async function requestRecommendation(profile, signal, recentIdeas = []) {
  let response;
  try {
    response = await fetch("/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...profile, ...(recentIdeas.length && { recentIdeas }) }),
      signal,
    });
  } catch {
    throw new Error("Could not reach the recommendation API. Try again.");
  }

  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.brief) {
    throw new Error(result?.error || "Could not generate a project idea. Try again.");
  }

  return result;
}

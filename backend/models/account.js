function validateCredentials(body) {
  const username = typeof body?.username === "string" ? body.username.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!/^[a-z0-9_-]{3,24}$/i.test(username)) {
    return { error: "Use 3–24 letters, numbers, hyphens, or underscores for your username." };
  }
  if (!password || password.length > 128) {
    return { error: "Enter a password with up to 128 characters." };
  }
  return { username, usernameKey: username.toLowerCase(), password };
}

module.exports = { validateCredentials };

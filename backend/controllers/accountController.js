const { validateCredentials } = require("../models/account");
const { hashPassword, checkPassword, countAttempt, startSession, endSession } = require("../services/accountService");

function authenticate(creatingAccount) {
  return async (request, response) => {
    const { username, usernameKey, password, error } = validateCredentials(request.body);
    if (error) return response.status(400).json({ error });

    const { db } = response.locals;
    const ipAttempts = await countAttempt(db, "ip", request.ip);
    if (ipAttempts > 60 || await countAttempt(db, "username", usernameKey) > 12) {
      return response.status(429).json({ error: "Too many sign-in or signup attempts. Try again in 15 minutes." });
    }

    const users = db.collection("users");
    let account;
    if (creatingAccount) {
      const passwordHash = await hashPassword(password);
      try {
        const { insertedId } = await users.insertOne({ username, usernameKey, passwordHash, createdAt: new Date() });
        account = { _id: insertedId, username };
      } catch (err) {
        if (err.code !== 11000) throw err;
        return response.status(409).json({ error: "That username is taken. Choose another or sign in." });
      }
    } else {
      account = await users.findOne({ usernameKey });
      if (!(await checkPassword(password, account?.passwordHash))) {
        return response.status(401).json({ error: "Invalid username or password." });
      }
    }

    await startSession(db, account._id, response);
    return response.status(creatingAccount ? 201 : 200).json({ username: account.username });
  };
}

async function signOut(request, response) {
  await endSession(response.locals.db, request, response);
  response.json({ signedOut: true });
}

module.exports = { authenticate, signOut };

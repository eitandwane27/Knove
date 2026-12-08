const assert = require("node:assert/strict");
const test = require("node:test");
const { validateCredentials } = require("../models/account");
const { hashPassword, checkPassword } = require("../services/accountService");

test("normalizes the username and accepts short passwords without trimming them", () => {
  const password = "short! ";
  assert.deepEqual(validateCredentials({ username: " Alex_123 ", password }), {
    username: "Alex_123",
    usernameKey: "alex_123",
    password,
  });
  assert.ok(validateCredentials({ username: "Alex_123", password: "" }).error);
  assert.ok(validateCredentials({ username: "Alex_123", password: "x".repeat(129) }).error);
});

test("salts password hashes and verifies the original password", async () => {
  const password = "a long test passphrase";
  const [first, second] = await Promise.all([hashPassword(password), hashPassword(password)]);
  assert.notEqual(first, second);
  assert.equal(await checkPassword(password, first), true);
  assert.equal(await checkPassword("a different passphrase", first), false);
  assert.equal(await checkPassword(password, undefined), false);
});

const { OAuth2Client } = require("google-auth-library");
const User = require("../models/user.model");
const bcrypt = require("bcrypt");
const { z } = require("zod");
const { fail } = require("../config/checkout");
const client = new OAuth2Client();
async function authenticate(
  credential,
  challenge,
  account = null,
  password,
  verifier = client,
) {
  const audience = process.env.GOOGLE_CLIENT_ID;
  if (!audience) fail("Google sign-in is unavailable.", 503);
  if (!challenge?.nonce || challenge.expires <= Date.now())
    fail("Refresh the page to restart Google sign-in.", 401);
  let claims;
  try {
    const ticket = await verifier.verifyIdToken({
      idToken: credential,
      audience,
    });
    claims = ticket.getPayload();
  } catch {
    fail("Google could not verify this sign-in.", 401);
  }
  if (
    !claims ||
    !["accounts.google.com", "https://accounts.google.com"].includes(
      claims.iss,
    ) ||
    claims.aud !== audience ||
    !Number.isFinite(claims.exp) ||
    claims.exp * 1000 <= Date.now() ||
    claims.nonce !== challenge.nonce ||
    typeof claims.sub !== "string" ||
    !claims.sub.trim() ||
    claims.email_verified !== true ||
    !z.email().safeParse(claims.email).success
  )
    fail("A valid Google identity and verified email are required.", 401);
  const email = claims.email.toLowerCase(),
    googleSubject = claims.sub;
  const linked = await User.findOne({ googleSubject });
  if (account) {
    const user = await User.findOne({
      _id: account._id,
      email,
      role: "customer",
      isBlocked: false,
      isEmailVerified: true,
    }).select("+passwordHash +googleSubject");
    if (
      !user?.passwordHash ||
      linked ||
      user.googleSubject ||
      !(await bcrypt.compare(password, user.passwordHash))
    )
      fail(
        "Use your current password and a matching, unlinked Google account.",
        403,
      );
    const updated = await User.findOneAndUpdate(
      {
        _id: user._id,
        role: "customer",
        email,
        isBlocked: false,
        passwordHash: user.passwordHash,
        googleSubject: { $exists: false },
      },
      { $set: { googleSubject } },
      { returnDocument: "after" },
    );
    if (!updated) fail("Account changed. Sign in again.");
    return updated;
  }
  if (linked) {
    if (
      linked.role !== "customer" ||
      linked.isBlocked ||
      !linked.isEmailVerified
    )
      fail("Sign-in unavailable for this account.", 403);
    return linked;
  }
  if (await User.exists({ email }))
    fail(
      "Use your existing sign-in. Customers can link Google from Account Security.",
      409,
    );
  if (typeof claims.name !== "string" || !claims.name.trim())
    fail("Google did not supply a name. Register using email instead.", 400);
  return User.create({
    email,
    name: claims.name.trim().slice(0, 60),
    googleSubject,
    role: "customer",
    isEmailVerified: true,
  });
}
module.exports = { authenticate };

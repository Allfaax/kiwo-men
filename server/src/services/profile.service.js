
const bcrypt = require("bcrypt");
const User = require("../models/user.model");

async function changePassword(userId, currentPassword, newPassword) {
  const user = await User.findById(userId).select("+passwordHash");

  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  const isValid = await bcrypt.compare(
    currentPassword,
    user.passwordHash
  );

  if (!isValid) {
    const error = new Error("Current password is incorrect");
    error.statusCode = 400;
    throw error;
  }

  if (currentPassword === newPassword) {
    const error = new Error(
      "New password must be different from current password"
    );
    error.statusCode = 400;
    throw error;
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);

  // Invalidate previously issued sessions.
  user.sessionVersion = (user.sessionVersion ?? 0) + 1;

  await user.save();

  return {
    message: "Password changed successfully",
    sessionVersion: user.sessionVersion,
  };
}

module.exports = { changePassword };


const bcrypt = require("bcrypt");
const User = require("../models/user.model");
const Otp = require("../models/otp.model");
const { generateOtp, hashOtp } = require("../utils/otp.util");
const { createAndSendEmailChangeOtp } = require("./otp.service");

async function changePassword(userId, currentPassword, newPassword) {
  const user = await User.findById(userId).select("+passwordHash");

  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  if(!user.passwordHash)throw Object.assign(new Error("This account uses Google sign-in."),{statusCode:400});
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





async function requestEmailChange(userId, newEmail, currentPassword) {
  const user = await User.findById(userId).select("+passwordHash");

  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  // Verify the customer's current password.
  if(!user.passwordHash)throw Object.assign(new Error("This account uses Google sign-in."),{statusCode:400});
  const isValid = await bcrypt.compare(
    currentPassword,
    user.passwordHash
  );

  if (!isValid) {
    const error = new Error("Current password is incorrect");
    error.statusCode = 400;
    throw error;
  }

  const normalizedEmail = newEmail.trim().toLowerCase();

  if (normalizedEmail === user.email) {
    const error = new Error("New email must be different");
    error.statusCode = 400;
    throw error;
  }

  // Check whether another customer already uses this email.
  const existingUser = await User.findOne({
    email: normalizedEmail,
  });

  if (existingUser) {
    const error = new Error("Email is already registered");
    error.statusCode = 409;
    throw error;
  }

  // Delegate OTP creation and delivery to the OTP service.
  await createAndSendEmailChangeOtp(user, normalizedEmail);

  return {
    message: "Verification code sent to your new email",
  };
}



module.exports = { changePassword , requestEmailChange};

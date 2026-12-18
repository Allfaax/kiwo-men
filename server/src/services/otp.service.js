
const Otp = require("../models/otp.model");
const User = require("../models/user.model");
const { generateOtp, hashOtp, verifyOtpHash} = require("../utils/otp.util");
const { sendVerificationOtp , sendPasswordResetOtp , sendEmailChangeOtp} = require("./email.service");

const OTP_EXPIRY_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;


async function createAndSendVerificationOtp(user) {
  const purpose = "email_verification";
  const now = new Date();

  // Find any existing OTP for this user.
  const existingOtp = await Otp.findOne({
    userId: user._id,
    purpose,
  });

  // Prevent sending another OTP too quickly.
  if (
    existingOtp &&
    now.getTime() - existingOtp.lastSentAt.getTime() <
      RESEND_COOLDOWN_MS
  ) {
    const error = new Error(
      "Please wait 60 seconds before requesting another OTP"
    );
    error.statusCode = 429;
    throw error;
  }

  // Generate and hash the OTP.
  const code = generateOtp();

  const codeHash = hashOtp(
    code,
    user._id.toString(),
    purpose
  );

  // Store only the hash in MongoDB.
  await Otp.findOneAndUpdate(
    {
      userId: user._id,
      purpose,
    },
    {
      $set: {
        codeHash,
        expiresAt: new Date(now.getTime() + OTP_EXPIRY_MS),
        attempts: 0,
        lastSentAt: now,
      },
    },
    {
      upsert: true,
      returnDocument: "after",
      runValidators: true,
    }
  );

  // Email the original OTP to the customer.
  await sendVerificationOtp(user.email, code);
}


async function verifyEmailOtp(email,code){
  const user = await User.findOne({
    role:"customer",email : email.trim().toLowerCase(),
  });

  if(!user || user.isBlocked){
    const error = new Error("Invalid or expired OTP");
    error.statusCode = 400;
    throw error;
  }

  if(user.isEmailVerified){
    const error = new Error("Email is already verified");
    error.statusCode = 400;
    throw error;
  }

  const purpose = "email_verification";

  const otp = await Otp.findOne({
    userId : user._id,
    purpose,
  }).select("+codeHash");

  if(!otp || otp.expiresAt <= new Date() || otp.attempts >= 5){
    const error = new Error("Invalid or expired OTP")
    error.statusCode = 400;
    throw error;
  }

  const isValid = verifyOtpHash(
    code,
    user._id.toString(),
    purpose,
    otp.codeHash
  );

  if(!isValid){
    await Otp.updateOne(
      {_id : otp._id , attempts : {$lt : 5}},
      {$inc : {attempts : 1}}
    );

    const error = new Error("Invalid or expired OTP");
    error.statusCode = 400;
    throw error;
  }

  user.isEmailVerified = true;
  await user.save();

  await Otp.deleteOne({_id : otp._id});

  return {
    message : "Email verified successfully",
    userId : user._id.toString(),
    sessionVersion: user.sessionVersion ?? 0,
  };
}



async function createAndSendPasswordResetOtp(user) {
  const purpose = "password_reset";
  const now = new Date();

  const existingOtp = await Otp.findOne({
    userId: user._id,
    purpose,
  });

  // Enforce 60-second resend cooldown.
  if (
    existingOtp &&
    now.getTime() - existingOtp.lastSentAt.getTime() <
      RESEND_COOLDOWN_MS
  ) {
    const error = new Error(
      "Please wait before requesting another code"
    );
    error.statusCode = 429;
    throw error;
  }

  const code = generateOtp();

  const codeHash = hashOtp(
    code,
    user._id.toString(),
    purpose
  );

  await Otp.findOneAndUpdate(
    { userId: user._id, purpose },
    {
      $set: {
        codeHash,
        expiresAt: new Date(now.getTime() + OTP_EXPIRY_MS),
        attempts: 0,
        lastSentAt: now,
      },
    },
    {
      upsert: true,
      returnDocument: "after",
      runValidators: true,
    }
  );

  await sendPasswordResetOtp(user.email, code);
}



async function createAndSendEmailChangeOtp(user, newEmail) {
  const purpose = "email_change";
  const now = new Date();

  const existingOtp = await Otp.findOne({
    userId: user._id,
    purpose,
  });

  // Enforce the 60-second resend cooldown.
  if (
    existingOtp &&
    now.getTime() - existingOtp.lastSentAt.getTime() <
      RESEND_COOLDOWN_MS
  ) {
    const error = new Error(
      "Please wait 60 seconds before requesting another OTP"
    );
    error.statusCode = 429;
    throw error;
  }

  const code = generateOtp();

  const codeHash = hashOtp(
    code,
    user._id.toString(),
    purpose
  );

  await Otp.findOneAndUpdate(
    {
      userId: user._id,
      purpose,
    },
    {
      $set: {
        pendingEmail: newEmail.trim().toLowerCase(),
        codeHash,
        expiresAt: new Date(now.getTime() + OTP_EXPIRY_MS),
        attempts: 0,
        lastSentAt: now,
      },
    },
    {
      upsert: true,
      returnDocument: "after",
      runValidators: true,
    }
  );

  // Send the OTP to the new email address.
  await sendEmailChangeOtp(newEmail.trim().toLowerCase(), code);
}





async function verifyEmailChangeOtp(userId, code) {
  const purpose = "email_change";

  const otp = await Otp.findOne({
    userId,
    purpose,
  }).select("+codeHash");

  if (
    !otp ||
    otp.expiresAt <= new Date() ||
    otp.attempts >= 5 ||
    !otp.pendingEmail
  ) {
    const error = new Error("Invalid or expired OTP");
    error.statusCode = 400;
    throw error;
  }

  const isValid = verifyOtpHash(
    code,
    userId.toString(),
    purpose,
    otp.codeHash
  );

  if (!isValid) {
    await Otp.updateOne(
      {
        _id: otp._id,
        attempts: { $lt: 5 },
      },
      {
        $inc: { attempts: 1 },
      }
    );

    const error = new Error("Invalid or expired OTP");
    error.statusCode = 400;
    throw error;
  }

  // The new email might have been registered
  // by another user while the OTP was pending.
  const existingUser = await User.findOne({
    email: otp.pendingEmail
  });

  if (existingUser) {
    const error = new Error("Email is already registered");
    error.statusCode = 409;
    throw error;
  }

  const user = await User.findById(userId);

  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  // Update the email only after successful OTP verification.
  user.email = otp.pendingEmail;
 

  await user.save();

  // The OTP is no longer needed.
  await Otp.deleteOne({ _id: otp._id });

  return {
    message: "Email changed successfully",
    email: user.email,
  };
}


module.exports = {
  createAndSendVerificationOtp,
  verifyEmailOtp,
  createAndSendPasswordResetOtp,
  createAndSendEmailChangeOtp,
  verifyEmailChangeOtp,
};

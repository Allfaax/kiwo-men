const bcrypt = require('bcrypt');
const User = require('../models/user.model');
const { createAndSendVerificationOtp , createAndSendPasswordResetOtp} = require("./otp.service");
const { verifyOtpHash } = require("../utils/otp.util");
const Otp = require("../models/otp.model");

const registerCustomer = async ({name,email,password}) => {
  const existingUser = await User.findOne({email});

  if(existingUser){
    const error = new Error("Email is already registered");
    error.statusCode = 409;
    throw error;
  }

  const passwordHash = await bcrypt.hash(password,12);

  const user = await User.create({
    name,
    email,
    passwordHash,
    role : "customer",
    isEmailVerified : false,
  });

  await createAndSendVerificationOtp(user);


  return {
    id : user._id,
    name : user.name,
    email : user.email,
    isEmailVerified : user.isEmailVerified,
  };
};


const loginCustomer = async ({email,password},role) => {
  const user = await User.findOne({email}).select("+passwordHash");


  if(!user?.passwordHash){
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }


  const isPasswordValid = await bcrypt.compare(
    password,
    user.passwordHash
  );


  if(!isPasswordValid || (role && user.role !== role)){
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }


  if(user.isBlocked){
    const error = new Error("Account is blocked");
    error.statusCode = 403;
    throw error;
  }


  if(!user.isEmailVerified){
    const error = new Error("Email verification required");
    error.statusCode = 403;
    throw error;
  }


  return {
    id : user._id,
    name : user.name,
    email : user.email,
    role : user.role,
    sessionVersion: user.sessionVersion ?? 0,
  };

};


async function resendVerificationOtp(email){
  const user = await User.findOne({
    role:"customer",email : email.trim().toLowerCase(),
  });

  if(!user || user.isEmailVerified || user.isBlocked){
    return {
      message : "If account requires verification , a code will be sent.",
    }
  }

  await createAndSendVerificationOtp(user);

  return {
     message : "If account requires verification , a code will be sent.",
  }
}


async function forgotPassword(email,role="customer") {
  const message =
    "If an eligible account exists, a password reset code will be sent.";

  const user = await User.findOne({
    role,passwordHash:{$type:"string"},email: email.trim().toLowerCase(),
  });

  if (!user || user.isBlocked || !user.isEmailVerified) {
    return { message };
  }

  await createAndSendPasswordResetOtp(user);

  return { message };
}




async function resetPassword(email, code, newPassword,role="customer") {
  const user = await User.findOne({
    role,passwordHash:{$type:"string"},email: email.trim().toLowerCase(),
  });

  const error = new Error("Invalid or expired reset code");
  error.statusCode = 400;

  if (!user || user.isBlocked || !user.isEmailVerified) {
    throw error;
  }

  const otp = await Otp.findOne({
    userId: user._id,
    purpose: "password_reset",
  }).select("+codeHash");

  if (!otp || otp.expiresAt <= new Date() || otp.attempts >= 5) {
    throw error;
  }

  const isValid = verifyOtpHash(
    code,
    user._id.toString(),
    "password_reset",
    otp.codeHash
  );

  if (!isValid) {
    await Otp.updateOne(
      { _id: otp._id, attempts: { $lt: 5 } },
      { $inc: { attempts: 1 } }
    );

    throw error;
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);

  user.sessionVersion = (user.sessionVersion ?? 0) + 1;

  await user.save();

  await Otp.deleteOne({ _id: otp._id });

  return {
    message: "Password reset successfully",
    userId: user._id.toString(),
    sessionVersion: user.sessionVersion,
  };
}



module.exports = {
  registerCustomer,
  loginCustomer,
  resendVerificationOtp,
  forgotPassword,
  resetPassword,
};

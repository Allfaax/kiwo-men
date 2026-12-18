const {
  registerCustomer,
  loginCustomer,
  resendVerificationOtp,
  forgotPassword,
  resetPassword,
} = require('../services/auth.service'); 

const {verifyEmailOtp} = require("../services/otp.service");

const register = async (req,res) => {
  const user = await registerCustomer(req.body);

  res.status(201).json({
    success : true,
    message : "registration successful. Email verification required.",
    data : user,
  });
};


const login = async (req,res,next) => {
  const user = await loginCustomer(req.body,req.sessionRole);

  return startSession(req,res,next,user);
};
function startSession(req,res,next,user){
  req.session.regenerate((err) => {
    if(err) return next(err);

    req.session.userId = user.id.toString();
    req.session.sessionVersion = user.sessionVersion ?? 0;

    req.session.save((err) => {
      if(err) return next(err);

    res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
    });
  });
};


const logout = (req,res,next) => {
  req.session.destroy((err) => {
    if(err) return next(err);

    res.clearCookie(req.sessionCookie, {
      httpOnly : true,
      secure : process.env.NODE_ENV === "production",
      sameSite : "lax",
      path : "/",
    });

    res.status(200).json({
      success : true,
      message : "Logout successful"
    });
  });
};


const getMe = async (req, res) => {
 const identity=await require("../models/user.model").findById(req.user._id).select("+passwordHash +googleSubject").lean();
  res.status(200).json({
    success: true,
    data: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      profileImageUrl: req.user.profileImageUrl,hasPassword:!!identity?.passwordHash,googleLinked:!!identity?.googleSubject,
    },
  });
};


const resendOtp = async (req,res,next) => {
  try{
    const result = await resendVerificationOtp(req.body.email);

    res.status(200).json(result);
  }catch(error){
    next(error);;
  }
};


const verifyOtp = async (req, res, next) => {
  try {
    const { email, code } = req.body;

    const result = await verifyEmailOtp(email, code);

    // Regenerate the session ID to prevent session fixation.
    req.session.regenerate((err) => {
      if (err) return next(err);

      req.session.userId = result.userId;
      req.session.sessionVersion = result.sessionVersion ?? 0;

      // Save the session before responding.
      req.session.save((err) => {
        if (err) return next(err);

        res.status(200).json({
          message: result.message,
        });
      });
    });
  } catch (error) {
    next(error);
  }
};



const requestPasswordReset = async (req, res, next) => {
  try {
    const result = await forgotPassword(req.body.email,req.sessionRole);

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};



const confirmPasswordReset = async (req, res, next) => {
  try {
    const { email, code, newPassword } = req.body;

    const result = await resetPassword(
      email,
      code,
      newPassword,req.sessionRole
    );

    req.session.regenerate((err) => {
      if (err) return next(err);

      req.session.userId = result.userId;
      req.session.sessionVersion = result.sessionVersion;

      req.session.save((err) => {
        if (err) return next(err);

        res.status(200).json({
          success: true,
          message: "Password reset successfull",
        });
      });
    });
  } catch (error) {
    next(error);
  }
};



function googleConfig(req,res,next){
 res.set("Cache-Control","no-store");
 const clientId=process.env.GOOGLE_CLIENT_ID;
 if(!clientId)return res.json({enabled:false});
 const nonce=require("node:crypto").randomBytes(32).toString("base64url");
 req.session.google={nonce,expires:Date.now()+600000};
 req.session.save((err)=>{
  if(err)return next(err);
  res.json({enabled:true,clientId,nonce});
 });
}
const googleLogin=async(req,res,next)=>{
 const challenge=req.session.google;
 delete req.session.google;
 const user=await require("../services/google.service").authenticate(req.body.credential,challenge,req.user,req.body.password);
 return startSession(req,res,next,user);
};
module.exports = {startSession,googleConfig,googleLogin,
  register,
  login,
  logout,
  getMe,
  resendOtp,
  verifyOtp,
  requestPasswordReset,
  confirmPasswordReset,
};

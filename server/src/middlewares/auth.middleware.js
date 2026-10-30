const User =  require("../models/user.model");

const requireAuth = async (req,res,next) => {
  const userId = req.session?.userId;

  if(!userId){
    return res.status(401).json({
      success : false,
      message : "Authentication required",
    });
  }

  const user = await User.findById(userId);

  if (req.session.sessionVersion !==(user.sessionVersion ?? 0)) {
    const error = new Error("Session expired. Please sign in again.");
    error.statusCode = 401;
    throw error;
  }


  if(!user || user.isBlocked){
    return req.session.destroy((err) => {
      if(err) return next(err);

      res.clearCookie("kiwo.sid");

      res.status(401).json({
        success : false,
        message : "Session is no longer valid",
      });
    });
  }

  if(!user.isEmailVerified){
    return res.status(403).json({
      success : false,
      message : "Email verification required",
    });
  }

  req.user = user;
  next();
};


const authorize = (...allowedRoles) => {
  return (req,res,next) => {
    if(!req.user){
      res.status(401).json({
        success : false,
        message : "Authentication required",
      });
    }

    if(!allowedRoles.includes(req.user.role)){
      res.status(403).json({
        success : false,
        message : "Access denied",
      });
    }

    next();
  };
};


module.exports = {requireAuth , authorize};
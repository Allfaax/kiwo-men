const User =  require("../models/user.model");

const requireAuth = async (req, res, next) => {
  try {
    res.set("Cache-Control", "private, no-store");
    const invalidate = () => res.set("X-Invalid-Session", req.sessionRole || "customer");
    const userId = req.session?.userId;

    if (!userId) {
      invalidate();
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const user = await User.findById(userId);

    const revoked = user && req.session.sessionVersion !== (user.sessionVersion ?? 0);
    if (!user || revoked || user.isBlocked || (req.sessionRole && user.role !== req.sessionRole)) {
      invalidate();
      return req.session.destroy((err) => {
        if (err) return next(err);

        if (req.sessionCookie) res.clearCookie(req.sessionCookie,{path:"/",httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV==="production"});

        return res.status(401).json({
          success: false,
          message: "Session is no longer valid",
        });
      });
    }

    if (!user.isEmailVerified) {
      invalidate();
      return res.status(403).json({
        success: false,
        message: "Email verification required",
      });
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};


const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    next();
  };
};


module.exports = {requireAuth , authorize};

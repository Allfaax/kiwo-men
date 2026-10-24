const {registerCustomer , loginCustomer} = require('../services/auth.service'); 

const register = async (req,res) => {
  const user = await registerCustomer(req.body);

  res.status(201).json({
    success : true,
    message : "registration successful. Email verification required.",
    data : user,
  });
};


const login = async (req,res,next) => {
  const user = await loginCustomer(req.body);

  req.session.regenerate((err) => {
    if(err) return next(err);

    req.session.userId = user.id.toString();

    req.session.save((err) => {
      if(err) return next(err);

      res.status(200).json({
        success : true,
        message : "Login successful",
        data : user,
      });
    });
  });
};


const logout = (req,res,next) => {
  req.session.destroy((err) => {
    if(err) return next(err);

    res.clearCookie("kiwo.sid", {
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


const getMe = (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
    },
  });
};

module.exports = {register , login , logout , getMe};
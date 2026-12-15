const errorHandler = (err,req,res,next) => {
  if(err.code === 11000){
    return res.status(409).json({
      success : false,
      message : err.keyPattern?.email ? "Email is already registered" : "Conflicting record",
    });
  }

  const statusCode = err.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500;


  res.status(statusCode).json({
    success : false,
    message : statusCode >= 500 ? "Internal server error" : err.type ? "Invalid request body" : err.message
  });
}

module.exports = errorHandler;
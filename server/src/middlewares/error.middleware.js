const errorHandler = (err,req,res,next) => {
  if(err.code === 11000){
    res.status(409).json({
      success : false,
      message : "Email is already registered",
    });
  }

  const statusCode = err.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500;

  console.log(err);

  res.status(statusCode).json({
    success : false,
    message : statusCode === 500 ? "Internal server error" : err.message
  });
}

module.exports = errorHandler;
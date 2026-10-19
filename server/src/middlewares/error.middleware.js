const errorHandler = (err,req,res,next) => {
  const statusCode = err.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500;

  console.log(err);

  res.status(statusCode).json({
    success : false,
    message : statusCode === 500 ? "Internal server error" : err.message
  });
}

module.exports = errorHandler;
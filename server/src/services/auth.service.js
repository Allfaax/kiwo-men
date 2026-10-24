const bcrypt = require('bcrypt');
const User = require('../models/user.model');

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


  return {
    id : user._id,
    name : user.name,
    email : user.email,
    isEmailVerified : user.isEmailVerified,
  };
};


const loginCustomer = async ({email,password}) => {
  const user = await User.findOne({email}).select("+passwordHash");


  if(!user){
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }


  const isPasswordValid = await bcrypt.compare(
    password,
    user.passwordHash
  );


  if(!isPasswordValid){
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
  };

};

module.exports = {registerCustomer , loginCustomer};
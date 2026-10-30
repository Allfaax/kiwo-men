const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name : {
      type : String,
      required : true,
      trim : true,
    },

    email : {
      type : String,
      required : true,
      unique : true,
      lowercase : true,
      trim : true,
    },

    passwordHash : {
      type : String,
      required : true,
      select : false,
    },

    role : {
      type : String,
      enum : ["customer","admin"],
      default : "customer",
    },

    isEmailVerified : {
      type : Boolean,
      default : false,
    },

    isBlocked : {
      type : Boolean,
      default : false,
    },

    profileImageUrl : {
      type : String,
      default : null,
    },

    sessionVersion: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps : true,
  }
);


const User = mongoose.model("User",userSchema);

module.exports = User;
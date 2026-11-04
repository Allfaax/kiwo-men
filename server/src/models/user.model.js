const mongoose = require('mongoose');



const addressSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
    },

    phone: {
      type: String,
      required: true,
      trim: true,
    },

    addressLine1: {
      type: String,
      required: true,
      trim: true,
    },

    addressLine2: {
      type: String,
      trim: true,
      default: "",
    },

    city: {
      type: String,
      required: true,
      trim: true,
    },

    state: {
      type: String,
      required: true,
      trim: true,
    },

    postalCode: {
      type: String,
      required: true,
      trim: true,
    },

    country: {
      type: String,
      default: "India",
    },

    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  { _id: true }
);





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

    addresses: {
      type: [addressSchema],
      default: [],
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
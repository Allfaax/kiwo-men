const User = require("../../models/user.model");
const { uploadProfilePicture } = require("../../services/upload.service");
const { changePassword , requestEmailChange } = require("../../services/profile.service");
const { verifyEmailChangeOtp } = require("../../services/otp.service");

const updateProfile = async (req, res, next) => {
  try {
    const { name } = req.body;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { name } },
      {
        returnDocument: "after",
        runValidators: true,
      }
    );

    if (!user) {
      const error = new Error("User not found");
      error.statusCode = 404;
      throw error;
    }

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        profileImageUrl: user.profileImageUrl,
      },
    });
  } catch (error) {
    next(error);
  }
};



const updateProfilePicture = async (req, res, next) => {
  try {
    if (!req.file) {
      const error = new Error("Profile image is required");
      error.statusCode = 400;
      throw error;
    }

    const result = await uploadProfilePicture(
      req.file.buffer,
      req.user._id
    );

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        $set: {
          profileImageUrl: result.secure_url,
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      }
    );

    if (!user) {
      const error = new Error("User not found");
      error.statusCode = 404;
      throw error;
    }

    res.status(200).json({
      success: true,
      message: "Profile picture updated successfully",
      data: {
        profileImageUrl: user.profileImageUrl,
      },
    });
  } catch (error) {
    next(error);
  }
};



const updatePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const result = await changePassword(
      req.user._id,
      currentPassword,
      newPassword
    );

    // Keep the current session authenticated.
    req.session.sessionVersion = result.sessionVersion;

    await new Promise((resolve, reject) => {
      req.session.save((err) => {
        if (err) return reject(err);
        resolve();
      });
    });

    res.status(200).json({
      success: true,
      message: result.message,
    });
  } catch (error) {
    next(error);
  }
};



const requestEmailChangeController = async (req, res, next) => {
  try {
    const { newEmail, currentPassword } = req.body;

    const result = await requestEmailChange(
      req.user._id,
      newEmail,
      currentPassword
    );

    res.status(200).json({
      success: true,
      message: result.message,
    });
  } catch (error) {
    next(error);
  }
};



const verifyEmailChangeController = async (req, res, next) => {
  try {
    const { code } = req.body;

    const result = await verifyEmailChangeOtp(
      req.user._id,
      code
    );

    res.status(200).json({
      success: true,
      message: result.message,
      data: {
        email: result.email,
      },
    });
  } catch (error) {
    next(error);
  }
};


module.exports = {
   updateProfile,
   updateProfilePicture,
   updatePassword,
   requestEmailChangeController,
   verifyEmailChangeController,
  };
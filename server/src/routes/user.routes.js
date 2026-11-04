const express = require("express");
const { requireAuth } = require("../middlewares/auth.middleware");
const  validate  = require("../middlewares/validate.middleware");

const {
  updateProfile,
  updateProfilePicture,
  updatePassword,
  requestEmailChangeController,
  verifyEmailChangeController,
} = require("../controllers/user/profile.controller");

const {verifyEmailChangeSchema} = require("../validators/profile.validator")

const { updateProfileSchema , changePasswordSchema , requestEmailChangeSchema} = require("../validators/profile.validator");
const {uploadProfileImage} = require("../middlewares/upload.middleware");

const {
   createAddress,
   listAddresses,
   editAddress,
   removeAddress,
   makeDefaultAddress,
  } = require("../controllers/user/address.controller");

const { addAddressSchema , updateAddressSchema} = require("../validators/address.validator");

const router = express.Router();

router.patch(
  "/me",
  requireAuth,
  validate(updateProfileSchema),
  updateProfile
);

router.patch(
  "/me/avatar",
  requireAuth,
  uploadProfileImage,
  updateProfilePicture
);


router.patch(
  "/me/password",
  requireAuth,
  validate(changePasswordSchema),
  updatePassword
);


router.post(
  "/me/addresses",
  requireAuth,
  validate(addAddressSchema),
  createAddress
);



router.get(
  "/me/addresses",
  requireAuth,
  listAddresses
);


router.patch(
  "/me/addresses/:addressId",
  requireAuth,
  validate(updateAddressSchema),
  editAddress
);


router.delete(
  "/me/addresses/:addressId",
  requireAuth,
  removeAddress
);


router.patch(
  "/me/addresses/:addressId/default",
  requireAuth,
  makeDefaultAddress
);

router.post(
  "/me/email/change-request",
  requireAuth,
  validate(requestEmailChangeSchema),
  requestEmailChangeController
);


router.post(
  "/me/email/verify",
  requireAuth,
  validate(verifyEmailChangeSchema),
  verifyEmailChangeController
);


module.exports = router;
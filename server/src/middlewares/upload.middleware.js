
const multer = require("multer");

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
  ];

  if (!allowedTypes.includes(file.mimetype)) {
    const error = new Error(
      "Only JPEG, PNG and WebP images are allowed"
    );
    error.statusCode = 400;
    return cb(error);
  }

  cb(null, true);
};

const uploadProfileImage = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024, // 2 MB
    files: 1,
  },
}).single("profileImage");

const uploadCategoryImage = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024, // 2 MB
    files: 1,
  },
}).single("thumbnail");


const uploadProductImages = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024,
    files: 8,
  },
}).array("images", 8);


module.exports = {
  uploadProfileImage,
  uploadCategoryImage,
  uploadProductImages,
};

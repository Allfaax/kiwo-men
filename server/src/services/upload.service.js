
const cloudinary = require("../config/cloudinary");
const { Readable } = require("node:stream");

function uploadProfilePicture(buffer, userId) {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "kiwo-men/profiles",
        public_id: userId.toString(),
        overwrite: true,
        resource_type: "image",
        transformation: [
          {
            width: 400,
            height: 400,
            crop: "fill",
            gravity: "face",
          },
        ],
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    Readable.from(buffer).pipe(uploadStream);
  });
}

module.exports = { uploadProfilePicture };

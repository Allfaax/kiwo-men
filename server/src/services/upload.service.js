
const cloudinary = require("../config/cloudinary");
const { Readable } = require("node:stream");
const { randomUUID } = require("node:crypto");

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



function uploadCategoryThumbnail(buffer, categoryId) {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "kiwo-men/categories",
        public_id: categoryId.toString(),
        overwrite: true,
        resource_type: "image",
        transformation: [
          {
            width: 600,
            height: 600,
            crop: "limit",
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




function uploadProductImage(buffer, productId) {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: `kiwo-men/products/${productId}`,
        public_id: randomUUID(),
        overwrite: false,
        resource_type: "image",
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    Readable.from([buffer]).pipe(uploadStream);
  });
}





async function uploadProductImages(buffers, productId) {
  const uploadedImages = [];

  try {
    for (const buffer of buffers) {
      const result = await uploadProductImage(
        buffer,
        productId
      );

      uploadedImages.push({
        url: result.secure_url,
        publicId: result.public_id,
      });
    }

    return uploadedImages;

  } catch (error) {


    await Promise.allSettled(
      uploadedImages.map((image) =>
        deleteProductImage(image.publicId)
      )
    );

    throw error;
  }
}





function deleteProductImage(publicId) {
  return cloudinary.uploader.destroy(publicId, {
    resource_type: "image",
  });
}




module.exports = {
  uploadProfilePicture,
  uploadCategoryThumbnail,
  uploadProductImages,
  deleteProductImage,
};

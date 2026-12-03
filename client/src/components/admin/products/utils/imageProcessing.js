// ------------------------------------
// Image Processing Configuration
// ------------------------------------

const MAX_DIMENSION = 2000;

const MAX_FILE_SIZE = 2 * 1024 * 1024;

const TARGET_QUALITY = 0.85;


// ------------------------------------
// Convert Canvas to WebP Blob
// ------------------------------------

const canvasToBlob = (canvas, quality) => {
  return new Promise((resolve, reject) => {

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Failed to process image"));
          return;
        }

        if (blob.type !== "image/webp") {
          reject(
            new Error("Your browser does not support WebP image export")
          );
          return;
        }

        resolve(blob);
      },
      "image/webp",
      quality
    );

  });
};


// ------------------------------------
// Crop, Resize and Compress Image
// ------------------------------------

export async function processProductImage({
  image,
  crop,
  fileName,
}) {

  // 1. Validate input.

  if (!image || !crop) {
    throw new Error("Image and crop selection are required");
  }

  if (
    !crop.width ||
    !crop.height ||
    crop.width <= 0 ||
    crop.height <= 0
  ) {
    throw new Error("Please select a valid crop area");
  }


  // 2. Calculate the relationship between
  // displayed image size and original image size.

  const displayedWidth = image.getBoundingClientRect().width;
  const displayedHeight = image.getBoundingClientRect().height;

  if (!displayedWidth || !displayedHeight) {
    throw new Error("Image dimensions are unavailable");
  }

  const scaleX = image.naturalWidth / displayedWidth;
  const scaleY = image.naturalHeight / displayedHeight;


  // 3. Convert crop coordinates into
  // original image pixel coordinates.

  const sourceX = Math.max(
    0,
    Math.round(crop.x * scaleX)
  );

  const sourceY = Math.max(
    0,
    Math.round(crop.y * scaleY)
  );

  const sourceWidth = Math.min(
    image.naturalWidth - sourceX,
    Math.round(crop.width * scaleX)
  );

  const sourceHeight = Math.min(
    image.naturalHeight - sourceY,
    Math.round(crop.height * scaleY)
  );

  if (sourceWidth <= 0 || sourceHeight <= 0) {
    throw new Error("Invalid image crop dimensions");
  }


  // 4. Calculate output dimensions.
  // Preserve the selected crop aspect ratio.

  const initialScale = Math.min(
    1,
    MAX_DIMENSION / Math.max(sourceWidth, sourceHeight)
  );


  // 5. Create canvas.

  const canvas = document.createElement("canvas");

  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Could not initialize image processing");
  }

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";


  // 6. Try compression qualities starting
  // at 85%, reducing only when necessary.

  const qualityLevels = [
    0.85,
    0.80,
    0.75,
    0.70,
    0.65,
    0.60,
    0.55,
    0.50,
  ];


  // 7. Generate the processed image.

  let dimensionScale = initialScale;

  while (true) {

    const outputWidth = Math.max(
      1,
      Math.round(sourceWidth * dimensionScale)
    );

    const outputHeight = Math.max(
      1,
      Math.round(sourceHeight * dimensionScale)
    );


    canvas.width = outputWidth;
    canvas.height = outputHeight;

    context.clearRect(
      0,
      0,
      outputWidth,
      outputHeight
    );


    context.drawImage(
      image,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      0,
      0,
      outputWidth,
      outputHeight
    );


    // Try different compression qualities.

    for (const quality of qualityLevels) {

      const blob = await canvasToBlob(
        canvas,
        quality
      );

      // Stop when image is within the 2 MB limit.

      if (blob.size <= MAX_FILE_SIZE) {

        const originalName = fileName
          ? fileName.replace(/\.[^/.]+$/, "")
          : "product-image";

        const processedFile = new File(
          [blob],
          `${originalName}.webp`,
          {
            type: "image/webp",
            lastModified: Date.now(),
          }
        );

        return processedFile;
      }
    }


    // If compression alone is insufficient,
    // reduce dimensions while preserving aspect ratio.

    if (outputWidth === 1 && outputHeight === 1) {
      throw new Error(
        "Unable to compress this image below 2 MB"
      );
    }

    dimensionScale *= 0.85;
  }

}
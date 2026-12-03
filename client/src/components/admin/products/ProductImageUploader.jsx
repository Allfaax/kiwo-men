import { useEffect, useId, useRef, useState } from "react";

import ProductImageCropper from "./ProductImageCropper";


// ------------------------------------
// Configuration
// ------------------------------------

const MAX_IMAGES = 8;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];


function ProductImageUploader({
  existingImages = [],
  onChange,
  onRemoveImagesChange,
  disabled = false,
}) {
  const inputId = useId();

  // Newly processed images.
  const [processedImages, setProcessedImages] = useState([]);

  // Original files waiting for cropping.
  const [pendingFiles, setPendingFiles] = useState([]);

  // IDs of existing Cloudinary images marked for removal.
  const [removedImageIds, setRemovedImageIds] = useState([]);

  const [activeIndex, setActiveIndex] = useState(0);

  const [error, setError] = useState("");

  const previewUrls = useRef(new Set());

  const activeFile = pendingFiles[activeIndex];


  // ------------------------------------
  // Cleanup Preview URLs
  // ------------------------------------

  useEffect(() => {
    return () => {
      previewUrls.current.forEach((url) => {
        URL.revokeObjectURL(url);
      });

      previewUrls.current.clear();
    };
  }, []);


  // ------------------------------------
  // Existing Images
  // ------------------------------------

  const activeExistingImages = existingImages.filter(
    (image) => !removedImageIds.includes(image.publicId)
  );


  // ------------------------------------
  // Remaining Image Slots
  // ------------------------------------

  const remainingSlots =
    MAX_IMAGES -
    activeExistingImages.length -
    processedImages.length;


  // ------------------------------------
  // Select Multiple Images
  // ------------------------------------

  const handleFileSelection = (event) => {
    const selectedFiles = Array.from(
      event.target.files || []
    );

    event.target.value = "";

    if (selectedFiles.length === 0) {
      return;
    }

    setError("");


    // Validate available slots.

    if (selectedFiles.length > remainingSlots) {
      setError(
        `You can add only ${Math.max(0, remainingSlots)} more image(s). Maximum allowed: ${MAX_IMAGES}.`
      );

      return;
    }


    // Validate image formats.

    const invalidFile = selectedFiles.find(
      (file) => !ALLOWED_TYPES.includes(file.type)
    );

    if (invalidFile) {
      setError(
        `${invalidFile.name} is not supported. Use JPEG, PNG or WebP.`
      );

      return;
    }


    setPendingFiles(selectedFiles);
    setActiveIndex(0);
  };


  // ------------------------------------
  // Move To Next Image
  // ------------------------------------

  const moveToNextImage = () => {
    if (activeIndex < pendingFiles.length - 1) {
      setActiveIndex((previous) => previous + 1);
    } else {
      setPendingFiles([]);
      setActiveIndex(0);
    }
  };


  // ------------------------------------
  // Confirm Cropped Image
  // ------------------------------------

  const handleCropConfirm = (processedFile) => {
    const previewUrl = URL.createObjectURL(processedFile);

    previewUrls.current.add(previewUrl);

    const newImage = {
      file: processedFile,
      previewUrl,
    };

    const updatedImages = [
      ...processedImages,
      newImage,
    ];

    setProcessedImages(updatedImages);

    onChange?.(
      updatedImages.map((image) => image.file)
    );

    setError("");

    moveToNextImage();
  };


  // ------------------------------------
  // Skip Current Image
  // ------------------------------------

  const handleSkipImage = () => {
    setError("");
    moveToNextImage();
  };


  // ------------------------------------
  // Remove Existing Image
  // ------------------------------------

  const handleRemoveExistingImage = (publicId) => {
    const updatedRemovedIds = [
      ...removedImageIds,
      publicId,
    ];

    setRemovedImageIds(updatedRemovedIds);

    onRemoveImagesChange?.(updatedRemovedIds);

    setError("");
  };


  // ------------------------------------
  // Restore Existing Image
  // ------------------------------------

  const handleRestoreExistingImage = (publicId) => {
    const updatedRemovedIds = removedImageIds.filter(
      (id) => id !== publicId
    );

    setRemovedImageIds(updatedRemovedIds);

    onRemoveImagesChange?.(updatedRemovedIds);

    setError("");
  };


  // ------------------------------------
  // Remove Newly Processed Image
  // ------------------------------------

  const handleRemoveImage = (index) => {
    const imageToRemove = processedImages[index];

    if (imageToRemove) {
      URL.revokeObjectURL(imageToRemove.previewUrl);

      previewUrls.current.delete(
        imageToRemove.previewUrl
      );
    }

    const updatedImages = processedImages.filter(
      (_, imageIndex) => imageIndex !== index
    );

    setProcessedImages(updatedImages);

    onChange?.(
      updatedImages.map((image) => image.file)
    );

    setError("");
  };


  // ------------------------------------
  // Reorder New Images
  // ------------------------------------

  const handleMoveImage = (index, direction) => {
    const newIndex = index + direction;

    if (
      newIndex < 0 ||
      newIndex >= processedImages.length
    ) {
      return;
    }

    const updatedImages = [...processedImages];

    const [movedImage] = updatedImages.splice(
      index,
      1
    );

    updatedImages.splice(
      newIndex,
      0,
      movedImage
    );

    setProcessedImages(updatedImages);

    onChange?.(
      updatedImages.map((image) => image.file)
    );
  };


  // ------------------------------------
  // Render
  // ------------------------------------

  return (
    <div className="product-image-uploader">

      <div className="product-image-uploader-heading">

        <h3>Product Images</h3>

        <p>
          Upload up to 8 images. Each new image can be
          cropped and optimized before uploading.
        </p>

        <span>
          {activeExistingImages.length + processedImages.length}
          {" / "}
          {MAX_IMAGES} images
        </span>

      </div>


      {/* Existing Product Images */}

      {existingImages.length > 0 && (

        <div className="product-image-preview-section">

          <h4>Existing Images</h4>

          <div className="product-image-preview-grid">

            {existingImages.map((image) => {
              const isMarkedForRemoval =
                removedImageIds.includes(image.publicId);

              return (
                <div
                  className={`product-image-preview-card ${
                    isMarkedForRemoval
                      ? "product-image-marked-removal"
                      : ""
                  }`}
                  key={image.publicId || image.url}
                >

                  <img
                    src={image.url}
                    alt="Existing product"
                  />

                  <span>
                    {isMarkedForRemoval
                      ? "Marked for removal"
                      : "Existing image"}
                  </span>

                  {isMarkedForRemoval ? (

                    <button
                      type="button"
                      onClick={() =>
                        handleRestoreExistingImage(image.publicId)
                      }
                      disabled={disabled || !image.publicId}
                    >
                      Undo Removal
                    </button>

                  ) : (

                    <button
                      type="button"
                      onClick={() =>
                        handleRemoveExistingImage(image.publicId)
                      }
                      disabled={disabled || !image.publicId}
                    >
                      Remove Image
                    </button>

                  )}

                </div>
              );
            })}

          </div>

        </div>
      )}


      {/* Upload New Images */}

      {/* Upload New Images */}

      {!activeFile && remainingSlots > 0 && !disabled && (
        <div className="product-image-selection">
          <label htmlFor={inputId} className="product-image-select-button">
            Choose Product Images
          </label>

          <input
            className="product-image-file-input"
            id={inputId}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={handleFileSelection}
            disabled={disabled}
          />

          <small>
            JPEG, PNG and WebP supported.
            Maximum 8 images per product.
          </small>
        </div>
      )}


      {/* Cropper */}

      {activeFile && (

        <div className="product-image-cropper-panel">

          <p className="product-image-progress">
            Processing image {activeIndex + 1} of {pendingFiles.length}
          </p>

          <ProductImageCropper
            key={`${activeIndex}-${activeFile.name}-${activeFile.size}-${activeFile.lastModified}`}
            file={activeFile}
            onConfirm={handleCropConfirm}
            onCancel={handleSkipImage}
          />

        </div>
      )}


      {/* Newly Processed Images */}

      {processedImages.length > 0 && (

        <div className="product-image-preview-section">

          <h4>New Processed Images</h4>

          <div className="product-image-preview-grid">

            {processedImages.map((image, index) => (

              <div
                className="product-image-preview-card"
                key={image.previewUrl}
              >

                <img
                  src={image.previewUrl}
                  alt={`Processed product image ${index + 1}`}
                />

                <span>
                  Image {index + 1}
                </span>

                <small>
                  {(image.file.size / 1024).toFixed(1)} KB
                </small>

                <div className="product-image-preview-actions">

                  <button
                    type="button"
                    onClick={() => handleMoveImage(index, -1)}
                    disabled={index === 0 || disabled}
                    aria-label={`Move image ${index + 1} left`}
                  >
                    ←
                  </button>

                  <button
                    type="button"
                    onClick={() => handleMoveImage(index, 1)}
                    disabled={
                      index === processedImages.length - 1 ||
                      disabled
                    }
                    aria-label={`Move image ${index + 1} right`}
                  >
                    →
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRemoveImage(index)}
                    disabled={disabled}
                  >
                    Remove
                  </button>

                </div>

              </div>

            ))}

          </div>

        </div>
      )}


      {/* Error */}

      {error && (
        <p className="product-image-uploader-error">
          {error}
        </p>
      )}

    </div>
  );
}

export default ProductImageUploader;
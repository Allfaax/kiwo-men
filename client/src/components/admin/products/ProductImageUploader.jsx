import { useEffect, useId, useRef, useState } from "react";

import ProductImageCropper from "./ProductImageCropper";

// ------------------------------------
// Configuration
// ------------------------------------

const MAX_IMAGES = 8;

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

function ProductImageUploader({
  existingImages = [],
  onChange,
  onRemoveImagesChange,
  disabled = false,
}) {
  const inputId = useId();

  // Newly processed images.
  const [processedImages, setProcessedImages] = useState([]);

  // Selected files waiting for review.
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
    const urls = previewUrls.current;
    return () => {
      urls.forEach((url) => {
        URL.revokeObjectURL(url);
      });

      urls.clear();
    };
  }, []);

  // ------------------------------------
  // Existing Images
  // ------------------------------------

  const activeExistingImages = existingImages.filter(
    (image) => !removedImageIds.includes(image.publicId),
  );

  // ------------------------------------
  // Remaining Image Slots
  // ------------------------------------

  const remainingSlots =
    MAX_IMAGES - activeExistingImages.length - processedImages.length;

  // ------------------------------------
  // Select Multiple Images
  // ------------------------------------

  const handleFileSelection = (event) => {
    const selectedFiles = Array.from(event.target.files || []);

    event.target.value = "";

    if (selectedFiles.length === 0) {
      return;
    }

    setError("");

    // Validate available slots.

    if (selectedFiles.length > remainingSlots) {
      setError(
        `You can add only ${Math.max(0, remainingSlots)} more image(s). Maximum allowed: ${MAX_IMAGES}.`,
      );

      return;
    }

    // Validate image formats.

    const invalidFile = selectedFiles.find(
      (file) => !ALLOWED_TYPES.includes(file.type),
    );

    if (invalidFile) {
      setError(`${invalidFile.name} is not supported. Use JPEG, PNG or WebP.`);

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
  // Accept an original or cropped image
  // ------------------------------------

  const acceptImage = async (processedFile) => {
    if (!processedFile.size || processedFile.size > 2 * 1024 * 1024) {
      throw new Error(
        "Choose an image up to 2 MB or crop it to reduce its size.",
      );
    }
    // Compare final bytes so different crops of one source remain possible.
    const bytes = new Uint8Array(await processedFile.arrayBuffer());
    for (const image of processedImages) {
      if (image.file.size !== bytes.length) continue;
      const previous = new Uint8Array(await image.file.arrayBuffer());
      if (previous.every((byte, i) => byte === bytes[i])) {
        throw new Error(
          "This image is already selected. Cancel or choose a different crop.",
        );
      }
    }
    const previewUrl = URL.createObjectURL(processedFile);

    previewUrls.current.add(previewUrl);

    const newImage = {
      file: processedFile,
      previewUrl,
    };

    const updatedImages = [...processedImages, newImage];

    setProcessedImages(updatedImages);

    onChange?.(updatedImages.map((image) => image.file));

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
    const updatedRemovedIds = [...removedImageIds, publicId];

    setRemovedImageIds(updatedRemovedIds);

    onRemoveImagesChange?.(updatedRemovedIds);

    setError("");
  };

  // ------------------------------------
  // Restore Existing Image
  // ------------------------------------

  const handleRestoreExistingImage = (publicId) => {
    const updatedRemovedIds = removedImageIds.filter((id) => id !== publicId);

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

      previewUrls.current.delete(imageToRemove.previewUrl);
    }

    const updatedImages = processedImages.filter(
      (_, imageIndex) => imageIndex !== index,
    );

    setProcessedImages(updatedImages);

    onChange?.(updatedImages.map((image) => image.file));

    setError("");
  };

  // ------------------------------------
  // Reorder New Images
  // ------------------------------------

  const handleMoveImage = (index, direction) => {
    const newIndex = index + direction;

    if (newIndex < 0 || newIndex >= processedImages.length) {
      return;
    }

    const updatedImages = [...processedImages];

    const [movedImage] = updatedImages.splice(index, 1);

    updatedImages.splice(newIndex, 0, movedImage);

    setProcessedImages(updatedImages);

    onChange?.(updatedImages.map((image) => image.file));
  };

  // ------------------------------------
  // Render
  // ------------------------------------

  return (
    <div className="product-image-uploader">
      <div className="product-image-uploader-heading">
        <h3>Product Images</h3>

        <p>
          Keep the original or crop before uploading. Up to 8 images, 2 MB each.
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
              const isMarkedForRemoval = removedImageIds.includes(
                image.publicId,
              );

              return (
                <div
                  className={`product-image-preview-card ${
                    isMarkedForRemoval ? "product-image-marked-removal" : ""
                  }`}
                  key={image.publicId || image.url}
                >
                  <img src={image.url} alt="Existing product" />

                  <span>
                    {isMarkedForRemoval
                      ? "Marked for removal"
                      : "Existing image"}
                  </span>

                  {isMarkedForRemoval ? (
                    <button
                      type="button"
                      onClick={() => handleRestoreExistingImage(image.publicId)}
                      disabled={
                        disabled || !image.publicId || remainingSlots < 1
                      }
                    >
                      Undo Removal
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleRemoveExistingImage(image.publicId)}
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
            JPEG, PNG and WebP supported. Maximum 8 images per product.
          </small>
        </div>
      )}

      {/* Cropper */}

      {activeFile && (
        <ProductImageCropper
          progress={`Image ${activeIndex + 1} of ${pendingFiles.length}`}
          key={`${activeIndex}-${activeFile.name}-${activeFile.size}-${activeFile.lastModified}`}
          file={activeFile}
          onConfirm={acceptImage}
          onCancel={handleSkipImage}
        />
      )}

      {/* Newly Processed Images */}

      {processedImages.length > 0 && (
        <div className="product-image-preview-section">
          <h4>New images</h4>

          <div className="product-image-preview-grid">
            {processedImages.map((image, index) => (
              <div
                className="product-image-preview-card"
                key={image.previewUrl}
              >
                <img
                  src={image.previewUrl}
                  alt={`New product image ${index + 1}`}
                />

                <span>Image {index + 1}</span>

                <small>{(image.file.size / 1024).toFixed(1)} KB</small>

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
                    disabled={index === processedImages.length - 1 || disabled}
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
        <p role="alert" className="product-image-uploader-error">
          {error}
        </p>
      )}
    </div>
  );
}

export default ProductImageUploader;

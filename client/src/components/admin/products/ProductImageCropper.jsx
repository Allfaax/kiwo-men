import { useEffect, useRef, useState } from "react";

import ReactCrop from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";

import { processProductImage } from "./utils/imageProcessing";


function ProductImageCropper({
  file,
  onConfirm,
  onCancel,
}) {
  const imageRef = useRef(null);

  const [imageSrc, setImageSrc] = useState("");

  const [crop, setCrop] = useState(undefined);
  const [completedCrop, setCompletedCrop] = useState(null);

  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");


  // ------------------------------------
  // Create Image Preview URL
  // ------------------------------------

  useEffect(() => {
    if (!file) return;

    const previewUrl = URL.createObjectURL(file);

    setImageSrc(previewUrl);

    return () => {
      URL.revokeObjectURL(previewUrl);
    };
  }, [file]);


  // ------------------------------------
  // Handle Crop Changes
  // ------------------------------------

  const handleCropChange = (pixelCrop) => {
    setCrop(pixelCrop);
    setCompletedCrop(null);
    setError("");
  };


  // ------------------------------------
  // Handle Crop Completion
  // ------------------------------------

  const handleCropComplete = (pixelCrop) => {
    if (pixelCrop.width > 0 && pixelCrop.height > 0) {
      setCompletedCrop(pixelCrop);
    }
  };


  // ------------------------------------
  // Process Cropped Image
  // ------------------------------------

  const handleConfirm = async () => {

    if (!imageRef.current || !completedCrop) {
      setError("Please select a crop area first");
      return;
    }

    try {
      setProcessing(true);
      setError("");

      const processedFile = await processProductImage({
        image: imageRef.current,
        crop: completedCrop,
        fileName: file.name,
      });

      // Return the processed image to parent.

      onConfirm(processedFile);

    } catch (error) {
      setError(error.message || "Failed to process image");
    } finally {
      setProcessing(false);
    }
  };


  // ------------------------------------
  // Render
  // ------------------------------------

  return (
    <div className="product-image-cropper">

      <div className="product-image-cropper-header">
        <h3>Crop Product Image</h3>

        <p>
          Drag over the image to select a crop area.
          Resize the selection to adjust it.
        </p>
      </div>


      {/* Image Cropping Area */}

      <div className="product-image-cropper-area">

        {imageSrc && (
          <ReactCrop
            crop={crop}
            onChange={handleCropChange}
            onComplete={handleCropComplete}
            keepSelection
            ruleOfThirds
            className="product-image-crop"
          >
            <img
              ref={imageRef}
              src={imageSrc}
              alt="Product crop preview"
              className="product-image-crop-source"
              draggable={false}
            />
          </ReactCrop>
        )}

      </div>


      <p className="product-image-cropper-hint">
        Custom aspect ratio · Freeform cropping
      </p>


      {/* Error */}

      {error && (
        <p className="product-image-cropper-error">
          {error}
        </p>
      )}


      {/* Actions */}

      <div className="product-image-cropper-actions">

        <button
          type="button"
          onClick={handleConfirm}
          disabled={!completedCrop || processing}
        >
          {processing
            ? "Processing Image..."
            : "Use Cropped Image"}
        </button>


        <button
          type="button"
          onClick={onCancel}
          disabled={processing}
        >
          Cancel
        </button>

      </div>

    </div>
  );
}

export default ProductImageCropper;
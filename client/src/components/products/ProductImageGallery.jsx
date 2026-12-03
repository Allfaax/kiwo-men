
import { useEffect, useRef, useState } from "react";

function ProductImageGallery({
  images = [],
  productName = "",
  availability,
  discountPercentage = 0,
}) {

  // ------------------------------------
  // State
  // ------------------------------------

  const [activeIndex, setActiveIndex] = useState(0);

  const [isHoverZoomed, setIsHoverZoomed] =
    useState(false);

  const [zoomPosition, setZoomPosition] = useState({
    x: 50,
    y: 50,
  });

  const [isFullscreen, setIsFullscreen] =
    useState(false);

  const [isFullscreenZoomed, setIsFullscreenZoomed] =
    useState(false);

  const dialogRef = useRef(null);

  const touchStartRef = useRef(null);


  // ------------------------------------
  // Image Information
  // ------------------------------------

  const validImages = images.filter(
    (image) =>
      typeof image?.url === "string" &&
      image.url.trim() !== ""
  );

  const imageCount = validImages.length;

  const activeImage =
    validImages[activeIndex] || validImages[0];

  const outOfStock =
    availability === "out_of_stock";

  const hasDiscount =
    !outOfStock &&
    Number.isFinite(discountPercentage) &&
    discountPercentage > 0 &&
    discountPercentage <= 100;


  // ------------------------------------
  // Select Image
  // ------------------------------------

  const selectImage = (index) => {

    setActiveIndex(index);

    setIsHoverZoomed(false);

    setIsFullscreenZoomed(false);

    setZoomPosition({
      x: 50,
      y: 50,
    });

  };


  // ------------------------------------
  // Previous Image
  // ------------------------------------

  const previousImage = () => {

    if (imageCount <= 1) return;

    setActiveIndex((previous) =>
      (previous - 1 + imageCount) % imageCount
    );

    setIsFullscreenZoomed(false);

    setZoomPosition({
      x: 50,
      y: 50,
    });

  };


  // ------------------------------------
  // Next Image
  // ------------------------------------

  const nextImage = () => {

    if (imageCount <= 1) return;

    setActiveIndex((previous) =>
      (previous + 1) % imageCount
    );

    setIsFullscreenZoomed(false);

    setZoomPosition({
      x: 50,
      y: 50,
    });

  };


  // ------------------------------------
  // Desktop Hover Zoom
  // ------------------------------------

  const handleMouseMove = (event) => {

    const bounds =
      event.currentTarget.getBoundingClientRect();

    if (!bounds.width || !bounds.height) return;

    const x =
      ((event.clientX - bounds.left) /
        bounds.width) * 100;

    const y =
      ((event.clientY - bounds.top) /
        bounds.height) * 100;

    setZoomPosition({
      x: Math.max(0, Math.min(100, x)),
      y: Math.max(0, Math.min(100, y)),
    });

  };


  const handleMouseEnter = () => {

    if (
      window.matchMedia(
        "(hover: hover) and (pointer: fine)"
      ).matches
    ) {

      setIsHoverZoomed(true);

    }

  };


  const handleMouseLeave = () => {

    setIsHoverZoomed(false);

    setZoomPosition({
      x: 50,
      y: 50,
    });

  };


  // ------------------------------------
  // Fullscreen Gallery
  // ------------------------------------

  const openFullscreen = () => {

    setIsHoverZoomed(false);

    setIsFullscreenZoomed(false);

    setIsFullscreen(true);

  };


  const closeFullscreen = () => {

    setIsFullscreen(false);

    setIsFullscreenZoomed(false);

    touchStartRef.current = null;

    setZoomPosition({
      x: 50,
      y: 50,
    });

  };


  // ------------------------------------
  // Open / Close Native Dialog
  // ------------------------------------

  useEffect(() => {

    const dialog = dialogRef.current;

    if (!dialog) return;

    if (isFullscreen && !dialog.open) {

      dialog.showModal();

    } else if (!isFullscreen && dialog.open) {

      dialog.close();

    }

  }, [isFullscreen]);


  // ------------------------------------
  // Prevent Background Scrolling
  // ------------------------------------

  useEffect(() => {

    if (!isFullscreen) return;

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {

      document.body.style.overflow =
        previousOverflow;

    };

  }, [isFullscreen]);


  // ------------------------------------
  // Keyboard Navigation
  // ------------------------------------

  const handleDialogKeyDown = (event) => {

    if (event.key === "ArrowLeft") {

      event.preventDefault();

      previousImage();

    }

    if (event.key === "ArrowRight") {

      event.preventDefault();

      nextImage();

    }

  };


  // ------------------------------------
  // Mobile Swipe Navigation
  // ------------------------------------

  const handleTouchStart = (event) => {

    touchStartRef.current = null;

    if (
      isFullscreenZoomed ||
      event.touches.length !== 1
    ) {
      return;
    }

    touchStartRef.current = {
      x: event.touches[0].clientX,
      y: event.touches[0].clientY,
    };

  };


  const handleTouchEnd = (event) => {

    const start = touchStartRef.current;

    touchStartRef.current = null;

    if (
      !start ||
      isFullscreenZoomed ||
      event.changedTouches.length !== 1
    ) {
      return;
    }

    const horizontalDistance =
      start.x - event.changedTouches[0].clientX;

    const verticalDistance =
      start.y - event.changedTouches[0].clientY;


    // Ignore small movements and vertical gestures.

    if (
      Math.abs(horizontalDistance) < 50 ||
      Math.abs(horizontalDistance) <
        Math.abs(verticalDistance)
    ) {
      return;
    }


    if (horizontalDistance > 0) {

      nextImage();

    } else {

      previousImage();

    }

  };


  // ------------------------------------
  // No Images Available
  // ------------------------------------

  if (imageCount === 0) {

    return (

      <div className="details-gallery">

        <div className="details-gallery-empty">

          <span>IMAGE UNAVAILABLE</span>

        </div>

      </div>

    );

  }


  // ------------------------------------
  // Render Gallery
  // ------------------------------------

  return (

    <div className="details-gallery">


      {/* Thumbnail List */}

      {imageCount > 1 && (

        <div className="details-gallery-thumbnails">

          {validImages.map((image, index) => (

            <button
              type="button"
              key={`${image.url}-${index}`}
              className={`details-gallery-thumbnail ${
                activeIndex === index ? "active" : ""
              }`}
              onClick={() => selectImage(index)}
              aria-label={`View product image ${index + 1}`}
              aria-pressed={activeIndex === index}
            >

              <img
                src={image.url}
                alt={`${productName} - View ${index + 1}`}
                loading="lazy"
                draggable={false}
              />

            </button>

          ))}

        </div>

      )}


      {/* Main Product Image */}

      <div className="details-gallery-main-wrapper">

        <button
          type="button"
          className={`details-gallery-main ${
            isHoverZoomed ? "zoomed" : ""
          }`}
          onMouseEnter={handleMouseEnter}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          onClick={openFullscreen}
          aria-label={`Enlarge image of ${productName}`}
        >

          <img
            src={activeImage.url}
            alt={`${productName} - View ${activeIndex + 1}`}
            draggable={false}
            style={{
              transformOrigin:
                `${zoomPosition.x}% ${zoomPosition.y}%`,

              transform: isHoverZoomed
                ? "scale(2)"
                : "scale(1)",
            }}
          />

        </button>


        {/* Availability Badge */}

        {outOfStock && (

          <span className="details-gallery-stock">

            OUT OF STOCK

          </span>

        )}


        {/* Discount Badge */}

        {hasDiscount && (

          <span className="details-gallery-discount">

            {discountPercentage}% OFF

          </span>

        )}


        {/* Fullscreen Button */}

        <button
          type="button"
          className="details-gallery-expand"
          onClick={openFullscreen}
          aria-label="Open fullscreen product gallery"
        >

          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >

            <path d="M8 3H3v5" />

            <path d="M16 3h5v5" />

            <path d="M21 16v5h-5" />

            <path d="M3 16v5h5" />

          </svg>

        </button>


        {/* Main Image Navigation */}

        {imageCount > 1 && (

          <>

            <button
              type="button"
              className="details-gallery-arrow previous"
              onClick={previousImage}
              aria-label="Previous product image"
            >

              ‹

            </button>

            <button
              type="button"
              className="details-gallery-arrow next"
              onClick={nextImage}
              aria-label="Next product image"
            >

              ›

            </button>


            <span
              className="details-gallery-counter"
              aria-live="polite"
            >

              {activeIndex + 1} / {imageCount}

            </span>

          </>

        )}

      </div>


      {/* Gallery Instructions */}

      <p className="details-gallery-hint">

        <span className="details-gallery-desktop-hint">

          HOVER TO ZOOM · CLICK TO ENLARGE

        </span>

        <span className="details-gallery-mobile-hint">

          TAP IMAGE TO ENLARGE

        </span>

      </p>


      {/* Fullscreen Image Dialog */}

      <dialog
        ref={dialogRef}
        className="details-gallery-fullscreen"
        aria-label={`${productName} image gallery`}
        onKeyDown={handleDialogKeyDown}
        onCancel={closeFullscreen}
        onClose={closeFullscreen}
        onClick={(event) => {

          if (event.target === event.currentTarget) {

            closeFullscreen();

          }

        }}
      >

        {isFullscreen && (

          <div className="details-fullscreen-content">


            {/* Fullscreen Header */}

            <div className="details-fullscreen-header">

              <div>

                <span className="details-fullscreen-brand">

                  KIWO MEN

                </span>

                <h3>{productName}</h3>

              </div>


              <button
                type="button"
                className="details-fullscreen-close"
                onClick={closeFullscreen}
                aria-label="Close image gallery"
                autoFocus
              >

                ×

              </button>

            </div>


            {/* Fullscreen Image */}

            <div
              className={`details-fullscreen-image ${
                isFullscreenZoomed ? "zoomed" : ""
              }`}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              onTouchCancel={() => {
                touchStartRef.current = null;
              }}
            >

              <img
                src={activeImage.url}
                alt={`${productName} - View ${activeIndex + 1}`}
                draggable={false}
              />

            </div>


            {/* Fullscreen Navigation */}

            <div className="details-fullscreen-controls">

              <button
                type="button"
                onClick={previousImage}
                disabled={imageCount <= 1}
                aria-label="Previous image"
              >

                ←

              </button>


              <button
                type="button"
                onClick={() =>
                  setIsFullscreenZoomed(
                    (previous) => !previous
                  )
                }
                aria-pressed={isFullscreenZoomed}
              >

                {isFullscreenZoomed
                  ? "ZOOM OUT"
                  : "ZOOM IN"}

              </button>


              <span aria-live="polite">

                {activeIndex + 1} / {imageCount}

              </span>


              <button
                type="button"
                onClick={nextImage}
                disabled={imageCount <= 1}
                aria-label="Next image"
              >

                →

              </button>

            </div>


            {/* Fullscreen Thumbnails */}

            {imageCount > 1 && (

              <div className="details-fullscreen-thumbnails">

                {validImages.map((image, index) => (

                  <button
                    type="button"
                    key={`${image.url}-${index}`}
                    className={
                      activeIndex === index
                        ? "active"
                        : ""
                    }
                    onClick={() => selectImage(index)}
                    aria-label={`View image ${index + 1}`}
                    aria-pressed={activeIndex === index}
                  >

                    <img
                      src={image.url}
                      alt={`${productName} - View ${index + 1}`}
                      loading="lazy"
                    />

                  </button>

                ))}

              </div>

            )}

          </div>

        )}

      </dialog>

    </div>

  );

}

export default ProductImageGallery;

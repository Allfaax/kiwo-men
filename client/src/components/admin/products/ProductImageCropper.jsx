import { useEffect, useRef, useState } from "react";
import ReactCrop, { convertToPixelCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import Modal from "../../Modal";
import { processProductImage } from "./utils/imageProcessing";

export default function ProductImageCropper({
  file,
  progress,
  onConfirm,
  onCancel,
}) {
  const image = useRef(null);
  const lock = useRef(false);

  const [ratio, setRatio] = useState(0);
  const ready = ratio > 0;
  const [crop, setCrop] = useState();
  const [zoom, setZoom] = useState(100);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const oversized = file.size > 2 * 1024 * 1024;

  useEffect(() => {
    const url = URL.createObjectURL(file);
    image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function reset() {
    setZoom(100);
    setCrop(undefined);
    setError("");
    image.current?.closest(".image-viewport")?.scrollTo(0, 0);
  }

  async function choose(original) {
    if (!ready || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const node = image.current;
      const { width, height } = node.getBoundingClientRect();
      const result = original
        ? file
        : await processProductImage({
            image: node,
            crop: convertToPixelCrop(crop, width, height),
            fileName: file.name,
          });
      await onConfirm(result);
    } catch (err) {
      setError(err.message || "Could not prepare the image.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal
      label="Edit product image"
      className="admin-image-editor"
      busy={busy}
      trackChanges={false}
      onClose={onCancel}
    >
      <h2>Edit product image</h2>
      <p>
        {progress} · {file.name} · {(file.size / 1048576).toFixed(2)} MB
      </p>
      <div
        className="image-viewport"
        tabIndex={0}
        role="region"
        aria-label="Image preview"
      >
        <ReactCrop
          crop={crop}
          onChange={(_, percent) => {
            setCrop(percent);
            setError("");
          }}
          disabled={busy}
          keepSelection
          ruleOfThirds
          style={{ maxWidth: "none" }}
        >
          <img
            ref={image}

            alt="Product crop preview"
            draggable={false}
            style={{
              width: `calc(var(--preview-width) * ${zoom / 100})`,
              maxWidth: `min(calc(var(--preview-width) * ${zoom / 100}), ${Math.max(ratio, 0.01) * zoom * 0.39}dvh)`,
              maxHeight: `${zoom * 0.39}dvh`,
            }}
            onLoad={({ currentTarget: node }) =>
              setRatio(node.naturalWidth / node.naturalHeight)
            }
            onError={() =>
              setError(
                "Image cannot be opened. Choose a valid JPEG, PNG or WebP.",
              )
            }
          />
        </ReactCrop>
      </div>
      <div className="image-tools">
        <label>
          Zoom {zoom}%{" "}
          <input
            type="range"
            min="100"
            max="300"
            step="10"
            value={zoom}
            disabled={busy || !ready}
            onChange={(e) => setZoom(Number(e.target.value))}
          />
        </label>
        <button
          type="button"
          disabled={busy || !ready}
          onClick={() =>
            setCrop({ unit: "%", x: 10, y: 10, width: 80, height: 80 })
          }
        >
          Select area
        </button>
        <button type="button" disabled={busy} onClick={reset}>
          Reset
        </button>
      </div>
      <p>
        Drag to crop freely, or select an area and adjust it with the arrow
        keys. Zoom only changes the preview.
      </p>
      {oversized && (
        <p>Original exceeds 2 MB. Crop the image or choose a smaller file.</p>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="admin-editor-actions">
        <button type="button" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button
          type="button"
          disabled={busy || !ready || oversized}
          onClick={() => choose(true)}
        >
          Use original image
        </button>
        <button
          type="button"
          className="admin-primary"
          disabled={busy || !ready || !crop?.width || !crop?.height}
          onClick={() => choose(false)}
        >
          {busy ? "Preparing…" : "Use cropped image"}
        </button>
      </div>
    </Modal>
  );
}

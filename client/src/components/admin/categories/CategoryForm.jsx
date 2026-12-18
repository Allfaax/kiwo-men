import Form from "../../../components/Form";

import { useEffect, useState } from "react";

function CategoryForm({
  category,
  onSubmit,
  onCancel,
  submitting = false,
}) {
  const [name, setName] = useState(category?.name || "");
  const [thumbnail, setThumbnail] = useState(null);
  const [preview, setPreview] = useState(category?.thumbnail || "");

  useEffect(() => {
    if (!thumbnail) return;

    return ()=>URL.revokeObjectURL(preview);
  }, [thumbnail,preview]);

  const handleSubmit = (event) => {
    event.preventDefault();

    return onSubmit({
      name: name.trim(),
      thumbnail,
    });
  };

  const handleImageChange = (event) => {
    const file = event.target.files[0];

    if (!file) return;

    setPreview(URL.createObjectURL(file));setThumbnail(file);
  };

  return (
    <Form className="category-form" onSubmit={handleSubmit}>
      <div className="category-form-field">
        <label
          className="category-form-label"
          htmlFor="category-name"
        >
          Category Name *
        </label>

        <input
          className="category-form-input"
          id="category-name"
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Enter category name"
          required
        />
      </div>

      <div className="category-form-field">
        <label
          className="category-form-label"
          htmlFor="category-thumbnail"
        >
          Category Thumbnail {category ? "(optional replacement)" : "*"}
        </label>

        <input
          className="category-file-input"
          id="category-thumbnail"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleImageChange}
          required={!category}
        />
        <small className="category-form-hint">
          Accepted formats: JPG, PNG, WebP. Maximum size: 2 MB.
        </small>
      </div>

      {preview && (
        <div className="category-preview">
          <span className="category-form-label">
            Image Preview
          </span>

          <img
            className="category-preview-image"
            src={preview}
            alt="Category preview"
          />
        </div>
      )}

      <div className="category-form-actions">
        <button
          className="category-submit-button"
          type="submit"
          disabled={submitting}
        >
          {submitting
            ? "Saving..."
            : category
              ? "Update Category"
              : "Create Category"}
        </button>

        <button
          className="category-cancel-button"
          type="button"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </button>
      </div>
    </Form>
  );
}

export default CategoryForm;

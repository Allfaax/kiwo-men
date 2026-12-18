import { Link } from "react-router-dom";
import { useState } from "react";

// ------------------------------------
// Format Price
// ------------------------------------

function formatPrice(price) {
  if (price === undefined || price === null || !Number.isFinite(price)) {
    return "—";
  }

  return `₹${price.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

// ------------------------------------
// Calculate Discounted Price
// ------------------------------------

function calculateSellingPrice(originalPrice, discountPercentage) {
  if (
    originalPrice === null ||
    !Number.isFinite(originalPrice) ||
    originalPrice < 0
  ) {
    return null;
  }

  if (
    !Number.isFinite(discountPercentage) ||
    discountPercentage < 0 ||
    discountPercentage > 100
  ) {
    return null;
  }

  return Number((originalPrice * (1 - discountPercentage / 100)).toFixed(2));
}

// ------------------------------------
// Get Original Product Price
// ------------------------------------

function getOriginalProductPrice(product) {
  // Simple product.

  if (!product.hasVariants) {
    if (!Number.isFinite(product.price) || product.price < 0) {
      return null;
    }

    return product.price;
  }

  // Variable product.

  const prices = (product.variants || [])

    .map((variant) => variant.price)

    .filter((price) => Number.isFinite(price) && price >= 0);

  if (prices.length === 0) {
    return null;
  }

  // Find the lowest configured variant price.

  return Math.min(...prices);
}

// ------------------------------------
// Get Product Pricing
// ------------------------------------

function getProductPricing(product) {
  const originalPrice = getOriginalProductPrice(product);

  // Older products may not have a discount.

  const discountPercentage = product.discountPercentage ?? 0;

  const sellingPrice = calculateSellingPrice(originalPrice, discountPercentage);

  const hasDiscount =
    Number.isFinite(discountPercentage) &&
    discountPercentage > 0 &&
    discountPercentage <= 100;

  return {
    originalPrice,

    sellingPrice,

    discountPercentage,

    hasDiscount,
  };
}

// ------------------------------------
// Get Product Stock
// ------------------------------------

function getProductStock(product) {
  // Simple product stock.

  if (!product.hasVariants) {
    return product.stock ?? "—";
  }

  // Calculate total stock across all variants.

  return (product.variants || []).reduce(
    (total, variant) => total + Number(variant.stock || 0),

    0,
  );
}

// ------------------------------------
// Product Table
// ------------------------------------

function ProductTable({
  products = [],

  onEdit,

  onDelete,

  onTogglePublication,

  deletingProductId,

  updatingPublicationId,
}) {
  // ------------------------------------
  // Render
  // ------------------------------------

  const [sort, setSort] = useState("");
  const rows = !sort
    ? products
    : [...products].sort((a, b) =>
        sort === "name"
          ? a.name.localeCompare(b.name)
          : sort === "stock"
            ? getProductStock(a) - getProductStock(b)
            : getOriginalProductPrice(a) - getOriginalProductPrice(b),
      );
  return (
    <>
      <label className="admin-page-sort">
        Sort this page
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="">Newest first</option>
          <option value="name">Name A–Z</option>
          <option value="stock">Lowest stock</option>
          <option value="price">Lowest original price</option>
        </select>
      </label>
      <div
        className="product-table-container"
        role="region"
        tabIndex={0}
        aria-label="Products"
      >
        <table className="product-table">
          <thead>
            <tr>
              <th>Image</th>

              <th>Product Name</th>

              <th>Category</th>

              <th>Type</th>

              <th>Original Price</th>

              <th>Discount</th>

              <th>Selling Price</th>

              <th>Stock</th>

              <th>Status</th>

              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {products.length === 0 ? (
              <tr>
                <td colSpan="10">No products found</td>
              </tr>
            ) : (
              rows.map((product) => {
                // Check whether the product
                // is currently being updated.

                const isRowBusy =
                  deletingProductId === product._id ||
                  updatingPublicationId === product._id;

                // Calculate product pricing.

                const {
                  originalPrice,

                  sellingPrice,

                  discountPercentage,

                  hasDiscount,
                } = getProductPricing(product);

                return (
                  <tr key={product._id}>
                    {/* Product Image */}

                    <td>
                      {product.images?.length > 0 ? (
                        <img
                          src={product.images[0].url}

                          alt={product.name}

                          className="product-thumbnail"
                        />
                      ) : (
                        <span>No image</span>
                      )}
                    </td>

                    {/* Product Name */}

                    <td>
                      <strong>{product.name}</strong>
                      {product.description && (
                        <small
                          className="admin-excerpt"
                          title={product.description}
                        >
                          {product.description}
                        </small>
                      )}
                    </td>

                    {/* Category */}

                    <td>{product.category?.name || "Unavailable"}</td>

                    {/* Product Type */}

                    <td>{product.hasVariants ? "Variable" : "Simple"}</td>

                    {/* Original Price */}

                    <td>
                      <span
                        className={
                          hasDiscount
                            ? "product-original-price product-original-price-discounted"
                            : "product-original-price"
                        }
                      >
                        {originalPrice !== null &&
                          product.hasVariants &&
                          "From "}

                        {formatPrice(originalPrice)}
                      </span>
                    </td>

                    {/* Discount Percentage */}

                    <td>
                      {hasDiscount ? (
                        <span className="product-discount-badge">
                          {discountPercentage}% OFF
                        </span>
                      ) : (
                        <span className="product-no-discount">—</span>
                      )}
                    </td>

                    {/* Selling Price */}

                    <td>
                      <span className="product-selling-price">
                        {sellingPrice !== null &&
                          product.hasVariants &&
                          "From "}

                        {formatPrice(sellingPrice)}
                      </span>
                    </td>

                    {/* Stock */}

                    <td>
                      <strong
                        className={
                          getProductStock(product) === 0 ? "admin-out" : ""
                        }
                      >
                        {getProductStock(product)}
                      </strong>
                    </td>

                    {/* Publication Status */}

                    <td>
                      <span
                        className={
                          "admin-state" + (product.isPublished ? " active" : "")
                        }
                      >
                        {product.isPublished ? "Published" : "Unpublished"}
                      </span>

                      <button
                        type="button"

                        onClick={() => onTogglePublication(product)}

                        disabled={isRowBusy}
                      >
                        {updatingPublicationId === product._id
                          ? "Updating..."
                          : product.isPublished
                            ? "Unpublish"
                            : "Publish"}
                      </button>
                    </td>

                    {/* Actions */}

                    <td>
                      <div className="product-actions">
                        {product.isPublished && (
                          <Link to={"/products/" + product._id}>View</Link>
                        )}

                        <button
                          type="button"

                          onClick={() => onEdit(product)}

                          disabled={isRowBusy}
                        >
                          Edit
                        </button>

                        <button
                          type="button"

                          className="admin-danger"
                          onClick={() => onDelete(product._id)}

                          disabled={isRowBusy}
                        >
                          {deletingProductId === product._id
                            ? "Deleting..."
                            : "Delete"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default ProductTable;

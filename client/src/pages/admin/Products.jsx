import Modal from "../../components/Modal";
import {ask} from "../../utils/confirm";
import {feedback as notify} from "../../utils/notify";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
} from "../../services/product.services";
import { getCategories } from "../../services/admin.services";

import ProductTable from "../../components/admin/products/ProductTable";
import ProductSearch from "../../components/admin/products/ProductSearch";
import ProductFilters from "../../components/admin/products/ProductFilters";
import ProductPagination from "../../components/admin/products/ProductPagination";
import ProductForm from "../../components/admin/products/ProductForm";

function Products() {
  // ------------------------------------
  // Product State
  // ------------------------------------

  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({});

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");

  const [category, setCategory] = useState("");
  const [isPublished, setIsPublished] = useState("");

  // ------------------------------------
  // Create / Edit Product State
  // ------------------------------------

  const [params] = useSearchParams();
  const [showCreateForm, setShowCreateForm] = useState(params.get("create") === "1");
  const [editingProduct, setEditingProduct] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const [refreshKey, setRefreshKey] = useState(0);

  // ------------------------------------
  // Delete Product State
  // ------------------------------------

  const [deletingProductId, setDeletingProductId] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  // ------------------------------------
  // Publication State
  // ------------------------------------

  const [updatingPublicationId, setUpdatingPublicationId] =
    useState(null);
  const [publicationError, setPublicationError] = useState("");

  // ------------------------------------
  // Category State
  // ------------------------------------

  const [categories, setCategories] = useState([]);
  const [categoriesError, setCategoriesError] = useState("");

  // ------------------------------------
  // Loading and Error State
  // ------------------------------------

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // ------------------------------------
  // Fetch Categories
  // ------------------------------------

  useEffect(() => {
    let active = true;

    const fetchCategories = async () => {
      try {
        setCategoriesError("");

        const result = await getCategories({
          page: 1,
          limit: 50,
          search: "",
        });

        if (active) {
          setCategories(result.data.categories);
        }
      } catch (error) {
        if (active) {
          setCategoriesError(error.message);
        }
      }
    };

    fetchCategories();

    return () => {
      active = false;
    };
  }, []);

  // ------------------------------------
  // Fetch Products
  // ------------------------------------

  useEffect(() => {
    let active = true;

    const fetchProducts = async () => {
      try {
        setLoading(true);
        setError("");

        const result = await getProducts({
          page,
          limit: 10,
          search,
          category,
          // Convert the HTML select string into a JavaScript boolean.
          isPublished:
            isPublished === ""
              ? undefined
              : isPublished === "true",
        });

        if (active) {
          setProducts(result.data.products);
          setPagination(result.data.pagination);
        }
      } catch (error) {
        if (active) {
          setError(error.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchProducts();

    return () => {
      active = false;
    };
  }, [page, search, category, isPublished, refreshKey]);

  // ------------------------------------
  // Search and Filter Handlers
  // ------------------------------------

  const handleSearch = (value) => {
    setSearch(value);
    setPage(1);
  };

  const handleCategoryChange = (value) => {
    setCategory(value);
    setPage(1);
  };

  const handlePublishedChange = (value) => {
    setIsPublished(value);
    setPage(1);
  };

  // ------------------------------------
  // Create Product Handler
  // ------------------------------------

  const handleCreateProduct = async (productData) => {
    try {
      setSubmitting(true);
      setFormError("");

      await createProduct(productData);
      notify.success("Product changes saved.");

      setShowCreateForm(false);
      setEditingProduct(null);

      // Reset filters and pagination after creation.
      setSearch("");
      setCategory("");
      setIsPublished("");
      setPage(1);

      setRefreshKey((previous) => previous + 1);
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  // ------------------------------------
  // Edit Product Handler
  // ------------------------------------

  const handleEditProduct = (product) => {
    setFormError("");
    setEditingProduct(product);
    setShowCreateForm(true);
  };

  // ------------------------------------
  // Update Product Handler
  // ------------------------------------

  const handleUpdateProduct = async (productData) => {
    if (!editingProduct) return;

    try {
      setSubmitting(true);
      setFormError("");

      await updateProduct(editingProduct._id, productData);
      notify.success("Product changes saved.");

      setShowCreateForm(false);
      setEditingProduct(null);

      setRefreshKey((previous) => previous + 1);
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  // ------------------------------------
  // Delete Product Handler
  // ------------------------------------

  const handleDeleteProduct = async (productId) => {
    const confirmed = await ask(
      "Are you sure you want to delete this product?"
    );

    if (!confirmed) return;

    try {
      setDeleteError("");
      setDeletingProductId(productId);

      await deleteProduct(productId);
      notify.success("Product changes saved.");

      // Close the edit form if this product is currently being edited.
      if (editingProduct?._id === productId) {
        setShowCreateForm(false);
        setEditingProduct(null);
      }

      // Move back if the deleted product was the only row on this page.
      if (products.length === 1 && page > 1) {
        setPage((currentPage) => currentPage - 1);
      } else {
        setRefreshKey((previous) => previous + 1);
      }
    } catch (error) {
      setDeleteError(error.message);
    } finally {
      setDeletingProductId(null);
    }
  };

  // ------------------------------------
  // Toggle Product Publication
  // ------------------------------------

  const handleTogglePublication = async (product) => {
    const nextStatus = !product.isPublished;
    const action = nextStatus ? "publish" : "unpublish";

    const confirmed = await ask(
      `Are you sure you want to ${action} "${product.name}"?`
    );

    if (!confirmed) return;

    try {
      setPublicationError("");
      setUpdatingPublicationId(product._id);

      await updateProduct(product._id, {
        isPublished: nextStatus, expectedVersion:product.__v,
      });
      notify.success("Product changes saved.");

      setRefreshKey((previous) => previous + 1);
    } catch (error) {
      setPublicationError(error.message);
    } finally {
      setUpdatingPublicationId(null);
    }
  };

  // ------------------------------------
  // Render
  // ------------------------------------

  return (
    <div className="product-page">
      {/* Page Heading */}
      <div className="product-page-header">
        <div>
          <h1>Product Management</h1>
          <p>Manage your store products and inventory</p>
        </div>

        <button
          type="button"
          className="product-create-button"
          onClick={() => {
            setFormError("");
            setEditingProduct(null);
            setShowCreateForm(true);
          }}
        >
          Create Product
        </button>
      </div>

      {/* Create / Edit Product Form */}
      {showCreateForm && (<Modal wide label="Product details" busy={submitting} onClose={()=>{setShowCreateForm(false);setEditingProduct(null);setFormError("")}}>{close=>(<section className="product-form-panel">
          <div className="product-form-heading">
            <h2>{editingProduct ? "Edit Product" : "Create Product"}</h2>
          </div>

          {formError && (
            <p className="product-form-error">{formError}</p>
          )}

          <ProductForm
            key={editingProduct?._id || "create"}
            product={editingProduct}
            categories={categories}
            onSubmit={
              editingProduct
                ? handleUpdateProduct
                : handleCreateProduct
            }
            onCancel={close}
            submitting={submitting}
          />
        </section>)}</Modal>
      )}

      {/* Total Product Count */}
      {!loading && !error && (
        <p className="product-total">
          Total Products:
          <strong>{pagination.totalProducts}</strong>
        </p>
      )}

      {/* Search */}
      <ProductSearch search={search} onSearch={handleSearch} />

      {/* Filters */}
      <ProductFilters
        categories={categories}
        category={category}
        isPublished={isPublished}
        onCategoryChange={handleCategoryChange}
        onPublishedChange={handlePublishedChange}
      />

      {/* Category Loading Error */}
      {categoriesError && (
        <p className="admin-error">
          Unable to load categories: {categoriesError}
        </p>
      )}

      {/* Product Loading */}
      {loading && (
        <p className="product-message">Loading products...</p>
      )}

      {/* Product Error */}
      {error && <p className="admin-error">{error}</p>}

      {/* Delete Error */}
      {deleteError && <p className="admin-error">{deleteError}</p>}

      {/* Publication Error */}
      {publicationError && (
        <p className="admin-error">{publicationError}</p>
      )}

      {/* Product Listing */}
      {!loading && !error && (
        <>
          <ProductTable
            products={products}
            onEdit={handleEditProduct}
            onDelete={handleDeleteProduct}
            onTogglePublication={handleTogglePublication}
            deletingProductId={deletingProductId}
            updatingPublicationId={updatingPublicationId}
          />

          <ProductPagination
            pagination={pagination}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}

export default Products;

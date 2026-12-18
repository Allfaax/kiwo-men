import Modal from "../../components/Modal";
import {ask} from "../../utils/confirm";
import {feedback as notify} from "../../utils/notify";

import { useEffect, useState } from "react";

import {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from "../../services/admin.services";

import CategorySearch from "../../components/admin/categories/CategorySearch";
import CategoryTable from "../../components/admin/categories/CategoryTable";
import CategoryPagination from "../../components/admin/categories/CategoryPagination";
import CategoryForm from "../../components/admin/categories/CategoryForm";

function Categories() {
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({});
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [deletingCategoryId, setDeletingCategoryId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");

  const [refreshKey, setRefreshKey] = useState(0);

  // Fetch categories from backend
useEffect(() => {
  let active = true;

  const fetchCategories = async () => {
    try {
      setLoading(true);
      setError("");

      const result = await getCategories({
        page,
        limit: 10,
        search,
      });

      if (active) {
        setCategories(result.data.categories);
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

  fetchCategories();

  return () => {
    active = false;
  };
}, [page, search, refreshKey]);


const handleSaveCategory = async ({ name, thumbnail }) => {
  try {
    setSubmitting(true);
    setFormError("");

    if (editingCategory) {
      await updateCategory(editingCategory._id, {
        name,
        thumbnail,
      });
    } else {
      await createCategory({
        name,
        thumbnail,
      });
    }

    notify.success("Category saved.");setShowCreateForm(false);
    setEditingCategory(null);

    setSearch("");
    setPage(1);

    setRefreshKey((previous) => previous + 1);
  } catch (error) {
    setFormError(error.message);
  } finally {
    setSubmitting(false);
  }
};

const handleEdit = (category) => {
  setFormError("");
  setEditingCategory(category);
  setShowCreateForm(true);
};

const handleDelete = async (categoryId) => {
  const confirmed = await ask(
    "Are you sure you want to delete this category?"
  );

  if (!confirmed) return;

  try {
    setDeleteError("");
    setDeletingCategoryId(categoryId);

    await deleteCategory(categoryId);notify.success("Category deleted.");

    // If this was the only category on the current page,
    // move to the previous page.
    if (categories.length === 1 && page > 1) {
      setPage((currentPage) => currentPage - 1);
    } else {
      setRefreshKey((previous) => previous + 1);
    }
  } catch (error) {
    setDeleteError(error.message);
  } finally {
    setDeletingCategoryId(null);
  }
};

  return (
    <div className="category-page">
      <div className="category-page-header">
        <div>
          <h1>Category Management</h1>
          <p>Manage your product categories</p>
        </div>

        <button
          type="button"
          className="category-create-button"
          onClick={() => {
            setFormError("");
            setEditingCategory(null);
            setShowCreateForm(true);
          }}
        >
          Create Category
        </button>
      </div>

    {showCreateForm && (<Modal  label="Category details" busy={submitting} onClose={()=>{setShowCreateForm(false);setEditingCategory(null);setFormError("")}}>{close=>(<section className="category-form-panel">
        <div className="category-form-heading">
          <h2>
            {editingCategory ? "Edit Category" : "Create Category"}
          </h2>
        </div>

        {formError && (
          <p className="category-form-error">{formError}</p>
        )}

        <CategoryForm
          key={editingCategory?._id || "create"}
          category={editingCategory}
          onSubmit={handleSaveCategory}
          onCancel={close}
          submitting={submitting}
        />
      </section>)}</Modal>
    )}

      {/* Category Count */}
      {!loading && !error && (
        <p className="category-total">
          Total Categories:
          <strong>{pagination.totalCategories}</strong>
        </p>      
      )}

      {/* Search */}
      <CategorySearch
        search={search}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
      />

      {loading && (
        <p className="category-message">Loading categories...</p>
      )}

      {error && (
        <p className="admin-error">{error}</p>
      )}

      {/* Category List */}
      {!loading && !error && (
        <>
      {deleteError && (
      <p className="admin-error">{deleteError}</p>
      )}        
          <CategoryTable
            categories={categories}
            onEdit={handleEdit}
            onDelete={handleDelete}
            deletingCategoryId={deletingCategoryId}
          />

          <CategoryPagination
            pagination={pagination}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}

export default Categories;

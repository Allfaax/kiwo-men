
function CategoryTable({ categories, onEdit, onDelete, deletingCategoryId}) {
  return (
    <div className="category-table-container" tabIndex={0} role="region" aria-label="Categories">
      <table className="category-table">
        <thead>
          <tr>
            <th>Image</th>
            <th>Category Name</th>
            <th>Actions</th>
          </tr>
        </thead>

        <tbody>
          {categories.length === 0 ? (
            <tr>
              <td colSpan="3">No categories found</td>
            </tr>
          ) : (
            categories.map((category) => (
              <tr key={category._id}>
                <td>
                  <img
                    src={category.thumbnail}
                    alt={category.name}
                    className="category-thumbnail"
                  />
                </td>

                <td>{category.name}</td>

                <td>
                  <div className="category-actions">
                    <button
                      type="button"
                      onClick={() => onEdit(category)}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      className="admin-danger" onClick={() => onDelete(category._id)}
                      disabled={deletingCategoryId === category._id}
                    >
                      {deletingCategoryId === category._id
                        ? "Deleting..."
                        : "Delete"}
                    </button>
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export default CategoryTable;

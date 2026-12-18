function ProductFilters({
  categories,
  category,
  isPublished,
  onCategoryChange,
  onPublishedChange,
}) {
  return (
    <div className="product-filters">

      {/* Category Filter */}

      <select
        aria-label="Category" value={category}
        onChange={(event) =>
          onCategoryChange(event.target.value)
        }
      >
        <option value="">All Categories</option>

        {categories.map((item) => (
          <option key={item._id} value={item._id}>
            {item.name}
          </option>
        ))}
      </select>


      {/* Publication Status Filter */}

      <select
        aria-label="Publication status" value={isPublished}
        onChange={(event) =>
          onPublishedChange(event.target.value)
        }
      >
        <option value="">All Products</option>
        <option value="true">Published</option>
        <option value="false">Unpublished</option>
      </select>

    </div>
  );
}

export default ProductFilters;

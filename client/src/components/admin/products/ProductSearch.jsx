function ProductSearch({ search, onSearch }) {

  const handleClear = () => {
    onSearch("");
  };

  return (
    <div className="product-search">

      <input
        type="search" aria-label="Search products"
        placeholder="Search products by name or description..."
        value={search}
        onChange={(event) => onSearch(event.target.value)}
      />

      {search && (
        <button
          type="button"
          onClick={handleClear}
        >
          Clear
        </button>
      )}

    </div>
  );
}

export default ProductSearch;

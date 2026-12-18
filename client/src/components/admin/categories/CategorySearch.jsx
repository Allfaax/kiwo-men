
function CategorySearch({ search, onSearch }) {
  const handleClear = () => {
    onSearch("");
  };

  return (
    <div className="category-search">
      <input
        type="search" aria-label="Search categories"
        placeholder="Search categories..."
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

export default CategorySearch;

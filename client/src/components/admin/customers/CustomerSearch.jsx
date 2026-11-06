function CustomerSearch({ search, onSearchChange }) {
  return (
    <div className="customer-search">
      <input
        type="text"
        placeholder="Search by name or email..."
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
      />
    </div>
  );
}

export default CustomerSearch;
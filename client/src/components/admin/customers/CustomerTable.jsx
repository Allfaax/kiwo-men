function CustomerTable({ customers, onBlock, onUnblock }) {
  return (
    <div className="customer-table-container">
      <table className="customer-table">
        <thead>
          <tr>
            <th>Customer</th>
            <th>Email</th>
            <th>Email Status</th>
            <th>Account Status</th>
            <th>Registered</th>
            <th>Action</th>
          </tr>
        </thead>

        <tbody>
          {customers.length === 0 ? (
            <tr>
              <td colSpan="6">No customers found.</td>
            </tr>
          ) : (
            customers.map((customer) => (
              <tr key={customer._id}>
                <td>{customer.name}</td>

                <td>{customer.email}</td>

                <td>
                  <span
                    className={`customer-status ${
                      customer.isEmailVerified ? "verified" : "unverified"
                    }`}
                  >
                    {customer.isEmailVerified ? "Verified" : "Not verified"}
                  </span>
                </td>

                <td>
                  <span
                    className={`customer-status ${
                      customer.isBlocked ? "blocked" : "active"
                    }`}
                  >
                    {customer.isBlocked ? "Blocked" : "Active"}
                  </span>
                </td>

                <td>
                  {new Date(customer.createdAt).toLocaleDateString()}
                </td>

                <td>
                  {customer.isBlocked ? (
                    <button onClick={() => onUnblock(customer)}>
                      Unblock
                    </button>
                  ) : (
                    <button onClick={() => onBlock(customer)}>
                      Block
                    </button>
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export default CustomerTable;
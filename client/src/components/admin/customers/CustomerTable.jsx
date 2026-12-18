import { useState } from "react";
import Modal from "../../Modal";
function CustomerTable({ customers, onBlock, onUnblock }) {
  const [selected, select] = useState(null);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");
  const rows = customers.filter(
    (customer) =>
      !status ||
      (status === "blocked" ? customer.isBlocked : !customer.isBlocked),
  );
  async function update(customer) {
    if (pending) return;
    setPending(true);
    try {
      await (customer.isBlocked ? onUnblock : onBlock)(customer);
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <label className="admin-page-sort">
        Filter this page
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">All accounts</option>
          <option value="active">Active</option>
          <option value="blocked">Blocked</option>
        </select>
      </label>
      <div
        className="customer-table-container"
        role="region"
        aria-label="Customers"
        tabIndex={0}
      >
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
            {rows.length === 0 ? (
              <tr>
                <td colSpan="6">No matching customers on this page.</td>
              </tr>
            ) : (
              rows.map((customer) => (
                <tr key={customer._id}>
                  <td>
                    <div className="admin-person">
                      <span aria-hidden="true">
                        {customer.profileImageUrl ? (
                          <img src={customer.profileImageUrl} alt="" />
                        ) : (
                          customer.name?.[0]
                        )}
                      </span>
                      {customer.name}
                    </div>
                  </td>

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

                  <td>{new Date(customer.createdAt).toLocaleDateString()}</td>

                  <td>
                    <div className="admin-actions">
                      <button onClick={() => select(customer)}>
                        View details
                      </button>
                      <button
                        className={
                          customer.isBlocked ? "admin-positive" : "admin-danger"
                        }
                        disabled={pending}
                        onClick={() => update(customer)}
                      >
                        {customer.isBlocked ? "Unblock" : "Block"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {selected && (
        <Modal label="Customer details" onClose={() => select(null)}>
          <h2>{selected.name}</h2>
          <p>{selected.email}</p>
          <dl className="admin-description">
            <dt>Account</dt>
            <dd>{selected.isBlocked ? "Blocked" : "Active"}</dd>
            <dt>Email</dt>
            <dd>{selected.isEmailVerified ? "Verified" : "Unverified"}</dd>
            <dt>Registered</dt>
            <dd>{new Date(selected.createdAt).toLocaleDateString("en-IN")}</dd>
          </dl>
        </Modal>
      )}
    </>
  );
}

export default CustomerTable;

import {ask} from "../../utils/confirm";
import {feedback as notify} from "../../utils/notify";
import { useEffect, useState } from "react";
import {
  getCustomers,
  blockCustomer,
  unblockCustomer,
} from "../../services/admin.services";
import CustomerTable from "../../components/admin/customers/CustomerTable";
import CustomerSearch from "../../components/admin/customers/CustomerSearch";
import CustomerPagination from "../../components/admin/customers/CustomerPagination"; 

function Customers() {
  const [customers, setCustomers] = useState([]);
  const [pagination, setPagination] = useState(null);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const handleBlock = async (customer) => {
  const confirmed = await ask(
    `Are you sure you want to block ${customer.name}?`
  );

  if (!confirmed) return;

  try {
    await blockCustomer(customer._id);notify.warning("Customer blocked.");

    setCustomers((previousCustomers) =>
      previousCustomers.map((item) =>
        item._id === customer._id
          ? { ...item, isBlocked: true }
          : item
      )
    );
  } catch (err) {
    setError(err.message);
  }
};

const handleUnblock = async (customer) => {
  const confirmed = await ask(
    `Are you sure you want to unblock ${customer.name}?`
  );

  if (!confirmed) return;

  try {
    await unblockCustomer(customer._id);notify.success("Customer unblocked.");

    setCustomers((previousCustomers) =>
      previousCustomers.map((item) =>
        item._id === customer._id
          ? { ...item, isBlocked: false }
          : item
      )
    );
  } catch (err) {
    setError(err.message);
  }
};

  useEffect(() => {
    async function fetchCustomers() {
      try {
        setLoading(true);
        setError("");

        const result = await getCustomers({
          page,
          limit: 10,
          search,
        });

        setCustomers(result.data.customers);
        setPagination(result.data.pagination);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchCustomers();
  }, [page, search]);

  return (
    <div className="customers-page">
      <h1>Customers</h1>
      <p>Manage your registered customers.</p>

      <CustomerSearch
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
      />

      {loading && <p>Loading customers...</p>}

      {error && <p className="admin-error">{error}</p>}

{!loading && !error && (
  <>
    <p className="customer-total">
      Total customers:
      <strong>{pagination?.totalCustomers}</strong>
    </p>

  <CustomerTable
    customers={customers}
    onBlock={handleBlock}
    onUnblock={handleUnblock}
  />

  <CustomerPagination
    pagination={pagination}
    onPageChange={setPage}
  />
  </>
)}
    </div>
  );
}

export default Customers;

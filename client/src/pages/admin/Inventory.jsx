import { ask } from "../../utils/confirm";
import Modal from "../../components/Modal";
import { feedback } from "../../utils/notify";
import Form from "../../components/Form";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import Resource from "../../components/orders/Resource";
import { request } from "../../services/checkout";
import "../../styles/inventory.css";

const labels = { in_stock: "In stock", low: "Low stock", out: "Out of stock" };
const types = {
  add: "Stock added",
  remove: "Stock removed",
  correct: "Correction",
  allocation: "Order allocation",
  release: "Reservation released",
  cancellation: "Cancellation",
  restock: "Return restocked",
};
const path = "admin/inventory";

function Pages({ page, size, total, go }) {
  if (page === 1 && total <= size) return null;
  return (
    <div className="order-pair inventory-pages">
      <button disabled={page === 1} onClick={() => go(page - 1)}>
        Previous
      </button>
      Page {page} of {Math.max(1, Math.ceil(total / size))}
      <button disabled={page * size >= total} onClick={() => go(page + 1)}>
        Next
      </button>
    </div>
  );
}

function History({ row }) {
  const [page, go] = useState(1);
  return (
    <Resource
      path={
        path +
        "/" +
        row._id +
        "/history?page=" +
        page +
        (row.variant ? "&variant=" + row.variant : "")
      }
    >
      {(result) => (
        <>
          {!result.data.length && <p>No movements recorded for this item.</p>}
          {result.data.map((m) => (
            <article className="order-line" key={m._id}>
              <div className="order-pair">
                <strong>{types[m.type]}</strong>
                <span>
                  {m.before} → {m.after} ({m.change > 0 ? "+" : ""}
                  {m.change})
                </span>
              </div>
              <p>{m.reason}</p>
              <small>
                {new Date(m.createdAt).toLocaleString("en-IN")} ·{" "}
                {m.admin ? "Admin " + m.admin : "System"} {m.reference}
              </small>
            </article>
          ))}
          <Pages {...result} go={go} />
        </>
      )}
    </Resource>
  );
}

function StockDialog({ row, history, close, reload }) {
  const [key] = useState(() => crypto.randomUUID());
  const [type, setType] = useState("add");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const quantity = Number(value);
  const after =
    type === "correct"
      ? quantity
      : row.stock + (type === "add" ? quantity : -quantity);
  const valid =
    value !== "" &&
    Number.isSafeInteger(quantity) &&
    quantity >= 0 &&
    Number.isSafeInteger(after) &&
    after >= 0 &&
    after !== row.stock;

  async function submit(e) {
    e.preventDefault();
    if (!valid || !reason.trim() || busy) return;
    if (
      !(await ask(
        `Update ${row.name} from ${row.stock} to ${after} available units?`,
      ))
    )
      return;
    setBusy(true);
    setError("");
    try {
      await request(
        path + "/" + row._id,
        {
          type,
          quantity,
          version: row.version,
          variant: row.variant,
          key,
          reason: reason.trim(),
        },
        "PATCH",
      );
      reload("Stock updated for " + row.name + ".");
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <Modal
      className="orders-view inventory-dialog"
      label="Inventory"
      busy={busy}
      onClose={close}
    >
      <>
        <div className="order-pair">
          <h2 id="stock-title">
            {history ? "Inventory history" : "Adjust stock"}
          </h2>
        </div>
        <strong>{row.name}</strong>
        <p>{attributes(row)}</p>
        {history ? (
          <History row={row} />
        ) : (
          <Form onSubmit={submit}>
            <label>
              Adjustment
              <select
                disabled={busy}
                value={type}
                onChange={(e) => setType(e.target.value)}
              >
                <option value="add">Add stock</option>
                <option value="remove">Remove stock</option>
                <option value="correct">Set exact quantity</option>
              </select>
            </label>
            <label>
              Quantity
              <input
                type="number"
                placeholder="Enter units"
                step="1"
                required
                min={type === "correct" ? 0 : 1}
                disabled={busy}
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </label>
            <div className="order-pair order-card" aria-live="polite">
              <span>Current stock · {row.stock}</span>
              <strong>Result · {valid ? after : "—"}</strong>
            </div>
            {value && !valid && (
              <p role="alert">
                {after < 0
                  ? "Insufficient available stock."
                  : "Enter a whole number that changes stock."}
              </p>
            )}
            <label>
              Reason
              <textarea
                required
                maxLength={500}
                disabled={busy}
                placeholder="e.g. New stock received"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            {error && (
              <p role="alert">
                {error}{" "}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => reload("")}
                >
                  Refresh inventory
                </button>
              </p>
            )}
            <button
              className="order-primary"
              disabled={!valid || !reason.trim() || busy}
            >
              {busy ? "Saving…" : "Confirm adjustment"}
            </button>
          </Form>
        )}
      </>
    </Modal>
  );
}
function attributes(row) {
  return (
    row.attributes?.map((a) => a.name + " · " + a.value).join(" / ") ||
    "Simple product"
  );
}

function Listing({ result, params, change, reload }) {
  const [dialog, open] = useState(null);
  const { summary, lowStockLimit, categories, data } = result;
  const names = Object.fromEntries(categories.map((c) => [c._id, c.name]));
  function submit(e) {
    e.preventDefault();
    const next = new URLSearchParams();
    for (const [k, v] of new FormData(e.currentTarget)) if (v) next.set(k, v);
    change(next);
  }
  const filters = {
    category: { "": "All categories", ...names },
    type: { "": "All product types", simple: "Simple", variable: "Variable" },
    status: { "": "All stock levels", ...labels },
    sort: {
      "": "Name A–Z",
      reverse: "Name Z–A",
      low: "Stock ↑",
      high: "Stock ↓",
    },
  };
  return (
    <>
      <div className="inventory-totals">
        {Object.entries({
          products: "Products",
          units: "Available units",
          ...labels,
        }).map(([key, label]) => (
          <div key={key} className={"order-card inventory-" + key}>
            {label}
            <strong>{summary[key]}</strong>
          </div>
        ))}
      </div>
      <p>
        Across all non-deleted products. Stock levels count simple products and
        individual variants. Low stock means 1–{lowStockLimit} units.
      </p>
      {summary.low > 0 && (
        <button
          className="inventory-low"
          onClick={() => change({ status: "low" })}
        >
          Review low stock ({summary.low})
        </button>
      )}
      <Form
        className="order-flex order-filters"
        onSubmit={submit}
        key={params.toString()}
      >
        <input
          name="q"
          type="search"
          maxLength="100"
          aria-label="Product name"
          placeholder="Search by product name"
          defaultValue={params.get("q") || ""}
        />
        {Object.entries(filters).map(([name, options]) => (
          <select
            key={name}
            name={name}
            aria-label={name}
            defaultValue={params.get(name) || ""}
          >
            {Object.entries(options).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        ))}
        <button className="order-primary">Apply</button>
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.form.reset();
            change({});
          }}
        >
          Clear filters
        </button>
      </Form>
      {!data.length ? (
        <p className="order-card">No inventory items match these filters.</p>
      ) : (
        <table>
          <thead>
            <tr>
              {[
                "Product",
                "Type / variant",
                "Available",
                "Status",
                "Product updated",
                "Actions",
              ].map((label) => (
                <th key={label}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr key={row._id + (row.variant || "")}>
                <td>
                  <div className="inventory-product">
                    {row.image && <img alt="" src={row.image} />}
                    <div>
                      <strong>{row.name}</strong>
                      <p>{names[row.category]}</p>
                    </div>
                  </div>
                </td>
                <td>
                  {row.hasVariants && <small>Variable</small>}
                  <div>{attributes(row)}</div>
                </td>
                <td data-label="Available">{row.stock}</td>
                <td>
                  <span className={"order-badge inventory-" + row.status}>
                    {labels[row.status]}
                  </span>
                </td>
                <td data-label="Product updated">
                  {row.updatedAt
                    ? new Date(row.updatedAt).toLocaleDateString("en-IN")
                    : "—"}
                </td>
                <td>
                  <div className="order-flex">
                    <button onClick={() => open({ row })}>Adjust</button>
                    <button onClick={() => open({ row, history: true })}>
                      History
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Pages
        {...result}
        go={(page) => {
          const next = new URLSearchParams(params);
          next.set("page", page);
          change(next);
        }}
      />
      {dialog && (
        <StockDialog {...dialog} close={() => open(null)} reload={reload} />
      )}
    </>
  );
}

export default function Inventory() {
  const [params, change] = useSearchParams();
  const [version, setVersion] = useState(0);

  function reload(message) {
    if (message) feedback.success(message);
    setVersion((v) => v + 1);
  }
  return (
    <div className="orders-view inventory-view">
      <h1>Inventory</h1>

      <Resource key={version} path={path + "?" + params}>
        {(result) => <Listing {...{ result, params, change, reload }} />}
      </Resource>
    </div>
  );
}

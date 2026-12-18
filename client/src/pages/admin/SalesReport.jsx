import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import Chart from "chart.js/auto";
import { sessionFetch } from "../../services/sessionFetch";
import "../../styles/sales.css";

const url = "http://localhost:5000/api/admin/reports/sales";
const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});
const money = (n) => (n == null ? "—" : currency.format(n / 100));
const date = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  dateStyle: "medium",
  timeStyle: "short",
});
const metrics = {
  total: [
    "Total sales",
    "Net merchandise plus retained shipping. Includes outstanding COD.",
  ],
  orders: ["Eligible orders", "Orders first confirmed during this period."],
  quantity: [
    "Net units sold",
    "Confirmed units less cancellations and completed returns.",
  ],
  average: [
    "Average order value",
    "Confirmed merchandise after discounts, before reversals, divided by eligible orders.",
  ],
  gross: [
    "Gross merchandise",
    "Original unit prices multiplied by confirmed quantities.",
  ],
  discount: [
    "Product discounts",
    "Original merchandise less checkout item totals.",
  ],
  coupon: [
    "Coupon discounts",
    "Checkout coupon shares allocated to the selected lines.",
  ],
  net: [
    "Net merchandise",
    "Gross less both discounts, cancellations and completed returns.",
  ],
  cancel: [
    "Cancellations",
    "Net merchandise removed on cancellation, including reductions in unpaid balances.",
  ],
  returned: [
    "Return adjustments",
    "Net value of units on completed return requests.",
  ],
  shipping: [
    "Retained shipping",
    "Shipping charged less shipping reversed. Excluded for item filters.",
  ],
  cancelled: [
    "Orders with cancellations",
    "Distinct orders with partial or full cancellation events.",
  ],
  returns: ["Completed returns", "Return requests completed in this period."],
};
const counts = ["orders", "quantity", "cancelled", "returns"];
function Fields({ params, data, apply }) {
  const [range, setRange] = useState(params.get("range") || "30");
  function select(name, label, options) {
    const value = params.get(name);
    return (
      <label>
        {label}
        <select name={name} defaultValue={value || ""}>
          <option value="">All</option>
          {value && !options.some(([id]) => id === value) && (
            <option value={value}>{value}</option>
          )}
          {options.map(([id, text]) => (
            <option key={id} value={id}>
              {text}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const p = new URLSearchParams();
        for (const [k, v] of new FormData(e.currentTarget))
          if (v.trim()) p.set(k, v.trim());
        apply(p);
      }}
    >
      <div className="sr-flex">
        <label>
          Date range
          <select
            name="range"
            value={range}
            onChange={(e) => setRange(e.target.value)}
          >
            {Object.entries({
              30: "Last 30 days",
              7: "Last 7 days",
              today: "Today",
              yesterday: "Yesterday",
              month: "This month",
              lastMonth: "Last month",
              year: "This year",
              lastYear: "Last year",
              custom: "Custom range",
            }).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </label>
        {range === "custom" &&
          ["from", "to"].map((k) => (
            <label key={k}>
              {k === "from" ? "From" : "To"}
              <input
                type="date"
                name={k}
                defaultValue={params.get(k) || ""}
                required
              />
            </label>
          ))}
        <label>
          Compare with
          <select name="compare" defaultValue={params.get("compare") || "none"}>
            <option value="none">No comparison</option>
            <option value="previous">Previous period</option>
            <option value="year">Previous year</option>
          </select>
        </label>
        <label>
          Order ID
          <input
            type="search"
            name="search"
            placeholder="KIWO-…"
            defaultValue={params.get("search") || ""}
          />
        </label>
        <button className="sr-primary">Apply Filters</button>
        <button
          type="button"
          onClick={() => {
            apply({});
            setRange("30");
          }}
        >
          Reset Filters
        </button>
      </div>
      <details
        open={[
          "product",
          "category",
          "status",
          "method",
          "coupon",
          "code",
        ].some((k) => params.has(k))}
      >
        <summary>Advanced filters</summary>
        <div className="sr-flex">
          {select(
            "status",
            "Current status",
            [
              "confirmed",
              "shipped",
              "out_for_delivery",
              "delivered",
              "cancelled",
              "pending",
              "expired",
              "review",
            ].map((v) => [v, v.replaceAll("_", " ")]),
          )}
          {select(
            "method",
            "Payment method",
            ["COD", "ONLINE", "WALLET", "MIXED"].map((v) => [v, v]),
          )}
          {select(
            "product",
            "Product",
            data?.products.map((x) => [x.id, x.name]) || [],
          )}
          {select(
            "category",
            "Category",
            data?.categories.map((x) => [x.id, x.name]) || [],
          )}
          {select("coupon", "Coupon used", [
            ["yes", "Yes"],
            ["no", "No"],
          ])}
          <label>
            Coupon code
            <input name="code" defaultValue={params.get("code") || ""} />
          </label>
        </div>
      </details>
    </form>
  );
}
function ChartPanel({ title, rows, field, second, previous }) {
  const canvas = useRef(null);
  const list = field === "name";
  useEffect(() => {
    if (!rows.length) return;
    const format = (n) => (field === "orders" ? n : money(n));
    const datasets = [
      {
        label: second && !list ? "Cancelled" : title,
        data: rows.map((x) => x[list ? second || "net" : field]),
        backgroundColor: "#92d6bb",
        borderColor: "#92d6bb",
        pointRadius: 2,
      },
    ];
    if (second && !list)
      datasets.push({
        label: "Returned",
        data: rows.map((x) => x[second]),
        borderColor: "#e39898",
        backgroundColor: "#e39898",
        pointRadius: 2,
      });
    if (previous)
      datasets.push({
        label: "Comparison",
        data: previous.map((x) => x[field]),
        borderColor: "#b2b6e5",
        borderDash: [4, 4],
        pointRadius: 1,
      });
    const chart = new Chart(canvas.current, {
      type: list ? "bar" : "line",
      data: { labels: rows.map((x) => x.name || x.date), datasets },
      options: {
        maintainAspectRatio: false,
        animation: false,
        indexAxis: list ? "y" : "x",
        interaction: { intersect: false, mode: "index" },
        plugins: {
          legend: { display: datasets.length > 1, labels: { color: "#bbb" } },
          tooltip: {
            callbacks: {
              label: (c) =>
                (previous && c.datasetIndex === 1
                  ? previous[c.dataIndex].date
                  : c.dataset.label) +
                " · " +
                format(c.raw),
            },
          },
        },
        scales: {
          [list ? "x" : "y"]: {
            beginAtZero: true,
            grid: { color: "#29292c" },
            ticks: {
              color: "#aaa",
              precision: 0,
              maxTicksLimit: 5,
              callback: format,
            },
          },
          [list ? "y" : "x"]: {
            grid: { display: false },
            ticks: {
              color: "#bbb",
              maxRotation: 0,
              maxTicksLimit: 8,
              callback: function (v) {
                const s = this.getLabelForValue(v);
                return s.length > 17 ? s.slice(0, 15) + "…" : s;
              },
            },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [rows, title, field, second, list, previous]);
  return (
    <article>
      <h2>{title}</h2>
      <div className="sr-plot">
        {rows.length ? (
          <canvas ref={canvas} role="img" aria-label={title} />
        ) : (
          "No data"
        )}
      </div>
      <details>
        <summary>View values</summary>
        {rows.map((r) => (
          <div className="sr-line" key={r.id || r.date}>
            <span>{r.name || r.date}</span>
            <b>
              {field === "orders"
                ? r.orders
                : money(r[list ? second || "net" : field])}
              {second && !list && " / " + money(r[second])}
            </b>
          </div>
        ))}
      </details>
    </article>
  );
}
function Results({ data: d, params, apply }) {
  function change(values) {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(values)) p.set(k, v);
    apply(p);
  }
  const prev = d.comparison;
  const pages = Math.ceil(d.count / d.limit);
  return (
    <>
      <p>
        {d.period.from} — {d.period.to} · IST · Grouped by {d.interval}
        {prev &&
          " · Compared with " + prev.period.from + " — " + prev.period.to}
      </p>
      <p>
        Confirmed sales include outstanding COD.{" "}
        {d.scoped && "Shipping excluded for item filters. "}
        {d.fallback && "Missing category snapshots use the current catalog. "}
        {!!(d.unavailable || prev?.unavailable) &&
          "Some order history is unavailable and excluded."}
      </p>
      <div className="sr-cards">
        {Object.entries(metrics).map(([k, [name, help]]) => {
          const val = d.totals[k],
            old = prev?.totals[k];
          const delta =
            old && val != null
              ? ((val - old) / Math.abs(old)) * 100
              : old === 0 && val === 0
                ? 0
                : null;
          const format = (n) => (counts.includes(k) ? n : money(n));
          return (
            <article key={k}>
              <span
                tabIndex={0}
                className="sr-tip"
                aria-label={name + ". " + help}
              >
                {name} ⓘ<span role="tooltip">{help}</span>
              </span>
              <strong>{format(val)}</strong>
              {prev && (
                <small
                  style={{
                    color:
                      delta > 0 ? "#8adaaf" : delta < 0 ? "#ea9999" : "#bbb",
                  }}
                >
                  {delta == null
                    ? "—"
                    : (delta > 0 ? "+" : "") + delta.toFixed(1) + "%"}{" "}
                  · vs {format(old)}
                </small>
              )}
            </article>
          );
        })}
      </div>
      {!d.count ? (
        <article>
          No matching sales or adjustments. Try changing the filters.
        </article>
      ) : (
        <>
          <div className="sr-charts">
            <ChartPanel
              title="Sales over time"
              rows={d.trend}
              field="total"
              previous={prev?.trend}
            />
            <ChartPanel
              title="Order volume"
              rows={d.trend}
              field="orders"
              previous={prev?.trend}
            />
            <ChartPanel
              title="Sales by payment method"
              rows={d.methods}
              field="name"
              second="total"
            />
            <ChartPanel
              title="Cancellations and returns"
              rows={d.trend}
              field="cancel"
              second="returned"
            />
            <ChartPanel
              title="Categories · net sales"
              rows={d.categories.slice(0, 8)}
              field="name"
            />
            <ChartPanel
              title="Top products · net sales"
              rows={d.products.slice(0, 8)}
              field="name"
            />
          </div>
          <article>
            <h2>Transactions · {d.count}</h2>
            <div className="sr-scroll" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    {Object.entries({
                      reference: "Order ID",
                      date: "Date · IST",
                      type: "Event",
                      customer: "Customer",
                      quantity: "Qty",
                      gross: "Gross",
                      discount: "Product discount",
                      coupon: "Coupon",
                      cancel: "Cancellation",
                      returned: "Return",
                      shipping: "Shipping",
                      total: "Total",
                      method: "Method",
                      payment: "Payment",
                      status: "Status",
                    }).map(([k, t]) => (
                      <th key={k}>
                        {["date", "reference", "quantity", "total"].includes(
                          k,
                        ) ? (
                          <button
                            onClick={() =>
                              change({
                                sort: k,
                                direction:
                                  params.get("sort") === k &&
                                  params.get("direction") === "asc"
                                    ? "desc"
                                    : "asc",
                                page: 1,
                              })
                            }
                          >
                            {t}{" "}
                            {(params.get("sort") || "date") === k
                              ? params.get("direction") === "asc"
                                ? "↑"
                                : "↓"
                              : "↕"}
                          </button>
                        ) : (
                          t
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {d.rows.map((r, i) => (
                    <tr key={i}>
                      <td>
                        <Link to={"/admin/orders/" + r.id}>{r.reference}</Link>
                      </td>
                      <td>{date.format(new Date(r.date))}</td>
                      <td>{r.type}</td>
                      <td>{r.customer}</td>
                      <td>{r.quantity}</td>
                      {[
                        "gross",
                        "discount",
                        "coupon",
                        "cancel",
                        "returned",
                        "shipping",
                        "total",
                      ].map((k) => (
                        <td key={k}>{money(r[k])}</td>
                      ))}
                      <td>{r.method}</td>
                      <td>{r.payment}</td>
                      <td>{r.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="sr-flex">
              <button
                disabled={d.page <= 1}
                onClick={() => change({ page: Math.min(pages, d.page - 1) })}
              >
                Previous
              </button>
              <span>
                {d.page} / {pages}
              </span>
              <button
                disabled={d.page >= pages}
                onClick={() => change({ page: d.page + 1 })}
              >
                Next
              </button>
            </div>
          </article>
        </>
      )}
    </>
  );
}
async function request(query, format, signal) {
  const res = await sessionFetch(
    url + (format ? "/export/" + format : "") + "?" + query,
    { credentials: "include", signal },
  );
  if (!res.ok)
    throw new Error((await res.json()).message || "Report unavailable");
  return format ? res.blob() : res.json();
}
export default function SalesReport() {
  const [params, setParams] = useSearchParams(),
    query = params.toString();
  const [result, setResult] = useState({}),
    [retry, setRetry] = useState(0),
    [busy, setBusy] = useState("");
  const data = result.query === query ? result.data : null;
  useEffect(() => {
    const controller = new AbortController();
    request(query, null, controller.signal)
      .then((data) => setResult({ query, data }))
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ query, error });
      });
    return () => controller.abort();
  }, [query, retry]);
  async function download(format) {
    if (busy || !data) return;
    setBusy(format);
    const id = toast.loading("Preparing sales report…");
    try {
      const blob = await request(query, format);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download =
        "KIWO-MEN-Sales-Report-" +
        data.period.from +
        "-to-" +
        data.period.to +
        "." +
        (format === "pdf" ? "pdf" : "xlsx");
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      toast.success("Report download started");
    } catch (e) {
      toast.error(e.message);
    } finally {
      toast.dismiss(id);
      setBusy("");
    }
  }
  return (
    <section className="sales-report">
      <div className="sr-flex">
        <h1>Sales Report</h1>
        <button disabled={!!busy || !data} onClick={() => download("pdf")}>
          Download PDF
        </button>
        <button
          className="sr-primary"
          disabled={!!busy || !data}
          onClick={() => download("excel")}
        >
          Export Excel
        </button>
      </div>
      <Fields
        key={query + ":" + retry}
        params={params}
        data={data}
        apply={(p) => {
          setParams(p);
          if (!(p instanceof URLSearchParams)) setRetry((v) => v + 1);
        }}
      />
      {data ? (
        <Results data={data} params={params} apply={setParams} />
      ) : result.query === query && result.error ? (
        <article role="alert">
          {result.error.message}{" "}
          <button
            onClick={() => {
              setResult({});
              setRetry((v) => v + 1);
            }}
          >
            Retry
          </button>
        </article>
      ) : (
        <div role="status" className="sr-loading">
          Loading sales…
        </div>
      )}
    </section>
  );
}

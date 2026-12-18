import Form from "../../components/Form";
import { useState } from "react";
import useAccountTitle from "../../hooks/useAccountTitle";
import Resource from "../../components/orders/Resource";
import AdminIcon from "../../components/admin/AdminIcon";
import {
  Categories,
  Distribution,
  Trend,
} from "../../components/admin/DashboardCharts";
import {
  Metrics,
  QuickActions,
  Attention,
  Stock,
  Recent,
  Leaders,
} from "../../components/admin/DashboardPanels";
import "../../styles/dashboard.css";

function DateRange({ apply }) {
  const [range, setRange] = useState("30");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  return (
    <Form
      className="dash-controls"
      onSubmit={(e) => {
        e.preventDefault();
        apply(new URLSearchParams(new FormData(e.currentTarget)).toString());
      }}
    >
      <select
        aria-label="Date range"
        name="range"
        value={range}
        onChange={(e) => {
          setRange(e.target.value);
          if (e.target.value !== "custom") apply("range=" + e.target.value);
        }}
      >
        <option value="today">Today</option>
        <option value="7">Last 7 days</option>
        <option value="30">Last 30 days</option>
        <option value="90">Last 90 days</option>
        <option value="month">This month</option>
        <option value="custom">Custom range</option>
      </select>
      {range === "custom" && (
        <>
          <label>
            From{" "}
            <input
              type="date"
              name="from" max={new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata"}).format(new Date())}
              value={from}
              required
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            To{" "}
            <input
              type="date"
              name="to" max={new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata"}).format(new Date())}
              value={to}
              required
              min={from}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
        </>
      )}
      <button>
        <AdminIcon name="Refresh" />
        {range === "custom" ? "Apply / refresh" : "Refresh"}
      </button>
    </Form>
  );
}

export default function AdminDashboard() {
  useAccountTitle("Admin Dashboard");
  const [query, setQuery] = useState({ params: "range=30", version: 0 });
  return (
    <div className="dashboard">
      <div className="dash-heading">
        <div>
          <h1>Dashboard</h1>
          <p>Store overview · India Standard Time</p>
        </div>
        <DateRange
          apply={(params) =>
            setQuery((q) => ({ params, version: q.version + 1 }))
          }
        />
      </div>
      <QuickActions />
      <Resource
        key={query.version}
        path={"admin/dashboard?" + query.params}
        skeleton={
          <div role="status" className="dash-skeleton">
            Loading store overview…
          </div>
        }
      >
        {(data) => (
          <>
            <p className="dash-dates">
              {data.period.from} — {data.period.to} · IST
            </p>
            <Metrics metrics={data.metrics} />
            <div className="dash-grid">
              <Trend data={data} />
              <Distribution data={data} />
              <Recent rows={data.recent} />
              <Leaders rows={data.top} />
              <Categories rows={data.categories} />
              <Stock current={data.current} />
            </div>
            <Attention current={data.current} />
          </>
        )}
      </Resource>
    </div>
  );
}

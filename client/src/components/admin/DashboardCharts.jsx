import { useEffect, useRef } from "react";
import {
  Chart,
  CategoryScale,
  LinearScale,
  LineController,
  DoughnutController,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
} from "chart.js";
import { inr } from "../../services/checkout";
Chart.register(
  CategoryScale,
  LinearScale,
  LineController,
  DoughnutController,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
);
const palette = {
  pending: "#e6b76b",
  confirmed: "#a2bfff",
  shipped: "#9587dd",
  out_for_delivery: "#64c9cf",
  delivered: "#68cb9b",
  cancelled: "#ed8383",
  expired: "#85858d",
  review: "#deb0da",
};
function Plot({ labels, values, colors, title }) {
  const canvas = useRef();
  useEffect(() => {
    const line = !colors;
    const chart = new Chart(canvas.current, {
      type: line ? "line" : "doughnut",
      data: {
        labels,
        datasets: [
          {
            label: title,
            data: values,
            backgroundColor: colors || "#93e1bb",
            borderColor: line ? "#93e1bb" : "#151518",
            borderWidth: 2,
            pointRadius: labels.length < 12 ? 3 : 1,
            pointHoverRadius: 5,
            pointHitRadius: 12,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        cutout: line ? undefined : "76%",
        interaction: {
          mode: "nearest",
          intersect: false,
          axis: line ? "x" : "xy",
        },
        plugins: {
          tooltip: {
            backgroundColor: "#202023",
            borderColor: "#48484e",
            borderWidth: 1,
            cornerRadius: 4,
            padding: 12,
            titleColor: "#bcbcc6",
            bodyColor: "#fafafa",
            displayColors: !line,
            callbacks: {
              label: (c) => (line ? inr(c.raw / 100) : c.label + " · " + c.raw),
            },
          },
        },
        scales: line
          ? {
              x: {
                grid: { display: false },
                ticks: { color: "#aaaab3", maxTicksLimit: 5, maxRotation: 0 },
              },
              y: {
                beginAtZero: true,
                grid: { color: "#2a2a2e" },
                ticks: {
                  color: "#aaaab3",
                  maxTicksLimit: 5,
                  precision: 0,
                  callback: (v) =>
                    new Intl.NumberFormat("en-IN", {
                      style: "currency",
                      currency: "INR",
                      notation: "compact",
                    }).format(v / 100),
                },
              },
            }
          : {},
      },
    });
    return () => chart.destroy();
  }, [labels, values, colors, title]);
  return <canvas role="img" aria-label={title} ref={canvas} />;
}
export function Trend({ data }) {
  const { metrics, period, series } = data;
  const hourly = period.hours === 1;
  const format = new Intl.DateTimeFormat("en-IN", {
    timeZone: period.timezone,
    ...(hourly
      ? { hour: "2-digit", minute: "2-digit" }
      : {
          day: "numeric",
          month: "short",
          year: period.hours >= 720 ? "numeric" : undefined,
        }),
  });
  const labels = series.map((p) => format.format(new Date(p.at)));
  return (
    <section className="dash-panel">
      <h2>Order value</h2>
      <p>
        {hourly
          ? "Hourly"
          : period.hours === 24
            ? "Daily"
            : "Every " + period.hours / 24 + " days"}{" "}
        · IST · {metrics.included} qualifying orders
      </p>
      {!metrics.included ? (
        <p className="dash-empty">No qualifying orders for these dates.</p>
      ) : (
        <>
          <div className="dash-line">
            <Plot
              title="Adjusted order value in INR"
              labels={labels}
              values={series.map((s) => s.value)}
            />
          </div>
          <details>
            <summary>View chart values</summary>
            <div className="dash-data">
              {series.map((p, i) => (
                <div className="dash-row" key={p.at}>
                  <time dateTime={p.at}>{labels[i]}</time>
                  {inr(p.value / 100)}
                </div>
              ))}
            </div>
          </details>
        </>
      )}
    </section>
  );
}
export function Distribution({ data }) {
  const keys = Object.keys(palette).filter((k, i) => i < 6 || data.statuses[k]);
  const labels = keys.map((k) => k.replaceAll("_", " "));
  const values = keys.map((k) => data.statuses[k] || 0);
  return (
    <section className="dash-panel">
      <h2>Order status</h2>
      {data.metrics.orders ? (
        <div className="dash-split">
          <div className="dash-ring">
            <Plot
              title="Orders by status"
              labels={labels}
              values={values}
              colors={keys.map((k) => palette[k])}
            />
            <strong>{data.metrics.orders}</strong>
          </div>
          <ul>
            {keys.map((k, i) => (
              <li key={k}>
                <i style={{ backgroundColor: palette[k] }} />
                {labels[i]}
                <b>{values[i]}</b>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="dash-empty">No orders in this period.</p>
      )}
    </section>
  );
}
export function Categories({ rows }) {
  return (
    <section className="dash-panel">
      <h2>Category activity</h2>
      <p>
        Net units by current catalog category. Historical categories weren’t
        recorded.
      </p>
      {!rows.length ? (
        <p className="dash-empty">No units sold in this period.</p>
      ) : (
        <div className="dash-data">
          {rows.map((r) => (
            <div key={r.name}>
              <div className="dash-row">
                <span>{r.name}</span>
                <b>{r.units}</b>
              </div>
              <div className="dash-track">
                <div style={{ width: (100 * r.units) / rows[0].units + "%" }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

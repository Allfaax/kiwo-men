import Status from "./Status";
export default function Tracking({ history = [] }) {
  return (
    <ol className="order-timeline">
      {history.map((e, i) => (
        <li key={i}>
          <Status value={e.to} /> {new Date(e.at).toLocaleString("en-IN")}{" "}
          {e.note && <p>{e.note}</p>}
        </li>
      ))}
    </ol>
  );
}

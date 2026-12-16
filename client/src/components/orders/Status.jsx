export default function Status({ value }) {
  return (
    <span className={"order-badge order-" + value}>
      {value?.replaceAll("_", " ")}
    </span>
  );
}

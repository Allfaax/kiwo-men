import Form from "../../components/Form";
import { useSearchParams } from "react-router-dom";
import Resource from "./Resource";
export default function Records({
  title,
  heading: Heading = "h1",
  path,
  filters,
  children,
  search,
  labels,
  emptyMessage,
}) {
  const [params, change] = useSearchParams();
  function submit(e) {
    e.preventDefault();
    const p = new URLSearchParams();
    for (const [k, v] of new FormData(e.currentTarget)) if (v) p.set(k, v);
    change(p);
  }
  function go(page) {
    const p = new URLSearchParams(params);
    p.set("page", page);
    change(p);
  }
  return (
    <div className="orders-view">
      <Heading>{title}</Heading>
      <Form
        className="order-flex order-filters"
        onSubmit={submit}
        key={params.toString()}
      >
        {search && (
          <input
            type="search"
            placeholder={search}
            aria-label={search}
            name="q"
            maxLength={100}
            defaultValue={params.get("q") || ""}
          />
        )}
        {Object.entries(filters).map(([name, options]) =>
          options ? (
            <select
              name={name}
              key={name}
              aria-label={name}
              defaultValue={params.get(name) || ""}
            >
              <option value="">
                {name === "sort" ? "Newest first" : "All · " + name}
              </option>
              {options.map((v) => (
                <option value={v} key={v}>
                  {labels?.[v] ?? v.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          ) : (
            <label key={name}>
              {name}{" "}
              <input
                type="date"
                name={name}
                defaultValue={params.get(name) || ""}
              />
            </label>
          ),
        )}
        <button className="order-primary">Apply</button>
        <button type="button" onClick={() => change({})}>
          Reset
        </button>
      </Form>
      <Resource path={path + "?" + params}>
        {({ data, page, total, size }) => (
          <>
            {data.length ? (
              children(data)
            ) : (
              <p className="order-card">
                {emptyMessage || "No matching records yet."}
              </p>
            )}
            {total > size || page > 1 ? (
              <div className="order-flex">
                <button disabled={page === 1} onClick={() => go(page - 1)}>
                  Previous
                </button>{" "}
                Page {page} of {Math.max(1, Math.ceil(total / size))}
                <button
                  disabled={page * size >= total}
                  onClick={() => go(page + 1)}
                >
                  Next
                </button>
              </div>
            ) : null}
          </>
        )}
      </Resource>
    </div>
  );
}

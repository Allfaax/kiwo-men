import { Link } from "react-router-dom";

import { information } from "./storeInformation";
export default function Information({ page }) {
  const [title, ...sections] = information[page];
  return (
    <article className="store-info">
      <small>KIWO / MEN</small>
      <h1>{title}</h1>
      {sections.map(([heading, body]) => (
        <section key={heading}>
          <h2>{heading}</h2>
          <p>{body}</p>
        </section>
      ))}
      <Link to="/account/orders" className="info-action">
        My orders
      </Link>
      <Link to="/products" className="info-action secondary">
        Explore collection
      </Link>
    </article>
  );
}

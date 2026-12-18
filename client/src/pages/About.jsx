import { Link } from "react-router-dom";
import image from "../assets/home-hero.png";
export default function About() {
  return (
    <article className="store-info about-store">
      <img src={image} alt="KIWO MEN collection" />
      <div>
        <small>About KIWO / MEN</small>
        <h1>In the details</h1>
        <p className="info-intro">
          A ring against a dark sleeve. A chain at an open collar. The smallest
          part of an outfit can say the most.
        </p>
        <p>
          KIWO MEN is a collection of men’s jewellery built around shape,
          proportion and personal style. We like a strong silhouette and enough
          space around it to let the piece stand on its own.
        </p>
        <h2>Finding your balance</h2>
        <p>
          Start with a piece that fits the way you dress. Wear it alone for a
          cleaner line, or layer contrasting widths and textures to make the
          look your own.
        </p>
        <Link className="info-action" to="/products">
          Explore Collection
        </Link>
      </div>
    </article>
  );
}

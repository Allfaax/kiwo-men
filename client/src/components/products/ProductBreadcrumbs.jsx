
import { Link } from "react-router-dom";

function ProductBreadcrumbs({
  category,
  productName,
}) {

  return (

    <nav
      className="details-breadcrumbs"
      aria-label="Breadcrumb"
    >

      <ol>

        <li>
          <Link to="/">
            HOME
          </Link>
        </li>


        <li
          className="details-breadcrumb-separator"
          aria-hidden="true"
        >
          /
        </li>


        <li>
          <Link to="/products">
            SHOP
          </Link>
        </li>


        {category?._id && (

          <>

            <li
              className="details-breadcrumb-separator"
              aria-hidden="true"
            >
              /
            </li>

            <li>

              <Link
                to={`/products?category=${encodeURIComponent(
                  category._id
                )}`}
              >

                {category.name}

              </Link>

            </li>

          </>

        )}


        <li
          className="details-breadcrumb-separator"
          aria-hidden="true"
        >
          /
        </li>


        <li
          className="details-breadcrumb-current"
          aria-current="page"
        >

          {productName}

        </li>

      </ol>

    </nav>

  );

}

export default ProductBreadcrumbs;

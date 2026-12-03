
import { Link } from "react-router-dom";


// ------------------------------------
// Format Price
// ------------------------------------

function formatPrice(price) {

  if (!Number.isFinite(price)) {
    return "—";
  }

  return price.toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

}


// ------------------------------------
// Related Products
// ------------------------------------

function RelatedProducts({ products = [] }) {

  if (products.length === 0) {
    return null;
  }


  return (

    <section className="details-related-products">


      {/* Section Heading */}

      <div className="details-related-heading">

        <div>

          <span className="details-section-eyebrow">

            COMPLETE YOUR COLLECTION

          </span>

          <h2>You May Also Like</h2>

          <p>
            Explore more pieces from the collection.
          </p>

        </div>


        <Link
          to="/products"
          className="details-view-all"
        >

          VIEW ALL PRODUCTS

          <span aria-hidden="true">→</span>

        </Link>

      </div>


      {/* Product Grid */}

      <div className="details-related-grid">

        {products.slice(0, 4).map((product) => {

          const image =
            product.images?.[0]?.url;


          const outOfStock =
            product.availability === "out_of_stock";


          const hasValidPrice =

            Number.isFinite(product.displayPrice) &&

            product.displayPrice >= 0;


          const unavailable =
            outOfStock || !hasValidPrice;


          const discountPercentage =
            product.discountPercentage ?? 0;


          const hasDiscount =

            !unavailable &&

            Number.isFinite(discountPercentage) &&

            discountPercentage > 0 &&

            discountPercentage <= 100 &&

            Number.isFinite(product.originalPrice) &&

            product.originalPrice > product.displayPrice;


          return (

            <article
              className="details-related-card"
              key={product._id}
            >

              <Link
                to={`/products/${product._id}`}
                className="details-related-link"
              >


                {/* Product Image */}

                <div className="details-related-image">

                  {image ? (

                    <img
                      src={image}
                      alt={product.name}
                      loading="lazy"
                      draggable={false}
                    />

                  ) : (

                    <div className="details-related-no-image">

                      IMAGE UNAVAILABLE

                    </div>

                  )}


                  {/* Stock Badge */}

                  {outOfStock && (

                    <span className="details-related-stock">

                      OUT OF STOCK

                    </span>

                  )}


                  {/* Discount Badge */}

                  {hasDiscount && (

                    <span className="details-related-discount">

                      {discountPercentage}% OFF

                    </span>

                  )}

                </div>


                {/* Product Information */}

                <div className="details-related-info">

                  <span className="details-related-category">

                    {product.category?.name}

                  </span>


                  <h3>{product.name}</h3>


                  {/* Product Pricing */}

                  {unavailable ? (

                    <p className="details-related-unavailable">

                      Currently unavailable

                    </p>

                  ) : (

                    <div className="details-related-pricing">

                      {product.hasVariants && (

                        <span className="details-related-from">

                          From

                        </span>

                      )}


                      <span className="details-related-price">

                        ₹{formatPrice(product.displayPrice)}

                      </span>


                      {hasDiscount && (

                        <del className="details-related-original-price">

                          ₹{formatPrice(product.originalPrice)}

                        </del>

                      )}

                    </div>

                  )}

                </div>

              </Link>

            </article>

          );

        })}

      </div>

    </section>

  );

}

export default RelatedProducts;

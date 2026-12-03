
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import heroImage from "../assets/home-hero.png";
import { getHomeProducts } from "../services/storefront.services";

import "../styles/home.css";

function Home() {

  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productError, setProductError] = useState("");
  const [retry, setRetry] = useState(0);


  // ------------------------------------
  // Fetch Latest Products
  // ------------------------------------

  useEffect(() => {

    let active = true;

    const fetchProducts = async () => {

      try {

        setLoadingProducts(true);
        setProductError("");

        const result = await getHomeProducts({
          limit: 4,
        });

        if (active) {

          setProducts(
            result?.data?.products || []
          );

        }

      } catch (error) {

        if (active) {

          setProductError(
            error.message || "Unable to load products"
          );

        }

      } finally {

        if (active) {

          setLoadingProducts(false);

        }

      }

    };

    fetchProducts();

    return () => {
      active = false;
    };

  }, [retry]);


  // ------------------------------------
  // Format Price
  // ------------------------------------

  const formatPrice = (price) => {

    return price.toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    });

  };


  // ------------------------------------
  // Render Homepage
  // ------------------------------------

  return (

    <div className="home-page">


      {/* =====================================
          HERO SECTION
      ===================================== */}

      <section className="home-hero">

        <img
          src={heroImage}
          alt="KIWO MEN jewellery campaign"
          className="home-hero-image"
        />

        <div className="home-hero-overlay"></div>

        <div className="home-hero-content">

          <p className="home-hero-eyebrow">

            KIWO / MEN — BEYOND THE ORDINARY

          </p>

          <h1>
            DETAILS
            <br />
            DEFINE
            <br />
            <span>YOU.</span>
          </h1>

          <p className="home-hero-description">

            Distinctive pieces. Considered design.
            Jewellery that speaks without saying a word.

          </p>

          <Link
            to="/products"
            className="home-hero-button"
          >

            EXPLORE THE COLLECTION

            <span>↗</span>

          </Link>

        </div>


        <div className="home-hero-footer">

          <span>

            MEN'S JEWELLERY / EVERYDAY OBJECTS

          </span>

          <span className="home-scroll-indicator">

            SCROLL TO DISCOVER

            <span>↓</span>

          </span>

        </div>

      </section>



      {/* =====================================
          LATEST PRODUCTS SECTION
      ===================================== */}

      <section
        className="home-products"
        id="collection"
      >

        <div className="home-products-heading">

          <div>

            <p className="home-section-eyebrow">

              DISCOVER KIWO / MEN

            </p>

            <h2>

              LATEST <span>PIECES</span>

            </h2>

          </div>


          <p className="home-products-description">

            Discover distinctive pieces designed
            to become part of your everyday identity.

          </p>

        </div>


        {/* Loading */}

        {loadingProducts && (

          <div className="home-product-grid">

            {[1, 2, 3, 4].map((item) => (

              <div
                className="home-product-skeleton"
                key={item}
              />

            ))}

          </div>

        )}


        {/* Error */}

        {!loadingProducts && productError && (

          <div className="home-product-message">

            <p>{productError}</p>

            <button
              type="button"
              onClick={() =>
                setRetry((prev) => prev + 1)
              }
            >

              TRY AGAIN

            </button>

          </div>

        )}


        {/* Empty State */}

        {!loadingProducts &&
          !productError &&
          products.length === 0 && (

            <div className="home-product-message">

              <p>New pieces are coming soon.</p>

            </div>

          )}



        {/* =====================================
            PRODUCT CARDS
        ===================================== */}

        {!loadingProducts &&
          !productError &&
          products.length > 0 && (

            <div className="home-product-grid">

              {products.map((product) => {


                // Product Image

                const image =
                  product.images?.[0]?.url;


                // Product Availability

                const outOfStock =
                  product.availability === "out_of_stock";


                // Validate Selling Price

                const hasPrice =

                  Number.isFinite(product.displayPrice) &&

                  product.displayPrice >= 0;


                const unavailable =
                  outOfStock || !hasPrice;


                // Product Discount

                const discount =
                  product.discountPercentage ?? 0;


                const hasDiscount =

                  !unavailable &&

                  Number.isFinite(discount) &&

                  discount > 0 &&

                  discount <= 100 &&

                  Number.isFinite(product.originalPrice) &&

                  product.originalPrice > product.displayPrice;


                return (

                  <article
                    className="home-product-card"
                    key={product._id}
                  >


                    {/* Product Details Navigation */}

                    <Link
                      to={`/products/${product._id}`}
                      className="home-product-link"
                    >


                      {/* Product Image */}

                      <div className="home-product-image">

                        {image ? (

                          <img
                            src={image}
                            alt={product.name}
                            loading="lazy"
                          />

                        ) : (

                          <div className="home-product-no-image">

                            IMAGE UNAVAILABLE

                          </div>

                        )}


                        {/* Stock Badge */}

                        {outOfStock && (

                          <span className="home-product-stock">

                            OUT OF STOCK

                          </span>

                        )}


                        {/* Discount Badge */}

                        {hasDiscount && (

                          <span className="home-product-discount">

                            {discount}% OFF

                          </span>

                        )}

                      </div>



                      {/* Product Information */}

                      <div className="home-product-info">


                        {/* Category */}

                        <span className="home-product-category">

                          {product.category?.name}

                        </span>


                        {/* Product Name */}

                        <h3>{product.name}</h3>


                        {/* Product Pricing */}

                        {unavailable ? (

                          <p className="home-product-unavailable">

                            Currently unavailable

                          </p>

                        ) : (

                          <div className="home-product-pricing">


                            {/* Variable Product Price Label */}

                            {product.hasVariants && (

                              <span className="home-product-from">

                                From

                              </span>

                            )}


                            {/* Selling Price */}

                            <span className="home-product-price">

                              ₹{formatPrice(product.displayPrice)}

                            </span>


                            {/* Original Price */}

                            {hasDiscount && (

                              <del className="home-product-original-price">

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

          )}



        {/* Explore All Products */}

        <div className="home-products-footer">

          <Link
            to="/products"
            className="home-explore-button"
          >

            EXPLORE ALL PRODUCTS

            <span>↗</span>

          </Link>

        </div>

      </section>

    </div>

  );

}

export default Home;

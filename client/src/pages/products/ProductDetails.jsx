
import { useEffect, useState } from "react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  getStorefrontProductById,
} from "../../services/storefront.services";

import ProductImageGallery from "../../components/products/ProductImageGallery";
import ProductInformation from "../../components/products/ProductInformation";
import ProductBreadcrumbs from "../../components/products/ProductBreadcrumbs";
import ProductHighlights from "../../components/products/ProductHighlights";
import RelatedProducts from "../../components/products/RelatedProducts";

import "../../styles/product-details.css";


// ------------------------------------
// Product Details Page
// ------------------------------------

function ProductDetails() {

  const { productId } = useParams();


  // ------------------------------------
  // State
  // ------------------------------------

  const [product, setProduct] = useState(null);

  const [relatedProducts, setRelatedProducts] =
    useState([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [errorStatus, setErrorStatus] =
    useState(null);

  const [retry, setRetry] = useState(0);


  // ------------------------------------
  // Fetch Product Details
  // ------------------------------------

  useEffect(() => {

    const controller = new AbortController();

    let active = true;


    const fetchProductDetails = async () => {

      try {

        setLoading(true);

        setError("");

        setErrorStatus(null);

        setProduct(null);

        setRelatedProducts([]);


        const result = await getStorefrontProductById(
          productId,
          {
            signal: controller.signal,
          }
        );


        if (!active) return;


        const fetchedProduct =
          result?.data?.product;


        if (!fetchedProduct) {

          const error = new Error(
            "Product not found or unavailable"
          );

          error.statusCode = 404;

          throw error;

        }


        setProduct(fetchedProduct);

        setRelatedProducts(
          result?.data?.relatedProducts || []
        );

      } catch (error) {

        if (
          !active ||
          error.name === "AbortError"
        ) {
          return;
        }

        setError(
          error.message ||
          "Unable to load product details"
        );

        setErrorStatus(
          error.statusCode ?? null
        );

      } finally {

        if (active) {
          setLoading(false);
        }

      }

    };


    fetchProductDetails();


    return () => {

      active = false;

      controller.abort();

    };

  }, [productId, retry]);


  // ------------------------------------
  // Scroll to Top on Product Change
  // ------------------------------------

  useEffect(() => {

    window.scrollTo({
      top: 0,
      behavior: "instant",
    });

  }, [productId]);


  // ------------------------------------
  // Update Browser Title
  // ------------------------------------

  useEffect(() => {

    const previousTitle = document.title;

    if (product) {

      document.title =
        `${product.name} | KIWO MEN`;

    }

    return () => {

      document.title = previousTitle;

    };

  }, [product]);


  // ------------------------------------
  // Loading State
  // ------------------------------------

  if (loading) {

    return (

      <main
        className="product-details-page"
        aria-busy="true"
      >

        <div className="product-details-loading">

          <div className="product-details-skeleton-gallery" />

          <div className="product-details-skeleton-info">

            <div className="product-details-skeleton-line short" />

            <div className="product-details-skeleton-line title" />

            <div className="product-details-skeleton-line medium" />

            <div className="product-details-skeleton-line full" />

            <div className="product-details-skeleton-line full" />

            <div className="product-details-skeleton-line medium" />

            <div className="product-details-skeleton-button" />

          </div>

        </div>

      </main>

    );

  }


  // ------------------------------------
  // Invalid or Unavailable Product
  // ------------------------------------

  if (
    errorStatus === 400 ||
    errorStatus === 404
  ) {

    return (

      <main className="product-details-page">

        <div className="product-details-message">

          <span className="product-details-message-label">
            KIWO MEN
          </span>

          <h1>Product Unavailable</h1>

          <p>
            This product may have been removed or is
            no longer available in our collection.
          </p>

          <Link
            to="/products"
            replace
            className="product-details-return-link"
          >
            EXPLORE COLLECTION
          </Link>

        </div>

      </main>

    );

  }


  // ------------------------------------
  // Network or Server Error
  // ------------------------------------

  if (error || !product) {

    return (

      <main className="product-details-page">

        <div
          className="product-details-message"
          role="alert"
        >

          <span className="product-details-message-label">
            KIWO MEN
          </span>

          <h1>Unable to Load Product</h1>

          <p>
            {error ||
              "Something went wrong. Please try again."}
          </p>

          <div className="product-details-error-actions">

            <button
              type="button"
              onClick={() =>
                setRetry((previous) => previous + 1)
              }
            >
              TRY AGAIN
            </button>

            <Link
              to="/products"
              className="product-details-return-link"
            >
              BACK TO PRODUCTS
            </Link>

          </div>

        </div>

      </main>

    );

  }


  // ------------------------------------
  // Product Details
  // ------------------------------------

  return (

    <main className="product-details-page">

      <div className="product-details-container">

        {/* Breadcrumb Navigation */}

        <ProductBreadcrumbs
          category={product.category}
          productName={product.name}
        />


        {/* Main Product Section */}

        <section className="product-details-main">

          {/* Product Images */}

          <ProductImageGallery
            key={product._id}
            images={product.images || []}
            productName={product.name}
            availability={product.availability}
            discountPercentage={
              product.discountPercentage ?? 0
            }
          />


          {/* Product Information */}

          <ProductInformation
            key={product._id}
            product={product}
          />

        </section>


        {/* Product Highlights */}

        {product.highlights?.length > 0 && (

          <ProductHighlights
            highlights={product.highlights}
          />

        )}


        {/* Related Products */}

        {relatedProducts.length > 0 && (

          <RelatedProducts
            products={relatedProducts}
          />

        )}

      </div>

    </main>

  );

}


export default ProductDetails;

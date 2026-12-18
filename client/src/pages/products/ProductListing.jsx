import Form from "../../components/Form";

import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { getPublicCategories } from "../../services/category.services";
import { getStorefrontProducts } from "../../services/storefront.services";

import "../../styles/product-listing.css";
import WishlistButton from "../../components/wishlist/WishlistButton";

function ProductListing() {

  const [searchParams, setSearchParams] = useSearchParams();


  // ------------------------------------
  // URL PARAMETERS
  // ------------------------------------

  const page = Math.max(
    1,
    Number(searchParams.get("page")) || 1
  );

  const category = searchParams.get("category") || "";
  const search = searchParams.get("search") || "";
  const minPrice = searchParams.get("minPrice") || "";
  const maxPrice = searchParams.get("maxPrice") || "";
  const sortBy = searchParams.get("sortBy") || "";
  const sortOrder = searchParams.get("sortOrder") || "asc";


  // ------------------------------------
  // STATE
  // ------------------------------------

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);

  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 0,
    totalProducts: 0,
    limit: 12,
  });

  const [searchInput, setSearchInput] = useState(search);
  const [minPriceInput, setMinPriceInput] = useState(minPrice);
  const [maxPriceInput, setMaxPriceInput] = useState(maxPrice);

  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(true);

  const [categoryError, setCategoryError] = useState("");
  const [productError, setProductError] = useState("");
  const [priceError, setPriceError] = useState("");

  const [showCategoryMenu, setShowCategoryMenu] = useState(false);
  const [showFilterMenu, setShowFilterMenu] = useState(false);

  const [retry, setRetry] = useState(0);

  const categoryMenuRef = useRef(null);
  const filterMenuRef = useRef(null);


  // ------------------------------------
  // CATEGORY DISPLAY
  // ------------------------------------

  const visibleCategories = categories.slice(0, 2);

  const moreCategories = categories.slice(2);

  const selectedCategory = categories.find(
    (item) => item._id === category
  );

  const selectedMoreCategory = moreCategories.find(
    (item) => item._id === category
  );


  // ------------------------------------
  // CLOSE DROPDOWNS ON OUTSIDE CLICK
  // ------------------------------------

  useEffect(() => {

    const handleOutsideClick = (event) => {

      if (
        categoryMenuRef.current &&
        !categoryMenuRef.current.contains(event.target)
      ) {
        setShowCategoryMenu(false);
      }

      if (
        filterMenuRef.current &&
        !filterMenuRef.current.contains(event.target)
      ) {
        setShowFilterMenu(false);
      }

    };


    const handleEscape = (event) => {

      if (event.key === "Escape") {
        setShowCategoryMenu(false);
        setShowFilterMenu(false);
      }

    };


    document.addEventListener(
      "mousedown",
      handleOutsideClick
    );

    document.addEventListener(
      "keydown",
      handleEscape
    );


    return () => {

      document.removeEventListener(
        "mousedown",
        handleOutsideClick
      );

      document.removeEventListener(
        "keydown",
        handleEscape
      );

    };

  }, []);


  // ------------------------------------
  // UPDATE URL PARAMETERS
  // ------------------------------------

  const updateParams = (updates) => {

    const nextParams = new URLSearchParams(searchParams);

    Object.entries(updates).forEach(([key, value]) => {

      if (
        value === undefined ||
        value === null ||
        value === ""
      ) {

        nextParams.delete(key);

      } else {

        nextParams.set(key, String(value));

      }

    });

    nextParams.set("page", "1");

    setSearchParams(nextParams);

  };


  // ------------------------------------
  // SYNC INPUTS WITH URL
  // ------------------------------------

  const filterKey=JSON.stringify([search,minPrice,maxPrice]);
  const [lastFilters,setLastFilters]=useState(filterKey);
  if(filterKey!==lastFilters){
   setLastFilters(filterKey);setSearchInput(search);setMinPriceInput(minPrice);setMaxPriceInput(maxPrice);setPriceError("");
  }


  // ------------------------------------
  // FETCH CATEGORIES
  // ------------------------------------

  useEffect(() => {

    let active = true;


    const fetchCategories = async () => {

      try {

        setLoadingCategories(true);

        setCategoryError("");

        const result = await getPublicCategories({
          page: 1,
          limit: 50,
        });


        if (active) {

          setCategories(
            result?.data?.categories || []
          );

        }

      } catch (error) {

        if (active) {
          setCategoryError(error.message);
        }

      } finally {

        if (active) {
          setLoadingCategories(false);
        }

      }

    };


    fetchCategories();


    return () => {
      active = false;
    };

  }, []);


  // ------------------------------------
  // FETCH PRODUCTS
  // ------------------------------------

  useEffect(() => {

    let active = true;


    const fetchProducts = async () => {

      try {

        setLoadingProducts(true);

        setProductError("");


        const result = await getStorefrontProducts({
          page,
          limit: 12,
          search,
          category,
          minPrice,
          maxPrice,
          sortBy,
          sortOrder,
        });


        if (active) {

          setProducts(
            result?.data?.products || []
          );

          setPagination(
            result?.data?.pagination || {
              currentPage: page,
              totalPages: 0,
              totalProducts: 0,
              limit: 12,
            }
          );

        }

      } catch (error) {

        if (active) {

          setProducts([]);

          setProductError(error.message);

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

  }, [
    page,
    search,
    category,
    minPrice,
    maxPrice,
    sortBy,
    sortOrder,
    retry,
  ]);


  // ------------------------------------
  // CATEGORY SELECTION
  // ------------------------------------

  const handleCategorySelect = (categoryId) => {

    updateParams({
      category: categoryId,
    });

    setShowCategoryMenu(false);

  };


  // ------------------------------------
  // SEARCH
  // ------------------------------------

  const handleSearch = (event) => {

    event.preventDefault();

    updateParams({
      search: searchInput.trim(),
    });

  };


  const clearSearch = () => {

    setSearchInput("");

    updateParams({
      search: "",
    });

  };


  // ------------------------------------
  // PRICE FILTER
  // ------------------------------------

  const handlePriceFilter = (event) => {

    event.preventDefault();

    setPriceError("");


    const minimum = minPriceInput.trim();

    const maximum = maxPriceInput.trim();


    if (
      minimum !== "" &&
      maximum !== "" &&
      Number(minimum) > Number(maximum)
    ) {

      setPriceError(
        "Minimum price cannot exceed maximum price."
      );

      return;

    }


    if (
      (
        minimum !== "" &&
        (
          !Number.isFinite(Number(minimum)) ||
          Number(minimum) < 0
        )
      ) ||
      (
        maximum !== "" &&
        (
          !Number.isFinite(Number(maximum)) ||
          Number(maximum) < 0
        )
      )
    ) {

      setPriceError(
        "Enter valid non-negative prices."
      );

      return;

    }


    updateParams({
      minPrice: minimum,
      maxPrice: maximum,
    });

    setShowFilterMenu(false);

  };


  // ------------------------------------
  // CLEAR FILTERS
  // ------------------------------------

  const clearFilters = () => {

    setSearchInput("");

    setMinPriceInput("");

    setMaxPriceInput("");

    setPriceError("");

    setSearchParams({});

    setShowFilterMenu(false);

  };


  const hasPriceFilter = Boolean(
    minPrice || maxPrice
  );


  const hasActiveFilters = Boolean(
    search ||
    category ||
    minPrice ||
    maxPrice ||
    sortBy
  );


  // ------------------------------------
  // SORTING
  // ------------------------------------

  const handleSort = (value) => {

    if (value === "newest") {

      updateParams({
        sortBy: "",
        sortOrder: "",
      });

      return;

    }


    const [
      nextSortBy,
      nextSortOrder,
    ] = value.split(":");


    updateParams({
      sortBy: nextSortBy,
      sortOrder: nextSortOrder,
    });

  };


  const currentSort = sortBy

    ? `${sortBy}:${sortOrder}`

    : "newest";


  // ------------------------------------
  // PAGINATION
  // ------------------------------------

  const goToPage = (nextPage) => {

    const nextParams = new URLSearchParams(
      searchParams
    );

    nextParams.set(
      "page",
      String(nextPage)
    );

    setSearchParams(nextParams);

  };


  // ------------------------------------
  // FORMAT PRICE
  // ------------------------------------

  const formatPrice = (price) => {

    return price.toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    });

  };


  // ------------------------------------
  // RENDER
  // ------------------------------------

  return (

    <div className="product-listing-page">


      {/* =====================================
          UNIFIED SHOPPING TOOLBAR
      ===================================== */}

      <section className="product-controls-row">


        {/* Category Controls */}

        <div className="product-category-controls">

          <button
            type="button"
            className={`product-category-button product-all-button ${
              !category ? "active" : ""
            }`}
            onClick={() => handleCategorySelect("")}
          >

            ALL

          </button>


          {!loadingCategories &&
            visibleCategories.map((item) => (

              <button
                type="button"
                key={item._id}
                className={`product-category-button ${
                  category === item._id ? "active" : ""
                }`}
                onClick={() =>
                  handleCategorySelect(item._id)
                }
                title={item.name}
              >

                {item.thumbnail ? (

                  <img
                    src={item.thumbnail}
                    alt=""
                    className="product-category-thumbnail"
                  />

                ) : (

                  <span className="product-category-thumbnail-fallback">

                    {item.name.charAt(0)}

                  </span>

                )}

                <span>{item.name}</span>

              </button>

            ))}


          {/* More Categories Dropdown */}

          {!loadingCategories &&
            moreCategories.length > 0 && (

              <div
                className="product-dropdown-wrapper"
                ref={categoryMenuRef}
              >

                <button
                  type="button"
                  className={`product-toolbar-button product-more-button ${
                    selectedMoreCategory ? "active" : ""
                  }`}
                  aria-expanded={showCategoryMenu}
                  onClick={() => {

                    setShowFilterMenu(false);

                    setShowCategoryMenu(
                      (previous) => !previous
                    );

                  }}
                >

                  {selectedMoreCategory
                    ? selectedMoreCategory.name
                    : "MORE"}


                  <span className="product-chevron">

                    {showCategoryMenu ? "⌃" : "⌄"}

                  </span>

                </button>


                {showCategoryMenu && (

                  <div className="product-dropdown-menu product-category-dropdown">

                    <p className="product-dropdown-heading">

                      ALL CATEGORIES

                    </p>


                    {moreCategories.map((item) => (

                      <button
                        type="button"
                        key={item._id}
                        className={`product-dropdown-item ${
                          category === item._id
                            ? "active"
                            : ""
                        }`}
                        onClick={() =>
                          handleCategorySelect(item._id)
                        }
                      >

                        {item.thumbnail ? (

                          <img
                            src={item.thumbnail}
                            alt=""
                          />

                        ) : (

                          <span className="product-category-thumbnail-fallback">

                            {item.name.charAt(0)}

                          </span>

                        )}


                        <span>{item.name}</span>


                        {category === item._id && (

                          <span className="product-dropdown-check">

                            ✓

                          </span>

                        )}

                      </button>

                    ))}

                  </div>

                )}

              </div>

            )}

        </div>


        {/* =====================================
            SEARCH, FILTER AND SORT
        ===================================== */}

        <div className="product-toolbar-actions">


          {/* Search */}

          <Form
            className="product-search-box"
            onSubmit={handleSearch}
          >

            <span className="product-search-icon">

              ⌕

            </span>


            <input
              type="search"
              placeholder="Search products..."
              aria-label="Search products"
              value={searchInput}
              onChange={(event) =>
                setSearchInput(event.target.value)
              }
            />


            {searchInput && (

              <button
                type="button"
                className="product-search-clear"
                onClick={clearSearch}
                aria-label="Clear search"
              >

                ×

              </button>

            )}


            <button
              type="submit"
              className="product-search-submit"
            >

              SEARCH

            </button>

          </Form>


          {/* Price Filter Dropdown */}

          <div
            className="product-dropdown-wrapper"
            ref={filterMenuRef}
          >

            <button
              type="button"
              className={`product-toolbar-button ${
                hasPriceFilter || showFilterMenu
                  ? "active"
                  : ""
              }`}
              aria-expanded={showFilterMenu}
              onClick={() => {

                setShowCategoryMenu(false);

                setShowFilterMenu(
                  (previous) => !previous
                );

              }}
            >

              <span className="product-filter-icon">

                ☷

              </span>

              FILTER


              {hasPriceFilter && (

                <span className="product-filter-indicator" />

              )}


              <span className="product-chevron">

                {showFilterMenu ? "⌃" : "⌄"}

              </span>

            </button>


            {showFilterMenu && (

              <div className="product-dropdown-menu product-filter-dropdown">


                <div className="product-filter-dropdown-heading">

                  <h3>PRICE RANGE</h3>


                  <button
                    type="button"
                    onClick={() => {

                      setMinPriceInput("");

                      setMaxPriceInput("");

                      setPriceError("");

                      updateParams({
                        minPrice: "",
                        maxPrice: "",
                      });

                    }}
                  >

                    RESET

                  </button>

                </div>


                <Form onSubmit={handlePriceFilter}>

                  <div className="product-filter-price-fields">


                    {/* Minimum Price */}

                    <div>

                      <label htmlFor="listing-min-price">

                        MINIMUM PRICE

                      </label>

                      <input
                        id="listing-min-price"
                        type="number" step="0.01"
                        min="0"
                        placeholder="₹ Min"
                        value={minPriceInput}
                        onChange={(event) =>
                          setMinPriceInput(
                            event.target.value
                          )
                        }
                      />

                    </div>


                    {/* Maximum Price */}

                    <div>

                      <label htmlFor="listing-max-price">

                        MAXIMUM PRICE

                      </label>

                      <input
                        id="listing-max-price"
                        type="number" step="0.01"
                        min="0"
                        placeholder="₹ Max"
                        value={maxPriceInput}
                        onChange={(event) =>
                          setMaxPriceInput(
                            event.target.value
                          )
                        }
                      />

                    </div>

                  </div>


                  {priceError && (

                    <p
                      className="product-filter-error"
                      role="alert"
                    >

                      {priceError}

                    </p>

                  )}


                  <button
                    type="submit"
                    className="product-filter-apply"
                  >

                    APPLY FILTER

                  </button>

                </Form>

              </div>

            )}

          </div>


          {/* Sorting */}

          <div className="product-sort-box">

            <span className="product-sort-label">

              SORT

            </span>


            <select
              aria-label="Sort products"
              value={currentSort}
              onChange={(event) =>
                handleSort(event.target.value)
              }
            >

              <option value="newest">

                Newest

              </option>

              <option value="price:asc">

                Price: Low to High

              </option>

              <option value="price:desc">

                Price: High to Low

              </option>

              <option value="name:asc">

                Name: A–Z

              </option>

              <option value="name:desc">

                Name: Z–A

              </option>

            </select>

          </div>

        </div>

      </section>


      {/* Category Error */}

      {categoryError && (

        <div className="product-page-notice">

          Unable to load categories: {categoryError}

        </div>

      )}


      {/* =====================================
          PRODUCT RESULTS
      ===================================== */}

      <section className="product-results-section">


        {/* Results Heading */}

        <div className="product-results-heading">

          <div>

            <h2>

              {selectedCategory?.name || "ALL PRODUCTS"}

            </h2>


            <span>

              {loadingProducts
                ? "LOADING PRODUCTS"
                : `${pagination.totalProducts} PRODUCTS`}

            </span>

          </div>


          {hasActiveFilters && (

            <button
              type="button"
              className="product-clear-all"
              onClick={clearFilters}
            >

              CLEAR ALL

              <span>×</span>

            </button>

          )}

        </div>


        {/* Loading State */}

        {loadingProducts && (

          <div className="listing-product-grid">

            {Array.from({ length: 8 }).map(
              (_, index) => (

                <div
                  className="listing-product-skeleton"
                  key={index}
                />

              )
            )}

          </div>

        )}


        {/* Error State */}

        {!loadingProducts && productError && (

          <div className="listing-product-message">

            <h3>UNABLE TO LOAD PRODUCTS</h3>

            <p>{productError}</p>

            <button
              type="button"
              onClick={() =>
                setRetry((previous) => previous + 1)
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

            <div className="listing-product-message">

              <h3>NO PRODUCTS FOUND</h3>

              <p>

                Try adjusting your search or filters.

              </p>

              <button
                type="button"
                onClick={clearFilters}
              >

                CLEAR FILTERS

              </button>

            </div>

          )}


        {/* =====================================
            PRODUCT GRID
        ===================================== */}

        {!loadingProducts &&
          !productError &&
          products.length > 0 && (

            <div className="listing-product-grid">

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

                  product.originalPrice >
                    product.displayPrice;


                return (

                  <article
                    className="listing-product-card"
                    key={product._id}
                  >


                    {/* Product Details Navigation */}

                    <Link
                      to={`/products/${product._id}`}
                      className="listing-product-link"
                    >


                      {/* Product Image */}

                      <div className="listing-product-image">

                        {image ? (

                          <img
                            src={image}
                            alt={product.name}
                            loading="lazy"
                          />

                        ) : (

                          <div className="listing-product-no-image">

                            IMAGE UNAVAILABLE

                          </div>

                        )}


                        {/* Out-of-Stock Badge */}

                        {outOfStock && (

                          <span className="listing-product-stock">

                            OUT OF STOCK

                          </span>

                        )}


                        {/* Discount Badge */}

                        {hasDiscount && (

                          <span className="listing-product-discount">

                            {discount}% OFF

                          </span>

                        )}

                      </div>


                      {/* Product Information */}

                      <div className="listing-product-info">


                        {/* Category */}

                        <span className="listing-product-category">

                          {product.category?.name}

                        </span>


                        {/* Product Name */}

                        <h3>{product.name}</h3>


                        {/* Product Pricing */}

                        {unavailable ? (

                          <p className="listing-product-unavailable">

                            Currently unavailable

                          </p>

                        ) : (

                          <div className="listing-product-pricing">


                            {/* Variable Product Price Label */}

                            {product.hasVariants && (

                              <span className="listing-product-from">

                                From

                              </span>

                            )}


                            {/* Selling Price */}

                            <span className="listing-product-price">

                              ₹{formatPrice(product.displayPrice)}

                            </span>


                            {/* Original Price */}

                            {hasDiscount && (

                              <del className="listing-product-original-price">

                                ₹{formatPrice(product.originalPrice)}

                              </del>

                            )}

                          </div>

                        )}

                      </div>

                    </Link>


                    {/* Wishlist Button */}

                    <div className="listing-product-wishlist">

                      <WishlistButton
                        productId={product._id}
                      />

                    </div>


            </article>

                );

              })}

            </div>

          )}


        {/* =====================================
            PAGINATION
        ===================================== */}

        {!loadingProducts &&
          !productError &&
          pagination.totalPages > 1 && (

            <div className="product-pagination">

              <button
                type="button"
                disabled={page <= 1}
                onClick={() => goToPage(page - 1)}
              >

                ← PREVIOUS

              </button>


              <span>

                PAGE {page} OF {pagination.totalPages}

              </span>


              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => goToPage(page + 1)}
              >

                NEXT →

              </button>

            </div>

          )}

      </section>

    </div>

  );

}

export default ProductListing;

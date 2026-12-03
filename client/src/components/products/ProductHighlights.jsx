
function ProductHighlights({ highlights = [] }) {

  const validHighlights = highlights.filter(
    (highlight) =>
      typeof highlight === "string" &&
      highlight.trim() !== ""
  );


  if (validHighlights.length === 0) {
    return null;
  }


  return (

    <section className="details-highlights">

      <div className="details-section-heading">

        <span className="details-section-eyebrow">

          THE FINER DETAILS

        </span>

        <h2>Product Highlights</h2>

        <p>
          Discover what makes this piece special.
        </p>

      </div>


      <ul className="details-highlights-grid">

        {validHighlights.map((highlight, index) => (

          <li
            className="details-highlight-item"
            key={`${highlight}-${index}`}
          >

            <span
              className="details-highlight-icon"
              aria-hidden="true"
            >

              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
              >

                <circle
                  cx="12"
                  cy="12"
                  r="9"
                />

                <path d="m8 12 2.5 2.5 5-5" />

              </svg>

            </span>


            <span className="details-highlight-text">

              {highlight}

            </span>

          </li>

        ))}

      </ul>

    </section>

  );

}

export default ProductHighlights;

# KIWO MEN sales reporting

Open **Sales Report** under Dashboard at `/admin/sales-report`. Apply Filters commits the selection to the URL. Reset Filters returns to the last 30 days. Export uses applied filters across all pages. A report counts confirmed sales, including outstanding COD. It does not measure collections or profit.

## Recognition and reconciliation

Dates use Asia/Kolkata. Both calendar endpoints are inclusive. UTC timestamps remain unchanged and the query excludes midnight following the final date. The current day includes activity recorded so far. A previous period is the same number of calendar days immediately before the start. Prior year shifts both endpoints one year and clamps February 29 to February 28. Trend buckets cover individual days through 60 days, seven-day windows anchored on the start through 180 days and calendar months thereafter. Chart comparisons use bucket position. Partial months, leap days and unequal month counts can affect visual alignment. Cards use the entire comparison period. Change is (current − previous) / absolute previous. A zero baseline displays a dash unless both values are zero.

* The first transition into confirmed recognizes a sale. Shipped, out-for-delivery and delivered orders retain that original date. Pending, expired, failed-payment and review records produce no sales. A fully cancelled order retains its confirmed sale and dated reversal. A cancelled pending hold never recognized contributes nothing. Units released before online confirmation are removed from the recognized snapshot using their original, selling and allocated net prices.
* Gross = sum of original unit price × recognized quantity. Product discount = gross − checkout item totals. Coupon discount uses the saved line couponPaise. The service verifies line units against item totals and reconciles to the original order total using the checkout paise utility. It never recalculates current offers.
* Cancellation merchandise = sum of allocated unit net amounts at cancellation time. Completed return merchandise = sum of the corresponding unit nets at ReturnRequest.completedAt, even for much older sales. Requests awaiting inspection and rejected returns have no sales effect. The service checks recorded amounts, unit state, duplicate indices and credit transaction references. Credit issuance and wallet ledger entries never create additional reversals. Unpaid balances are reduced first by the existing cancellation service. A cancellation can reduce sales even when credit is zero.
* Net merchandise = gross − product discounts − coupon discounts − cancellations − completed returns. Shipping retained = original shipping − shipping reversed on full cancellation. Returns currently credit merchandise only. Total sales = net merchandise + shipping retained. Deductions appear as positive magnitudes. Reversal quantities, net, shipping reversals and sales are signed. Negative periods are valid.
* Eligible orders count confirmations. Units are net of reversed quantities. Cancelled orders count distinct orders with a cancellation in the interval, including partial cancellations. Returns count completed requests. Average order value is confirmed merchandise after both discounts, before later adjustments and shipping, divided by confirmations and rounded to the nearest paise. No confirmations means unavailable.
* Method uses recorded Payment.walletPaise redemption, outstanding balance and paid amounts. A wallet combined with an online contribution or COD commitment is MIXED, even if COD is later cancelled. Reservation and restoration are not redemption. Current payment and order states appear beside historical events. No gateway identifiers, addresses, phone numbers or emails are returned. The name is the checkout recipient.
* Product/category scopes include only matched line units and their adjustments. Confirmation and cancellation counts deduplicate orders. No shipping is allocated to lines, including in product and category worksheets. Product names and identifiers come from checkout. The current cart does not snapshot category. Saved category fields take priority, otherwise the catalog supplies the current category, which may change historical groupings. Missing catalog links show Unavailable. The dropdowns reflect matching activity. Clear an existing filter to see other choices. The charts show up to eight leaders by net merchandise.
* Older orders without reliable confirmation, payment, allocation or reconciliation evidence are excluded and flagged when encountered in the candidate query. Undated activity cannot be assigned to a period. The unavailable count concerns the candidate set, which can span both comparison windows. There is no backfill.

## Read-only API

All paths below are GET under `/api/admin/reports/sales`. The existing admin session, requireAuth and authorize("admin") guard every path. Responses use no-store.

| Suffix | Result |
| --- | --- |
| Empty | Summary, grouped series, breakdowns, optional comparison and selected page |
| /transactions | Selected transaction page and count |
| /export/pdf | A4 landscape PDF with overview, chart and repeated transaction headings |
| /export/excel | XLSX with summary, transactions, periodic sales, products, categories, payment breakdown and reversals |

Query parameters are validated by Zod. Invalid input returns 400.

| Parameter | Values |
| --- | --- |
| range | today, yesterday, 7, 30 (default), month, lastMonth, year, lastYear, custom |
| from, to | Required only for custom, YYYY-MM-DD, 1970 onward, no future dates, maximum 366 days |
| compare | none, previous, year |
| status | confirmed, shipped, out_for_delivery, delivered, cancelled, pending, expired, review |
| method | COD, ONLINE, WALLET, MIXED |
| product, category | 24-digit hexadecimal IDs, or unknown for missing category |
| coupon, code | yes or no, exact checkout code of 2–32 letters, digits, underscores or hyphens |
| search | Partial public order reference, case insensitive |
| sort, direction | date (default), reference, quantity or total, asc or desc (default) |
| page, limit | 1–50000 and 1–100, defaults 1 and 20 |

The report service batches lean MongoDB reads for completed requests, candidate orders, payments, products and categories. It shares the same event calculation across responses and exports. Monetary API values are integer paise. Workbook values are numeric rupees and date cells use IST wall time. Text cells are literal strings, including formula-like names. Embedded Noto Sans subsets cover Latin and Devanagari in the PDF. Other scripts and mixed-script names may need extra font support.

The service caps each query at 10,000 candidates with a 15-second database time limit. Exports cap at 3,000 events. Count overruns return 422 without a partial file. Reduce the date range if necessary. Filtering and sorting after candidate selection are in memory. Existing createdAt, reference, payment order and catalog ID indexes are retained. History, cancellation and completion dates may require collection scans. Review explain plans on production-sized data before adding indexes. No schema, index, ledger or workflow changes are made. Separate reads and repeated downloads can reflect concurrent order changes.

## Files and verification

* New server files under `server/src` are `validators/sales.validator.js`, `controllers/admin/sales.controller.js`, `services/sales.service.js` and `services/salesExport.service.js`. Routes added in `routes/admin.routes.js`. Server package and lock files add ExcelJS and @fontsource/noto-sans. PDFKit is reused.
* New client files under `client/src` are `pages/admin/SalesReport.jsx` and `styles/sales.css`. The lazy protected route in App.jsx and links in components/admin/AdminSidebar.jsx and AdminIcon.jsx reuse the admin shell, sessionFetch, Chart.js and React Toastify.
* New `server/test/sales.test.js` and added integration coverage in `server/test/checkout.test.js`. The existing isolated MongoDB suite exercises real admin authorization, checkout, cancellation, inspection and downloads. No live charges. Run `npm test` in server with mongod on PATH. Set KIWO_SAMPLE_DIR to an existing scratch folder to emit synthetic exports during the sales tests.
* Verified 48 backend tests and 4 client tests (`node --test` in client), client ESLint, production build and Git whitespace. Vite warns about the 659 kB main bundle. The lazy SalesReport JS chunk is about 11 kB. Browser checks used the production build with mocked admin and fixture responses at 375, 768 and 1440 px. No document overflow. The transaction table scrolls horizontally. This does not exercise a live admin login.
* [Desktop](docs/sales-report-samples/sales-1440.png), [tablet](docs/sales-report-samples/sales-768.png), [phone](docs/sales-report-samples/sales-375.png). The [PDF](docs/sales-report-samples/sales.pdf) and [workbook](docs/sales-report-samples/sales.xlsx) contain 48 synthetic confirmations and six reversals. Both show ₹15,262.62 total. The first synthetic name tests literal formula-like text. The [PDF summary](docs/sales-report-samples/pdf-1.png), [detail page](docs/sales-report-samples/pdf-2.png) and [sheet preview](docs/sales-report-samples/Sales%20Summary.png) were rendered from the generated files.

Reporting references include [Shopify sales reports](https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports/report-types/default-reports/sales-report), [WooCommerce analytics](https://woocommerce.com/document/woocommerce-analytics/), [revenue](https://woocommerce.com/document/woocommerce-analytics/revenue-report/) and [orders](https://woocommerce.com/document/woocommerce-analytics/orders-report/). The recognition and allocation rules above follow KIWO MEN records.

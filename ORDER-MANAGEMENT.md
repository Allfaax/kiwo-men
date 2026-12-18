# KIWO MEN · Step 42 review

## Recovery and scope

The original branch was main at 09a8bdb. Local checkpoint f372589 contains Checkout, coupons and payment integration, verified with 11 isolated tests and a production build. No genuine gateway transaction was tested. The original uncommitted tree is also backed up at `%TEMP%\kiwo-checkout-7bed1392-dac7-4654-88f4-5c9835d6c10c.zip` on the development machine. This is an overlay of 36 files relative to 09a8bdb, including the pre-existing README edit. Restore into a separate worktree if needed. The ZIP is temporary. The local commit is the durable Checkout checkpoint. No push, cleanup, destructive migration or Step 42 commit was performed.

The project keeps its existing React Router account and admin layouts, Express session and role checks, Mongoose transactions, cart pricing, address snapshots, coupons and Razorpay Test Mode configuration. Install dependencies using npm ci in server and client. PDFKit is the new direct runtime dependency. MongoDB must support transactions and unique indexes. The existing development URLs remain unchanged.

## Pages

- /account/orders and /account/orders/:id show the signed-in customer's order list, search, filters, item details, tracking, cancellations, returns and eligible invoice download.
- /account/wallet shows available and reserved development credit plus filtered, paginated ledger history.
- /admin/orders and /admin/orders/:id share list and detail components, with role-specific customer search, filters, sorting, fulfillment, COD collection and full cancellation controls.
- /admin/returns and /admin/returns/:id support review, approval, rejection, receipt, inspection, restock quantities and completion.
- /checkout offers an optional Pay with Wallet checkbox. While selected, the server recalculates the maximum available development credit up to the total after discounts and shipping. Previewing never reserves or spends credit. Any remainder is payable through COD or Test Mode.

## HTTP API

Paths use the /api prefix. Customer resources require an authenticated customer session. Admin resources require an admin session. Route IDs are MongoDB ObjectIds. Public references are separately searchable. List queries accept page and size with a maximum of 50 rows.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /orders | Search by q and filter by status |
| GET | /orders/:id | Order snapshot, actions, history and requests |
| POST | /orders/:id/cancel | Cancel selected active units |
| POST | /orders/:id/return | Reserve selected delivered units for return |
| GET | /orders/:id/returns | Associated return requests |
| GET | /orders/:id/invoice | Private on-demand PDF for a paid or delivered order |
| GET | /wallet | Signed-in customer's available and reserved paise |
| GET | /wallet/transactions | Ledger, optionally filtered by type |
| GET | /admin/orders | q, status, method, payment, from, to and sort |
| GET | /admin/orders/:id | Fulfillment, payment and customer detail |
| PATCH | /admin/orders/:id/status | Advance one step or cancel eligible remaining units |
| GET | /admin/returns | Search by q and filter by status |
| GET | /admin/returns/:id | Request and original order |
| PATCH | /admin/returns/:id/review | Start review |
| PATCH | /admin/returns/:id/approve | Approve a reviewed request |
| PATCH | /admin/returns/:id/reject | Reject with a reason, including after failed inspection |
| PATCH | /admin/returns/:id/receive | Record receipt |
| PATCH | /admin/returns/:id/complete | Inspect, decide restocking and issue eligible credit |
| POST | /checkout/preview | Optional useWallet boolean or explicit walletPaise, never both |
| POST | /checkout/orders | Revalidates the quoted walletPaise and cart |

Cancellation and return bodies use a UUID key, the order version returned by details and an items array of line IDs and quantities. The reason is mandatory only for returns. Selecting every eligible unit performs a full action. A stale selection is rejected. Completion requires inspection text and one explicit restock quantity per requested line. COD delivery requires collect set to true when a balance is due. Payment confirmation remains controlled by gateway verification. There is no customer or admin balance mutation endpoint.

## Data and accounting

- Order keeps original rupee snapshots and adds a unique KIWO reference, history, unit states and adjustments. New references use cryptographic randomness and a partial unique index. Return references have a RET prefix. Invoice references are deterministic per order. Prior orderId and idempotency indexes remain intact.
- Payment records paid and wallet contributions, credits, refund states, payment history and superseded attempt IDs. Only a verified matching gateway capture clears an online balance. A verified capture on a superseded or expired attempt requires manual reconciliation.
- ReturnRequest records line and unit reservations, reasons, reviewers, history, inspection and receipt, item restock decisions, exceptions and the associated credit. The seven-day window is measured from delivery and checked at submission. Processing may continue after the deadline. Approval and receipt alone generate no credit.
- Wallet holds available and reserved integer paise, with a unique customer index. WalletTransaction records each balance change, both balances before and after, an operation-specific unique reference and related documents. Reservations move available credit to reserved. Capture consumes reserved credit without deducting it again. Expiry or cancellation releases eligible holds. No deposits, withdrawals, customer transfers, real-money settlement or gateway refunds are implemented.
- Original cart lines already include product discounts. Coupon shares are differences between consecutive rounded cumulative proportions, calculated using Decimal.js. The first units of each line receive any remaining paise. A return reserves exact unit indexes so simultaneous or rejected requests cannot move a rounding remainder to another unit. Refunds are capped by paid amounts less prior credits.
- Partial cancellations reduce outstanding amounts first. On full cancellation the final adjustment includes shipping and releases the coupon once. Unpaid COD creates no credit. Returns always exclude shipping and leave coupon usage unchanged. Confirmed cancellations restore stock and pending cancellations release applicable holds. Completion restores only explicitly sellable quantities. Missing or removed products and variants generate recorded exceptions.
- **Final approved mixed-payment rule (16 December 2026).** Apply each eligible cancellation amount to the outstanding unpaid balance first. Only the excess can become development wallet credit, capped at the amount already paid or redeemed less prior refunds. An exact match clears the unpaid balance without issuing credit. For example, cancelling ₹1,080 with ₹660 still due clears the ₹660 and credits ₹420. The last cancellation includes original shipping and restores coupon usage once.
- For pending online payments, release excess reserved credit instead of crediting an uncollected amount. Where a pending partial cancellation changes the outstanding gateway amount, the application order is retained and the old gateway reference is archived. A new gateway order is needed for the new amount. Retry without an amount change retains the existing reference. Ambiguous gateway outcomes retain holds for reconciliation. An unavailable gateway can therefore prolong a hold.
- The invoice uses stored line prices, discounts, delivery details and original totals. Later adjustments are listed separately. No GST or business registration details were fabricated. The built-in PDF fonts have limited coverage for non-Latin text.

## Compatibility

Read-only inspection found three rollback-era orders lacking key and two current Checkout orders. Legacy paise snapshots are shown where recorded. Records with insufficient payment or fulfillment evidence are marked for review and blocked from automated financial actions. Existing current-format orders use stored snapshots and matching captured Payment evidence where applicable. No mandatory backfill is needed for new orders. Enabling adjustments on older incompatible records would require a separately reviewed, evidence-based migration. The new collections and indexes initialized without dropping existing indexes. Final application data counts were five orders, four payments, zero wallet documents, zero ledger entries and zero return requests.

## Admin inventory

The existing Inventory sidebar entry opens `/admin/inventory`. Products and variants remain the only stock source. The dashboard includes unpublished products and excludes soft-deleted products. Its totals cover the full catalog even when the listing is filtered. Products are counted once, units sum available quantities, and each simple product or individual variant contributes one stock-level count. The date column shows the product update date. History provides exact movement timestamps.

| Admin API under /api | Parameters |
| --- | --- |
| GET /admin/inventory | Optional q, category ID, type (simple or variable), status (out, low, in_stock), sort (name, reverse, low, high), page and size |
| PATCH /admin/inventory/:id | Product ID in path. Send variant ID or null, version from the listing, UUID key, reason, type (add, remove or correct) and integer quantity. Only correct accepts zero. |
| GET /admin/inventory/:id/history | Use variant ID for a variant or omit for simple stock. Supports page and size. Newest movements first. |

Stock status comes from `lowStockLimit` in `inventory.service.js`. Zero is out of stock, 1–5 is low, and larger quantities are in stock. Manual changes are blocked during checkout holds. Review the resulting quantity before confirming. If a request conflicts or the response is interrupted, refresh the listing and check history before submitting a new adjustment. A product version covers all its variants.

The product editor also requires `stockReason` when quantities change. It records corrections for affected stock lines, including lines added or removed during a product type change. Initial quantities at creation form the starting balance. There is no historical backfill. The dashboard shows current items only.

`InventoryMovement` stores signed changes, before and after quantities, product and variant IDs, reason, applicable public reference, responsible admin ID (absent for system actions), timestamp and a unique operation reference. Stock changes and movement writes commit together. The initial sale or online hold allocates units once. Capture clears the hold without a second movement. Expiry releases active quantities, cancellations restore eligible units, and inspection restores only the sellable quantity. Receipt, zero restock decisions and missing-item exceptions create no artificial movements.

## Admin dashboard

`GET /api/admin/dashboard` requires the existing admin session. This read-only report accepts `range=today|7|30|90|month|custom` (default 30). Custom ranges require inclusive `from` and `to` calendar dates in YYYY-MM-DD format. Future dates, extra parameters, reversed dates and periods over 3,660 days are rejected. Days begin at midnight in Asia/Kolkata. Presets include today up to the time of the request.

| Dashboard field | Calculation |
| --- | --- |
| Total orders and distribution | Count each order created in the range once, using its current status. Include cancelled, pending, expired and review records. Display expired and review when present. |
| Total order value | Across current-schema confirmed, shipped, out-for-delivery and delivered orders, sum original discounted INR totals including shipping, less cancelled paise and completed returned units’ allocated net paise. Unverified legacy records without a checkout key are excluded from value and unit calculations. |
| Average order value | Divide adjusted value by the number of qualifying orders and round to the nearest paise. Display a dash for no qualifying orders. |
| New customers | Count customer accounts created during the period, excluding administrators. |
| Trend | Attribute current adjusted values to the original order date. Fill empty intervals with zero. Use hours for one day, then days through 60 days, seven-day intervals through 365 days and 30-day intervals beyond that. Labels mark interval starts. |
| Recent orders | Five newest in range, with original totals and current customer names. |
| Top products | Group qualifying snapshot units by product across variants. Count active units and open return requests. Exclude cancellations and completed returns, regardless of restocking. Use the most recent qualifying snapshot name and image. Link only published, non-deleted items. |
| Categories | Group those net units by current catalog category. Original category associations were not recorded. Missing or deleted associations are grouped as unavailable. |
| Attention and inventory | Current orders, return queues and the existing inventory summary across all dates. The period selector never limits these operational counts. |

Money is returned in integer paise. The report includes COD and simulated orders and does not represent collected revenue. It never calls the payment provider or changes reservations. Historical results can change as later returns and cancellations are recorded. It uses MongoDB aggregation with the top-N accumulator and requires MongoDB 5.2 or newer.

## Verification

- Run npm test from server with mongod on PATH. The suite starts a disposable loopback replica set, verifies its data directory and uses generated customers, products and simulated gateway records. All 28 tests passed on 16 December 2026, including the original 11 regression tests.
- Four mixed-payment tests cover COD collection after partial cancellation, repeated cancellations crossing the unpaid balance, exact offset followed by concurrent final cancellation, and release of reserved online credit. The tests exposed a stale COD Payment.amount after cancellation. It now tracks the outstanding cash to collect in the same transaction as the order adjustment. The original order total and captured gateway amounts remain unchanged.
- Coverage includes quantity and stock conflicts, stale pricing, variants, product stock edit protection and soft deletion, address changes, coupons, COD, callback signatures, webhook races, retry, interrupted payment recovery, scoped search, pagination, roles, ownership, shipping versus cancellation, concurrent submissions, cumulative partial cancellation, coupon restoration, repeated return completion, inspection rejection, missing stock, rounding, full and partial wallet redemption, concurrent spending, reservation expiry and capture. HTTP tests inject session identities into the real authentication and role middleware. They do not exercise the full sign-in or OTP process.
- PDF tests check authorization, eligibility, the PDF header and text extracted from the generated document for product, address and total snapshots.
- Headless Chrome used intercepted local fixtures at 375, 768 and 1440 pixels. Checks covered account and admin lists and details, wallet history, return selection, cancellation submission, inspection submission, wallet application and removal, navbar counts, address selection, COD and a simulated modal failure and retry. The browser run did not use a real payment account.
- Backend syntax passed for 81 JavaScript files. The Vite production build and changed-file lint passed. Full frontend lint reports the baseline 18 errors and 3 warnings. No live payments, genuine external Test Mode transaction, real webhook delivery or external image upload was verified.

## File inventory relative to f372589

New files

- ORDER-MANAGEMENT.md
- client/src/components/checkout/StoreCredit.jsx
- client/src/components/orders/{Adjustment,AdminActions,OrderInfo,Records,Resource,Status,Tracking}.jsx
- client/src/pages/account/{OrderDetails,Wallet}.jsx
- client/src/pages/admin/Returns.jsx
- client/src/styles/orders.css
- server/src/controllers/orders.controller.js
- server/src/models/{returnRequest,wallet,walletTransaction}.model.js
- server/src/routes/orders.routes.js
- server/src/services/{adjustments,invoice,orders,wallet}.service.js
- server/src/utils/order.js
- server/src/validators/orders.validator.js

Modified files

- CHECKOUT.md
- client/src/App.jsx
- client/src/components/accounts/accountSidebar.jsx
- client/src/components/admin/AdminSidebar.jsx
- client/src/components/checkout/Summary.jsx
- client/src/pages/{Checkout,OrderResult}.jsx
- client/src/pages/account/AccountOrders.jsx
- server/package.json and server/package-lock.json
- server/src/app.js and server/src/server.js
- server/src/controllers/user/checkout.controller.js
- server/src/models/{order,payment}.model.js
- server/src/services/{checkout,payment}.service.js
- server/src/validators/checkout.validator.js
- server/test/checkout.test.js

No files deleted. The pre-existing README.md modification remains separate. At handoff there are 24 new files, 19 modified implementation files and the unrelated README edit. No changes are staged.

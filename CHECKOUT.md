# KIWO MEN checkout

The storefront uses the existing customer session and address endpoints. The server recalculates cart lines with the existing cart validator inside a MongoDB transaction. A quote hash detects changes before placement. The customer supplies a UUID per checkout attempt. The order stores the user, key, product lines, delivery snapshot, discount totals, INR total and payment method. Replaying the same request returns the same order.

## API

| Method | Path | Behaviour |
| --- | --- | --- |
| GET | /api/admin/coupons | List coupons including held and used counts combined |
| POST | /api/admin/coupons | Create a coupon |
| PUT or DELETE | /api/admin/coupons/:id | Update a coupon or delete one with zero uses and holds |
| GET | /api/checkout/coupons | List current offers with remaining capacity |
| POST | /api/checkout/preview | Quote the cart with an optional code |
| POST | /api/checkout/orders | Submit key, quote, addressId, method (COD or ONLINE) and optional code |
| GET | /api/checkout/pending | Find the customer's pending order |
| GET | /api/checkout/orders/:id | Read the customer's checkout snapshot |
| POST | /api/checkout/orders/:id/pay | Start or reuse a Standard Checkout order |
| POST | /api/checkout/orders/:id/verify | Validate the signed callback and fetch the payment |
| POST | /api/checkout/orders/:id/check | Reconcile payment attempts, optionally record failed or cancelled UI outcome |
| POST | /api/checkout/webhook | Authenticate the raw payload and reconcile a payment event |

## Operational notes

Use MongoDB with transaction support and indexes enabled. Run npm ci in server and client. Run npm test from server with mongod on PATH. The suite creates a disposable local single-node replica set, generates its own data and replaces the gateway client with a stub. It does not use the configured application database.

Product discounts apply first. One fixed or percentage coupon applies to the discounted items. Shipping is ₹80 below ₹1,999 after both discounts, otherwise free. COD consumes stock, counts the coupon, confirms the order and removes purchased lines in one transaction.

One pending online order per customer holds inventory, applied store credit and a coupon slot for 15 minutes. Admin stock and variant updates are guarded while holds exist. Retry uses the saved gateway order ID unless a partial cancellation changes the amount. Only a matching captured INR payment can clear an outstanding online balance. The server checks expired holds at startup and every minute. Failed gateway checks or ambiguous authorizations keep reservations pending for reconciliation. A capture discovered after release or on a superseded attempt requires manual review. Development credit never triggers a gateway refund.

Standard Checkout requires an authorized Razorpay Test Mode account and RAZORPAY_KEY_ID (rzp_test_ prefix) and RAZORPAY_KEY_SECRET in the server environment. Enable automatic capture because this application confirms only captured payments and does not issue capture requests. Only the public test key ID is returned to the browser.

For asynchronous notifications, configure the same separate secret in RAZORPAY_WEBHOOK_SECRET and the Test Mode dashboard for the public HTTPS endpoint /api/checkout/webhook. Subscribe to payment.authorized, payment.captured, payment.failed and order.paid. Without that secret the endpoint returns 503 and processes no events. Checkout callback verification and API status checks remain available. Restart the backend after changing environment settings.

Integration references are [Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) and [webhook validation](https://razorpay.com/docs/webhooks/validate-test/).

## File inventory

New server files under server/src

- config/checkout.js and config/razorpay.js
- models/order.model.js, models/payment.model.js and models/coupon.model.js
- validators/checkout.validator.js
- services/checkout.service.js, services/coupon.service.js and services/payment.service.js
- controllers/admin/coupon.controller.js, controllers/user/checkout.controller.js and controllers/user/payment.controller.js
- routes/admin/coupon.routes.js and routes/checkout.routes.js

New client files under client/src

- components/checkout/Delivery.jsx and components/checkout/Summary.jsx
- pages/Checkout.jsx, pages/OrderResult.jsx and pages/admin/Coupons.jsx
- services/checkout.js, services/razorpay.js and styles/checkout.css

Other additions are server/test/checkout.test.js and CHECKOUT.md.

Modified files

- server/package.json and server/package-lock.json
- server/src/app.js, server/src/server.js and server/src/routes/admin.routes.js
- server/src/models/product.model.js, server/src/services/cart.services.js and server/src/services/product.services.js
- client/src/App.jsx and client/src/pages/cart/Cart.jsx

## Local verification

Nine isolated service tests passed, including duplicate COD, last-unit competition, concurrent coupon redemption, address creation and editing, cart and wishlist changes, payment signature and amount checks, retry, recovery, duplicate notifications and release. Chrome checks used intercepted API fixtures at 375, 768 and 1440 CSS pixels. The modal failure and retry check used a simulated browser SDK. No external Razorpay transaction or real webhook delivery was verified.

Backend syntax checks, changed frontend file lint and the production build passed. Repository-wide frontend lint still reports 18 errors and 3 warnings outside the changed files.

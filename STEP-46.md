# Step 46 implementation and verification

## Sessions

Both login flows previously regenerated the same kiwo.sid cookie backed by the sessions collection. Tabs share cookies for the same host and path. The second login replaced the browser's pointer to the first identity. A shared frontend provider could also load the wrong identity on refresh.

The server chooses a session by route. Customer authentication uses /api/auth, kiwo.customer.sid and customer_sessions. Admin authentication uses /api/admin/auth, kiwo.admin.sid and admin_sessions. Separate signing keys derive from SESSION_SECRET. Cookies are HttpOnly, SameSite=Lax, Secure in production and valid for seven days. Use HTTPS in production. Login rotates the ID. Logout destroys only the selected session. Role, block and version checks remain server-side. The UI mounts separate keyed auth providers and only mounts cart and wishlist for the storefront. Use /login and /admin/login respectively, including their separate password recovery paths.

**Expect one fresh sign-in after deployment.** Legacy session records are ignored and can expire normally. Keep MONGO_URI and SESSION_SECRET configured. Existing customer and admin records need no rewrite. Allow creation of the new session collections and the partial unique index on string googleSubject values. Verify the index is present before enabling Google in environments with automatic indexing disabled.

## Customer Google sign-in

Create a Google Web application client, register the exact frontend JavaScript origin (locally http://localhost:5173), set GOOGLE_CLIENT_ID in the server environment and restart the API. No client secret is needed for this flow. The UI uses Google's rendered button on login and registration only when configured. GET /api/auth/google/config provides a short-lived session challenge and public client ID. POST /api/auth/google verifies the token and nonce and resolves the stable subject. POST /api/auth/google/link requires a signed-in customer, matching verified email and current password from Account Security. Matching email alone cannot link accounts. Google-only customers have no local password. Existing password and OTP flows remain available.

## Form and interaction inventory

- Shared customer/admin login, registration, OTP verification, forgot and reset password, change password and Google linking.
- Profile and account profile editing, account password change, email change request and email verification.
- Address add/edit in account and checkout, coupon redemption, cancellation and return requests.
- Product listing search and price filters, order record filters, dashboard dates, inventory filters and stock adjustments.
- Product add/edit including option and variant rows and existing image handling, category add/edit, coupon add/edit, order status changes, return review and inspection. Customer block/unblock actions use confirmations.

Form integrates React Hook Form, Zod and the resolver with controlled inputs. Local validation focuses the first invalid control. Server errors can remain at form level. Modal provides a portal, dialog focus handling, scroll locking, sizing, busy state and discard protection. ConfirmationHost handles asynchronous confirmations. Product, category, coupon, address, inventory, cancellation, return and review workflows share these controls. Product forms use the wide layout.

Removed native prompts for address removal, category and coupon deletion, product actions, customer status changes, return decisions and order actions. Validation replaces the inspection alert. A single dark ToastContainer uses message/type identifiers to suppress duplicate feedback. The logout flash uses a one-time sessionStorage flag. No credentials are stored there.

## Storefront

The brand and Home lead to /, The Collection to /products and About to /about. Home collection scrolling is preserved. The shared storefront footer groups Explore, Customer Care, My Account and Information links. Added /contact, /faq, /shipping-policy, /return-policy, /cancellation-policy, /privacy-policy and /terms-and-conditions plus a catch-all 404. Contact delivery is unconfigured. Review legal drafts and recheck policy copy against business settings before release. Development credit is simulated.

## Verification

- Server npm test passed 40 tests with disposable database fixtures. Includes one cookie jar, role boundaries, rotation, revocation, logout, Google claim and linking checks, checkout, orders, returns, wallet and inventory.
- Client node --test test/formSchema.test.js passed four tests. Server syntax, changed-file ESLint, full client lint and production build passed. Vite warned about the main JavaScript chunk (approximately 647 kB minified).
- Local Chrome with intercepted API fixtures covered two tabs, refresh, separate logout, duplicate login attempts, validation focus, preserved input after errors, mismatched passwords, modal Escape and discard, coupon save and toast, invalid product submission, storefront navigation, direct URLs, protected wallet redirect and 404 at 375, 768 and 1440 px.
- Browser checks and API tests ran separately. Manual end-to-end review of every CRUD and image workflow remains pending. Google verification used mocked identity responses. Genuine Google sign-in awaits configuration. No external payments tested.

## Step 46 file inventory

Added react-hook-form, @hookform/resolvers, zod and react-toastify to the client and google-auth-library to the server. Chart.js belongs to the earlier dashboard work. This inventory excludes earlier-only working tree changes. Inventory.jsx was already present locally and remains untracked. No files removed.

### Created

- `client/src/SessionScope.jsx`
- `client/src/components/Form.jsx`
- `client/src/components/GoogleSignIn.jsx`
- `client/src/components/Modal.jsx`
- `client/src/components/storefront/Footer.jsx`
- `client/src/context/AuthProvider.jsx`
- `client/src/context/CartProvider.jsx`
- `client/src/context/WishlistProvider.jsx`
- `client/src/pages/About.jsx`
- `client/src/pages/Information.jsx`
- `client/src/pages/NotFound.jsx`
- `client/src/pages/storeInformation.js`
- `client/src/styles/forms.css`
- `client/src/styles/information.css`
- `client/src/styles/modal.css`
- `client/src/utils/confirm.js`
- `client/src/utils/formSchema.js`
- `client/src/utils/notify.js`
- `client/test/formSchema.test.js`
- `server/.env.example`
- `server/src/services/google.service.js`
- `STEP-46.md`

### Modified

- `client/package-lock.json`
- `client/package.json`
- `client/src/App.jsx`
- `client/src/components/addresses/AddressForm.jsx`
- `client/src/components/admin/categories/CategoryForm.jsx`
- `client/src/components/admin/products/ProductForm.jsx`
- `client/src/components/admin/products/ProductImageCropper.jsx`
- `client/src/components/admin/products/ProductImageUploader.jsx`
- `client/src/components/admin/products/ProductVarient.jsx`
- `client/src/components/admin/products/utils/imageProcessing.js`
- `client/src/components/checkout/Delivery.jsx`
- `client/src/components/orders/Adjustment.jsx`
- `client/src/components/orders/AdminActions.jsx`
- `client/src/components/orders/Records.jsx`
- `client/src/components/orders/Resource.jsx`
- `client/src/components/protectedRoute.jsx`
- `client/src/components/storefront/navbar.jsx`
- `client/src/context/AuthContext.jsx`
- `client/src/context/CartContext.jsx`
- `client/src/context/WishlistContext.jsx`
- `client/src/layouts/AuthLayout.jsx`
- `client/src/layouts/StorefrontLayout.jsx`
- `client/src/main.jsx`
- `client/src/pages/Checkout.jsx`
- `client/src/pages/account/AccountAddresses.jsx`
- `client/src/pages/account/AccountProfile.jsx`
- `client/src/pages/account/AccountSecurity.jsx`
- `client/src/pages/admin/AdminDashboard.jsx`
- `client/src/pages/admin/Categories.jsx`
- `client/src/pages/admin/Coupons.jsx`
- `client/src/pages/admin/Customers.jsx`
- `client/src/pages/admin/Products.jsx`
- `client/src/pages/auth/ForgotPassword.jsx`
- `client/src/pages/auth/Login.jsx`
- `client/src/pages/auth/Register.jsx`
- `client/src/pages/auth/ResetPassword.jsx`
- `client/src/pages/auth/verify.otp.jsx`
- `client/src/pages/products/ProductListing.jsx`
- `client/src/pages/profile/ChangePassword.jsx`
- `client/src/pages/profile/Profile.jsx`
- `client/src/services/auth.services.js`
- `server/package-lock.json`
- `server/package.json`
- `server/src/app.js`
- `server/src/config/session.js`
- `server/src/controllers/auth.controller.js`
- `server/src/middlewares/auth.middleware.js`
- `server/src/models/user.model.js`
- `server/src/routes/auth.routes.js`
- `server/src/services/auth.service.js`
- `server/src/services/otp.service.js`
- `server/src/services/profile.service.js`
- `server/test/checkout.test.js`
- `client/src/pages/admin/Inventory.jsx`

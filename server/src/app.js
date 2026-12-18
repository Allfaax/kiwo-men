
const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/auth.routes");
const userRoutes = require("./routes/user.routes");
const adminRoutes = require("./routes/admin.routes");
const productRoutes = require("./routes/product.routes");
const categoryRoutes = require("./routes/category.routes");
const cartRoutes = require("./routes/cart.routes");
const wishlistRoutes = require("./routes/wishlist.routes");

const errorHandler = require("./middlewares/error.middleware");
const sessionMiddleware = require("./config/session");


const app = express();


app.use(cors({
  origin: "http://localhost:5173",
  credentials: true,
  exposedHeaders: ["X-Invalid-Session"],
}));

app.post("/api/checkout/webhook", express.raw({ type: "application/json" }),
  require("./controllers/user/payment.controller").webhook);
app.use(express.json());

app.use((req,res,next)=>{
 const origin=req.get("Origin");
 if(!["GET","HEAD","OPTIONS"].includes(req.method)&&origin&&origin!=="http://localhost:5173")return res.status(403).json({message:"Invalid request origin."});
 next();
});
const adminSession = sessionMiddleware("admin");
const customerSession = sessionMiddleware("customer");
const { loginLimiter } = require("./middlewares/authRateLimit.middleware");
const { loginSchema } = require("./validators/auth.validator");
const validate = require("./middlewares/validate.middleware");
const { loginCustomer } = require("./services/auth.service");
const { startSession } = require("./controllers/auth.controller");

// The original shared sign-in accepts either account. Select a cookie only
// after verifying the password and reading the role from MongoDB.
app.post("/api/login", loginLimiter, validate(loginSchema), async (req, res, next) => {
  const user = await loginCustomer(req.body);
  const openSession = user.role === "admin" ? adminSession : customerSession;
  openSession(req, res, err => {
    if (err) return next(err);
    return startSession(req, res, next, user);
  });
});
app.use("/api/admin", adminSession);
app.use("/api/admin/auth",authRoutes.admin);
app.use("/api/admin",adminRoutes);
const management = require("./routes/orders.routes");
app.use("/api/admin", management.admin);
app.use("/api/admin",(req,res)=>res.sendStatus(404));
app.use(customerSession);


// ------------------------------------
// Health Check
// ------------------------------------

app.get("/api/health", (req, res) => {
  res.status(200).json({
    message: "kiwo.men API is running",
  });
});


// ------------------------------------
// API Routes
// ------------------------------------

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);


app.use("/api/products", productRoutes);
app.use("/api/categories", categoryRoutes);

app.use("/api/cart", cartRoutes);
app.use("/api/checkout", require("./routes/checkout.routes"));
app.use("/api/wishlist", wishlistRoutes);
app.use("/api", management.customer);


// ------------------------------------
// Global Error Handler
// ------------------------------------

app.use(errorHandler);


module.exports = app;

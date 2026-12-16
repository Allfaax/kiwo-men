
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
}));

app.post("/api/checkout/webhook", express.raw({ type: "application/json" }),
  require("./controllers/user/payment.controller").webhook);
app.use(express.json());

app.use(sessionMiddleware);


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
app.use("/api/admin", adminRoutes);

app.use("/api/products", productRoutes);
app.use("/api/categories", categoryRoutes);

app.use("/api/cart", cartRoutes);
app.use("/api/checkout", require("./routes/checkout.routes"));
app.use("/api/wishlist", wishlistRoutes);
const management = require("./routes/orders.routes");
app.use("/api/admin", management.admin);
app.use("/api", management.customer);


// ------------------------------------
// Global Error Handler
// ------------------------------------

app.use(errorHandler);


module.exports = app;

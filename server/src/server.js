require("dotenv").config();

const mongoose = require("mongoose");

const app = require("./app");

const connectDB = require("./config/db");

const PORT = process.env.PORT || 5000;

let server = null;

let isShuttingDown = false;

// ------------------------------------
// Close HTTP Server
// ------------------------------------

const closeHttpServer = async () => {
  if (!server || !server.listening) {
    return;
  }

  await new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);

        return;
      }

      resolve();
    });
  });
};

// ------------------------------------
// Graceful Shutdown
// ------------------------------------

const shutdown = async (signal, exitCode = 0) => {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  console.log(`${signal} received. Shutting down...`);

  // Force shutdown if cleanup takes too long.

  const shutdownTimeout = setTimeout(() => {
    console.error("Graceful shutdown timed out");

    process.exit(1);
  }, 30000);

  shutdownTimeout.unref();

  try {
    await closeHttpServer();
    await mongoose.disconnect();

    console.log("MongoDB disconnected");

    console.log("Server shutdown completed");

    process.exit(exitCode);
  } catch (error) {
    console.error(
      "Shutdown failed:",

      error.message,
    );

    process.exit(1);
  } finally {
    clearTimeout(shutdownTimeout);
  }
};

// ------------------------------------
// Start Server
// ------------------------------------

const startServer = async () => {
  try {
    // Connect MongoDB.

    await connectDB();
    await Promise.all(["user","order","coupon","payment","wallet","walletTransaction","returnRequest","inventoryMovement"]
      .map(name => require("./models/"+name+".model").init()));
    const { sweep } = require("./services/payment.service");
    const recover = () => sweep().catch(() => console.warn("Checkout recovery deferred"));
    setInterval(recover, 60000).unref();
    recover();

    if (isShuttingDown) {
      return;
    }

    // Start Express server.

    server = app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });

    // Handle HTTP server errors.

    server.on("error", (error) => {
      console.error(
        "HTTP server error:",

        error.message,
      );

      shutdown("HTTP_SERVER_ERROR", 1);
    });
  } catch (error) {
    console.error(
      "Server startup failed:",

      error.message,
    );

    await shutdown("STARTUP_ERROR", 1);
  }
};

// ------------------------------------
// Process Signal Handlers
// ------------------------------------

process.on("SIGINT", () => {
  shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  shutdown("SIGTERM");
});

// ------------------------------------
// Initialize Application
// ------------------------------------

if (require.main === module) startServer();

module.exports = { startServer };

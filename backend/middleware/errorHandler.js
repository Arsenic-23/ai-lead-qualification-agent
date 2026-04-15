/**
 * Global Error Handler Middleware
 */
export function errorHandler(err, _req, res, _next) {
  console.error("🚨 Unhandled error:", err.message);

  const status = err.status || 500;
  res.status(status).json({
    error: true,
    message: process.env.NODE_ENV === "production"
      ? "Internal server error"
      : err.message,
    ...(process.env.NODE_ENV !== "production" && { stack: err.stack }),
  });
}

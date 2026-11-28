const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const compression = require("compression");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");
const env = require("./config/env");
const { globalLimiter } = require("./middleware/rateLimit");
const { notFound, errorHandler } = require("./middleware/error");

function createApp() {
  const app = express();
  app.set("trust proxy", 1); // behind Nginx / Render / Vercel so req.ip and rate limiting see the real client
  app.disable("x-powered-by");

  app.use(helmet());
  app.use(cors({
    origin(origin, cb) {
      if (!origin) return cb(null, true);
      const isAllowed = env.corsOrigins.includes(origin) ||
        (!env.isProd && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
      if (isAllowed) return cb(null, true);
      cb(new Error(`Not allowed by CORS: ${origin}`));
    },
    credentials: true // needed for the httpOnly refresh-token cookie
  }));
  app.use(compression());
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());
  if (process.env.NODE_ENV !== "test") app.use(morgan(env.isProd ? "combined" : "dev"));

  app.use("/api", globalLimiter, require("./routes"));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };

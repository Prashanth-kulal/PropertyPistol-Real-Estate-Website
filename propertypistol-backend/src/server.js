const env = require("./config/env");
const { connectDb, mongoose } = require("./config/db");
const { createApp } = require("./app");

(async () => {
  try {
    await connectDb();
    console.log("[db] connected");
  } catch (err) {
    if (env.isProd) throw err;
    console.warn(`[db] MongoDB unavailable (${err.message}). Running in lightweight memory catalog mode for AI tools.`);
  }
  const server = createApp().listen(env.port, "0.0.0.0", () => console.log(`[api] listening on 0.0.0.0:${env.port} (${env.isProd ? "production" : "development"})`));

  const shutdown = async (sig) => {
    console.log(`[api] ${sig} received, shutting down`);
    server.close(async () => { await mongoose.disconnect(); process.exit(0); });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  ["SIGINT", "SIGTERM"].forEach((s) => process.on(s, () => shutdown(s)));
})().catch((e) => { console.error("[fatal]", e.message); process.exit(1); });

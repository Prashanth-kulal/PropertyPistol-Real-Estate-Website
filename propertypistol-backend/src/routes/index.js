const router = require("express").Router();

router.get("/health", (_req, res) => res.json({ success: true, status: "ok", uptime: process.uptime() }));
router.use("/auth", require("./auth"));
router.use("/leads", require("./leads"));
router.use("/me", require("./me"));
router.use("/property-submissions", require("./submissions"));
router.use("/tools", require("./tools"));
// Alias route so both /api/tools/ai/chat and /api/ai/chat resolve seamlessly
router.post("/ai/chat", (req, res, next) => {
  req.url = "/ai/chat";
  require("./tools")(req, res, next);
});
router.use("/admin", require("./admin"));
router.use("/price-trends", require("./priceTrends"));
router.use("/", require("./catalog"));
router.use("/", require("./content"));

module.exports = router;

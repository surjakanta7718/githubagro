const express = require("express");
const cors = require("cors");
const path = require("path");

// Import routes
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const millRequirementRoutes = require("./routes/millRequirementRoutes");
const sellOfferRoutes = require("./routes/sellOfferRoutes");
const inspectionRoutes = require("./routes/inspectionRoutes");

const app = express();
const {security,requestLog}=require('./middleware/operational');
const {createSharedLimiter}=require('./services/sharedLimiter');
app.set('trust proxy',Number(process.env.TRUST_PROXY_HOPS||0));
const metrics=require("./services/metrics").createMetrics();
app.use(requestLog,security,metrics.middleware);
app.get("/api/v1/operations/metrics",require("./middleware/auth"),require("./middleware/roleCheck")(["admin"]),(req,res)=>res.type("text/plain; version=0.0.4").send(metrics.render()));


// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',').map(s=>s.trim()) : ['http://localhost:5050','http://localhost:5173','http://localhost:5174','http://localhost:8080'],
  methods: ['GET','POST','PUT','DELETE'],
  credentials: true
}));
app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));

// Routes
const authLimit=createSharedLimiter({scope:"auth",max:20,identity:req=>req.ip});
app.use(["/api/auth","/api/v1/auth"],authLimit);
app.use(["/api/auth", "/api/v1/auth"], authRoutes);
app.use(["/api/admin", "/api/v1/admin"], adminRoutes);
app.use(["/api/mill-requirements", "/api/v1/mill-requirements"], millRequirementRoutes);
app.use(["/api/sell-offers", "/api/v1/sell-offers"], sellOfferRoutes);
app.use(["/api/inspections", "/api/v1/inspections"], inspectionRoutes);

app.use("/api/v1/pricing", require("./routes/pricingRoutes"));
app.use("/api/v1/valuation", require("./routes/valuationRoutes"));
app.use("/api/v1/matching", require("./routes/matchingRoutes"));
app.use("/api/v1/knowledge", require("./routes/knowledgeRoutes"));
app.use("/api/v1/agent", require("./routes/agentRoutes"));
app.use("/api/v1/operations", require("./routes/operationsRoutes"));
app.get("/api/v1/openapi.json",(req,res)=>res.json(require("./openapi.json")));

app.get(["/health", "/health/live"], (req, res) => {
  res.status(200).json({ message: "AgroConnect Backend running" });
});

app.get("/health/ready", (req, res) => {
  const ready = require("mongoose").connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ ready });
});

const frontendDistPath = path.join(__dirname, "..", "frontend", "dist");
app.use(express.static(frontendDistPath));
app.get(/.*/, (req, res) => {
  if ((req.path === "/api" || req.path.startsWith("/api/"))) {
    return res.status(404).json({ message: "API route not found" });
  }
  return res.sendFile(path.join(frontendDistPath, "index.html"));
});

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const HttpError = require("./services/httpError");
  if (!(err instanceof HttpError)) require("./services/logger").log("error","request_error",{requestId:req.requestId,errorType:err.name});
  const status = err instanceof HttpError ? err.status : ([400, 413].includes(err.status) ? err.status : 500);
  res.status(status).json({ error: err instanceof HttpError ? err.message : (status === 500 ? "Internal server error" : "Invalid request") });
});
module.exports = app;

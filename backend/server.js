require("dotenv").config();
const app = require("./app");
const connectDB = require("./config/db");
const initializeAdmin = require("./config/initializeAdmin");
async function start() {
  if (!process.env.JWT_SECRET || !process.env.MONGODB_URI) throw new Error("Missing required configuration");
  await connectDB();
  await initializeAdmin();
  const port = process.env.PORT || 5050;
  app.listen(port, () => console.log("Server running on port " + port));
}
start().catch(() => { console.error("Application startup failed"); process.exit(1); });

import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import authRoutes from "./routes/auth.routes.js";
import crmRoutes from "./routes/crm.routes.js";
import aiRoutes from "./routes/ai.routes.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5050;

app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173", credentials: true }));
app.use(express.json());

app.get("/api/health", (_req, res) => res.json({ ok: true, name: "TTP CRM API" }));
app.use("/api/auth", authRoutes);
app.use("/api/crm", crmRoutes);
app.use("/api/ai", aiRoutes);

async function boot() {
  const uri = process.env.MONGO_URI;
  if (uri) {
    try {
      await mongoose.connect(uri);
      console.log("MongoDB connected");
    } catch (error) {
      console.warn("MongoDB unavailable, API will use demo data:", error.message);
    }
  }
  const server = app.listen(PORT, () => console.log(`TTP CRM API listening on ${PORT}`));
  globalThis.ttpCrmServer = server;
  process.stdin.resume();
}

boot();

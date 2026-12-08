import "dotenv/config";
import cors from "cors";
import express from "express";
import pool from "./db.js";
import authRoutes from "./routes/auth.js";
import publicRoutes from "./routes/public.js";
import adminRoutes from "./routes/admin.js";
import ownerRoutes from "./routes/owner.js";
import customerRoutes from "./routes/customer.js";

const app = express();
const port = Number(process.env.PORT || 3001);

app.use(cors({
  origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
  credentials: true,
}));
app.use(express.json({ limit: "1mb" }));
app.use((request, _response, next) => {
  if (!request.body || typeof request.body !== "object" || Array.isArray(request.body)) {
    request.body = {};
  }
  next();
});

app.get("/api/health", async (_request, response, next) => {
  try {
    await pool.query("SELECT 1");
    response.json({ status: "ok", database: "connected" });
  } catch (error) {
    next(error);
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/owner", ownerRoutes);
app.use("/api/customer", customerRoutes);
app.use("/api", publicRoutes);

app.use((_request, _response, next) => {
  const error = new Error("Endpoint tidak ditemukan.");
  error.status = 404;
  next(error);
});

app.use((error, _request, response, _next) => {
  if (response.headersSent) return;
  if (error.code === "ER_NO_SUCH_TABLE" || error.code === "ER_BAD_FIELD_ERROR") {
    console.error("Database migration belum dijalankan atau skema belum sesuai.", error.code);
    return response.status(503).json({
      message: "Fitur belum tersedia karena skema database belum sesuai. Pastikan migration terkait telah ditinjau dan dijalankan.",
    });
  }
  if (error.status && (error.status < 500 || error.status === 503)) {
    return response.status(error.status).json({ message: error.message });
  }
  if (error.code === "ER_ROW_IS_REFERENCED_2") {
    return response.status(409).json({ message: "Data masih digunakan oleh relasi lain dan tidak dapat dihapus." });
  }
  console.error(error);
  response.status(error.status || 500).json({
    message: error.status === 413 ? "Ukuran permintaan terlalu besar." : "Terjadi kesalahan pada server.",
  });
});

const server = app.listen(port, () => {
  console.log(`Coffice API berjalan di http://localhost:${port}`);
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    console.warn("Autentikasi belum aktif: atur JWT_SECRET minimal 32 karakter di backend/.env.");
  }
});

let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

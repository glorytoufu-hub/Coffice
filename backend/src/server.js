import "dotenv/config";
import cors from "cors";
import express from "express";
import pool from "./db.js";

const app = express();
const port = Number(process.env.PORT || 3001);

app.use(cors({ origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173" }));
app.use(express.json());

app.get("/api/health", async (_request, response, next) => {
  try {
    await pool.query("SELECT 1");
    response.json({ status: "ok", database: "connected" });
  } catch (error) {
    next(error);
  }
});

app.get("/api/categories", async (_request, response, next) => {
  try {
    const [rows] = await pool.query(
      "SELECT category_id, category_name FROM categories ORDER BY category_name",
    );
    response.json(rows);
  } catch (error) {
    next(error);
  }
});

app.get("/api/facilities", async (_request, response, next) => {
  try {
    const [rows] = await pool.query(
      "SELECT facility_id, facility_name FROM facilities ORDER BY facility_name",
    );
    response.json(rows);
  } catch (error) {
    next(error);
  }
});

app.get("/api/cafes", async (request, response, next) => {
  try {
    const { search = "", categoryId = "", facilityId = "" } = request.query;
    const conditions = [];
    const values = [];

    if (search) {
      conditions.push("(c.cafe_name LIKE ? OR c.address LIKE ? OR c.description LIKE ?)");
      const term = `%${String(search).slice(0, 100)}%`;
      values.push(term, term, term);
    }
    if (categoryId) {
      const id = Number(categoryId);
      if (!Number.isInteger(id) || id < 1) {
        return response.status(400).json({ message: "categoryId harus berupa bilangan bulat positif." });
      }
      conditions.push("c.category_id = ?");
      values.push(id);
    }
    if (facilityId) {
      const id = Number(facilityId);
      if (!Number.isInteger(id) || id < 1) {
        return response.status(400).json({ message: "facilityId harus berupa bilangan bulat positif." });
      }
      conditions.push(
        "EXISTS (SELECT 1 FROM cafe_facilities cf WHERE cf.cafe_id = c.cafe_id AND cf.facility_id = ?)",
      );
      values.push(id);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const [rows] = await pool.query(
      `SELECT
        c.cafe_id,
        c.cafe_name,
        c.address,
        c.latitude,
        c.longitude,
        c.price_range,
        c.opening_hours,
        c.description,
        cat.category_id,
        cat.category_name,
        COALESCE((
          SELECT GROUP_CONCAT(f.facility_name ORDER BY f.facility_name SEPARATOR '||')
          FROM cafe_facilities cf
          JOIN facilities f ON f.facility_id = cf.facility_id
          WHERE cf.cafe_id = c.cafe_id
        ), '') AS facility_names,
        EXISTS (
          SELECT 1 FROM promotions p
          WHERE p.cafe_id = c.cafe_id
            AND p.is_featured = 1
            AND (p.start_date IS NULL OR p.start_date <= CURDATE())
            AND (p.end_date IS NULL OR p.end_date >= CURDATE())
        ) AS is_featured,
        (
          SELECT p.promotion_name
          FROM promotions p
          WHERE p.cafe_id = c.cafe_id
            AND (p.start_date IS NULL OR p.start_date <= CURDATE())
            AND (p.end_date IS NULL OR p.end_date >= CURDATE())
          ORDER BY p.is_featured DESC, p.start_date DESC, p.promotion_id DESC
          LIMIT 1
        ) AS active_promotion
      FROM cafes c
      JOIN categories cat ON cat.category_id = c.category_id
      ${where}
      ORDER BY is_featured DESC, c.cafe_name ASC`,
      values,
    );
    response.json(
      rows.map((row) => ({
        ...row,
        latitude: Number(row.latitude),
        longitude: Number(row.longitude),
        is_featured: Boolean(row.is_featured),
        facilities: row.facility_names ? row.facility_names.split("||") : [],
      })),
    );
  } catch (error) {
    next(error);
  }
});

app.get("/api/cafes/:id", async (request, response, next) => {
  const id = Number(request.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return response.status(400).json({ message: "ID kafe tidak valid." });
  }
  try {
    const [rows] = await pool.query(
      `SELECT
        c.cafe_id, c.cafe_name, c.address, c.latitude, c.longitude,
        c.price_range, c.opening_hours, c.description,
        cat.category_id, cat.category_name,
        COALESCE((
          SELECT GROUP_CONCAT(f.facility_name ORDER BY f.facility_name SEPARATOR '||')
          FROM cafe_facilities cf
          JOIN facilities f ON f.facility_id = cf.facility_id
          WHERE cf.cafe_id = c.cafe_id
        ), '') AS facility_names
      FROM cafes c
      JOIN categories cat ON cat.category_id = c.category_id
      WHERE c.cafe_id = ?
      `,
      [id],
    );
    if (!rows.length) return response.status(404).json({ message: "Kafe tidak ditemukan." });
    const cafe = rows[0];
    response.json({
      ...cafe,
      latitude: Number(cafe.latitude),
      longitude: Number(cafe.longitude),
      facilities: cafe.facility_names ? cafe.facility_names.split("||") : [],
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/promotions", async (_request, response, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT
        p.promotion_id, p.promotion_name, p.promotion_type, p.start_date, p.end_date,
        p.is_featured, c.cafe_id, c.cafe_name
      FROM promotions p
      JOIN cafes c ON c.cafe_id = p.cafe_id
      WHERE (p.start_date IS NULL OR p.start_date <= CURDATE())
        AND (p.end_date IS NULL OR p.end_date >= CURDATE())
      ORDER BY p.is_featured DESC, p.start_date DESC, p.promotion_id DESC`,
    );
    response.json(rows.map((row) => ({ ...row, is_featured: Boolean(row.is_featured) })));
  } catch (error) {
    next(error);
  }
});

app.use((error, _request, response, _next) => {
  console.error(error);
  response.status(500).json({ message: "Terjadi kesalahan pada server." });
});

const server = app.listen(port, () => {
  console.log(`Coffice API berjalan di http://localhost:${port}`);
});

async function shutdown() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

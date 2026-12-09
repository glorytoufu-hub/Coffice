import { Router } from "express";
import pool from "../db.js";
import { asyncRoute, positiveId, HttpError } from "../http.js";
import { hasReviewsTable, hasWorkspaceBookingSchema } from "../databaseFeatures.js";
import { getPublicMenus } from "../workspaceBooking.js";

const router = Router();

router.get("/categories", asyncRoute(async (_request, response) => {
  const [rows] = await pool.query(
    "SELECT category_id, category_name FROM categories ORDER BY category_name",
  );
  response.json(rows);
}));

router.get("/facilities", asyncRoute(async (_request, response) => {
  const [rows] = await pool.query(
    "SELECT facility_id, facility_name FROM facilities ORDER BY facility_name",
  );
  response.json(rows);
}));

router.get("/cafes", asyncRoute(async (request, response) => {
  const reviewsAvailable = await hasReviewsTable();
  const { search = "", categoryId = "", facilityId = "" } = request.query;
  const conditions = [];
  const values = [];
  if (search) {
    conditions.push("(c.cafe_name LIKE ? OR c.address LIKE ? OR c.description LIKE ?)");
    const term = `%${String(search).slice(0, 100)}%`;
    values.push(term, term, term);
  }
  if (categoryId) {
    conditions.push("c.category_id = ?");
    values.push(positiveId(categoryId, "categoryId"));
  }
  if (facilityId) {
    const id = positiveId(facilityId, "facilityId");
    conditions.push(
      "EXISTS (SELECT 1 FROM cafe_facilities cf WHERE cf.cafe_id = c.cafe_id AND cf.facility_id = ?)",
    );
    values.push(id);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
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
      ), '') AS facility_names,
      EXISTS (
        SELECT 1 FROM promotions p
        WHERE p.cafe_id = c.cafe_id AND p.is_featured = 1
          AND (p.start_date IS NULL OR p.start_date <= CURDATE())
          AND (p.end_date IS NULL OR p.end_date >= CURDATE())
      ) AS is_featured,
      (
        SELECT p.promotion_name FROM promotions p
        WHERE p.cafe_id = c.cafe_id
          AND (p.start_date IS NULL OR p.start_date <= CURDATE())
          AND (p.end_date IS NULL OR p.end_date >= CURDATE())
        ORDER BY p.is_featured DESC, p.start_date DESC, p.promotion_id DESC LIMIT 1
      ) AS active_promotion,
      ${reviewsAvailable ? "(SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.cafe_id = c.cafe_id)" : "NULL"} AS average_rating,
      ${reviewsAvailable ? "(SELECT COUNT(*) FROM reviews r WHERE r.cafe_id = c.cafe_id)" : "0"} AS review_count
    FROM cafes c
    JOIN categories cat ON cat.category_id = c.category_id
    ${where}
    ORDER BY is_featured DESC, c.cafe_name ASC`,
    values,
  );
  response.json(rows.map((row) => ({
    ...row,
    latitude: row.latitude == null ? null : Number(row.latitude),
    longitude: row.longitude == null ? null : Number(row.longitude),
    is_featured: Boolean(row.is_featured),
    average_rating: row.average_rating == null ? null : Number(row.average_rating),
    facilities: row.facility_names ? row.facility_names.split("||") : [],
  })));
}));

router.get("/cafes/:id/reviews", asyncRoute(async (request, response) => {
  if (!await hasReviewsTable()) {
    throw new HttpError(503, "Fitur ulasan tersedia setelah migration database dijalankan.");
  }
  const cafeId = positiveId(request.params.id, "ID kafe");
  const [cafes] = await pool.query("SELECT cafe_id FROM cafes WHERE cafe_id = ?", [cafeId]);
  if (!cafes.length) throw new HttpError(404, "Kafe tidak ditemukan.");
  const [rows] = await pool.query(
    `SELECT r.review_id, r.cafe_id, r.rating, r.review_text,
      r.created_at, r.updated_at, r.owner_reply, r.owner_reply_updated_at,
      customer.username AS customer_username, owner.username AS owner_username
    FROM reviews r
    JOIN users customer ON customer.user_id = r.customer_user_id
    LEFT JOIN users owner ON owner.user_id = r.owner_reply_by_user_id
    WHERE r.cafe_id = ?
    ORDER BY r.created_at DESC, r.review_id DESC`,
    [cafeId],
  );
  response.json(rows);
}));

router.get("/cafes/:id/menus", asyncRoute(async (request, response) => {
  const cafeId = positiveId(request.params.id, "ID kafe");
  const [cafes] = await pool.query("SELECT cafe_id FROM cafes WHERE cafe_id = ?", [cafeId]);
  if (!cafes.length) throw new HttpError(404, "Kafe tidak ditemukan.");
  response.json(await getPublicMenus(cafeId));
}));

router.get("/cafes/:id", asyncRoute(async (request, response) => {
  const reviewsAvailable = await hasReviewsTable();
  const bookingSchemaAvailable = await hasWorkspaceBookingSchema();
  const id = positiveId(request.params.id, "ID kafe");
  const [rows] = await pool.query(
    `SELECT c.cafe_id, c.cafe_name, c.address, c.latitude, c.longitude,
      c.price_range, c.opening_hours, c.description,
      ${bookingSchemaAvailable
        ? "c.workspace_hourly_rate, c.workspace_capacity"
        : "NULL AS workspace_hourly_rate, NULL AS workspace_capacity"},
      cat.category_id, cat.category_name,
      COALESCE((
        SELECT GROUP_CONCAT(f.facility_name ORDER BY f.facility_name SEPARATOR '||')
        FROM cafe_facilities cf
        JOIN facilities f ON f.facility_id = cf.facility_id
        WHERE cf.cafe_id = c.cafe_id
      ), '') AS facility_names,
      (
        SELECT p.promotion_name FROM promotions p
        WHERE p.cafe_id = c.cafe_id
          AND (p.start_date IS NULL OR p.start_date <= CURDATE())
          AND (p.end_date IS NULL OR p.end_date >= CURDATE())
        ORDER BY p.is_featured DESC, p.start_date DESC, p.promotion_id DESC LIMIT 1
      ) AS active_promotion,
      ${reviewsAvailable ? "(SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.cafe_id = c.cafe_id)" : "NULL"} AS average_rating,
      ${reviewsAvailable ? "(SELECT COUNT(*) FROM reviews r WHERE r.cafe_id = c.cafe_id)" : "0"} AS review_count
    FROM cafes c
    JOIN categories cat ON cat.category_id = c.category_id
    WHERE c.cafe_id = ?`,
    [id],
  );
  if (!rows.length) throw new HttpError(404, "Kafe tidak ditemukan.");
  const cafe = rows[0];
  response.json({
    ...cafe,
    latitude: cafe.latitude == null ? null : Number(cafe.latitude),
    longitude: cafe.longitude == null ? null : Number(cafe.longitude),
    average_rating: cafe.average_rating == null ? null : Number(cafe.average_rating),
    workspace_booking_enabled: bookingSchemaAvailable,
    workspace_hourly_rate: cafe.workspace_hourly_rate == null
      ? null
      : String(cafe.workspace_hourly_rate),
    workspace_capacity: cafe.workspace_capacity == null ? null : Number(cafe.workspace_capacity),
    facilities: cafe.facility_names ? cafe.facility_names.split("||") : [],
  });
}));

router.get("/promotions", asyncRoute(async (_request, response) => {
  const [rows] = await pool.query(
    `SELECT p.promotion_id, p.promotion_name, p.promotion_type,
      DATE_FORMAT(p.start_date, '%Y-%m-%d') AS start_date,
      DATE_FORMAT(p.end_date, '%Y-%m-%d') AS end_date,
      p.is_featured, c.cafe_id, c.cafe_name
    FROM promotions p
    JOIN cafes c ON c.cafe_id = p.cafe_id
    WHERE (p.start_date IS NULL OR p.start_date <= CURDATE())
      AND (p.end_date IS NULL OR p.end_date >= CURDATE())
    ORDER BY p.is_featured DESC, p.start_date DESC, p.promotion_id DESC`,
  );
  response.json(rows.map((row) => ({ ...row, is_featured: Boolean(row.is_featured) })));
}));

export default router;

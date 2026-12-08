import { Router } from "express";
import pool from "../db.js";
import { authenticate, requireRole } from "../auth.js";
import { saveCafe } from "../cafes.js";
import { asyncRoute, HttpError, positiveId, requiredText, validatePromotion } from "../http.js";
import {
  createOwnerMenu,
  disableOwnerMenu,
  getOwnerBookings,
  getOwnerMenus,
  getOwnerWorkspaceSettings,
  updateOwnerBookingStatus,
  updateOwnerMenu,
  updateOwnerWorkspaceSettings,
} from "../workspaceBooking.js";

const router = Router();
router.use(authenticate, requireRole("cafe_owner"));

router.get("/workspace-settings", asyncRoute(async (request, response) => {
  response.json(await getOwnerWorkspaceSettings(request.user.user_id));
}));

router.put("/workspace-settings", asyncRoute(async (request, response) => {
  response.json(await updateOwnerWorkspaceSettings(request.user.user_id, request.body));
}));

router.get("/menus", asyncRoute(async (request, response) => {
  response.json(await getOwnerMenus(request.user.user_id));
}));

router.post("/menus", asyncRoute(async (request, response) => {
  response.status(201).json(await createOwnerMenu(request.user.user_id, request.body));
}));

router.put("/menus/:id", asyncRoute(async (request, response) => {
  response.json(await updateOwnerMenu(
    request.user.user_id,
    positiveId(request.params.id, "ID menu"),
    request.body,
  ));
}));

router.delete("/menus/:id", asyncRoute(async (request, response) => {
  response.json(await disableOwnerMenu(
    request.user.user_id,
    positiveId(request.params.id, "ID menu"),
  ));
}));

router.get("/bookings", asyncRoute(async (request, response) => {
  response.json(await getOwnerBookings(request.user.user_id));
}));

router.patch("/bookings/:id/status", asyncRoute(async (request, response) => {
  response.json(await updateOwnerBookingStatus(
    request.user.user_id,
    positiveId(request.params.id, "ID booking"),
    request.body.status,
  ));
}));

router.get("/dashboard", asyncRoute(async (request, response) => {
  const [rows] = await pool.query(
    `SELECT c.cafe_id, c.cafe_name, c.address, c.latitude, c.longitude,
      c.price_range, c.opening_hours, c.description, c.category_id,
      cat.category_name,
      (SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.cafe_id = c.cafe_id) AS average_rating,
      (SELECT COUNT(*) FROM reviews r WHERE r.cafe_id = c.cafe_id) AS review_count
    FROM cafes c JOIN categories cat ON cat.category_id = c.category_id
    WHERE c.owner_user_id = ? LIMIT 1`,
    [request.user.user_id],
  );
  response.json({ registered: Boolean(rows.length), cafe: rows[0] || null });
}));

router.get("/cafe", asyncRoute(async (request, response) => {
  const [rows] = await pool.query(
    `SELECT c.cafe_id, c.category_id, c.cafe_name, c.address, c.latitude, c.longitude,
      c.price_range, c.opening_hours, c.description,
      COALESCE((
        SELECT GROUP_CONCAT(cf.facility_id ORDER BY cf.facility_id SEPARATOR ',')
        FROM cafe_facilities cf WHERE cf.cafe_id = c.cafe_id
      ), '') AS facility_ids
    FROM cafes c WHERE c.owner_user_id = ? LIMIT 1`,
    [request.user.user_id],
  );
  if (!rows.length) throw new HttpError(404, "Akun Anda belum mendaftarkan kafe.");
  response.json({
    ...rows[0],
    latitude: Number(rows[0].latitude),
    longitude: Number(rows[0].longitude),
    facility_ids: rows[0].facility_ids ? rows[0].facility_ids.split(",").map(Number) : [],
  });
}));

router.post("/cafe", asyncRoute(async (request, response) => {
  try {
    const cafeId = await saveCafe({ body: request.body, ownerUserId: request.user.user_id });
    response.status(201).json({ cafe_id: cafeId });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      throw new HttpError(409, "Setiap Cafe Owner hanya dapat mendaftarkan satu kafe.");
    }
    throw error;
  }
}));

router.put("/cafe", asyncRoute(async (request, response) => {
  const [rows] = await pool.query(
    "SELECT cafe_id FROM cafes WHERE owner_user_id = ? LIMIT 1",
    [request.user.user_id],
  );
  if (!rows.length) throw new HttpError(404, "Daftarkan kafe terlebih dahulu.");
  const cafeId = await saveCafe({
    body: request.body,
    cafeId: rows[0].cafe_id,
    ownerUserId: request.user.user_id,
  });
  response.json({ cafe_id: cafeId });
}));

router.get("/promotions", asyncRoute(async (request, response) => {
  const [rows] = await pool.query(
    `SELECT p.promotion_id, p.cafe_id, c.cafe_name, p.promotion_name, p.promotion_type,
      DATE_FORMAT(p.start_date, '%Y-%m-%d') AS start_date,
      DATE_FORMAT(p.end_date, '%Y-%m-%d') AS end_date, p.is_featured
    FROM promotions p JOIN cafes c ON c.cafe_id = p.cafe_id
    WHERE c.owner_user_id = ?
    ORDER BY p.start_date DESC, p.promotion_id DESC`,
    [request.user.user_id],
  );
  response.json(rows);
}));

router.post("/promotions", asyncRoute(async (request, response) => {
  const promotion = validatePromotion(request.body);
  const [cafes] = await pool.query(
    "SELECT cafe_id FROM cafes WHERE owner_user_id = ? LIMIT 1",
    [request.user.user_id],
  );
  if (!cafes.length) throw new HttpError(409, "Daftarkan kafe sebelum membuat promosi.");
  const [result] = await pool.query(
    `INSERT INTO promotions
      (cafe_id, promotion_name, promotion_type, start_date, end_date, is_featured)
    VALUES (?, ?, ?, ?, ?, 0)`,
    [cafes[0].cafe_id, promotion.promotion_name, promotion.promotion_type, promotion.start_date, promotion.end_date],
  );
  response.status(201).json({ promotion_id: result.insertId });
}));

router.put("/promotions/:id", asyncRoute(async (request, response) => {
  const promotionId = positiveId(request.params.id, "ID promosi");
  const promotion = validatePromotion(request.body, true);
  const assignments = [];
  const values = [];
  for (const key of ["promotion_name", "promotion_type", "start_date", "end_date"]) {
    if (key in promotion) {
      assignments.push(`${key} = ?`);
      values.push(promotion[key]);
    }
  }
  if (!assignments.length) throw new HttpError(400, "Tidak ada data promosi untuk diperbarui.");
  values.push(promotionId, request.user.user_id);
  const [result] = await pool.query(
    `UPDATE promotions p
    JOIN cafes c ON c.cafe_id = p.cafe_id
    SET ${assignments.join(", ")}
    WHERE p.promotion_id = ? AND c.owner_user_id = ?`,
    values,
  );
  if (!result.affectedRows) {
    const [existing] = await pool.query(
      `SELECT p.promotion_id FROM promotions p
      JOIN cafes c ON c.cafe_id = p.cafe_id
      WHERE p.promotion_id = ? AND c.owner_user_id = ?`,
      [promotionId, request.user.user_id],
    );
    if (!existing.length) throw new HttpError(404, "Promosi tidak ditemukan pada kafe milik Anda.");
  }
  response.json({ promotion_id: promotionId });
}));

router.delete("/promotions/:id", asyncRoute(async (request, response) => {
  const [result] = await pool.query(
    `DELETE p FROM promotions p
    JOIN cafes c ON c.cafe_id = p.cafe_id
    WHERE p.promotion_id = ? AND c.owner_user_id = ?`,
    [positiveId(request.params.id, "ID promosi"), request.user.user_id],
  );
  if (!result.affectedRows) throw new HttpError(404, "Promosi tidak ditemukan pada kafe milik Anda.");
  response.json({ message: "Promosi berhasil dihapus." });
}));

router.get("/reviews", asyncRoute(async (request, response) => {
  const [rows] = await pool.query(
    `SELECT r.review_id, r.cafe_id, r.rating, r.review_text,
      r.created_at, r.updated_at, r.owner_reply, r.owner_reply_by_user_id,
      r.owner_reply_updated_at, customer.username AS customer_username
    FROM reviews r
    JOIN cafes c ON c.cafe_id = r.cafe_id
    JOIN users customer ON customer.user_id = r.customer_user_id
    WHERE c.owner_user_id = ?
    ORDER BY r.created_at DESC, r.review_id DESC`,
    [request.user.user_id],
  );
  response.json(rows);
}));

router.put("/reviews/:id/reply", asyncRoute(async (request, response) => {
  const reviewId = positiveId(request.params.id, "ID ulasan");
  const reply = requiredText(request.body.reply, "Balasan", 2000);
  const [result] = await pool.query(
    `UPDATE reviews r
    JOIN cafes c ON c.cafe_id = r.cafe_id
    SET r.owner_reply = ?, r.owner_reply_by_user_id = ?, r.owner_reply_updated_at = CURRENT_TIMESTAMP
    WHERE r.review_id = ? AND c.owner_user_id = ?`,
    [reply, request.user.user_id, reviewId, request.user.user_id],
  );
  if (!result.affectedRows) {
    const [rows] = await pool.query(
      `SELECT r.review_id, r.owner_reply_by_user_id FROM reviews r
      JOIN cafes c ON c.cafe_id = r.cafe_id
      WHERE r.review_id = ? AND c.owner_user_id = ?`,
      [reviewId, request.user.user_id],
    );
    if (!rows.length) throw new HttpError(404, "Ulasan tidak ditemukan pada kafe milik Anda.");
  }
  response.json({ message: "Balasan ulasan berhasil disimpan." });
}));

router.delete("/reviews/:id/reply", asyncRoute(async (request, response) => {
  const reviewId = positiveId(request.params.id, "ID ulasan");
  const [result] = await pool.query(
    `UPDATE reviews r
    JOIN cafes c ON c.cafe_id = r.cafe_id
    SET r.owner_reply = NULL, r.owner_reply_by_user_id = NULL, r.owner_reply_updated_at = NULL
    WHERE r.review_id = ? AND c.owner_user_id = ? AND r.owner_reply_by_user_id = ?`,
    [reviewId, request.user.user_id, request.user.user_id],
  );
  if (!result.affectedRows) throw new HttpError(404, "Balasan milik Anda tidak ditemukan pada kafe ini.");
  response.json({ message: "Balasan berhasil dihapus." });
}));

export default router;

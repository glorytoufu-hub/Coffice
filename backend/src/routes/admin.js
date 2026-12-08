import { Router } from "express";
import pool from "../db.js";
import { authenticate, requireRole } from "../auth.js";
import { saveCafe } from "../cafes.js";
import { asyncRoute, HttpError, positiveId, requiredText, validatePromotion } from "../http.js";
import { getAdminBookingSummary, getAdminBookings } from "../workspaceBooking.js";

const router = Router();
router.use(authenticate, requireRole("admin"));

router.get("/bookings/summary", asyncRoute(async (_request, response) => {
  response.json(await getAdminBookingSummary());
}));

router.get("/bookings", asyncRoute(async (_request, response) => {
  response.json(await getAdminBookings());
}));

router.get("/summary", asyncRoute(async (_request, response) => {
  const [rows] = await pool.query(
    `SELECT
      (SELECT COUNT(*) FROM cafes) AS cafe_count,
      (SELECT COUNT(*) FROM users) AS user_count,
      (SELECT COUNT(*) FROM users WHERE role = 'cafe_owner') AS owner_count,
      (SELECT COUNT(*) FROM users WHERE role = 'customer') AS customer_count,
      (SELECT COUNT(*) FROM categories) AS category_count,
      (SELECT COUNT(*) FROM facilities) AS facility_count`,
  );
  response.json(rows[0]);
}));

router.get("/cafes", asyncRoute(async (_request, response) => {
  const [rows] = await pool.query(
    `SELECT c.cafe_id, c.category_id, cat.category_name, c.cafe_name, c.address,
      c.latitude, c.longitude, c.price_range, c.opening_hours, c.description,
      c.owner_user_id, u.username AS owner_username,
      COALESCE((
        SELECT GROUP_CONCAT(cf.facility_id ORDER BY cf.facility_id SEPARATOR ',')
        FROM cafe_facilities cf WHERE cf.cafe_id = c.cafe_id
      ), '') AS facility_ids
    FROM cafes c
    JOIN categories cat ON cat.category_id = c.category_id
    LEFT JOIN users u ON u.user_id = c.owner_user_id
    ORDER BY c.cafe_name`,
  );
  response.json(rows.map((cafe) => ({
    ...cafe,
    facility_ids: cafe.facility_ids ? cafe.facility_ids.split(",").map(Number) : [],
  })));
}));

router.post("/cafes", asyncRoute(async (request, response) => {
  const cafeId = await saveCafe({ body: request.body, admin: true });
  response.status(201).json({ cafe_id: cafeId });
}));

router.put("/cafes/:id", asyncRoute(async (request, response) => {
  const cafeId = await saveCafe({
    body: request.body,
    cafeId: positiveId(request.params.id, "ID kafe"),
    admin: true,
  });
  response.json({ cafe_id: cafeId });
}));

router.delete("/cafes/:id", asyncRoute(async (request, response) => {
  const [result] = await pool.query("DELETE FROM cafes WHERE cafe_id = ?", [
    positiveId(request.params.id, "ID kafe"),
  ]);
  if (!result.affectedRows) throw new HttpError(404, "Kafe tidak ditemukan.");
  response.json({ message: "Kafe dan data terkait berhasil dihapus." });
}));

router.get("/users", asyncRoute(async (_request, response) => {
  const [rows] = await pool.query(
    `SELECT user_id, username, role, is_active, created_at
    FROM users ORDER BY role, username`,
  );
  response.json(rows);
}));

router.patch("/users/:id/status", asyncRoute(async (request, response) => {
  const userId = positiveId(request.params.id, "ID pengguna");
  if (userId === request.user.user_id) {
    throw new HttpError(400, "Admin tidak dapat mengubah status akunnya sendiri.");
  }
  const active = request.body.is_active;
  if (![true, false, 1, 0].includes(active)) {
    throw new HttpError(400, "is_active harus bernilai true atau false.");
  }
  const [accounts] = await pool.query(
    "SELECT user_id FROM users WHERE user_id = ? AND role IN ('cafe_owner', 'customer')",
    [userId],
  );
  if (!accounts.length) throw new HttpError(404, "Akun Owner atau Customer tidak ditemukan.");
  await pool.query(
    "UPDATE users SET is_active = ? WHERE user_id = ? AND role IN ('cafe_owner', 'customer')",
    [active ? 1 : 0, userId],
  );
  response.json({ user_id: userId, is_active: Boolean(active) });
}));

async function listNamed(request, response, table, idColumn, nameColumn) {
  const [rows] = await pool.query(
    `SELECT ${idColumn}, ${nameColumn} FROM ${table} ORDER BY ${nameColumn}`,
  );
  response.json(rows);
}

async function saveNamed(request, response, table, idColumn, nameColumn, id = null) {
  const name = requiredText(request.body[nameColumn], nameColumn, 100);
  const params = id === null ? [name] : [name, id];
  const duplicateSql = `SELECT ${idColumn} FROM ${table} WHERE ${nameColumn} = ?${id === null ? "" : ` AND ${idColumn} <> ?`} LIMIT 1`;
  const [duplicates] = await pool.query(duplicateSql, params);
  if (duplicates.length) throw new HttpError(409, `${nameColumn} sudah digunakan.`);
  if (id === null) {
    const [result] = await pool.query(`INSERT INTO ${table} (${nameColumn}) VALUES (?)`, [name]);
    response.status(201).json({ [idColumn]: result.insertId, [nameColumn]: name });
    return;
  }
  const [result] = await pool.query(
    `UPDATE ${table} SET ${nameColumn} = ? WHERE ${idColumn} = ?`,
    [name, id],
  );
  if (!result.affectedRows) {
    const [found] = await pool.query(`SELECT ${idColumn} FROM ${table} WHERE ${idColumn} = ?`, [id]);
    if (!found.length) throw new HttpError(404, "Data tidak ditemukan.");
  }
  response.json({ [idColumn]: id, [nameColumn]: name });
}

async function deleteNamed(_request, response, table, idColumn, id) {
  try {
    const [result] = await pool.query(`DELETE FROM ${table} WHERE ${idColumn} = ?`, [id]);
    if (!result.affectedRows) throw new HttpError(404, "Data tidak ditemukan.");
    response.json({ message: "Data berhasil dihapus." });
  } catch (error) {
    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      throw new HttpError(409, "Data masih digunakan oleh kafe. Pindahkan relasinya sebelum menghapus.");
    }
    throw error;
  }
}

router.get("/categories", asyncRoute((request, response) =>
  listNamed(request, response, "categories", "category_id", "category_name")));
router.post("/categories", asyncRoute((request, response) =>
  saveNamed(request, response, "categories", "category_id", "category_name")));
router.put("/categories/:id", asyncRoute((request, response) =>
  saveNamed(request, response, "categories", "category_id", "category_name", positiveId(request.params.id))));
router.delete("/categories/:id", asyncRoute((request, response) =>
  deleteNamed(request, response, "categories", "category_id", positiveId(request.params.id))));

router.get("/facilities", asyncRoute((request, response) =>
  listNamed(request, response, "facilities", "facility_id", "facility_name")));
router.post("/facilities", asyncRoute((request, response) =>
  saveNamed(request, response, "facilities", "facility_id", "facility_name")));
router.put("/facilities/:id", asyncRoute((request, response) =>
  saveNamed(request, response, "facilities", "facility_id", "facility_name", positiveId(request.params.id))));
router.delete("/facilities/:id", asyncRoute((request, response) =>
  deleteNamed(request, response, "facilities", "facility_id", positiveId(request.params.id))));

router.get("/promotions", asyncRoute(async (_request, response) => {
  const [rows] = await pool.query(
    `SELECT p.promotion_id, p.cafe_id, c.cafe_name, p.promotion_name, p.promotion_type,
      DATE_FORMAT(p.start_date, '%Y-%m-%d') AS start_date,
      DATE_FORMAT(p.end_date, '%Y-%m-%d') AS end_date, p.is_featured
    FROM promotions p JOIN cafes c ON c.cafe_id = p.cafe_id
    ORDER BY p.start_date DESC, p.promotion_id DESC`,
  );
  response.json(rows);
}));

router.post("/promotions", asyncRoute(async (request, response) => {
  const cafeId = positiveId(request.body.cafe_id, "ID kafe");
  const promotion = validatePromotion(request.body);
  const [result] = await pool.query(
    `INSERT INTO promotions
      (cafe_id, promotion_name, promotion_type, start_date, end_date, is_featured)
    VALUES (?, ?, ?, ?, ?, ?)`,
    [cafeId, promotion.promotion_name, promotion.promotion_type, promotion.start_date, promotion.end_date, promotion.is_featured ?? 0],
  );
  response.status(201).json({ promotion_id: result.insertId });
}));

router.put("/promotions/:id", asyncRoute(async (request, response) => {
  const promotionId = positiveId(request.params.id, "ID promosi");
  const promotion = validatePromotion(request.body, true);
  const assignments = [];
  const values = [];
  for (const key of ["promotion_name", "promotion_type", "start_date", "end_date", "is_featured"]) {
    if (key in promotion) {
      assignments.push(`${key} = ?`);
      values.push(promotion[key]);
    }
  }
  if ("cafe_id" in request.body) {
    assignments.push("cafe_id = ?");
    values.push(positiveId(request.body.cafe_id, "ID kafe"));
  }
  if (!assignments.length) throw new HttpError(400, "Tidak ada data promosi untuk diperbarui.");
  values.push(promotionId);
  const [result] = await pool.query(
    `UPDATE promotions SET ${assignments.join(", ")} WHERE promotion_id = ?`,
    values,
  );
  if (!result.affectedRows) {
    const [found] = await pool.query("SELECT promotion_id FROM promotions WHERE promotion_id = ?", [promotionId]);
    if (!found.length) throw new HttpError(404, "Promosi tidak ditemukan.");
  }
  response.json({ promotion_id: promotionId });
}));

router.delete("/promotions/:id", asyncRoute(async (request, response) => {
  const [result] = await pool.query(
    "DELETE FROM promotions WHERE promotion_id = ?",
    [positiveId(request.params.id, "ID promosi")],
  );
  if (!result.affectedRows) throw new HttpError(404, "Promosi tidak ditemukan.");
  response.json({ message: "Promosi berhasil dihapus." });
}));

export default router;

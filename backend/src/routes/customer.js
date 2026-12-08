import { Router } from "express";
import pool from "../db.js";
import { asyncRoute, HttpError, positiveId, requiredText } from "../http.js";
import { authenticate, requireRole } from "../auth.js";
import {
  createCustomerBooking,
  getCustomerBooking,
  getCustomerBookings,
} from "../workspaceBooking.js";

const router = Router();
router.use(authenticate, requireRole("customer"));

router.get("/bookings", asyncRoute(async (request, response) => {
  response.json(await getCustomerBookings(request.user.user_id));
}));

router.get("/bookings/:id", asyncRoute(async (request, response) => {
  response.json(await getCustomerBooking(
    request.user.user_id,
    positiveId(request.params.id, "ID booking"),
  ));
}));

router.post("/bookings", asyncRoute(async (request, response) => {
  const cafeId = positiveId(request.body.cafe_id, "ID kafe");
  const booking = await createCustomerBooking(request.user.user_id, cafeId, request.body);
  response.status(201).json(booking);
}));

router.get("/favorites", asyncRoute(async (request, response) => {
  const [rows] = await pool.query(
    `SELECT c.cafe_id, c.cafe_name, c.address, c.latitude, c.longitude,
      c.price_range, c.opening_hours, c.description, cat.category_id, cat.category_name,
      COALESCE((
        SELECT GROUP_CONCAT(f.facility_name ORDER BY f.facility_name SEPARATOR '||')
        FROM cafe_facilities cf JOIN facilities f ON f.facility_id = cf.facility_id
        WHERE cf.cafe_id = c.cafe_id
      ), '') AS facility_names
    FROM favorites fav
    JOIN cafes c ON c.cafe_id = fav.cafe_id
    JOIN categories cat ON cat.category_id = c.category_id
    WHERE fav.user_id = ?
    ORDER BY fav.created_at DESC`,
    [request.user.user_id],
  );
  response.json(rows.map((cafe) => ({
    ...cafe,
    latitude: Number(cafe.latitude),
    longitude: Number(cafe.longitude),
    facilities: cafe.facility_names ? cafe.facility_names.split("||") : [],
  })));
}));

router.post("/favorites/:cafeId", asyncRoute(async (request, response) => {
  const cafeId = positiveId(request.params.cafeId, "ID kafe");
  const [result] = await pool.query(
    "INSERT IGNORE INTO favorites (user_id, cafe_id) VALUES (?, ?)",
    [request.user.user_id, cafeId],
  );
  if (!result.affectedRows) {
    const [cafes] = await pool.query("SELECT cafe_id FROM cafes WHERE cafe_id = ?", [cafeId]);
    if (!cafes.length) throw new HttpError(404, "Kafe tidak ditemukan.");
  }
  response.status(result.affectedRows ? 201 : 200).json({ favorite: true });
}));

router.delete("/favorites/:cafeId", asyncRoute(async (request, response) => {
  const cafeId = positiveId(request.params.cafeId, "ID kafe");
  await pool.query(
    "DELETE FROM favorites WHERE user_id = ? AND cafe_id = ?",
    [request.user.user_id, cafeId],
  );
  response.json({ favorite: false });
}));

router.get("/reviews", asyncRoute(async (request, response) => {
  const [rows] = await pool.query(
    `SELECT r.review_id, r.cafe_id, c.cafe_name, r.rating, r.review_text,
      r.owner_reply, r.owner_reply_updated_at, r.created_at, r.updated_at
    FROM reviews r JOIN cafes c ON c.cafe_id = r.cafe_id
    WHERE r.customer_user_id = ?
    ORDER BY r.updated_at DESC`,
    [request.user.user_id],
  );
  response.json(rows);
}));

router.get("/review/:cafeId", asyncRoute(async (request, response) => {
  const cafeId = positiveId(request.params.cafeId, "ID kafe");
  const [rows] = await pool.query(
    `SELECT review_id, cafe_id, rating, review_text, owner_reply, created_at, updated_at
    FROM reviews WHERE customer_user_id = ? AND cafe_id = ? LIMIT 1`,
    [request.user.user_id, cafeId],
  );
  response.json(rows[0] || null);
}));

router.put("/reviews/:cafeId", asyncRoute(async (request, response) => {
  const cafeId = positiveId(request.params.cafeId, "ID kafe");
  const rating = Number(request.body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new HttpError(400, "Rating harus berupa bilangan bulat antara 1 dan 5.");
  }
  const reviewText = requiredText(request.body.review_text, "Ulasan", 1000);
  if (reviewText.length < 2) throw new HttpError(400, "Ulasan minimal 2 karakter.");
  const [cafes] = await pool.query("SELECT cafe_id FROM cafes WHERE cafe_id = ?", [cafeId]);
  if (!cafes.length) throw new HttpError(404, "Kafe tidak ditemukan.");
  await pool.query(
    `INSERT INTO reviews (customer_user_id, cafe_id, rating, review_text)
    VALUES (?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE rating = VALUES(rating), review_text = VALUES(review_text),
      owner_reply = NULL, owner_reply_by_user_id = NULL, owner_reply_updated_at = NULL`,
    [request.user.user_id, cafeId, rating, reviewText],
  );
  response.json({ message: "Ulasan berhasil disimpan." });
}));

router.delete("/reviews/:cafeId", asyncRoute(async (request, response) => {
  const cafeId = positiveId(request.params.cafeId, "ID kafe");
  await pool.query(
    "DELETE FROM reviews WHERE customer_user_id = ? AND cafe_id = ?",
    [request.user.user_id, cafeId],
  );
  response.json({ message: "Ulasan berhasil dihapus." });
}));

export default router;

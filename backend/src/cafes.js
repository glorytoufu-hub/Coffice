import pool from "./db.js";
import { HttpError, validateCafe } from "./http.js";

export async function saveCafe({ body, cafeId = null, ownerUserId = null, admin = false }) {
  const cafe = validateCafe(body, cafeId !== null);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    let id = cafeId;
    if (cafeId !== null) {
      const [existing] = await connection.query(
        "SELECT cafe_id, owner_user_id FROM cafes WHERE cafe_id = ? FOR UPDATE",
        [cafeId],
      );
      if (!existing.length) throw new HttpError(404, "Kafe tidak ditemukan.");
      if (!admin && existing[0].owner_user_id !== ownerUserId) {
        throw new HttpError(404, "Kafe tidak ditemukan atau bukan milik akun Anda.");
      }

      const assignments = [];
      const values = [];
      for (const key of ["cafe_name", "address", "latitude", "longitude", "price_range", "opening_hours", "description", "category_id"]) {
        if (!(key in cafe)) continue;
        assignments.push(`${key} = ?`);
        values.push(cafe[key]);
      }
      if (admin && "owner_user_id" in body) {
        const assignedOwnerId = body.owner_user_id == null || body.owner_user_id === ""
          ? null
          : Number(body.owner_user_id);
        if (assignedOwnerId !== null) {
          if (!Number.isInteger(assignedOwnerId) || assignedOwnerId < 1) {
            throw new HttpError(400, "Pemilik kafe tidak valid.");
          }
          const [owners] = await connection.query(
            "SELECT user_id FROM users WHERE user_id = ? AND role = 'cafe_owner' AND is_active = 1",
            [assignedOwnerId],
          );
          if (!owners.length) throw new HttpError(400, "Akun pemilik tidak ditemukan atau tidak aktif.");
        }
        assignments.push("owner_user_id = ?");
        values.push(assignedOwnerId);
      }
      if (assignments.length) {
        values.push(cafeId);
        await connection.query(`UPDATE cafes SET ${assignments.join(", ")} WHERE cafe_id = ?`, values);
      }
      id = cafeId;
    } else {
      if (!admin && ownerUserId === null) throw new HttpError(403, "Akun Owner tidak valid.");
      let assignedOwnerId = ownerUserId;
      if (admin && body.owner_user_id != null && body.owner_user_id !== "") {
        assignedOwnerId = Number(body.owner_user_id);
        if (!Number.isInteger(assignedOwnerId) || assignedOwnerId < 1) {
          throw new HttpError(400, "Pemilik kafe tidak valid.");
        }
        const [owners] = await connection.query(
          "SELECT user_id FROM users WHERE user_id = ? AND role = 'cafe_owner' AND is_active = 1",
          [assignedOwnerId],
        );
        if (!owners.length) throw new HttpError(400, "Akun pemilik tidak ditemukan atau tidak aktif.");
      }
      const [result] = await connection.query(
        `INSERT INTO cafes
          (category_id, cafe_name, address, latitude, longitude, price_range, opening_hours, description, owner_user_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          cafe.category_id, cafe.cafe_name, cafe.address, cafe.latitude, cafe.longitude,
          cafe.price_range, cafe.opening_hours, cafe.description, assignedOwnerId,
        ],
      );
      id = result.insertId;
    }

    if ("facility_ids" in cafe) {
      for (const facilityId of cafe.facility_ids) {
        const [rows] = await connection.query(
          "SELECT facility_id FROM facilities WHERE facility_id = ?",
          [facilityId],
        );
        if (!rows.length) throw new HttpError(400, `Fasilitas ${facilityId} tidak ditemukan.`);
      }
      await connection.query("DELETE FROM cafe_facilities WHERE cafe_id = ?", [id]);
      if (cafe.facility_ids.length) {
        await connection.query(
          "INSERT INTO cafe_facilities (cafe_id, facility_id) VALUES ?",
          [cafe.facility_ids.map((facilityId) => [id, facilityId])],
        );
      }
    }
    await connection.commit();
    return id;
  } catch (error) {
    await connection.rollback();
    if (error.code === "ER_DUP_ENTRY") {
      throw new HttpError(409, "Akun Owner sudah memiliki satu kafe.");
    }
    if (error.code === "ER_NO_REFERENCED_ROW_2") {
      throw new HttpError(400, "Kategori atau fasilitas yang dipilih tidak ditemukan.");
    }
    throw error;
  } finally {
    connection.release();
  }
}

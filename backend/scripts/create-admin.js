import "dotenv/config";
import bcrypt from "bcryptjs";
import pool from "../src/db.js";

try {
  const password = process.env.ADMIN_INITIAL_PASSWORD;
  if (!password || Buffer.byteLength(password, "utf8") < 10 || Buffer.byteLength(password, "utf8") > 72) {
    throw new Error("Atur ADMIN_INITIAL_PASSWORD sementara (10–72 byte) sebelum menjalankan perintah ini.");
  }
  const [existing] = await pool.query(
    "SELECT user_id, role FROM users WHERE username = 'admin' LIMIT 1",
  );
  if (existing.length) {
    throw new Error(existing[0].role === "admin"
      ? "Akun Admin sudah ada. Script tidak akan mengubah atau mereset password-nya."
      : "Username admin telah digunakan akun non-Admin. Akun tersebut tidak diubah; minta administrator basis data memeriksanya.");
  }
  const passwordHash = await bcrypt.hash(password, 12);
  await pool.query(
    "INSERT INTO users (username, password_hash, role) VALUES ('admin', ?, 'admin')",
    [passwordHash],
  );
  console.log("Akun Admin berhasil dibuat. Hapus ADMIN_INITIAL_PASSWORD dari environment setelah selesai.");
} catch (error) {
  console.error(`Gagal membuat Admin: ${error.message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}

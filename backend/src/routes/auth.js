import { Router } from "express";
import bcrypt from "bcryptjs";
import pool from "../db.js";
import { authenticate, createSessionToken, ensureAuthConfigured, SESSION_COOKIE } from "../auth.js";
import { asyncRoute, HttpError, requiredText } from "../http.js";

const router = Router();
const SESSION_MAX_AGE = 8 * 60 * 60 * 1000;

function setSessionCookie(response, user) {
  response.cookie(SESSION_COOKIE, createSessionToken(user), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_MAX_AGE,
    path: "/",
  });
}

router.post("/register", ensureAuthConfigured, asyncRoute(async (request, response) => {
  const username = requiredText(request.body.username, "Username", 50);
  const password = request.body.password;
  const role = request.body.role;
  if (!/^[A-Za-z0-9._-]{3,50}$/.test(username)) {
    throw new HttpError(400, "Username harus 3–50 karakter dan hanya berisi huruf, angka, titik, garis bawah, atau tanda hubung.");
  }
  if (username.toLowerCase() === "admin") {
    throw new HttpError(400, "Username admin hanya dapat digunakan oleh akun administrator.");
  }
  if (!["cafe_owner", "customer"].includes(role)) {
    throw new HttpError(400, "Registrasi hanya tersedia untuk Cafe Owner atau Customer.");
  }
  if (typeof password !== "string" || Buffer.byteLength(password, "utf8") < 10 || Buffer.byteLength(password, "utf8") > 72) {
    throw new HttpError(400, "Password harus memiliki panjang 10–72 byte.");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const [result] = await pool.query(
      "INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)",
      [username, passwordHash, role],
    );
    const user = { user_id: result.insertId, username, role };
    setSessionCookie(response, user);
    response.status(201).json({ user });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") throw new HttpError(409, "Username sudah digunakan.");
    throw error;
  }
}));

router.post("/login", ensureAuthConfigured, asyncRoute(async (request, response) => {
  const username = requiredText(request.body.username, "Username", 50);
  if (typeof request.body.password !== "string" || !request.body.password) {
    throw new HttpError(400, "Password wajib diisi.");
  }
  const [rows] = await pool.query(
    "SELECT user_id, username, password_hash, role, is_active FROM users WHERE username = ? LIMIT 1",
    [username],
  );
  const user = rows[0];
  if (!user || !await bcrypt.compare(request.body.password, user.password_hash)) {
    throw new HttpError(401, "Username atau password salah.");
  }
  if (!user.is_active) throw new HttpError(403, "Akun ini sedang dinonaktifkan.");
  setSessionCookie(response, user);
  response.json({ user: { user_id: user.user_id, username: user.username, role: user.role } });
}));

router.get("/me", authenticate, (request, response) => {
  response.json({ user: request.user });
});

router.post("/logout", (_request, response) => {
  response.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
  response.json({ message: "Berhasil logout." });
});

export default router;

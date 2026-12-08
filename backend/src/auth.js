import jwt from "jsonwebtoken";
import pool from "./db.js";
import { asyncRoute, HttpError } from "./http.js";

export const SESSION_COOKIE = "coffice_session";

export function ensureAuthConfigured(_request, _response, next) {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    return next(new HttpError(503, "Autentikasi belum dikonfigurasi. Atur JWT_SECRET minimal 32 karakter di backend/.env."));
  }
  next();
}

function readCookie(request, name) {
  const cookies = request.headers.cookie || "";
  const entry = cookies.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  if (!entry) return null;
  try {
    return decodeURIComponent(entry.slice(name.length + 1));
  } catch {
    return null;
  }
}

export const authenticate = [
  ensureAuthConfigured,
  asyncRoute(async (request, _response, next) => {
    const bearer = request.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    const token = bearer || readCookie(request, SESSION_COOKIE);
    if (!token) throw new HttpError(401, "Silakan login untuk melanjutkan.");

    let claims;
    try {
      claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    } catch {
      throw new HttpError(401, "Sesi login tidak valid atau sudah berakhir. Silakan login kembali.");
    }

    const userId = Number(claims.sub);
    if (!Number.isInteger(userId) || userId < 1) {
      throw new HttpError(401, "Sesi login tidak valid. Silakan login kembali.");
    }
    const [rows] = await pool.query(
      "SELECT user_id, username, role, is_active FROM users WHERE user_id = ? LIMIT 1",
      [userId],
    );
    if (!rows.length || !rows[0].is_active) {
      throw new HttpError(401, "Akun tidak aktif atau tidak ditemukan.");
    }
    request.user = rows[0];
    next();
  }),
];

export function requireRole(...roles) {
  return (request, _response, next) => {
    if (!request.user || !roles.includes(request.user.role)) {
      return next(new HttpError(403, "Anda tidak memiliki izin untuk mengakses fitur ini."));
    }
    next();
  };
}

export function createSessionToken(user) {
  return jwt.sign(
    { sub: String(user.user_id) },
    process.env.JWT_SECRET,
    { algorithm: "HS256", expiresIn: "8h" },
  );
}

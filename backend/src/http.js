export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const asyncRoute = (handler) => (request, response, next) =>
  Promise.resolve(handler(request, response, next)).catch(next);

export function positiveId(value, label = "ID") {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) {
    throw new HttpError(400, `${label} harus berupa bilangan bulat positif.`);
  }
  return id;
}

export function requiredText(value, label, maxLength) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    throw new HttpError(400, `${label} wajib diisi (maksimal ${maxLength} karakter).`);
  }
  return value.trim();
}

export function optionalText(value, label, maxLength) {
  if (value == null || value === "") return null;
  if (typeof value !== "string" || value.trim().length > maxLength) {
    throw new HttpError(400, `${label} maksimal ${maxLength} karakter.`);
  }
  return value.trim() || null;
}

export function validateCafe(body, partial = false) {
  const cafe = {};
  const fields = [
    ["cafe_name", "Nama kafe", 150],
    ["address", "Alamat", 5000],
    ["description", "Deskripsi", 5000],
    ["price_range", "Kisaran harga", 50],
    ["opening_hours", "Jam operasional", 100],
  ];

  for (const [key, label, limit] of fields) {
    if (partial && !(key in body)) continue;
    cafe[key] = key === "description" || key === "price_range" || key === "opening_hours"
      ? optionalText(body[key], label, limit)
      : requiredText(body[key], label, limit);
  }

  if (!partial || "category_id" in body) {
    cafe.category_id = positiveId(body.category_id, "Kategori");
  }
  for (const key of ["latitude", "longitude"]) {
    if (partial && !(key in body)) continue;
    const value = Number(body[key]);
    const min = key === "latitude" ? -90 : -180;
    const max = key === "latitude" ? 90 : 180;
    if (!Number.isFinite(value) || value < min || value > max) {
      throw new HttpError(400, `${key} berada di luar rentang koordinat yang valid.`);
    }
    cafe[key] = value;
  }

  if (!partial || "facility_ids" in body) {
    if (!Array.isArray(body.facility_ids)) {
      throw new HttpError(400, "facility_ids harus berupa daftar ID fasilitas.");
    }
    cafe.facility_ids = [...new Set(body.facility_ids.map((value) => positiveId(value, "Fasilitas")))];
  }
  return cafe;
}

export function validatePromotion(body, partial = false) {
  const promotion = {};
  for (const [key, label, limit] of [
    ["promotion_name", "Nama promosi", 150],
    ["promotion_type", "Jenis promosi", 50],
  ]) {
    if (partial && !(key in body)) continue;
    promotion[key] = key === "promotion_name"
      ? requiredText(body[key], label, limit)
      : optionalText(body[key], label, limit);
  }
  for (const key of ["start_date", "end_date"]) {
    if (partial && !(key in body)) continue;
    const value = optionalText(body[key], key, 10);
    if (value) {
      const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : null;
      if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== value) {
        throw new HttpError(400, `${key} harus menggunakan format YYYY-MM-DD.`);
      }
    }
    promotion[key] = value;
  }
  if (promotion.start_date && promotion.end_date && promotion.end_date < promotion.start_date) {
    throw new HttpError(400, "Tanggal akhir promosi tidak boleh sebelum tanggal mulai.");
  }
  if ("is_featured" in body) {
    if (![true, false, 1, 0].includes(body.is_featured)) {
      throw new HttpError(400, "is_featured harus bernilai true atau false.");
    }
    promotion.is_featured = body.is_featured ? 1 : 0;
  }
  return promotion;
}

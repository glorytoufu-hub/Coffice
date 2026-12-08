import pool from "./db.js";

let reviewsTableExists;

export async function hasReviewsTable() {
  if (reviewsTableExists !== undefined) return reviewsTableExists;
  const [rows] = await pool.query(
    `SELECT COUNT(*) > 0 AS ready
    FROM information_schema.tables
    WHERE table_schema = DATABASE() AND table_name = 'reviews'`,
  );
  reviewsTableExists = Number(rows[0].ready) === 1;
  return reviewsTableExists;
}

export function clearDatabaseFeatureCache() {
  reviewsTableExists = undefined;
}

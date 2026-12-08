import pool from "./db.js";

let reviewsTableExists;
let workspaceBookingSchemaExists;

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

export async function hasWorkspaceBookingSchema() {
  if (workspaceBookingSchemaExists !== undefined) return workspaceBookingSchemaExists;
  const [rows] = await pool.query(
    `SELECT
      (SELECT COUNT(*) FROM information_schema.tables
        WHERE table_schema = DATABASE()
          AND table_name IN ('workspace_menus', 'workspace_bookings', 'workspace_booking_items')) = 3
      AND
      (SELECT COUNT(*) FROM information_schema.columns
        WHERE table_schema = DATABASE() AND table_name = 'cafes'
          AND column_name IN ('workspace_hourly_rate', 'workspace_capacity')) = 2 AS ready`,
  );
  workspaceBookingSchemaExists = Number(rows[0].ready) === 1;
  return workspaceBookingSchemaExists;
}

export function clearDatabaseFeatureCache() {
  reviewsTableExists = undefined;
  workspaceBookingSchemaExists = undefined;
}

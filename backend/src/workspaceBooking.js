import pool from "./db.js";
import { hasWorkspaceBookingSchema } from "./databaseFeatures.js";
import { HttpError } from "./http.js";
import {
  assertBookingTotalsFit,
  centsToDecimal,
  formatJakartaNow,
  assertMinimumMenuPurchase,
  calculateWorkspaceSubtotal,
  moneyToCents,
  peakConcurrentGuests,
  validateBookingInput,
  validateBookingTransition,
  validateMenuInput,
  validateWorkspaceSettings,
} from "./bookingRules.js";

const ACTIVE_CAPACITY_STATUSES = ["Pending", "Confirmed"];

export async function requireWorkspaceBookingSchema() {
  if (!await hasWorkspaceBookingSchema()) {
    throw new HttpError(503, "Fitur booking belum tersedia. Migration workspace booking harus ditinjau dan dijalankan terlebih dahulu.");
  }
}

async function transaction(operation) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await operation(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error("Gagal membatalkan transaksi booking.", rollbackError);
    }
    throw error;
  } finally {
    connection.release();
  }
}

async function getOwnerCafe(connection, userId, lock = false) {
  const [rows] = await connection.query(
    `SELECT cafe_id, workspace_hourly_rate, workspace_capacity
    FROM cafes WHERE owner_user_id = ? LIMIT 1${lock ? " FOR UPDATE" : ""}`,
    [userId],
  );
  if (!rows.length) throw new HttpError(404, "Akun Owner Anda belum memiliki kafe.");
  return rows[0];
}

async function getActiveBookings(connection, cafeId, startAt, endAt, excludeBookingId = null) {
  const values = [cafeId, ...ACTIVE_CAPACITY_STATUSES, startAt, endAt];
  let where = `cafe_id = ? AND status IN (?, ?)
    AND booking_start_at < ? AND booking_end_at > ?`;
  if (excludeBookingId !== null) {
    where += " AND booking_id <> ?";
    values.push(excludeBookingId);
  }
  const [rows] = await connection.query(
    `SELECT DATE_FORMAT(booking_start_at, '%Y-%m-%d %H:%i:%s') AS booking_start_at,
      DATE_FORMAT(booking_end_at, '%Y-%m-%d %H:%i:%s') AS booking_end_at,
      guest_count
    FROM workspace_bookings
    WHERE ${where}
    FOR UPDATE`,
    values,
  );
  return rows;
}

function assertCapacity(bookings, capacity) {
  const peak = peakConcurrentGuests(bookings);
  if (peak > Number(capacity)) {
    throw new HttpError(409, "Kapasitas workspace tidak mencukupi untuk waktu booking tersebut.");
  }
}

function mapMoney(value, label) {
  return centsToDecimal(moneyToCents(String(value), label, {
    allowZero: true,
    maxCents: 999999999999999999n,
  }));
}

async function readBooking(connection, bookingId, scope) {
  const whereValues = [bookingId];
  let where = "b.booking_id = ?";
  if (scope.customerUserId !== undefined) {
    where += " AND b.customer_user_id = ?";
    whereValues.push(scope.customerUserId);
  }
  if (scope.cafeId !== undefined) {
    where += " AND b.cafe_id = ?";
    whereValues.push(scope.cafeId);
  }
  const [rows] = await connection.query(
    `SELECT b.booking_id, b.customer_user_id, customer.username AS customer_username,
      b.cafe_id, c.cafe_name, b.hourly_rate_snapshot,
      DATE_FORMAT(b.booking_start_at, '%Y-%m-%d %H:%i:%s') AS booking_start_at,
      DATE_FORMAT(b.booking_end_at, '%Y-%m-%d %H:%i:%s') AS booking_end_at,
      DATE_FORMAT(b.booking_start_at, '%Y-%m-%d') AS booking_date,
      DATE_FORMAT(b.booking_start_at, '%H:%i') AS start_time,
      b.duration_hours, b.guest_count, b.workspace_subtotal, b.menu_subtotal,
      b.total_amount, b.payment_method, b.status, b.created_at, b.updated_at
    FROM workspace_bookings b
    JOIN users customer ON customer.user_id = b.customer_user_id
    JOIN cafes c ON c.cafe_id = b.cafe_id
    WHERE ${where}`,
    whereValues,
  );
  if (!rows.length) return null;
  const booking = rows[0];
  const [items] = await connection.query(
    `SELECT booking_item_id, menu_id, menu_name_snapshot, menu_type_snapshot,
      unit_price_snapshot, quantity, line_total
    FROM workspace_booking_items
    WHERE booking_id = ?
    ORDER BY menu_type_snapshot, menu_name_snapshot`,
    [bookingId],
  );
  return {
    ...booking,
    hourly_rate_snapshot: mapMoney(booking.hourly_rate_snapshot, "Tarif snapshot"),
    workspace_subtotal: mapMoney(booking.workspace_subtotal, "Subtotal workspace"),
    menu_subtotal: mapMoney(booking.menu_subtotal, "Subtotal menu"),
    total_amount: mapMoney(booking.total_amount, "Total booking"),
    items: items.map((item) => ({
      ...item,
      unit_price_snapshot: mapMoney(item.unit_price_snapshot, "Harga snapshot menu"),
      line_total: mapMoney(item.line_total, "Subtotal menu"),
    })),
  };
}

async function listBookings(connection, where, values) {
  const [rows] = await connection.query(
    `SELECT b.booking_id, b.customer_user_id, customer.username AS customer_username,
      b.cafe_id, c.cafe_name, b.hourly_rate_snapshot,
      DATE_FORMAT(b.booking_start_at, '%Y-%m-%d %H:%i:%s') AS booking_start_at,
      DATE_FORMAT(b.booking_end_at, '%Y-%m-%d %H:%i:%s') AS booking_end_at,
      DATE_FORMAT(b.booking_start_at, '%Y-%m-%d') AS booking_date,
      DATE_FORMAT(b.booking_start_at, '%H:%i') AS start_time,
      b.duration_hours, b.guest_count, b.workspace_subtotal, b.menu_subtotal,
      b.total_amount, b.payment_method, b.status, b.created_at, b.updated_at
    FROM workspace_bookings b
    JOIN users customer ON customer.user_id = b.customer_user_id
    JOIN cafes c ON c.cafe_id = b.cafe_id
    ${where}
    ORDER BY b.created_at DESC, b.booking_id DESC`,
    values,
  );
  if (!rows.length) return [];
  const ids = rows.map((row) => row.booking_id);
  const [items] = await connection.query(
    `SELECT booking_item_id, booking_id, menu_id, menu_name_snapshot,
      menu_type_snapshot, unit_price_snapshot, quantity, line_total
    FROM workspace_booking_items
    WHERE booking_id IN (?)
    ORDER BY menu_type_snapshot, menu_name_snapshot`,
    [ids],
  );
  const itemsByBooking = new Map();
  for (const item of items) {
    const list = itemsByBooking.get(item.booking_id) || [];
    list.push({
      ...item,
      unit_price_snapshot: mapMoney(item.unit_price_snapshot, "Harga snapshot menu"),
      line_total: mapMoney(item.line_total, "Subtotal menu"),
    });
    itemsByBooking.set(item.booking_id, list);
  }
  return rows.map((booking) => ({
    ...booking,
    hourly_rate_snapshot: mapMoney(booking.hourly_rate_snapshot, "Tarif snapshot"),
    workspace_subtotal: mapMoney(booking.workspace_subtotal, "Subtotal workspace"),
    menu_subtotal: mapMoney(booking.menu_subtotal, "Subtotal menu"),
    total_amount: mapMoney(booking.total_amount, "Total booking"),
    items: itemsByBooking.get(booking.booking_id) || [],
  }));
}

export async function getPublicMenus(cafeId) {
  await requireWorkspaceBookingSchema();
  const [rows] = await pool.query(
    `SELECT menu_id, cafe_id, menu_name, menu_type, price
    FROM workspace_menus
    WHERE cafe_id = ? AND is_available = 1
    ORDER BY menu_type, menu_name`,
    [cafeId],
  );
  return rows.map((row) => ({ ...row, price: mapMoney(row.price, "Harga menu") }));
}

export async function getCustomerBookings(customerUserId) {
  await requireWorkspaceBookingSchema();
  return listBookings(
    pool,
    "WHERE b.customer_user_id = ?",
    [customerUserId],
  );
}

export async function getCustomerBooking(customerUserId, bookingId) {
  await requireWorkspaceBookingSchema();
  const booking = await readBooking(pool, bookingId, { customerUserId });
  if (!booking) throw new HttpError(404, "Booking tidak ditemukan.");
  return booking;
}

export async function createCustomerBooking(customerUserId, cafeId, body) {
  await requireWorkspaceBookingSchema();
  const bookingInput = validateBookingInput(body);
  return transaction(async (connection) => {
    const [cafes] = await connection.query(
      `SELECT cafe_id, workspace_hourly_rate, workspace_capacity
      FROM cafes WHERE cafe_id = ? FOR UPDATE`,
      [cafeId],
    );
    if (!cafes.length) throw new HttpError(404, "Kafe tidak ditemukan.");
    const cafe = cafes[0];
    if (!cafe.workspace_hourly_rate || !cafe.workspace_capacity) {
      throw new HttpError(409, "Booking belum tersedia karena Owner belum mengatur tarif dan kapasitas workspace.");
    }
    const capacity = Number(cafe.workspace_capacity);
    if (bookingInput.guest_count > capacity) {
      throw new HttpError(409, "Jumlah orang melebihi kapasitas workspace kafe.");
    }
    if (!bookingInput.items.length) {
      throw new HttpError(400, "Pilih minimal satu makanan dan satu minuman.");
    }

    const menuIds = bookingInput.items.map((item) => item.menu_id);
    const [menus] = await connection.query(
      `SELECT menu_id, menu_name, menu_type, price
      FROM workspace_menus
      WHERE cafe_id = ? AND is_available = 1 AND menu_id IN (?)
      FOR UPDATE`,
      [cafeId, menuIds],
    );
    if (menus.length !== menuIds.length) {
      throw new HttpError(400, "Ada menu yang tidak tersedia atau bukan milik kafe ini.");
    }
    const menuById = new Map(menus.map((menu) => [Number(menu.menu_id), menu]));
    let menuSubtotalCents = 0n;
    const itemSnapshots = bookingInput.items.map((item) => {
      const menu = menuById.get(item.menu_id);
      if (!menu) throw new HttpError(400, "Menu booking tidak valid.");
      const quantity = item.quantity;
      const unitPriceCents = moneyToCents(String(menu.price), "Harga menu");
      if (item.expected_unit_price !== null && item.expected_unit_price !== unitPriceCents) {
        throw new HttpError(409, "Harga menu berubah. Periksa kembali ringkasan sebelum checkout.");
      }
      const lineTotalCents = unitPriceCents * BigInt(quantity);
      menuSubtotalCents += lineTotalCents;
      return {
        menu_id: menu.menu_id,
        menu_name_snapshot: menu.menu_name,
        menu_type_snapshot: menu.menu_type,
        unit_price_snapshot: centsToDecimal(unitPriceCents),
        quantity,
        line_total: centsToDecimal(lineTotalCents),
      };
    });
    assertMinimumMenuPurchase(itemSnapshots.map((item) => ({
      menu_type: item.menu_type_snapshot,
      quantity: item.quantity,
    })));

    const rateCents = moneyToCents(String(cafe.workspace_hourly_rate), "Tarif workspace");
    if (
      bookingInput.expected_hourly_rate !== null
      && bookingInput.expected_hourly_rate !== rateCents
    ) {
      throw new HttpError(409, "Tarif workspace berubah. Periksa kembali ringkasan sebelum checkout.");
    }
    const workspaceSubtotalCents = calculateWorkspaceSubtotal(
      rateCents,
      bookingInput.guest_count,
      bookingInput.duration_hours,
    );
    const totalCents = assertBookingTotalsFit(workspaceSubtotalCents, menuSubtotalCents);
    const existing = await getActiveBookings(
      connection,
      cafeId,
      bookingInput.booking_start_at,
      bookingInput.booking_end_at,
    );
    assertCapacity([
      ...existing,
      {
        booking_start_at: bookingInput.booking_start_at,
        booking_end_at: bookingInput.booking_end_at,
        guest_count: bookingInput.guest_count,
      },
    ], capacity);

    const [result] = await connection.query(
      `INSERT INTO workspace_bookings
        (customer_user_id, cafe_id, hourly_rate_snapshot, booking_start_at, booking_end_at,
          duration_hours, guest_count, workspace_subtotal, menu_subtotal, total_amount, payment_method)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'on_site')`,
      [
        customerUserId,
        cafeId,
        centsToDecimal(rateCents),
        bookingInput.booking_start_at,
        bookingInput.booking_end_at,
        bookingInput.duration_hours,
        bookingInput.guest_count,
        centsToDecimal(workspaceSubtotalCents),
        centsToDecimal(menuSubtotalCents),
        centsToDecimal(totalCents),
      ],
    );
    for (const item of itemSnapshots) {
      await connection.query(
        `INSERT INTO workspace_booking_items
          (booking_id, menu_id, menu_name_snapshot, menu_type_snapshot,
            unit_price_snapshot, quantity, line_total)
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          result.insertId,
          item.menu_id,
          item.menu_name_snapshot,
          item.menu_type_snapshot,
          item.unit_price_snapshot,
          item.quantity,
          item.line_total,
        ],
      );
    }
    const booking = await readBooking(connection, result.insertId, { customerUserId });
    if (!booking) throw new HttpError(500, "Booking tersimpan tetapi tidak dapat dibaca kembali.");
    return booking;
  });
}

export async function getOwnerWorkspaceSettings(ownerUserId) {
  await requireWorkspaceBookingSchema();
  const cafe = await getOwnerCafe(pool, ownerUserId);
  return {
    cafe_id: cafe.cafe_id,
    workspace_hourly_rate: cafe.workspace_hourly_rate == null
      ? null
      : mapMoney(cafe.workspace_hourly_rate, "Tarif workspace"),
    workspace_capacity: cafe.workspace_capacity,
  };
}

export async function updateOwnerWorkspaceSettings(ownerUserId, body) {
  await requireWorkspaceBookingSchema();
  const { hourlyRateCents, capacity } = validateWorkspaceSettings(body);
  return transaction(async (connection) => {
    const cafe = await getOwnerCafe(connection, ownerUserId, true);
    const now = formatJakartaNow();
    const [active] = await connection.query(
      `SELECT DATE_FORMAT(GREATEST(booking_start_at, CAST(? AS DATETIME)), '%Y-%m-%d %H:%i:%s') AS booking_start_at,
        DATE_FORMAT(booking_end_at, '%Y-%m-%d %H:%i:%s') AS booking_end_at,
        guest_count
      FROM workspace_bookings
      WHERE cafe_id = ? AND status IN (?, ?) AND booking_end_at > ?
      FOR UPDATE`,
      [now, cafe.cafe_id, ...ACTIVE_CAPACITY_STATUSES, now],
    );
    if (peakConcurrentGuests(active) > capacity) {
      throw new HttpError(409, "Kapasitas baru lebih kecil dari jumlah orang pada booking Pending/Confirmed yang bertumpang-tindih.");
    }
    await connection.query(
      `UPDATE cafes SET workspace_hourly_rate = ?, workspace_capacity = ?
      WHERE cafe_id = ?`,
      [centsToDecimal(hourlyRateCents), capacity, cafe.cafe_id],
    );
    return {
      cafe_id: cafe.cafe_id,
      workspace_hourly_rate: centsToDecimal(hourlyRateCents),
      workspace_capacity: capacity,
    };
  });
}

export async function getOwnerMenus(ownerUserId) {
  await requireWorkspaceBookingSchema();
  const cafe = await getOwnerCafe(pool, ownerUserId);
  const [rows] = await pool.query(
    `SELECT menu_id, cafe_id, menu_name, menu_type, price, is_available, created_at, updated_at
    FROM workspace_menus WHERE cafe_id = ?
    ORDER BY is_available DESC, menu_type, menu_name`,
    [cafe.cafe_id],
  );
  return rows.map((row) => ({
    ...row,
    price: mapMoney(row.price, "Harga menu"),
    is_available: Boolean(row.is_available),
  }));
}

export async function createOwnerMenu(ownerUserId, body) {
  await requireWorkspaceBookingSchema();
  const menu = validateMenuInput(body);
  return transaction(async (connection) => {
    const cafe = await getOwnerCafe(connection, ownerUserId, true);
    const [result] = await connection.query(
      `INSERT INTO workspace_menus (cafe_id, menu_name, menu_type, price, is_available)
      VALUES (?, ?, ?, ?, ?)`,
      [
        cafe.cafe_id,
        menu.menu_name,
        menu.menu_type,
        centsToDecimal(menu.priceCents),
        menu.is_available,
      ],
    );
    return { menu_id: result.insertId, cafe_id: cafe.cafe_id };
  });
}

export async function updateOwnerMenu(ownerUserId, menuId, body) {
  await requireWorkspaceBookingSchema();
  const menu = validateMenuInput(body, true);
  const fields = Object.keys(menu);
  if (!fields.length) throw new HttpError(400, "Tidak ada data menu untuk diperbarui.");
  const columns = {
    menu_name: "menu_name",
    menu_type: "menu_type",
    priceCents: "price",
    is_available: "is_available",
  };
  const values = fields.map((field) => (
    field === "priceCents" ? centsToDecimal(menu[field]) : menu[field]
  ));
  const assignments = fields.map((field) => `${columns[field]} = ?`);
  return transaction(async (connection) => {
    const cafe = await getOwnerCafe(connection, ownerUserId, true);
    const [result] = await connection.query(
      `UPDATE workspace_menus SET ${assignments.join(", ")}
      WHERE menu_id = ? AND cafe_id = ?`,
      [...values, menuId, cafe.cafe_id],
    );
    if (!result.affectedRows) {
      const [rows] = await connection.query(
        "SELECT menu_id FROM workspace_menus WHERE menu_id = ? AND cafe_id = ?",
        [menuId, cafe.cafe_id],
      );
      if (!rows.length) throw new HttpError(404, "Menu tidak ditemukan pada kafe milik Anda.");
    }
    return { menu_id: menuId };
  });
}

export async function disableOwnerMenu(ownerUserId, menuId) {
  await requireWorkspaceBookingSchema();
  return transaction(async (connection) => {
    const cafe = await getOwnerCafe(connection, ownerUserId, true);
    const [result] = await connection.query(
      `UPDATE workspace_menus SET is_available = 0
      WHERE menu_id = ? AND cafe_id = ? AND is_available = 1`,
      [menuId, cafe.cafe_id],
    );
    if (!result.affectedRows) throw new HttpError(404, "Menu aktif tidak ditemukan pada kafe milik Anda.");
    return { menu_id: menuId, is_available: false };
  });
}

export async function getOwnerBookings(ownerUserId) {
  await requireWorkspaceBookingSchema();
  const cafe = await getOwnerCafe(pool, ownerUserId);
  return listBookings(pool, "WHERE b.cafe_id = ?", [cafe.cafe_id]);
}

export async function updateOwnerBookingStatus(ownerUserId, bookingId, nextStatus) {
  await requireWorkspaceBookingSchema();
  return transaction(async (connection) => {
    const cafe = await getOwnerCafe(connection, ownerUserId, true);
    const [rows] = await connection.query(
      `SELECT booking_id, cafe_id, DATE_FORMAT(booking_start_at, '%Y-%m-%d %H:%i:%s') AS booking_start_at,
        DATE_FORMAT(booking_end_at, '%Y-%m-%d %H:%i:%s') AS booking_end_at,
        guest_count, status
      FROM workspace_bookings
      WHERE booking_id = ? AND cafe_id = ?
      FOR UPDATE`,
      [bookingId, cafe.cafe_id],
    );
    if (!rows.length) throw new HttpError(404, "Booking tidak ditemukan pada kafe milik Anda.");
    const booking = rows[0];
    validateBookingTransition(booking.status, nextStatus);
    if (nextStatus === "Confirmed") {
      if (!cafe.workspace_capacity) {
        throw new HttpError(409, "Atur kapasitas workspace sebelum mengonfirmasi booking.");
      }
      const others = await getActiveBookings(
        connection,
        cafe.cafe_id,
        booking.booking_start_at,
        booking.booking_end_at,
        booking.booking_id,
      );
      assertCapacity([
        ...others,
        {
          booking_start_at: booking.booking_start_at,
          booking_end_at: booking.booking_end_at,
          guest_count: booking.guest_count,
        },
      ], cafe.workspace_capacity);
    }
    await connection.query(
      "UPDATE workspace_bookings SET status = ? WHERE booking_id = ?",
      [nextStatus, bookingId],
    );
    const updated = await readBooking(connection, bookingId, { cafeId: cafe.cafe_id });
    if (!updated) throw new HttpError(500, "Status berhasil diubah tetapi booking tidak dapat dibaca kembali.");
    return updated;
  });
}

export async function getAdminBookings() {
  await requireWorkspaceBookingSchema();
  return listBookings(pool, "", []);
}

export async function getAdminBookingSummary() {
  await requireWorkspaceBookingSchema();
  const [rows] = await pool.query(
    `SELECT COUNT(*) AS booking_count,
      SUM(status = 'Pending') AS pending_count,
      SUM(status = 'Confirmed') AS confirmed_count,
      SUM(status = 'Rejected') AS rejected_count,
      SUM(status = 'Completed') AS completed_count,
      COALESCE(SUM(CASE WHEN status <> 'Rejected' THEN total_amount ELSE 0 END), 0) AS non_rejected_value
    FROM workspace_bookings`,
  );
  return {
    ...rows[0],
    non_rejected_value: mapMoney(rows[0].non_rejected_value, "Nilai booking"),
  };
}

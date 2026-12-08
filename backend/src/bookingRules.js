import { HttpError, requiredText } from "./http.js";

const MAX_RATE_CENTS = 999999999999n;
const MAX_TOTAL_CENTS = 999999999999999999n;
const MAX_MENU_QUANTITY = 999;
const BOOKING_TRANSITIONS = {
  Pending: ["Confirmed", "Rejected"],
  Confirmed: ["Completed"],
  Rejected: [],
  Completed: [],
};

export function moneyToCents(value, label, { allowZero = false, maxCents = MAX_RATE_CENTS } = {}) {
  const text = typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) {
    throw new HttpError(400, `${label} harus berupa nominal positif dengan maksimal 2 angka desimal.`);
  }
  const [whole, fraction = ""] = text.split(".");
  if (whole.length > maxCents.toString().length - 2) {
    throw new HttpError(400, `${label} berada di luar rentang yang diizinkan.`);
  }
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  if ((!allowZero && cents <= 0n) || cents > maxCents) {
    throw new HttpError(400, `${label} berada di luar rentang yang diizinkan.`);
  }
  return cents;
}

export function centsToDecimal(cents) {
  const value = BigInt(cents);
  return `${value / 100n}.${String(value % 100n).padStart(2, "0")}`;
}

function localDateTimeToMillis(value, label) {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/.exec(value);
  if (!match) throw new HttpError(400, `${label} tidak valid.`);
  const [, yearText, monthText, dayText, hourText, minuteText, secondText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  const result = Date.UTC(year, month - 1, day, hour, minute, second);
  const date = new Date(result);
  if (
    year < 1000 || year > 9999 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day || hour > 23 || minute > 59 || second > 59
  ) {
    throw new HttpError(400, `${label} tidak valid.`);
  }
  return result;
}

export function formatJakartaNow(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day} ${values.hour}:${values.minute}:${values.second}`;
}

function positiveInteger(value, label, maximum) {
  const text = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "";
  if (!/^\d+$/.test(text)) {
    throw new HttpError(400, `${label} harus berupa bilangan bulat antara 1 dan ${maximum}.`);
  }
  if (text.length > String(maximum).length) {
    throw new HttpError(400, `${label} harus berupa bilangan bulat antara 1 dan ${maximum}.`);
  }
  const number = Number(text);
  if (!Number.isSafeInteger(number) || number < 1 || number > maximum) {
    throw new HttpError(400, `${label} harus berupa bilangan bulat antara 1 dan ${maximum}.`);
  }
  return number;
}

export function validateBookingInput(body, nowLocal = formatJakartaNow()) {
  const date = body.booking_date;
  const parsedDate = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? new Date(`${date}T00:00:00Z`)
    : null;
  if (
    !parsedDate || Number.isNaN(parsedDate.getTime())
    || parsedDate.toISOString().slice(0, 10) !== date
  ) {
    throw new HttpError(400, "Tanggal booking harus menggunakan tanggal kalender yang valid.");
  }
  const time = body.start_time;
  if (typeof time !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    throw new HttpError(400, "Jam mulai harus menggunakan format HH:MM.");
  }
  const durationHours = positiveInteger(body.duration_hours, "Durasi booking", 12);
  const guestCount = positiveInteger(body.guest_count, "Jumlah orang", 65535);
  const start = `${date} ${time}:00`;
  const startMillis = localDateTimeToMillis(start, "Waktu booking");
  if (startMillis <= localDateTimeToMillis(nowLocal, "Waktu sekarang")) {
    throw new HttpError(400, "Tanggal dan jam booking harus berada di masa depan (WIB).");
  }

  if (!Array.isArray(body.items) || body.items.length > 100) {
    throw new HttpError(400, "Daftar menu booking tidak valid.");
  }
  const seenMenuIds = new Set();
  const items = body.items.map((item) => {
    const menuId = positiveInteger(item?.menu_id, "ID menu", 2147483647);
    const quantity = positiveInteger(item?.quantity, "Jumlah menu", MAX_MENU_QUANTITY);
    if (seenMenuIds.has(menuId)) throw new HttpError(400, "Menu yang sama tidak boleh dikirim berulang.");
    seenMenuIds.add(menuId);
    return {
      menu_id: menuId,
      quantity,
      expected_unit_price: item?.expected_unit_price == null
        ? null
        : moneyToCents(item.expected_unit_price, "Harga menu pada ringkasan"),
    };
  });
  const expectedHourlyRate = body.expected_hourly_rate == null
    ? null
    : moneyToCents(body.expected_hourly_rate, "Tarif workspace pada ringkasan");

  const endMillis = startMillis + durationHours * 60 * 60 * 1000;
  const endDate = new Date(endMillis);
  if (endDate.getUTCFullYear() > 9999) throw new HttpError(400, "Rentang waktu booking tidak valid.");
  const end = endDate.toISOString().slice(0, 19).replace("T", " ");
  return {
    booking_start_at: start,
    booking_end_at: end,
    duration_hours: durationHours,
    guest_count: guestCount,
    expected_hourly_rate: expectedHourlyRate,
    items,
  };
}

export function validateWorkspaceSettings(body) {
  const hourlyRateCents = moneyToCents(body.workspace_hourly_rate, "Tarif workspace");
  const capacity = positiveInteger(body.workspace_capacity, "Kapasitas workspace", 65535);
  return { hourlyRateCents, capacity };
}

export function validateMenuInput(body, partial = false) {
  const menu = {};
  if (!partial || "menu_name" in body) {
    menu.menu_name = requiredText(body.menu_name, "Nama menu", 150);
  }
  if (!partial || "menu_type" in body) {
    if (!["food", "drink"].includes(body.menu_type)) {
      throw new HttpError(400, "Jenis menu harus makanan atau minuman.");
    }
    menu.menu_type = body.menu_type;
  }
  if (!partial || "price" in body) {
    menu.priceCents = moneyToCents(body.price, "Harga menu");
  }
  if (!partial || "is_available" in body) {
    if (typeof body.is_available !== "boolean") {
      throw new HttpError(400, "Status ketersediaan menu harus bernilai true atau false.");
    }
    menu.is_available = body.is_available ? 1 : 0;
  }
  return menu;
}

export function validateBookingTransition(currentStatus, nextStatus) {
  if (!Object.hasOwn(BOOKING_TRANSITIONS, nextStatus)) {
    throw new HttpError(400, "Status booking tidak valid.");
  }
  if (!BOOKING_TRANSITIONS[currentStatus]?.includes(nextStatus)) {
    throw new HttpError(409, `Status ${currentStatus} tidak dapat diubah menjadi ${nextStatus}.`);
  }
}

export function peakConcurrentGuests(bookings) {
  const events = [];
  for (const booking of bookings) {
    const start = localDateTimeToMillis(booking.booking_start_at, "Waktu mulai booking");
    const end = localDateTimeToMillis(booking.booking_end_at, "Waktu selesai booking");
    if (end <= start) throw new HttpError(500, "Rentang waktu booking tersimpan tidak valid.");
    const guests = Number(booking.guest_count);
    if (!Number.isInteger(guests) || guests < 1) throw new HttpError(500, "Jumlah orang booking tersimpan tidak valid.");
    events.push({ time: start, delta: guests }, { time: end, delta: -guests });
  }
  events.sort((left, right) => left.time - right.time || left.delta - right.delta);
  let concurrent = 0;
  let peak = 0;
  for (const event of events) {
    concurrent += event.delta;
    peak = Math.max(peak, concurrent);
  }
  return peak;
}

export function assertBookingTotalsFit(workspaceSubtotalCents, menuSubtotalCents) {
  const total = BigInt(workspaceSubtotalCents) + BigInt(menuSubtotalCents);
  if (total > MAX_TOTAL_CENTS) {
    throw new HttpError(400, "Total booking melebihi batas nominal yang diizinkan.");
  }
  return total;
}

export function calculateWorkspaceSubtotal(hourlyRateCents, guestCount, durationHours) {
  const subtotal = BigInt(hourlyRateCents) * BigInt(guestCount) * BigInt(durationHours);
  if (subtotal > MAX_TOTAL_CENTS) {
    throw new HttpError(400, "Subtotal workspace melebihi batas nominal yang diizinkan.");
  }
  return subtotal;
}

export function assertMinimumMenuPurchase(items) {
  const quantities = items.reduce((totals, item) => {
    if (item.menu_type === "food") totals.food += Number(item.quantity);
    if (item.menu_type === "drink") totals.drink += Number(item.quantity);
    return totals;
  }, { food: 0, drink: 0 });
  if (!quantities.food || !quantities.drink) {
    throw new HttpError(400, "Setiap booking wajib berisi minimal satu makanan dan satu minuman.");
  }
  return quantities;
}

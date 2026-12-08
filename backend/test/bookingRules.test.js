import assert from "node:assert/strict";
import test from "node:test";
import { HttpError } from "../src/http.js";
import {
  assertBookingTotalsFit,
  assertMinimumMenuPurchase,
  calculateWorkspaceSubtotal,
  centsToDecimal,
  moneyToCents,
  peakConcurrentGuests,
  validateBookingInput,
  validateMenuInput,
  validateBookingTransition,
} from "../src/bookingRules.js";

test("booking input validates future WIB time and allows a booking to cross midnight", () => {
  const booking = validateBookingInput({
    booking_date: "2026-12-09",
    start_time: "23:30",
    duration_hours: 2,
    guest_count: 3,
    items: [{ menu_id: 1, quantity: 1 }, { menu_id: 2, quantity: 2 }],
  }, "2026-12-08 21:00:00");

  assert.equal(booking.booking_start_at, "2026-12-09 23:30:00");
  assert.equal(booking.booking_end_at, "2026-12-10 01:30:00");
  assert.equal(booking.guest_count, 3);
});

test("booking input rejects invalid calendar dates, past times, and invalid durations", () => {
  const validItems = [{ menu_id: 1, quantity: 1 }, { menu_id: 2, quantity: 1 }];
  const base = {
    booking_date: "2026-12-09",
    start_time: "09:00",
    duration_hours: 1,
    guest_count: 1,
    items: validItems,
  };
  assert.throws(
    () => validateBookingInput({ ...base, booking_date: "2026-02-31" }, "2026-01-01 00:00:00"),
    HttpError,
  );
  assert.throws(
    () => validateBookingInput({ ...base, booking_date: "2026-12-08", start_time: "20:00" }, "2026-12-08 21:00:00"),
    /masa depan/,
  );
  assert.throws(
    () => validateBookingInput({ ...base, duration_hours: 13 }, "2026-12-08 21:00:00"),
    /Durasi booking/,
  );
});

test("money calculations retain exact cents and enforce required food and drink", () => {
  assert.equal(moneyToCents("1250.75", "Harga"), 125075n);
  assert.equal(centsToDecimal(125075n), "1250.75");
  assert.equal(calculateWorkspaceSubtotal(125075n, 3, 2), 750450n);
  assert.equal(assertBookingTotalsFit(125075n, 250n), 125325n);
  assert.throws(() => moneyToCents("-10", "Harga"), HttpError);
  assert.throws(() => moneyToCents("1.999", "Harga"), HttpError);
  assert.throws(() => assertMinimumMenuPurchase([{ menu_type: "food", quantity: 1 }]), /makanan dan satu minuman/);
  assert.deepEqual(
    assertMinimumMenuPurchase([
      { menu_type: "food", quantity: 2 },
      { menu_type: "drink", quantity: 1 },
    ]),
    { food: 2, drink: 1 },
  );
});

test("menu availability accepts JSON booleans and rejects missing, numeric, or string values", () => {
  const menu = { menu_name: "Kopi", menu_type: "drink", price: "18000.00" };
  assert.equal(validateMenuInput({ ...menu, is_available: true }).is_available, 1);
  assert.equal(validateMenuInput({ ...menu, is_available: false }).is_available, 0);
  assert.equal(validateMenuInput({ is_available: false }, true).is_available, 0);
  assert.throws(() => validateMenuInput(menu), /Status ketersediaan menu/);
  assert.throws(() => validateMenuInput({ ...menu, is_available: "true" }), /Status ketersediaan menu/);
  assert.throws(() => validateMenuInput({ ...menu, is_available: 1 }), /Status ketersediaan menu/);
  assert.throws(() => validateMenuInput({ is_available: "false" }, true), /Status ketersediaan menu/);
});

test("capacity calculation counts overlapping pending/confirmed reservations and frees adjacent time slots", () => {
  const bookings = [
    { booking_start_at: "2026-12-09 09:00:00", booking_end_at: "2026-12-09 11:00:00", guest_count: 4 },
    { booking_start_at: "2026-12-09 10:00:00", booking_end_at: "2026-12-09 12:00:00", guest_count: 3 },
    { booking_start_at: "2026-12-09 11:00:00", booking_end_at: "2026-12-09 12:00:00", guest_count: 2 },
  ];
  assert.equal(peakConcurrentGuests(bookings), 7);
});

test("booking status transitions stay within the four approved states", () => {
  assert.doesNotThrow(() => validateBookingTransition("Pending", "Confirmed"));
  assert.doesNotThrow(() => validateBookingTransition("Pending", "Rejected"));
  assert.doesNotThrow(() => validateBookingTransition("Confirmed", "Completed"));
  assert.throws(() => validateBookingTransition("Completed", "Pending"), /tidak dapat diubah/);
  assert.throws(() => validateBookingTransition("Pending", "Cancelled"), /Status booking tidak valid/);
});

import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Minus,
  Plus,
  ShoppingBag,
  Users,
} from "lucide-react";
import {
  adminApi,
  createCustomerBooking,
  getCafeMenus,
  getCustomerBookings,
  ownerApi,
} from "./api.js";

const currency = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 2,
});

function cents(value) {
  const [whole, fraction = ""] = String(value || "0").split(".");
  return BigInt(whole || "0") * 100n + BigInt(fraction.padEnd(2, "0").slice(0, 2));
}

function money(valueInCents) {
  return currency.format(Number(valueInCents) / 100);
}

function decimal(valueInCents) {
  const value = BigInt(valueInCents);
  return `${value / 100n}.${String(value % 100n).padStart(2, "0")}`;
}

function localDateToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function displayDate(value) {
  if (!value) return "—";
  const [year, month, day] = value.slice(0, 10).split("-");
  return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
    .toLocaleDateString("id-ID", { dateStyle: "long", timeZone: "UTC" });
}

function statusLabel(status) {
  return ({
    Pending: "Menunggu konfirmasi",
    Confirmed: "Dikonfirmasi",
    Rejected: "Ditolak",
    Completed: "Selesai",
  })[status] || status;
}

function ErrorBanner({ message }) {
  return message ? <div className="error-banner" role="alert">{message}</div> : null;
}

function LoadingMessage() {
  return <div className="loading-state"><div className="loading-spinner" />Memuat data booking...</div>;
}

function BookingOrderItems({ items }) {
  return (
    <ul className="booking-order-items">
      {items.map((item) => (
        <li key={item.booking_item_id || item.menu_id || item.menu_name_snapshot}>
          <span>{item.menu_name_snapshot} × {item.quantity}</span>
          <strong>{money(cents(item.line_total))}</strong>
        </li>
      ))}
    </ul>
  );
}

export function CustomerBookingWidget({ cafe, user, onLogin }) {
  const [menus, setMenus] = useState([]);
  const [menuQuantities, setMenuQuantities] = useState({});
  const [bookingDate, setBookingDate] = useState(localDateToday);
  const [startTime, setStartTime] = useState("09:00");
  const [durationHours, setDurationHours] = useState(1);
  const [guestCount, setGuestCount] = useState(1);
  const [phase, setPhase] = useState("edit");
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (!cafe.workspace_booking_enabled) return undefined;
    setLoading(true);
    getCafeMenus(cafe.cafe_id)
      .then((rows) => { if (active) setMenus(rows); })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [cafe.cafe_id, cafe.workspace_booking_enabled]);

  const selectedItems = useMemo(
    () => menus
      .map((menu) => ({ ...menu, quantity: Number(menuQuantities[menu.menu_id] || 0) }))
      .filter((menu) => menu.quantity > 0),
    [menus, menuQuantities],
  );
  const foodCount = selectedItems.filter((item) => item.menu_type === "food")
    .reduce((sum, item) => sum + item.quantity, 0);
  const drinkCount = selectedItems.filter((item) => item.menu_type === "drink")
    .reduce((sum, item) => sum + item.quantity, 0);
  const rateCents = cafe.workspace_hourly_rate ? cents(cafe.workspace_hourly_rate) : 0n;
  const numericGuestCount = Number(guestCount);
  const numericDurationHours = Number(durationHours);
  const capacity = Number(cafe.workspace_capacity);
  const validGuestCount = Number.isInteger(numericGuestCount) && numericGuestCount > 0
    ? numericGuestCount
    : 0;
  const validDurationHours = Number.isInteger(numericDurationHours)
    && numericDurationHours >= 1 && numericDurationHours <= 12;
  const validCapacity = Number.isInteger(capacity) && capacity > 0;
  const workspaceSubtotal = rateCents
    * BigInt(validGuestCount)
    * BigInt(validDurationHours ? numericDurationHours : 0);
  const menuSubtotal = selectedItems.reduce(
    (sum, item) => sum + cents(item.price) * BigInt(item.quantity),
    0n,
  );
  const total = workspaceSubtotal + menuSubtotal;
  const bookingStartTimestamp = bookingDate && startTime
    ? Date.parse(`${bookingDate}T${startTime}:00+07:00`)
    : Number.NaN;
  const startIsFuture = Number.isFinite(bookingStartTimestamp)
    && bookingStartTimestamp > Date.now();
  const canReview = Boolean(
    startIsFuture
    && validDurationHours
    && validCapacity
    && validGuestCount > 0
    && validGuestCount <= capacity
    && foodCount > 0
    && drinkCount > 0
    && menus.length > 0,
  );
  const reviewDisabledReason = !startIsFuture
    ? "Pilih tanggal dan jam mulai yang masih akan datang (WIB)."
    : !validDurationHours
      ? "Pilih durasi booking antara 1–12 jam."
      : !validCapacity || validGuestCount < 1
        ? "Masukkan jumlah orang yang valid."
        : validGuestCount > capacity
          ? `Jumlah orang tidak boleh melebihi kapasitas ${capacity}.`
          : foodCount < 1
            ? "Pilih minimal satu makanan."
            : drinkCount < 1
              ? "Pilih minimal satu minuman."
              : menus.length === 0
                ? "Kafe belum memiliki menu aktif untuk dipesan."
                : "";

  function changeQuantity(menuId, value) {
    const parsed = Number(value);
    const quantity = Number.isInteger(parsed) ? Math.min(999, Math.max(0, parsed)) : 0;
    setMenuQuantities((current) => ({ ...current, [menuId]: quantity }));
  }

  function reviewBooking() {
    if (!canReview) return;
    setError("");
    setPhase("checkout");
  }

  async function checkout() {
    setBusy(true);
    setError("");
    try {
      const result = await createCustomerBooking({
        cafe_id: cafe.cafe_id,
        booking_date: bookingDate,
        start_time: startTime,
        duration_hours: Number(durationHours),
        guest_count: Number(guestCount),
        expected_hourly_rate: cafe.workspace_hourly_rate,
        items: selectedItems.map(({ menu_id, quantity, price }) => ({
          menu_id,
          quantity,
          expected_unit_price: price,
        })),
      });
      setBooking(result);
      setPhase("success");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="booking-panel detail-section" aria-labelledby="booking-title">
      <div className="booking-panel-heading">
        <div>
          <span className="eyebrow"><span /> BOOKING WORKSPACE</span>
          <h2 id="booking-title">Pesan tempat kerjamu</h2>
        </div>
        <ShoppingBag size={21} />
      </div>

      {!cafe.workspace_booking_enabled ? (
        <p className="detail-muted">Fitur booking menunggu migration database disetujui dan diterapkan.</p>
      ) : !cafe.workspace_hourly_rate || !cafe.workspace_capacity ? (
        <p className="detail-muted">Booking belum dibuka. Cafe Owner perlu mengatur tarif dan kapasitas workspace.</p>
      ) : user && user.role !== "customer" ? (
        <p className="detail-muted">Booking workspace hanya tersedia untuk akun Customer.</p>
      ) : user?.role !== "customer" ? (
        <div className="login-prompt">
          <p>Login sebagai Customer untuk memesan workspace dan menu.</p>
          <button className="primary-button" onClick={onLogin}>Login atau registrasi</button>
        </div>
      ) : booking ? (
        <div className="booking-success">
          <CheckCircle2 size={26} />
          <div>
            <strong>Booking #{booking.booking_id} berhasil dibuat.</strong>
            <p>Status: {statusLabel(booking.status)}. Bayar di tempat.</p>
            <button className="secondary-button small-button" onClick={() => {
              setBooking(null);
              setPhase("edit");
              setMenuQuantities({});
            }}>Buat booking lain</button>
          </div>
        </div>
      ) : loading ? (
        <LoadingMessage />
      ) : error && menus.length === 0 ? (
        <ErrorBanner message={error} />
      ) : (
        <>
          {error && <ErrorBanner message={error} />}
          {phase === "edit" ? (
            <div className="booking-form">
              <div className="booking-fields">
                <label><span><CalendarDays size={14} /> Tanggal</span><input type="date" min={localDateToday()} value={bookingDate} onChange={(event) => setBookingDate(event.target.value)} required /></label>
                <label><span><Clock3 size={14} /> Jam mulai (WIB)</span><input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} required /></label>
                <label><span>Durasi</span><select value={durationHours} onChange={(event) => setDurationHours(Number(event.target.value))}>{Array.from({ length: 12 }, (_, index) => index + 1).map((hours) => <option key={hours} value={hours}>{hours} jam</option>)}</select></label>
                <label><span><Users size={14} /> Jumlah orang (maks. {cafe.workspace_capacity})</span><input type="number" min="1" max={cafe.workspace_capacity} step="1" value={guestCount} onChange={(event) => setGuestCount(event.target.value)} required /></label>
              </div>

              <div className="booking-menu-section">
                <h3>Pilih menu <small>Wajib minimal 1 makanan dan 1 minuman</small></h3>
                {menus.length === 0 ? <p className="detail-muted">Menu belum tersedia. Hubungi kafe sebelum memesan.</p> : (
                  <div className="booking-menu-list">
                    {menus.map((menu) => (
                      <div className="booking-menu-row" key={menu.menu_id}>
                        <div>
                          <span className="category-label">{menu.menu_type === "food" ? "Makanan" : "Minuman"}</span>
                          <strong>{menu.menu_name}</strong>
                          <small>{currency.format(Number(menu.price))}</small>
                        </div>
                        <div className="quantity-control">
                          <button type="button" aria-label={`Kurangi ${menu.menu_name}`} onClick={() => changeQuantity(menu.menu_id, (menuQuantities[menu.menu_id] || 0) - 1)}><Minus size={14} /></button>
                          <input aria-label={`Jumlah ${menu.menu_name}`} type="number" min="0" max="999" step="1" value={menuQuantities[menu.menu_id] || 0} onChange={(event) => changeQuantity(menu.menu_id, event.target.value)} />
                          <button type="button" aria-label={`Tambah ${menu.menu_name}`} onClick={() => changeQuantity(menu.menu_id, (menuQuantities[menu.menu_id] || 0) + 1)}><Plus size={14} /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="booking-live-total">
                <span>Workspace ({currency.format(Number(cafe.workspace_hourly_rate))} × {guestCount || 0} orang × {durationHours} jam)</span>
                <strong>{money(workspaceSubtotal)}</strong>
                <span>Menu</span><strong>{money(menuSubtotal)}</strong>
                <b>Total sementara</b><b>{money(total)}</b>
              </div>
              <button className="primary-button" type="button" disabled={!canReview} onClick={reviewBooking}>
                Tinjau ringkasan booking
              </button>
              {!canReview && <p className="detail-muted" role="status">{reviewDisabledReason}</p>}
            </div>
          ) : (
            <div className="booking-checkout">
              <h3>Ringkasan booking</h3>
              <dl>
                <div><dt>Kafe</dt><dd>{cafe.cafe_name}</dd></div>
                <div><dt>Tanggal dan jam</dt><dd>{displayDate(bookingDate)} pukul {startTime} WIB</dd></div>
                <div><dt>Durasi</dt><dd>{durationHours} jam</dd></div>
                <div><dt>Jumlah orang</dt><dd>{guestCount}</dd></div>
                <div><dt>Tarif workspace / orang / jam</dt><dd>{currency.format(Number(cafe.workspace_hourly_rate))}</dd></div>
              </dl>
              <BookingOrderItems items={selectedItems.map((item) => ({
                menu_id: item.menu_id,
                menu_name_snapshot: item.menu_name,
                quantity: item.quantity,
                line_total: decimal(cents(item.price) * BigInt(item.quantity)),
              }))} />
              <div className="booking-live-total">
                <span>Workspace</span><strong>{money(workspaceSubtotal)}</strong>
                <span>Makanan & minuman</span><strong>{money(menuSubtotal)}</strong>
                <b>Total bayar di tempat</b><b>{money(total)}</b>
              </div>
              <p className="detail-muted">Status booking setelah checkout: Pending. Owner akan menerima atau menolak permintaan ini.</p>
              <div className="form-actions">
                <button className="secondary-button" disabled={busy} onClick={() => setPhase("edit")}>Kembali</button>
                <button className="primary-button" disabled={busy} onClick={checkout}>{busy ? "Menyimpan..." : "Checkout · Bayar di Tempat"}</button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function BookingCard({ booking, actions }) {
  return (
    <article className="booking-card">
      <div className="booking-card-heading">
        <div><strong>{booking.cafe_name}</strong><span>#{booking.booking_id} · {displayDate(booking.booking_date)} · {booking.start_time} WIB</span></div>
        <span className={`booking-status status-${booking.status?.toLowerCase()}`}>{statusLabel(booking.status)}</span>
      </div>
      {booking.customer_username && <p className="booking-customer">Customer: <strong>{booking.customer_username}</strong></p>}
      <div className="booking-facts">
        <span>{booking.duration_hours} jam</span>
        <span>{booking.guest_count} orang</span>
        <span>{currency.format(Number(booking.hourly_rate_snapshot))} / orang / jam</span>
      </div>
      <BookingOrderItems items={booking.items || []} />
      <div className="booking-total"><span>Total · Bayar di Tempat</span><strong>{currency.format(Number(booking.total_amount))}</strong></div>
      {actions}
    </article>
  );
}

export function CustomerBookingsPanel() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    getCustomerBookings()
      .then(setBookings)
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);
  if (loading) return <LoadingMessage />;
  if (error) return <ErrorBanner message={error} />;
  if (!bookings.length) return <div className="empty-state"><ShoppingBag size={28} /><h3>Belum ada booking.</h3><p>Pilih kafe dan pesan workspace beserta menu dari halaman detailnya.</p></div>;
  return <div className="booking-list">{bookings.map((booking) => <BookingCard key={booking.booking_id} booking={booking} />)}</div>;
}

export function OwnerWorkspacePanel({ hasCafe }) {
  const [settings, setSettings] = useState(null);
  const [menus, setMenus] = useState([]);
  const [menuForm, setMenuForm] = useState({ menu_name: "", menu_type: "food", price: "" });
  const [editingMenu, setEditingMenu] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh() {
    setError("");
    try {
      const [workspaceSettings, menuRows] = await Promise.all([ownerApi.workspaceSettings(), ownerApi.menus()]);
      setSettings(workspaceSettings);
      setMenus(menuRows);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { if (hasCafe) refresh(); else setLoading(false); }, [hasCafe]);

  async function saveSettings(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const saved = await ownerApi.saveWorkspaceSettings(settings);
      setSettings(saved);
      setNotice("Tarif dan kapasitas workspace berhasil disimpan.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveMenu(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await ownerApi.saveMenu(editingMenu?.menu_id, {
        ...menuForm,
        is_available: editingMenu ? Boolean(editingMenu.is_available) : true,
      });
      setMenuForm({ menu_name: "", menu_type: "food", price: "" });
      setEditingMenu(null);
      setNotice("Menu berhasil disimpan.");
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleAvailability(menu) {
    setBusy(true);
    setError("");
    try {
      if (menu.is_available) await ownerApi.disableMenu(menu.menu_id);
      else await ownerApi.saveMenu(menu.menu_id, { is_available: true });
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingMessage />;
  if (!hasCafe) return <div className="empty-state"><ShoppingBag size={28} /><h3>Daftarkan kafe terlebih dahulu.</h3><p>Setelah kafe tersimpan, atur kapasitas dan tarif workspace.</p></div>;

  return (
    <div className="workspace-owner-grid">
      <section className="dashboard-section">
        <h2>Tarif & kapasitas workspace</h2>
        <p className="section-help">Kapasitas adalah jumlah orang yang dapat menggunakan workspace pada waktu yang sama. Booking Pending dan Confirmed ikut menggunakan kapasitas.</p>
        <ErrorBanner message={error} />
        {notice && <div className="success-banner" role="status">{notice}</div>}
        {settings && (
          <form className="dashboard-form compact-form" onSubmit={saveSettings}>
            <label>Tarif per orang per jam (Rp)<input type="number" min="0.01" step="0.01" value={settings.workspace_hourly_rate || ""} onChange={(event) => setSettings({ ...settings, workspace_hourly_rate: event.target.value })} required /></label>
            <label>Kapasitas maksimal orang<input type="number" min="1" max="65535" step="1" value={settings.workspace_capacity || ""} onChange={(event) => setSettings({ ...settings, workspace_capacity: event.target.value })} required /></label>
            <button className="primary-button" disabled={busy} type="submit">{busy ? "Menyimpan..." : "Simpan tarif & kapasitas"}</button>
          </form>
        )}
      </section>

      <section className="dashboard-section">
        <h2>Menu makanan & minuman</h2>
        <p className="section-help">Menu yang dinonaktifkan tidak bisa dipesan lagi, tetapi snapshot pesanan lama tetap tersimpan.</p>
        <form className="dashboard-form compact-form" onSubmit={saveMenu}>
          <h3>{editingMenu ? "Edit menu" : "Tambah menu"}</h3>
          <label>Nama menu<input required maxLength="150" value={menuForm.menu_name} onChange={(event) => setMenuForm({ ...menuForm, menu_name: event.target.value })} /></label>
          <label>Jenis<select value={menuForm.menu_type} onChange={(event) => setMenuForm({ ...menuForm, menu_type: event.target.value })}><option value="food">Makanan</option><option value="drink">Minuman</option></select></label>
          <label>Harga (Rp)<input type="number" min="0.01" step="0.01" value={menuForm.price} onChange={(event) => setMenuForm({ ...menuForm, price: event.target.value })} required /></label>
          <div className="form-actions"><button className="primary-button" disabled={busy} type="submit">{busy ? "Menyimpan..." : "Simpan menu"}</button>{editingMenu && <button className="secondary-button" type="button" onClick={() => { setEditingMenu(null); setMenuForm({ menu_name: "", menu_type: "food", price: "" }); }}>Batal</button>}</div>
        </form>
        <ErrorBanner message={error} />
        <div className="owner-menu-list">
          {menus.map((menu) => (
            <article className={`owner-menu-row ${menu.is_available ? "" : "is-unavailable"}`} key={menu.menu_id}>
              <div><span className="category-label">{menu.menu_type === "food" ? "Makanan" : "Minuman"} · {menu.is_available ? "Aktif" : "Nonaktif"}</span><strong>{menu.menu_name}</strong><small>{currency.format(Number(menu.price))}</small></div>
              <div className="form-actions"><button className="secondary-button small-button" disabled={busy} onClick={() => { setEditingMenu(menu); setMenuForm({ menu_name: menu.menu_name, menu_type: menu.menu_type, price: menu.price }); }}>Edit</button><button className="secondary-button small-button" disabled={busy} onClick={() => toggleAvailability(menu)}>{menu.is_available ? "Nonaktifkan" : "Aktifkan"}</button></div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function OwnerBookingsPanel({ hasCafe }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  async function refresh() {
    setError("");
    try { setBookings(await ownerApi.bookings()); } catch (requestError) { setError(requestError.message); } finally { setLoading(false); }
  }
  useEffect(() => { if (hasCafe) refresh(); else setLoading(false); }, [hasCafe]);

  async function setStatus(booking, status) {
    setBusyId(booking.booking_id);
    setError("");
    try {
      await ownerApi.updateBookingStatus(booking.booking_id, status);
      await refresh();
    } catch (requestError) { setError(requestError.message); } finally { setBusyId(null); }
  }
  if (loading) return <LoadingMessage />;
  if (!hasCafe) return <div className="empty-state"><ShoppingBag size={28} /><h3>Daftarkan kafe terlebih dahulu.</h3></div>;
  if (error && !bookings.length) return <ErrorBanner message={error} />;
  return (
    <div className="dashboard-section">
      <div className="dashboard-section-heading"><div><h2>Booking kafe saya</h2><p>Hanya booking workspace untuk kafe milik Anda yang ditampilkan.</p></div><button className="secondary-button small-button" onClick={refresh}>Muat ulang</button></div>
      <ErrorBanner message={error} />
      {bookings.length ? <div className="booking-list">{bookings.map((booking) => (
        <BookingCard key={booking.booking_id} booking={booking} actions={
          <div className="form-actions booking-actions">
            {booking.status === "Pending" && <><button className="primary-button small-button" disabled={busyId === booking.booking_id} onClick={() => setStatus(booking, "Confirmed")}>Terima booking</button><button className="secondary-button small-button" disabled={busyId === booking.booking_id} onClick={() => setStatus(booking, "Rejected")}>Tolak</button></>}
            {booking.status === "Confirmed" && <button className="primary-button small-button" disabled={busyId === booking.booking_id} onClick={() => setStatus(booking, "Completed")}>Tandai selesai</button>}
          </div>
        } />
      ))}</div> : <div className="empty-state"><ShoppingBag size={28} /><h3>Belum ada booking masuk.</h3></div>}
    </div>
  );
}

export function AdminBookingsPanel() {
  const [summary, setSummary] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([adminApi.bookingSummary(), adminApi.bookings()])
      .then(([summaryData, bookingRows]) => { setSummary(summaryData); setBookings(bookingRows); })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);
  if (loading) return <LoadingMessage />;
  if (error) return <ErrorBanner message={error} />;
  return (
    <div className="dashboard-section">
      <h2>Pemantauan booking</h2>
      <div className="stats-grid booking-stats">
        <article className="stat-card"><div><span>Jumlah booking</span><strong>{summary?.booking_count || 0}</strong></div></article>
        <article className="stat-card"><div><span>Pending</span><strong>{summary?.pending_count || 0}</strong></div></article>
        <article className="stat-card"><div><span>Confirmed</span><strong>{summary?.confirmed_count || 0}</strong></div></article>
        <article className="stat-card"><div><span>Rejected</span><strong>{summary?.rejected_count || 0}</strong></div></article>
        <article className="stat-card"><div><span>Completed</span><strong>{summary?.completed_count || 0}</strong></div></article>
        <article className="stat-card"><div><span>Nilai booking (tanpa ditolak)</span><strong>{currency.format(Number(summary?.non_rejected_value || 0))}</strong></div></article>
      </div>
      {bookings.length ? <div className="booking-list">{bookings.map((booking) => <BookingCard key={booking.booking_id} booking={booking} />)}</div> : <div className="empty-state"><ShoppingBag size={28} /><h3>Belum ada transaksi booking.</h3></div>}
    </div>
  );
}

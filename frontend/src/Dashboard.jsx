import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Coffee,
  Heart,
  LogOut,
  MessageSquareText,
  Pencil,
  Plus,
  ShieldCheck,
  Store,
  Trash2,
  Users,
} from "lucide-react";
import {
  adminApi,
  deleteCustomerReview,
  getCategories,
  getCustomerFavorites,
  getCustomerReviews,
  getFacilities,
  logout,
  ownerApi,
  removeFavorite,
} from "./api.js";
import {
  AdminBookingsPanel,
  CustomerBookingsPanel,
  OwnerBookingsPanel,
  OwnerWorkspacePanel,
} from "./BookingFeatures.jsx";

const EMPTY_CAFE = {
  cafe_name: "",
  address: "",
  latitude: "",
  longitude: "",
  category_id: "",
  price_range: "",
  opening_hours: "",
  description: "",
  facility_ids: [],
};

function ErrorNotice({ children }) {
  return children ? <div className="error-banner dashboard-error" role="alert">{children}</div> : null;
}

function StatCard({ label, value, icon: Icon }) {
  return (
    <article className="stat-card">
      <div><span>{label}</span><strong>{value ?? "—"}</strong></div>
      <span className="stat-icon"><Icon size={18} /></span>
    </article>
  );
}

function CafeEditor({ initial, categories, facilities, owners = [], showOwner = false, onSave, onCancel }) {
  const [form, setForm] = useState(() => ({
    ...EMPTY_CAFE,
    ...(initial || {}),
    latitude: initial?.latitude ?? "",
    longitude: initial?.longitude ?? "",
    category_id: initial?.category_id ?? "",
    facility_ids: initial?.facility_ids || [],
    owner_user_id: initial?.owner_user_id ?? "",
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function change(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }
  function toggleFacility(id) {
    setForm((current) => ({
      ...current,
      facility_ids: current.facility_ids.includes(id)
        ? current.facility_ids.filter((item) => item !== id)
        : [...current.facility_ids, id],
    }));
  }
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSave({
        ...form,
        category_id: Number(form.category_id),
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        facility_ids: form.facility_ids.map(Number),
        ...(showOwner ? { owner_user_id: form.owner_user_id || null } : {}),
      });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="dashboard-form" onSubmit={submit}>
      <div className="dashboard-form-heading">
        <h3>{initial ? "Edit informasi kafe" : "Daftarkan kafe"}</h3>
        <p>Koordinat latitude dan longitude digunakan pada peta publik.</p>
      </div>
      <div className="form-grid">
        <label>Nama kafe<input required maxLength={150} value={form.cafe_name} onChange={(e) => change("cafe_name", e.target.value)} /></label>
        <label>Kategori<select required value={form.category_id} onChange={(e) => change("category_id", e.target.value)}><option value="">Pilih kategori</option>{categories.map((row) => <option key={row.category_id} value={row.category_id}>{row.category_name}</option>)}</select></label>
        <label className="form-span">Alamat<textarea required rows={2} maxLength={5000} value={form.address} onChange={(e) => change("address", e.target.value)} /></label>
        <label>Latitude<input required type="number" step="any" min="-90" max="90" value={form.latitude} onChange={(e) => change("latitude", e.target.value)} /></label>
        <label>Longitude<input required type="number" step="any" min="-180" max="180" value={form.longitude} onChange={(e) => change("longitude", e.target.value)} /></label>
        <label>Kisaran harga<input maxLength={50} value={form.price_range || ""} onChange={(e) => change("price_range", e.target.value)} placeholder="Contoh: Rp25.000–50.000" /></label>
        <label>Jam operasional<input maxLength={100} value={form.opening_hours || ""} onChange={(e) => change("opening_hours", e.target.value)} placeholder="Contoh: Setiap hari 09.00–22.00" /></label>
        <label className="form-span">Deskripsi<textarea rows={3} maxLength={5000} value={form.description || ""} onChange={(e) => change("description", e.target.value)} /></label>
        {showOwner && (
          <label className="form-span">Pemilik (opsional)<select value={form.owner_user_id} onChange={(e) => change("owner_user_id", e.target.value)}><option value="">Tidak ditetapkan</option>{owners.map((owner) => <option key={owner.user_id} value={owner.user_id}>{owner.username}</option>)}</select></label>
        )}
      </div>
      <fieldset className="facility-fieldset">
        <legend>Fasilitas</legend>
        <div className="check-list">{facilities.map((facility) => <label key={facility.facility_id}><input type="checkbox" checked={form.facility_ids.includes(facility.facility_id)} onChange={() => toggleFacility(facility.facility_id)} />{facility.facility_name}</label>)}</div>
      </fieldset>
      {error && <ErrorNotice>{error}</ErrorNotice>}
      <div className="form-actions"><button className="primary-button" disabled={busy} type="submit">{busy ? "Menyimpan..." : "Simpan kafe"}</button><button className="secondary-button" type="button" onClick={onCancel}>Batal</button></div>
    </form>
  );
}

function PromotionEditor({ initial, cafes = [], showCafe = false, onSave, onCancel }) {
  const [form, setForm] = useState(() => ({
    promotion_name: initial?.promotion_name || "",
    promotion_type: initial?.promotion_type || "",
    start_date: initial?.start_date?.slice(0, 10) || "",
    end_date: initial?.end_date?.slice(0, 10) || "",
    is_featured: Boolean(initial?.is_featured),
    cafe_id: initial?.cafe_id || "",
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function change(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSave({ ...form, ...(showCafe ? { cafe_id: Number(form.cafe_id) } : {}) });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="dashboard-form compact-form" onSubmit={submit}>
      <h3>{initial ? "Edit promosi" : "Tambah promosi"}</h3>
      {showCafe && <label>Kafe<select required value={form.cafe_id} onChange={(e) => change("cafe_id", e.target.value)}><option value="">Pilih kafe</option>{cafes.map((cafe) => <option key={cafe.cafe_id} value={cafe.cafe_id}>{cafe.cafe_name}</option>)}</select></label>}
      <label>Nama promosi<input required maxLength={150} value={form.promotion_name} onChange={(e) => change("promotion_name", e.target.value)} /></label>
      <label>Jenis promosi<input maxLength={50} value={form.promotion_type} onChange={(e) => change("promotion_type", e.target.value)} placeholder="Contoh: Diskon" /></label>
      <div className="form-grid"><label>Tanggal mulai<input type="date" value={form.start_date} onChange={(e) => change("start_date", e.target.value)} /></label><label>Tanggal akhir<input type="date" value={form.end_date} onChange={(e) => change("end_date", e.target.value)} /></label></div>
      {showCafe && <label className="check-single"><input type="checkbox" checked={form.is_featured} onChange={(e) => change("is_featured", e.target.checked)} /> Tampilkan sebagai pilihan unggulan</label>}
      {error && <ErrorNotice>{error}</ErrorNotice>}
      <div className="form-actions"><button className="primary-button" disabled={busy} type="submit">{busy ? "Menyimpan..." : "Simpan promosi"}</button><button className="secondary-button" type="button" onClick={onCancel}>Batal</button></div>
    </form>
  );
}

function NameManager({ rows, idKey, nameKey, onSave, onDelete, noun }) {
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function edit(row) {
    setEditing(row);
    setName(row[nameKey]);
    setError("");
  }
  function cancel() {
    setEditing(null);
    setName("");
  }
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onSave(editing?.[idKey], name);
      cancel();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="management-grid">
      <form className="dashboard-form compact-form" onSubmit={submit}>
        <h3>{editing ? `Edit ${noun}` : `Tambah ${noun}`}</h3>
        <label>Nama<input required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} /></label>
        {error && <ErrorNotice>{error}</ErrorNotice>}
        <div className="form-actions"><button className="primary-button" disabled={busy} type="submit">{busy ? "Menyimpan..." : "Simpan"}</button>{editing && <button className="secondary-button" type="button" onClick={cancel}>Batal</button>}</div>
      </form>
      <div className="dashboard-list">{rows.map((row) => <article className="management-row" key={row[idKey]}><strong>{row[nameKey]}</strong><div><button className="icon-button" aria-label={`Edit ${row[nameKey]}`} onClick={() => edit(row)}><Pencil size={15} /></button><button className="icon-button danger-icon" aria-label={`Hapus ${row[nameKey]}`} onClick={() => onDelete(row[idKey])}><Trash2 size={15} /></button></div></article>)}</div>
    </div>
  );
}

function AdminDashboard({ currentUser }) {
  const [tab, setTab] = useState("summary");
  const [data, setData] = useState({ summary: null, cafes: [], users: [], categories: [], facilities: [], promotions: [] });
  const [editor, setEditor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const tabs = [
    ["summary", "Ringkasan"], ["cafes", "Kafe"], ["promotions", "Promosi"],
    ["categories", "Kategori"], ["facilities", "Fasilitas"], ["users", "Akun"],
    ["bookings", "Booking"],
  ];

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const [summary, cafes, users, categories, facilities, promotions] = await Promise.all([
        adminApi.summary(), adminApi.cafes(), adminApi.users(), adminApi.categories(), adminApi.facilities(), adminApi.promotions(),
      ]);
      setData({ summary, cafes, users, categories, facilities, promotions });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { refresh(); }, []);

  async function act(action) {
    setBusy(true);
    setError("");
    try {
      await action();
      setEditor(null);
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
      throw requestError;
    } finally {
      setBusy(false);
    }
  }

  function editCafe(cafe = null) {
    setEditor({ type: "cafe", cafe });
  }
  const ownerUsers = data.users.filter((user) => user.role === "cafe_owner" && user.is_active);

  return (
    <section className="dashboard-content">
      <div className="dashboard-heading"><div><span className="eyebrow"><span /> RUANG ADMINISTRATOR</span><h1>Halo, {currentUser.username}.</h1><p>Kelola direktori dan akun Coffice dalam satu tempat.</p></div><ShieldCheck size={30} /></div>
      <div className="dashboard-tabs">{tabs.map(([id, label]) => <button key={id} className={tab === id ? "active" : ""} onClick={() => { setTab(id); setEditor(null); }}>{label}</button>)}</div>
      <ErrorNotice>{error}</ErrorNotice>
      {loading ? <div className="loading-state"><div className="loading-spinner" />Memuat data...</div> : (
        <>
          {tab === "summary" && <div className="stats-grid">{[
            ["Jumlah kafe", data.summary?.cafe_count, Coffee],
            ["Seluruh akun", data.summary?.user_count, Users],
            ["Cafe Owner", data.summary?.owner_count, Store],
            ["Customer", data.summary?.customer_count, Users],
            ["Kategori", data.summary?.category_count, Coffee],
            ["Fasilitas", data.summary?.facility_count, Heart],
          ].map(([label, value, icon]) => <StatCard key={label} label={label} value={value} icon={icon} />)}</div>}
          {tab === "bookings" && <AdminBookingsPanel />}
          {tab === "cafes" && (
            <div className="dashboard-section">
              <div className="dashboard-section-heading"><div><h2>Daftar kafe</h2><p>Kafe lama tetap tersedia; pemilik dapat ditautkan dari sini.</p></div><button className="primary-button" onClick={() => editCafe()}><Plus size={15} /> Tambah kafe</button></div>
              {editor?.type === "cafe" && <CafeEditor key={editor.cafe?.cafe_id || "new"} initial={editor.cafe} categories={data.categories} facilities={data.facilities} owners={ownerUsers} showOwner onCancel={() => setEditor(null)} onSave={(body) => act(() => adminApi.saveCafe(editor.cafe?.cafe_id, body))} />}
              <div className="table-wrap"><table><thead><tr><th>Kafe</th><th>Kategori</th><th>Pemilik</th><th>Alamat</th><th>Aksi</th></tr></thead><tbody>{data.cafes.map((cafe) => <tr key={cafe.cafe_id}><td>{cafe.cafe_name}</td><td>{cafe.category_name}</td><td>{cafe.owner_username || "Belum ditautkan"}</td><td>{cafe.address}</td><td><button className="icon-button" aria-label={`Edit ${cafe.cafe_name}`} onClick={() => editCafe(cafe)}><Pencil size={15} /></button><button className="icon-button danger-icon" aria-label={`Hapus ${cafe.cafe_name}`} onClick={() => window.confirm(`Hapus ${cafe.cafe_name} beserta promosi, favorit, dan ulasannya? Kafe dengan booking tidak dapat dihapus.`) && act(() => adminApi.deleteCafe(cafe.cafe_id)).catch(() => {})}><Trash2 size={15} /></button></td></tr>)}</tbody></table></div>
            </div>
          )}
          {tab === "promotions" && (
            <div className="dashboard-section">
              <div className="dashboard-section-heading"><div><h2>Promosi</h2><p>Promosi terhubung ke kafe dan tanggal aktif.</p></div><button className="primary-button" onClick={() => setEditor({ type: "promotion", promotion: null })}><Plus size={15} /> Tambah promosi</button></div>
              {editor?.type === "promotion" && <PromotionEditor key={editor.promotion?.promotion_id || "new"} initial={editor.promotion} cafes={data.cafes} showCafe onCancel={() => setEditor(null)} onSave={(body) => act(() => adminApi.savePromotion(editor.promotion?.promotion_id, body))} />}
              <div className="table-wrap"><table><thead><tr><th>Promosi</th><th>Kafe</th><th>Jenis</th><th>Periode</th><th>Unggulan</th><th>Aksi</th></tr></thead><tbody>{data.promotions.map((promo) => <tr key={promo.promotion_id}><td>{promo.promotion_name}</td><td>{promo.cafe_name}</td><td>{promo.promotion_type || "—"}</td><td>{promo.start_date?.slice(0, 10) || "—"} – {promo.end_date?.slice(0, 10) || "—"}</td><td>{promo.is_featured ? "Ya" : "Tidak"}</td><td><button className="icon-button" aria-label={`Edit ${promo.promotion_name}`} onClick={() => setEditor({ type: "promotion", promotion: promo })}><Pencil size={15} /></button><button className="icon-button danger-icon" aria-label={`Hapus ${promo.promotion_name}`} onClick={() => window.confirm("Hapus promosi ini?") && act(() => adminApi.deletePromotion(promo.promotion_id)).catch(() => {})}><Trash2 size={15} /></button></td></tr>)}</tbody></table></div>
            </div>
          )}
          {tab === "categories" && <div className="dashboard-section"><h2>Kategori kafe</h2><p className="section-help">Kategori yang masih dipakai kafe tidak dapat dihapus.</p><NameManager rows={data.categories} idKey="category_id" nameKey="category_name" noun="kategori" onSave={(id, name) => act(() => adminApi.saveCategory(id, name))} onDelete={(id) => window.confirm("Hapus kategori ini? Kategori yang digunakan kafe akan ditolak.") && act(() => adminApi.deleteCategory(id)).catch(() => {})} /></div>}
          {tab === "facilities" && <div className="dashboard-section"><h2>Fasilitas</h2><p className="section-help">Menghapus fasilitas akan melepas relasinya dari kafe, tanpa menghapus kafe.</p><NameManager rows={data.facilities} idKey="facility_id" nameKey="facility_name" noun="fasilitas" onSave={(id, name) => act(() => adminApi.saveFacility(id, name))} onDelete={(id) => window.confirm("Hapus fasilitas ini dan relasinya dari kafe?") && act(() => adminApi.deleteFacility(id)).catch(() => {})} /></div>}
          {tab === "users" && <div className="dashboard-section"><h2>Manajemen akun</h2><p className="section-help">Akun Admin tidak dapat diubah dari daftar ini. Menonaktifkan akun akan menolak login dan akses API.</p><div className="table-wrap"><table><thead><tr><th>Username</th><th>Role</th><th>Status</th><th>Dibuat</th><th>Aksi</th></tr></thead><tbody>{data.users.map((user) => <tr key={user.user_id}><td>{user.username}{user.user_id === currentUser.user_id && <span className="you-label">Anda</span>}</td><td>{user.role}</td><td>{user.is_active ? "Aktif" : "Nonaktif"}</td><td>{new Date(user.created_at).toLocaleDateString("id-ID")}</td><td>{user.role !== "admin" && <button className="secondary-button small-button" disabled={busy} onClick={() => act(() => adminApi.setUserActive(user.user_id, !user.is_active)).catch(() => {})}>{user.is_active ? "Nonaktifkan" : "Aktifkan"}</button>}</td></tr>)}</tbody></table></div></div>}
        </>
      )}
    </section>
  );
}

function OwnerDashboard({ currentUser }) {
  const [tab, setTab] = useState("summary");
  const [dashboard, setDashboard] = useState(null);
  const [cafe, setCafe] = useState(null);
  const [categories, setCategories] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [editingPromotion, setEditingPromotion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const [summary, categoryRows, facilityRows, promotionRows, reviewRows] = await Promise.all([
        ownerApi.dashboard(), getCategories(), getFacilities(), ownerApi.promotions(), ownerApi.reviews(),
      ]);
      const cafeDetails = summary.registered ? await ownerApi.cafe() : null;
      setDashboard(summary);
      setCafe(cafeDetails);
      setCategories(categoryRows);
      setFacilities(facilityRows);
      setPromotions(promotionRows);
      setReviews(reviewRows);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { refresh(); }, []);

  async function run(action) {
    setError("");
    try {
      await action();
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <section className="dashboard-content">
      <div className="dashboard-heading"><div><span className="eyebrow"><span /> RUANG PEMILIK KAFE</span><h1>Selamat datang, {currentUser.username}.</h1><p>Kelola profil kafe dan tanggapi cerita pelanggan.</p></div><Store size={30} /></div>
      <div className="dashboard-tabs">{[["summary", "Ringkasan"], ["cafe", "Kafe saya"], ["promotions", "Promosi"], ["reviews", "Ulasan"], ["workspace", "Workspace & menu"], ["bookings", "Booking"]].map(([id, label]) => <button key={id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}>{label}</button>)}</div>
      <ErrorNotice>{error}</ErrorNotice>
      {loading ? <div className="loading-state"><div className="loading-spinner" />Memuat data...</div> : (
        <>
          {tab === "summary" && <div className="owner-overview"><div className="stats-grid owner-stats"><StatCard label="Status kafe" value={dashboard?.registered ? "Terdaftar" : "Belum terdaftar"} icon={Store} /><StatCard label="Rating rata-rata" value={dashboard?.cafe?.average_rating ?? "Belum ada"} icon={Coffee} /><StatCard label="Jumlah ulasan" value={dashboard?.cafe?.review_count ?? 0} icon={MessageSquareText} /></div>{dashboard?.cafe && <article className="owner-cafe-summary"><span className="category-label">{dashboard.cafe.category_name}</span><h2>{dashboard.cafe.cafe_name}</h2><p>{dashboard.cafe.address}</p><button className="secondary-button" onClick={() => setTab("cafe")}>Kelola informasi kafe</button></article>}{!dashboard?.registered && <div className="empty-state"><Store size={28} /><h3>Belum ada kafe terdaftar.</h3><p>Daftarkan kafe pertamamu. Setelah tersimpan, kafe langsung dapat ditemukan publik.</p><button onClick={() => setTab("cafe")}>Daftarkan kafe</button></div>}</div>}
          {tab === "cafe" && <div className="dashboard-section">{cafe ? <CafeEditor key={cafe.cafe_id} initial={cafe} categories={categories} facilities={facilities} onCancel={() => setTab("summary")} onSave={(body) => run(() => ownerApi.saveCafe(body, true))} /> : <CafeEditor key="new-owner-cafe" categories={categories} facilities={facilities} onCancel={() => setTab("summary")} onSave={(body) => run(() => ownerApi.saveCafe(body))} />}</div>}
          {tab === "promotions" && <div className="dashboard-section"><div className="dashboard-section-heading"><div><h2>Promosi kafe</h2><p>Promosi Owner tidak dapat mengaktifkan label unggulan.</p></div><button className="primary-button" onClick={() => setEditingPromotion({ promotion: null })}><Plus size={15} /> Tambah promosi</button></div>{editingPromotion && <PromotionEditor key={editingPromotion.promotion?.promotion_id || "new-owner-promo"} initial={editingPromotion.promotion} onCancel={() => setEditingPromotion(null)} onSave={(body) => run(async () => { await ownerApi.savePromotion(editingPromotion.promotion?.promotion_id, body); setEditingPromotion(null); })} />}<div className="table-wrap"><table><thead><tr><th>Promosi</th><th>Jenis</th><th>Periode</th><th>Aksi</th></tr></thead><tbody>{promotions.map((promo) => <tr key={promo.promotion_id}><td>{promo.promotion_name}</td><td>{promo.promotion_type || "—"}</td><td>{promo.start_date?.slice(0, 10) || "—"} – {promo.end_date?.slice(0, 10) || "—"}</td><td><button className="icon-button" aria-label={`Edit ${promo.promotion_name}`} onClick={() => setEditingPromotion({ promotion: promo })}><Pencil size={15} /></button><button className="icon-button danger-icon" aria-label={`Hapus ${promo.promotion_name}`} onClick={() => window.confirm("Hapus promosi ini?") && run(() => ownerApi.deletePromotion(promo.promotion_id))}><Trash2 size={15} /></button></td></tr>)}</tbody></table></div></div>}
          {tab === "reviews" && <div className="dashboard-section"><h2>Ulasan pelanggan</h2>{reviews.length ? <div className="review-list">{reviews.map((review) => <OwnerReview key={review.review_id} review={review} onSave={(reply) => run(() => ownerApi.reply(review.review_id, reply))} onDelete={() => run(() => ownerApi.deleteReply(review.review_id))} />)}</div> : <div className="empty-state"><MessageSquareText size={28} /><h3>Belum ada ulasan.</h3><p>Ulasan pelanggan untuk kafe milikmu akan muncul di sini.</p></div>}</div>}
          {tab === "workspace" && <OwnerWorkspacePanel hasCafe={Boolean(dashboard?.registered)} />}
          {tab === "bookings" && <OwnerBookingsPanel hasCafe={Boolean(dashboard?.registered)} />}
        </>
      )}
    </section>
  );
}

function OwnerReview({ review, onSave, onDelete }) {
  const [reply, setReply] = useState(review.owner_reply || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try { await onSave(reply); } catch (requestError) { setError(requestError.message); } finally { setBusy(false); }
  }
  return (
    <article className="review-card">
      <div className="review-card-heading"><div><strong>{review.customer_username}</strong><span>{new Date(review.created_at).toLocaleDateString("id-ID")}</span></div><span className="rating-badge">★ {review.rating}/5</span></div>
      <p>{review.review_text}</p>
      <form className="reply-form" onSubmit={save}><label>Balasan Owner<textarea maxLength={2000} rows={2} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Balas ulasan pelanggan..." /></label>{error && <ErrorNotice>{error}</ErrorNotice>}<div className="form-actions"><button className="primary-button" disabled={busy} type="submit">{busy ? "Menyimpan..." : review.owner_reply ? "Simpan perubahan" : "Kirim balasan"}</button>{review.owner_reply && <button className="secondary-button" type="button" onClick={onDelete}>Hapus balasan</button>}</div></form>
    </article>
  );
}

function CustomerDashboard({ currentUser }) {
  const [tab, setTab] = useState("favorites");
  const [favorites, setFavorites] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const [favoriteRows, reviewRows] = await Promise.all([getCustomerFavorites(), getCustomerReviews()]);
      setFavorites(favoriteRows);
      setReviews(reviewRows);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { refresh(); }, []);
  async function unfavorite(id) {
    try { await removeFavorite(id); await refresh(); } catch (requestError) { setError(requestError.message); }
  }
  async function removeReview(id) {
    if (!window.confirm("Hapus ulasan ini?")) return;
    try { await deleteCustomerReview(id); await refresh(); } catch (requestError) { setError(requestError.message); }
  }
  return (
    <section className="dashboard-content">
      <div className="dashboard-heading"><div><span className="eyebrow"><span /> RUANG CUSTOMER</span><h1>Hai, {currentUser.username}.</h1><p>Simpan tempat favorit dan lihat ulasan yang pernah kamu bagikan.</p></div><Heart size={30} /></div>
      <div className="dashboard-tabs"><button className={tab === "favorites" ? "active" : ""} onClick={() => setTab("favorites")}>Favorit ({favorites.length})</button><button className={tab === "reviews" ? "active" : ""} onClick={() => setTab("reviews")}>Ulasan saya ({reviews.length})</button><button className={tab === "bookings" ? "active" : ""} onClick={() => setTab("bookings")}>Booking</button></div>
      <ErrorNotice>{error}</ErrorNotice>
      {loading ? <div className="loading-state"><div className="loading-spinner" />Memuat data...</div> : tab === "bookings" ? <CustomerBookingsPanel /> : tab === "favorites" ? favorites.length ? <div className="dashboard-list">{favorites.map((cafe) => <article className="saved-cafe" key={cafe.cafe_id}><div><span className="category-label">{cafe.category_name}</span><h3>{cafe.cafe_name}</h3><p>{cafe.address}</p><span className="info-chip">{cafe.price_range || "Kisaran harga belum tersedia"}</span></div><button className="secondary-button" onClick={() => unfavorite(cafe.cafe_id)}><Heart size={15} /> Hapus favorit</button></article>)}</div> : <div className="empty-state"><Heart size={28} /><h3>Belum ada tempat favorit.</h3><p>Jelajahi daftar kafe dan simpan spot yang menarik.</p></div> : reviews.length ? <div className="review-list">{reviews.map((review) => <article className="review-card" key={review.review_id}><div className="review-card-heading"><div><strong>{review.cafe_name}</strong><span>{new Date(review.updated_at).toLocaleDateString("id-ID")}</span></div><span className="rating-badge">★ {review.rating}/5</span></div><p>{review.review_text}</p>{review.owner_reply && <div className="owner-reply"><strong>Balasan Cafe Owner</strong><p>{review.owner_reply}</p></div>}<button className="secondary-button small-button" onClick={() => removeReview(review.cafe_id)}><Trash2 size={14} /> Hapus ulasan</button></article>)}</div> : <div className="empty-state"><MessageSquareText size={28} /><h3>Belum ada ulasan.</h3><p>Kamu bisa memberi rating dan ulasan pada halaman utama.</p></div>}
    </section>
  );
}

export default function Dashboard({ user, onLogout, onHome }) {
  const [logoutError, setLogoutError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const Page = user.role === "admin" ? AdminDashboard : user.role === "cafe_owner" ? OwnerDashboard : CustomerDashboard;

  async function signOut() {
    setLoggingOut(true);
    setLogoutError("");
    try {
      await logout();
      onLogout();
    } catch (error) {
      setLogoutError(error.message);
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <main className="dashboard-page">
      <header className="dashboard-topbar"><a className="brand" href="#" onClick={(event) => { event.preventDefault(); onHome(); }}><span className="brand-mark"><Coffee size={19} /></span><span>Coffice<span className="brand-period">.</span></span></a><div className="account-actions"><span>{user.username} <b>·</b> {user.role}</span><button className="secondary-button" onClick={onHome}><ArrowLeft size={14} /> Beranda</button><button className="secondary-button" disabled={loggingOut} onClick={signOut}><LogOut size={14} /> {loggingOut ? "Keluar..." : "Logout"}</button></div></header>
      {logoutError && <div className="dashboard-shell"><ErrorNotice>{logoutError}</ErrorNotice></div>}
      <div className="dashboard-shell"><Page currentUser={user} /></div>
      <footer className="site-footer"><span>Coffice · Pangkalpinang</span><span>Ruang kerja yang terasa seperti milikmu.</span></footer>
    </main>
  );
}

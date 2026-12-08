import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Coffee,
  Heart,
  MapPin,
  Search,
  SlidersHorizontal,
  Star,
  Sparkles,
  Wifi,
  X,
} from "lucide-react";
import {
  addFavorite,
  deleteCustomerReview,
  getCafeReviews,
  getCategories,
  getCafes,
  getCustomerFavorites,
  getCustomerReview,
  getFacilities,
  getMe,
  logout,
  removeFavorite,
  saveCustomerReview,
} from "./api.js";
import AuthPage from "./AuthPage.jsx";
import Dashboard from "./Dashboard.jsx";
import MapView from "./MapView.jsx";

function CafeCard({ cafe, selected, onSelect, user, isFavorite, onFavorite, onReviews }) {
  const facilities = cafe.facilities || [];
  return (
    <article
      className={`cafe-card ${selected ? "cafe-card-selected" : ""}`}
      onClick={() => onSelect(cafe)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {cafe.is_featured && (
              <span className="featured-badge">
                <Sparkles size={12} /> Pilihan
              </span>
            )}
            <span className="category-label">{cafe.category_name}</span>
          </div>
          <h3 className="truncate text-lg font-semibold tracking-tight text-ink">
            {cafe.cafe_name}
          </h3>
        </div>
        <span className="cafe-number">#{String(cafe.cafe_id).padStart(2, "0")}</span>
      </div>

      <div className="mt-3 flex items-start gap-2 text-sm leading-5 text-ink/60">
        <MapPin size={15} className="mt-0.5 shrink-0 text-moss" />
        <span>{cafe.address}</span>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <span className="info-chip">{cafe.price_range || "Harga belum tersedia"}</span>
        <span className="info-chip">
          {cafe.opening_hours || "Jam operasional belum tersedia"}
        </span>
      </div>
      <div className="cafe-rating">
        <Star size={14} fill={cafe.average_rating ? "currentColor" : "none"} />
        <strong>{cafe.average_rating ?? "—"}</strong>
        <span>{cafe.review_count || 0} ulasan</span>
      </div>

      {cafe.active_promotion && (
        <div className="promotion-strip">
          <Sparkles size={14} />
          <span>{cafe.active_promotion}</span>
        </div>
      )}

      {facilities.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {facilities.slice(0, 5).map((facility) => (
            <span className="facility-chip" key={facility}>
              {facility}
            </span>
          ))}
          {facilities.length > 5 && (
            <span className="facility-chip">+{facilities.length - 5}</span>
          )}
        </div>
      ) : (
        <div className="mt-4 text-xs text-ink/45">Fasilitas belum dicantumkan</div>
      )}

      {cafe.description && <p className="mt-4 line-clamp-2 text-sm leading-6 text-ink/60">{cafe.description}</p>}

      <div className="mt-5 flex items-center justify-between border-t border-ink/8 pt-4">
        <span className="text-xs font-medium text-moss">Lihat di peta</span>
        <div className="cafe-card-actions">
          <button type="button" className={`text-action ${isFavorite ? "is-favorite" : ""}`} onClick={(event) => { event.stopPropagation(); onFavorite(cafe); }} aria-label={isFavorite ? "Hapus dari favorit" : "Simpan ke favorit"} title={user?.role === "customer" ? "Favorit" : "Login untuk menyimpan favorit"}><Heart size={16} fill={isFavorite ? "currentColor" : "none"} /></button>
          <button type="button" className="text-action" onClick={(event) => { event.stopPropagation(); onReviews(cafe); }}>Ulasan</button>
          <ArrowUpRight size={17} className="text-moss" />
        </div>
      </div>
    </article>
  );
}

function ReviewPanel({ cafe, user, onLogin, onClose }) {
  const [reviews, setReviews] = useState([]);
  const [myReview, setMyReview] = useState(null);
  const [rating, setRating] = useState("5");
  const [reviewText, setReviewText] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const [rows, mine] = await Promise.all([
        getCafeReviews(cafe.cafe_id),
        user?.role === "customer" ? getCustomerReview(cafe.cafe_id) : Promise.resolve(null),
      ]);
      setReviews(rows);
      setMyReview(mine);
      setRating(String(mine?.rating || 5));
      setReviewText(mine?.review_text || "");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { refresh(); }, [cafe.cafe_id, user?.user_id]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await saveCustomerReview(cafe.cafe_id, { rating: Number(rating), review_text: reviewText });
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    setError("");
    try {
      await deleteCustomerReview(cafe.cafe_id);
      setMyReview(null);
      setRating("5");
      setReviewText("");
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="public-reviews" aria-label={`Ulasan ${cafe.cafe_name}`}>
      <div className="dashboard-section-heading"><div><span className="eyebrow"><span /> CERITA PENGUNJUNG</span><h2>{cafe.cafe_name}</h2><p>Rating dan pengalaman komunitas Coffice.</p></div><button className="secondary-button" onClick={onClose}>Tutup</button></div>
      {error && <div className="error-banner" role="alert">{error}</div>}
      {user?.role === "customer" ? (
        <form className="review-compose" onSubmit={submit}>
          <h3>{myReview ? "Perbarui ulasanmu" : "Bagikan pengalamanmu"}</h3>
          <label>Rating<select value={rating} onChange={(event) => setRating(event.target.value)}>{[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} bintang</option>)}</select></label>
          <label>Ulasan<textarea required minLength={2} maxLength={1000} rows={3} value={reviewText} onChange={(event) => setReviewText(event.target.value)} placeholder="Bagaimana suasana kafe ini untuk bekerja atau belajar?" /></label>
          <div className="form-actions"><button className="primary-button" disabled={busy} type="submit">{busy ? "Menyimpan..." : myReview ? "Perbarui ulasan" : "Kirim ulasan"}</button>{myReview && <button className="secondary-button" disabled={busy} type="button" onClick={remove}>Hapus ulasan</button>}</div>
        </form>
      ) : !user ? <div className="login-prompt"><p>Login sebagai Customer untuk memberi rating dan menulis ulasan.</p><button className="primary-button" onClick={onLogin}>Login atau registrasi</button></div> : null}
      {loading ? <div className="loading-state"><div className="loading-spinner" />Memuat ulasan...</div> : reviews.length ? <div className="review-list public-review-list">{reviews.map((review) => <article className="review-card" key={review.review_id}><div className="review-card-heading"><div><strong>{review.customer_username}</strong><span>{new Date(review.created_at).toLocaleDateString("id-ID")}</span></div><span className="rating-badge">★ {review.rating}/5</span></div><p>{review.review_text}</p>{review.owner_reply && <div className="owner-reply"><strong>Balasan {review.owner_username ? `@${review.owner_username}` : "Cafe Owner"}</strong><p>{review.owner_reply}</p></div>}</article>)}</div> : !error ? <div className="empty-state"><Star size={26} /><h3>Belum ada ulasan.</h3><p>Jadilah yang pertama berbagi pengalaman.</p></div> : null}
    </section>
  );
}

export default function App() {
  const [cafes, setCafes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [selectedCafe, setSelectedCafe] = useState(null);
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [facilityId, setFacilityId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filtersReady, setFiltersReady] = useState(false);
  const [user, setUser] = useState(null);
  const [screen, setScreen] = useState("home");
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [actionError, setActionError] = useState("");
  const [reviewsCafe, setReviewsCafe] = useState(null);

  useEffect(() => {
    getMe().then(({ user: currentUser }) => setUser(currentUser)).catch(() => {});
  }, []);

  useEffect(() => {
    if (user?.role !== "customer") {
      setFavoriteIds([]);
      return;
    }
    getCustomerFavorites()
      .then((rows) => setFavoriteIds(rows.map((cafe) => cafe.cafe_id)))
      .catch((requestError) => setActionError(requestError.message));
  }, [user?.user_id, user?.role]);

  useEffect(() => {
    let active = true;
    Promise.all([getCategories(), getFacilities()])
      .then(([categoryRows, facilityRows]) => {
        if (!active) return;
        setCategories(categoryRows);
        setFacilities(facilityRows);
        setFiltersReady(true);
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!filtersReady) return undefined;
    let active = true;
    setLoading(true);
    setError("");
    const timer = window.setTimeout(() => {
      getCafes({
        search: search.trim(),
        categoryId,
        facilityId,
      })
        .then((rows) => {
          if (!active) return;
          setCafes(rows);
          setSelectedCafe((current) =>
            current && rows.some((cafe) => cafe.cafe_id === current.cafe_id)
              ? rows.find((cafe) => cafe.cafe_id === current.cafe_id)
              : rows[0] || null,
          );
        })
        .catch((requestError) => {
          if (active) setError(requestError.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, search ? 250 : 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [search, categoryId, facilityId, filtersReady]);

  const featuredCount = useMemo(
    () => cafes.filter((cafe) => cafe.is_featured).length,
    [cafes],
  );

  function clearFilters() {
    setSearch("");
    setCategoryId("");
    setFacilityId("");
  }

  async function handleFavorite(cafe) {
    setActionError("");
    if (!user) {
      setScreen("login");
      return;
    }
    if (user.role !== "customer") {
      setActionError("Fitur Favorit hanya tersedia untuk akun Customer.");
      return;
    }
    try {
      if (favoriteIds.includes(cafe.cafe_id)) {
        await removeFavorite(cafe.cafe_id);
        setFavoriteIds((current) => current.filter((id) => id !== cafe.cafe_id));
      } else {
        await addFavorite(cafe.cafe_id);
        setFavoriteIds((current) => [...new Set([...current, cafe.cafe_id])]);
      }
    } catch (requestError) {
      setActionError(requestError.message);
    }
  }

  async function handleLogout() {
    try {
      await logout();
      setUser(null);
      setFavoriteIds([]);
      setScreen("home");
    } catch (requestError) {
      setActionError(requestError.message);
    }
  }

  if (screen === "login" || screen === "register") {
    return <AuthPage mode={screen} onModeChange={setScreen} onBack={() => setScreen("home")} onAuthenticated={(currentUser) => { setUser(currentUser); setScreen("dashboard"); }} />;
  }
  if (screen === "dashboard" && user) {
    return <Dashboard user={user} onLogout={() => { setUser(null); setFavoriteIds([]); setScreen("home"); }} onHome={() => setScreen("home")} />;
  }

  return (
    <main className="min-h-screen bg-cream text-ink">
      <header className="site-header">
        <a className="brand" href="#" aria-label="Coffice beranda">
          <span className="brand-mark"><Coffee size={20} strokeWidth={2.2} /></span>
          <span>Coffice<span className="brand-period">.</span></span>
        </a>
        <div className="header-note">
          <span className="live-dot" /> Panduan WFC lokal
        </div>
        <nav className="header-nav">
          {user ? <><button className="header-link account-link" onClick={() => setScreen("dashboard")}>{user.username} · Dashboard</button><button className="header-link" onClick={handleLogout}>Logout</button></> : <><button className="header-link" onClick={() => setScreen("login")}>Login</button><button className="header-link register-link" onClick={() => setScreen("register")}>Registrasi</button></>}
          <a className="header-link explore-link" href="#explore">Jelajahi kafe <ArrowUpRight size={15} /></a>
        </nav>
      </header>

      <section className="hero-section">
        <div className="hero-copy">
          <span className="eyebrow"><span /> PANGKALPINANG, BANGKA BELITUNG</span>
          <h1>Temukan tempat<br />kerja <em>yang terasa</em><br />seperti milikmu.</h1>
          <p>Ruang nyaman, kopi enak, ide mengalir. Temukan kafe ramah WFC di sekitar Pangkalpinang.</p>
          <a className="hero-cta" href="#explore">Temukan spotmu <ArrowUpRight size={17} /></a>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="sun-disc" />
          <div className="art-card art-card-back"><span>YOUR NEXT<br />GOOD IDEA</span><div className="art-line" /></div>
          <div className="art-card art-card-front">
            <div className="art-window"><div /><div /><div /></div>
            <div className="art-cup"><span /></div>
            <div className="art-table" />
            <span className="art-caption">a little room to think</span>
          </div>
          <div className="art-sparkle">✳</div>
          <div className="art-sticker"><span>WORK<br />SLOW</span><Coffee size={21} /></div>
          <div className="hero-coordinate">02°07' S&nbsp; 106°06' E</div>
        </div>
        <div className="hero-bottom">
          <span>GOOD COFFEE. BETTER FOCUS.</span>
          <span>01 — 05 <span className="hero-bottom-muted">SPOTS TO START</span></span>
        </div>
      </section>

      <section id="explore" className="explore-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow"><span /> DIREKTORI KAFE</span>
            <h2>Ruang untuk <em>berkarya.</em></h2>
            <p>Pilih spot berdasarkan lokasi, kategori, dan fasilitas yang kamu butuhkan.</p>
          </div>
          <div className="quick-stats">
            <div><strong>{cafes.length}</strong><span>kafe ditemukan</span></div>
            <div><strong>{featuredCount}</strong><span>spot pilihan</span></div>
          </div>
        </div>

        <div className="filter-bar">
          <label className="search-field">
            <Search size={18} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari nama, alamat, atau suasana..."
              aria-label="Cari kafe"
            />
            {search && <button aria-label="Hapus pencarian" onClick={() => setSearch("")}><X size={15} /></button>}
          </label>
          <label className="select-field">
            <SlidersHorizontal size={16} />
            <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)} aria-label="Filter kategori">
              <option value="">Semua kategori</option>
              {categories.map((category) => <option key={category.category_id} value={category.category_id}>{category.category_name}</option>)}
            </select>
          </label>
          <label className="select-field facility-select">
            <Wifi size={16} />
            <select value={facilityId} onChange={(event) => setFacilityId(event.target.value)} aria-label="Filter fasilitas">
              <option value="">Semua fasilitas</option>
              {facilities.map((facility) => <option key={facility.facility_id} value={facility.facility_id}>{facility.facility_name}</option>)}
            </select>
          </label>
          {(search || categoryId || facilityId) && (
            <button type="button" className="reset-button" onClick={clearFilters}>Reset</button>
          )}
        </div>

        {actionError && <div className="error-banner" role="alert"><span>{actionError}</span><button type="button" onClick={() => setActionError("")}>Tutup</button></div>}
        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => window.location.reload()}>Coba lagi</button>
          </div>
        )}

        <div className="results-layout">
          <section className="results-column" aria-label="Daftar kafe">
            <div className="results-heading">
              <div><span className="results-kicker">SPOT DI SEKITARMU</span><h3>{loading ? "Memuat kafe..." : `${cafes.length} tempat untuk disinggahi`}</h3></div>
              <span className="results-index">01 / {String(cafes.length).padStart(2, "0")}</span>
            </div>
            {loading ? (
              <div className="loading-state"><div className="loading-spinner" />Memuat daftar kafe...</div>
            ) : cafes.length ? (
              <div className="cafe-list">
                {cafes.map((cafe) => (
                  <CafeCard key={cafe.cafe_id} cafe={cafe} selected={selectedCafe?.cafe_id === cafe.cafe_id} onSelect={setSelectedCafe} user={user} isFavorite={favoriteIds.includes(cafe.cafe_id)} onFavorite={handleFavorite} onReviews={(item) => { setSelectedCafe(item); setReviewsCafe(item); }} />
                ))}
              </div>
            ) : !error ? (
              <div className="empty-state"><Coffee size={28} /><h3>Belum ada yang cocok.</h3><p>Coba ubah kata kunci atau filter pilihanmu.</p><button onClick={clearFilters}>Lihat semua kafe</button></div>
            ) : null}
          </section>

          <aside className="map-column" aria-label="Peta lokasi kafe">
            <div className="map-heading"><div><span className="results-kicker">JELAJAHI AREA</span><h3>Temukan di peta</h3></div><span className="map-count"><MapPin size={14} /> {cafes.length} spot</span></div>
            <MapView cafes={cafes} selectedCafe={selectedCafe} onSelect={setSelectedCafe} />
            {selectedCafe && (
              <div className="selected-place">
                <div className="selected-icon"><Coffee size={17} /></div>
                <div className="min-w-0"><span>SPOT TERPILIH</span><strong>{selectedCafe.cafe_name}</strong><p>{selectedCafe.price_range || "Kisaran harga belum tersedia"}</p></div>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${selectedCafe.latitude},${selectedCafe.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Petunjuk arah ke ${selectedCafe.cafe_name}`}
                ><ArrowUpRight size={17} /></a>
              </div>
            )}
            <div className="map-disclaimer">Lokasi ditampilkan berdasarkan koordinat yang tersedia.</div>
          </aside>
        </div>

        {reviewsCafe && <ReviewPanel key={`${reviewsCafe.cafe_id}-${user?.user_id || "guest"}`} cafe={reviewsCafe} user={user} onLogin={() => { setAuthMode("login"); setScreen("login"); }} onClose={() => setReviewsCafe(null)} />}
        <div className="wifi-note"><div><Wifi size={19} /></div><p><strong>Catatan untuk WFC-ers</strong><br />Informasi fasilitas dan jam operasional mengikuti data yang tersedia. Hubungi kafe untuk konfirmasi terbaru sebelum berkunjung.</p></div>
      </section>

      <footer className="site-footer">
        <a className="brand" href="#"><span className="brand-mark"><Coffee size={18} /></span><span>Coffice<span className="brand-period">.</span></span></a>
        <span>Tempat yang tepat membuat ide tumbuh.</span>
        <span>© 2026 Coffice · Pangkalpinang</span>
      </footer>
    </main>
  );
}

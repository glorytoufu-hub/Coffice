import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Coffee,
  Heart,
  MapPin,
  Star,
  Wifi,
} from "lucide-react";
import {
  addFavorite,
  deleteCustomerReview,
  getCafe,
  getCafeReviews,
  getCustomerFavorites,
  getCustomerReview,
  getPromotions,
  removeFavorite,
  saveCustomerReview,
} from "./api.js";
import { CustomerBookingWidget } from "./BookingFeatures.jsx";
import MapView from "./MapView.jsx";
import { hasValidCoordinates } from "./nearby.js";

function RatingStars({ value, onChange, disabled = false }) {
  return (
    <div className="rating-input" role="radiogroup" aria-label="Pilih rating">
      {[1, 2, 3, 4, 5].map((rating) => (
        <button
          key={rating}
          type="button"
          role="radio"
          aria-checked={value === rating}
          aria-label={`${rating} bintang`}
          disabled={disabled}
          className={rating <= value ? "rating-star selected" : "rating-star"}
          onClick={() => onChange(rating)}
        >
          <Star size={23} fill={rating <= value ? "currentColor" : "none"} />
        </button>
      ))}
    </div>
  );
}

function ReviewSection({ cafeId, user, onLogin, onRefreshCafe }) {
  const [reviews, setReviews] = useState([]);
  const [myReview, setMyReview] = useState(null);
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const [rows, mine] = await Promise.all([
        getCafeReviews(cafeId),
        user?.role === "customer" ? getCustomerReview(cafeId) : Promise.resolve(null),
      ]);
      setReviews(rows);
      setMyReview(mine);
      setRating(mine?.rating || 5);
      setReviewText(mine?.review_text || "");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { refresh(); }, [cafeId, user?.user_id]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await saveCustomerReview(cafeId, { rating, review_text: reviewText });
      await refresh();
      await onRefreshCafe();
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
      await deleteCustomerReview(cafeId);
      await refresh();
      await onRefreshCafe();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="detail-reviews" aria-labelledby="reviews-title">
      <div className="detail-section-heading">
        <div>
          <span className="eyebrow"><span /> CERITA PENGUNJUNG</span>
          <h2 id="reviews-title">Rating & ulasan</h2>
        </div>
        <span className="review-total">{reviews.length} ulasan</span>
      </div>

      {error && <div className="error-banner" role="alert">{error}</div>}

      {user?.role === "customer" ? (
        <form className="review-compose" onSubmit={submit}>
          <h3>{myReview ? "Perbarui ulasanmu" : "Bagikan pengalamanmu"}</h3>
          <label className="rating-label">
            Rating
            <RatingStars value={rating} onChange={setRating} disabled={busy} />
          </label>
          <label>
            Ulasan
            <textarea
              required
              minLength={2}
              maxLength={1000}
              rows={3}
              value={reviewText}
              onChange={(event) => setReviewText(event.target.value)}
              placeholder="Bagaimana suasana kafe ini untuk bekerja atau belajar?"
            />
          </label>
          <div className="form-actions">
            <button className="primary-button" disabled={busy} type="submit">
              {busy ? "Menyimpan..." : myReview ? "Perbarui ulasan" : "Kirim ulasan"}
            </button>
            {myReview && (
              <button className="secondary-button" disabled={busy} type="button" onClick={remove}>
                Hapus ulasan
              </button>
            )}
          </div>
        </form>
      ) : !user ? (
        <div className="login-prompt">
          <p>Login sebagai Customer untuk memberi rating dan menulis ulasan.</p>
          <button className="primary-button" onClick={onLogin}>Login atau registrasi</button>
        </div>
      ) : null}

      {loading ? (
        <div className="loading-state"><div className="loading-spinner" />Memuat ulasan...</div>
      ) : reviews.length ? (
        <div className="review-list">
          {reviews.map((review) => (
            <article className="review-card" key={review.review_id}>
              <div className="review-card-heading">
                <div>
                  <strong>{review.customer_username}</strong>
                  <span>{new Date(review.created_at).toLocaleDateString("id-ID")}</span>
                </div>
                <span className="rating-badge">★ {review.rating}/5</span>
              </div>
              <p>{review.review_text}</p>
              {review.owner_reply && (
                <div className="owner-reply">
                  <strong>Balasan {review.owner_username ? `@${review.owner_username}` : "Cafe Owner"}</strong>
                  <p>{review.owner_reply}</p>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : !error ? (
        <div className="empty-state">
          <Star size={26} />
          <h3>Belum ada ulasan.</h3>
          <p>Jadilah yang pertama berbagi pengalaman.</p>
        </div>
      ) : null}
    </section>
  );
}

export default function CafeDetail({ cafeId, user, onBack, onLogin }) {
  const [cafe, setCafe] = useState(null);
  const [promotions, setPromotions] = useState([]);
  const [isFavorite, setIsFavorite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [favoriteBusy, setFavoriteBusy] = useState(false);

  async function refreshCafe() {
    const result = await getCafe(cafeId);
    setCafe(result);
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([getCafe(cafeId), getPromotions()])
      .then(([cafeRow, promotionRows]) => {
        if (!active) return;
        setCafe(cafeRow);
        setPromotions(promotionRows.filter((promotion) => Number(promotion.cafe_id) === Number(cafeId)));
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [cafeId]);

  useEffect(() => {
    let active = true;
    if (user?.role !== "customer") {
      setIsFavorite(false);
      return () => { active = false; };
    }
    getCustomerFavorites()
      .then((rows) => {
        if (active) setIsFavorite(rows.some((item) => Number(item.cafe_id) === Number(cafeId)));
      })
      .catch((requestError) => {
        if (active) setActionError(requestError.message);
      });
    return () => { active = false; };
  }, [cafeId, user?.user_id, user?.role]);

  async function toggleFavorite() {
    if (!user) {
      onLogin();
      return;
    }
    if (user.role !== "customer") {
      setActionError("Fitur Favorit hanya tersedia untuk akun Customer.");
      return;
    }
    setFavoriteBusy(true);
    setActionError("");
    try {
      if (isFavorite) {
        await removeFavorite(cafeId);
        setIsFavorite(false);
      } else {
        await addFavorite(cafeId);
        setIsFavorite(true);
      }
    } catch (requestError) {
      setActionError(requestError.message);
    } finally {
      setFavoriteBusy(false);
    }
  }

  if (loading) {
    return <main className="detail-page"><div className="loading-state"><div className="loading-spinner" />Memuat detail kafe...</div></main>;
  }
  if (error || !cafe) {
    return (
      <main className="detail-page">
        <button className="back-link" onClick={onBack}><ArrowLeft size={16} /> Kembali ke Beranda</button>
        <div className="error-banner" role="alert">{error || "Kafe tidak ditemukan."}</div>
      </main>
    );
  }

  return (
    <main className="detail-page">
      <header className="detail-topbar">
        <button className="back-link" onClick={onBack}><ArrowLeft size={16} /> Kembali ke Beranda</button>
        <a className="brand" href="/" onClick={(event) => { event.preventDefault(); onBack(); }}>
          <span className="brand-mark"><Coffee size={19} /></span>
          <span>Coffice<span className="brand-period">.</span></span>
        </a>
      </header>

      <article className="detail-content">
        {cafe.photo_url || cafe.image_url ? (
          <img className="detail-photo" src={cafe.photo_url || cafe.image_url} alt={`Foto ${cafe.cafe_name}`} />
        ) : (
          <div className="detail-photo-placeholder"><Coffee size={32} /><span>Foto kafe belum tersedia</span></div>
        )}

        <div className="detail-main">
          <div className="detail-title-row">
            <div>
              <span className="category-label">{cafe.category_name}</span>
              <h1>{cafe.cafe_name}</h1>
              <p className="detail-address"><MapPin size={16} /> {cafe.address}</p>
            </div>
            <button
              className={`secondary-button detail-favorite ${isFavorite ? "is-favorite" : ""}`}
              disabled={favoriteBusy}
              onClick={toggleFavorite}
            >
              <Heart size={16} fill={isFavorite ? "currentColor" : "none"} />
              {isFavorite ? "Favorit" : "Simpan"}
            </button>
          </div>

          <div className="detail-facts">
            <div><span>Kisaran harga</span><strong>{cafe.price_range || "Belum tersedia"}</strong></div>
            <div><span>Jam operasional</span><strong>{cafe.opening_hours || "Belum tersedia"}</strong></div>
            <div><span>Rating</span><strong>★ {cafe.average_rating ?? "—"} · {cafe.review_count || 0} ulasan</strong></div>
          </div>

          <CustomerBookingWidget cafe={cafe} user={user} onLogin={onLogin} />

          {actionError && <div className="error-banner" role="alert">{actionError}</div>}
          {cafe.description && <section className="detail-description"><h2>Tentang kafe</h2><p>{cafe.description}</p></section>}

          {cafe.facilities?.length > 0 && (
            <section className="detail-section">
              <h2>Fasilitas</h2>
              <div className="detail-chips">{cafe.facilities.map((facility) => <span className="facility-chip" key={facility}><Wifi size={12} /> {facility}</span>)}</div>
            </section>
          )}

          <section className="detail-section">
            <h2>Promosi aktif</h2>
            {promotions.length ? (
              <div className="detail-promotions">
                {promotions.map((promotion) => (
                  <article className="promotion-strip" key={promotion.promotion_id}>
                    <span><strong>{promotion.promotion_name}</strong>{promotion.promotion_type && ` · ${promotion.promotion_type}`}</span>
                    <small>{promotion.start_date || "—"} – {promotion.end_date || "—"}</small>
                  </article>
                ))}
              </div>
            ) : <p className="detail-muted">Belum ada promosi aktif.</p>}
          </section>

          <section className="detail-section">
            <div className="detail-section-heading"><h2>Lokasi</h2><span>{hasValidCoordinates(cafe) ? `${Number(cafe.latitude).toFixed(5)}, ${Number(cafe.longitude).toFixed(5)}` : "Koordinat belum tersedia"}</span></div>
            {hasValidCoordinates(cafe) ? (
              <>
                <MapView cafes={[cafe]} selectedCafe={cafe} onSelect={setCafe} />
                <a className="directions-link" href={`https://www.google.com/maps/dir/?api=1&destination=${cafe.latitude},${cafe.longitude}`} target="_blank" rel="noreferrer">
                  Petunjuk arah <ArrowUpRight size={15} />
                </a>
              </>
            ) : <p className="detail-muted">Peta dan petunjuk arah belum tersedia karena koordinat kafe tidak dicantumkan.</p>}
          </section>

          <ReviewSection key={`${cafeId}-${user?.user_id || "guest"}`} cafeId={cafeId} user={user} onLogin={onLogin} onRefreshCafe={refreshCafe} />
        </div>
      </article>
      <footer className="site-footer"><span>Coffice · Pangkalpinang</span><span>Tempat yang tepat membuat ide tumbuh.</span></footer>
    </main>
  );
}

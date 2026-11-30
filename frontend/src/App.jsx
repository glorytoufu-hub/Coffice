import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Coffee,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
  Wifi,
  X,
} from "lucide-react";
import { getCategories, getCafes, getFacilities } from "./api.js";
import MapView from "./MapView.jsx";

function CafeCard({ cafe, selected, onSelect }) {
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
        <ArrowUpRight size={17} className="text-moss" />
      </div>
    </article>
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
        <a className="header-link" href="#explore">Jelajahi kafe <ArrowUpRight size={15} /></a>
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
                  <CafeCard key={cafe.cafe_id} cafe={cafe} selected={selectedCafe?.cafe_id === cafe.cafe_id} onSelect={setSelectedCafe} />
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

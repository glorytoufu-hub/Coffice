import { useEffect } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import { MapPin } from "lucide-react";

const cafeIcon = L.divIcon({
  className: "cafe-marker",
  html: '<span class="cafe-marker-dot"></span>',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

function MapFocus({ cafe }) {
  const map = useMap();
  useEffect(() => {
    if (cafe) map.flyTo([Number(cafe.latitude), Number(cafe.longitude)], 15, { duration: 0.7 });
  }, [cafe, map]);
  return null;
}

export default function MapView({ cafes, selectedCafe, onSelect }) {
  return (
    <div className="map-frame">
      <MapContainer
        center={[-2.13, 106.11]}
        zoom={13}
        scrollWheelZoom
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapFocus cafe={selectedCafe} />
        {cafes.map((cafe) => (
          <Marker
            key={cafe.cafe_id}
            position={[Number(cafe.latitude), Number(cafe.longitude)]}
            icon={cafeIcon}
            eventHandlers={{ click: () => onSelect(cafe) }}
          >
            <Popup>
              <div className="map-popup">
                <strong>{cafe.cafe_name}</strong>
                <span>{cafe.category_name}</span>
                <span>{cafe.price_range || "Kisaran harga belum tersedia"}</span>
                <button type="button" onClick={() => onSelect(cafe)}>
                  Lihat detail
                </button>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
      <div className="map-caption">
        <MapPin size={14} />
        <span>Pangkalpinang, Kepulauan Bangka Belitung</span>
      </div>
    </div>
  );
}

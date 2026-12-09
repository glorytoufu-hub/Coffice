import { useEffect } from "react";
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import { MapPin } from "lucide-react";
import { hasValidCoordinates } from "./nearby.js";

const cafeIcon = L.divIcon({
  className: "cafe-marker",
  html: '<span class="cafe-marker-dot"></span>',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

function MapFocus({ cafe }) {
  const map = useMap();
  useEffect(() => {
    if (hasValidCoordinates(cafe)) {
      map.flyTo([Number(cafe.latitude), Number(cafe.longitude)], 15, { duration: 0.7 });
    }
  }, [cafe, map]);
  return null;
}

function FitNearbyLocations({ cafes, userLocation }) {
  const map = useMap();
  useEffect(() => {
    if (!hasValidCoordinates(userLocation)) return;
    const points = [
      [Number(userLocation.latitude), Number(userLocation.longitude)],
      ...cafes
        .filter(hasValidCoordinates)
        .map((cafe) => [Number(cafe.latitude), Number(cafe.longitude)]),
    ];
    map.fitBounds(L.latLngBounds(points), { padding: [30, 30], maxZoom: 14 });
  }, [cafes, map, userLocation]);
  return null;
}

export default function MapView({ cafes, selectedCafe, onSelect, userLocation = null }) {
  const mappableCafes = cafes.filter(hasValidCoordinates);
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
        <FitNearbyLocations cafes={cafes} userLocation={userLocation} />
        {mappableCafes.map((cafe) => (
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
        {hasValidCoordinates(userLocation) && (
          <CircleMarker
            center={[Number(userLocation.latitude), Number(userLocation.longitude)]}
            radius={8}
            pathOptions={{ color: "#fff", weight: 3, fillColor: "#3478c8", fillOpacity: 1 }}
          >
            <Popup>Lokasi Anda saat ini</Popup>
          </CircleMarker>
        )}
      </MapContainer>
      <div className="map-caption">
        <MapPin size={14} />
        <span>Pangkalpinang, Kepulauan Bangka Belitung</span>
      </div>
    </div>
  );
}

const EARTH_RADIUS_KM = 6371.0088;

export function hasValidCoordinates(location) {
  if (!location || location.latitude == null || location.longitude == null
    || location.latitude === "" || location.longitude === "") return false;
  const latitude = Number(location.latitude);
  const longitude = Number(location.longitude);
  return Number.isFinite(latitude)
    && Number.isFinite(longitude)
    && latitude >= -90
    && latitude <= 90
    && longitude >= -180
    && longitude <= 180;
}

export function calculateDistanceKm(origin, destination) {
  if (!hasValidCoordinates(origin) || !hasValidCoordinates(destination)) return null;
  const radians = (degrees) => degrees * Math.PI / 180;
  const latitudeDifference = radians(Number(destination.latitude) - Number(origin.latitude));
  const longitudeDifference = radians(Number(destination.longitude) - Number(origin.longitude));
  const originLatitude = radians(Number(origin.latitude));
  const destinationLatitude = radians(Number(destination.latitude));
  const haversine = Math.sin(latitudeDifference / 2) ** 2
    + Math.cos(originLatitude) * Math.cos(destinationLatitude)
    * Math.sin(longitudeDifference / 2) ** 2;
  const centralAngle = 2 * Math.atan2(
    Math.sqrt(Math.min(1, haversine)),
    Math.sqrt(Math.max(0, 1 - haversine)),
  );
  return EARTH_RADIUS_KM * centralAngle;
}

export function sortCafesByDistance(cafes, origin) {
  const withDistances = cafes.map((cafe, index) => ({
    cafe: { ...cafe, distance_km: calculateDistanceKm(origin, cafe) },
    index,
  }));
  if (hasValidCoordinates(origin)) {
    withDistances.sort((left, right) => {
      const leftDistance = left.cafe.distance_km;
      const rightDistance = right.cafe.distance_km;
      if (leftDistance === null) return rightDistance === null ? left.index - right.index : 1;
      if (rightDistance === null) return -1;
      return leftDistance - rightDistance || left.index - right.index;
    });
  }
  const nearest = withDistances.find(({ cafe }) => cafe.distance_km !== null)?.cafe.cafe_id;
  return withDistances.map(({ cafe }) => ({
    ...cafe,
    is_nearest: nearest !== undefined && cafe.cafe_id === nearest,
  }));
}

export function formatDistanceKm(distanceKm) {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return "Jarak belum tersedia";
  if (distanceKm > 0 && distanceKm < 0.1) return "< 0,1 km";
  return `${distanceKm.toLocaleString("id-ID", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} km`;
}

export function formatCoordinate(coordinate) {
  const value = Number(coordinate);
  if (!Number.isFinite(value)) return "—";
  return (Math.abs(value) < 0.0000005 ? 0 : value).toFixed(6);
}

export function getGeolocationErrorMessage(error) {
  if (error?.code === 1) {
    return "Izin lokasi ditolak. Izinkan akses lokasi di pengaturan browser, lalu coba lagi.";
  }
  if (error?.code === 2) {
    return "Lokasi tidak tersedia. Periksa layanan lokasi perangkat, lalu coba lagi.";
  }
  if (error?.code === 3) {
    return "Permintaan lokasi melewati batas waktu. Coba perbarui lokasi kembali.";
  }
  return "Lokasi tidak dapat diambil. Periksa pengaturan perangkat dan coba lagi.";
}

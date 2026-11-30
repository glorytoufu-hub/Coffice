const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001/api";

async function request(path) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`);
  } catch {
    throw new Error("Tidak dapat terhubung ke server. Pastikan backend sedang berjalan.");
  }

  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(result?.message || `Permintaan gagal (${response.status}).`);
  }
  return result;
}

export const getCategories = () => request("/categories");
export const getFacilities = () => request("/facilities");

export function getCafes(filters = {}) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) query.set(key, value);
  });
  const suffix = query.size ? `?${query.toString()}` : "";
  return request(`/cafes${suffix}`);
}

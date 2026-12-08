const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001/api";

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      credentials: "include",
      ...options,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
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
export const getMe = () => request("/auth/me");
export const login = (credentials) => request("/auth/login", { method: "POST", body: credentials });
export const register = (details) => request("/auth/register", { method: "POST", body: details });
export const logout = () => request("/auth/logout", { method: "POST" });
export const getCafe = (id) => request(`/cafes/${id}`);
export const getCafeReviews = (id) => request(`/cafes/${id}/reviews`);
export const getCafeMenus = (id) => request(`/cafes/${id}/menus`);
export const getPromotions = () => request("/promotions");

export const getCustomerBookings = () => request("/customer/bookings");
export const getCustomerBooking = (id) => request(`/customer/bookings/${id}`);
export const createCustomerBooking = (body) => request("/customer/bookings", { method: "POST", body });
export const getCustomerFavorites = () => request("/customer/favorites");
export const addFavorite = (id) => request(`/customer/favorites/${id}`, { method: "POST" });
export const removeFavorite = (id) => request(`/customer/favorites/${id}`, { method: "DELETE" });
export const getCustomerReviews = () => request("/customer/reviews");
export const getCustomerReview = (id) => request(`/customer/review/${id}`);
export const saveCustomerReview = (id, body) => request(`/customer/reviews/${id}`, { method: "PUT", body });
export const deleteCustomerReview = (id) => request(`/customer/reviews/${id}`, { method: "DELETE" });

export const adminApi = {
  summary: () => request("/admin/summary"),
  bookings: () => request("/admin/bookings"),
  bookingSummary: () => request("/admin/bookings/summary"),
  cafes: () => request("/admin/cafes"),
  saveCafe: (id, body) => request(`/admin/cafes${id ? `/${id}` : ""}`, { method: id ? "PUT" : "POST", body }),
  deleteCafe: (id) => request(`/admin/cafes/${id}`, { method: "DELETE" }),
  users: () => request("/admin/users"),
  setUserActive: (id, is_active) => request(`/admin/users/${id}/status`, { method: "PATCH", body: { is_active } }),
  categories: () => request("/admin/categories"),
  saveCategory: (id, category_name) => request(`/admin/categories${id ? `/${id}` : ""}`, { method: id ? "PUT" : "POST", body: { category_name } }),
  deleteCategory: (id) => request(`/admin/categories/${id}`, { method: "DELETE" }),
  facilities: () => request("/admin/facilities"),
  saveFacility: (id, facility_name) => request(`/admin/facilities${id ? `/${id}` : ""}`, { method: id ? "PUT" : "POST", body: { facility_name } }),
  deleteFacility: (id) => request(`/admin/facilities/${id}`, { method: "DELETE" }),
  promotions: () => request("/admin/promotions"),
  savePromotion: (id, body) => request(`/admin/promotions${id ? `/${id}` : ""}`, { method: id ? "PUT" : "POST", body }),
  deletePromotion: (id) => request(`/admin/promotions/${id}`, { method: "DELETE" }),
};

export const ownerApi = {
  dashboard: () => request("/owner/dashboard"),
  cafe: () => request("/owner/cafe"),
  saveCafe: (body, editing = false) => request("/owner/cafe", { method: editing ? "PUT" : "POST", body }),
  workspaceSettings: () => request("/owner/workspace-settings"),
  saveWorkspaceSettings: (body) => request("/owner/workspace-settings", { method: "PUT", body }),
  menus: () => request("/owner/menus"),
  saveMenu: (id, body) => request(`/owner/menus${id ? `/${id}` : ""}`, { method: id ? "PUT" : "POST", body }),
  disableMenu: (id) => request(`/owner/menus/${id}`, { method: "DELETE" }),
  bookings: () => request("/owner/bookings"),
  updateBookingStatus: (id, status) => request(`/owner/bookings/${id}/status`, { method: "PATCH", body: { status } }),
  promotions: () => request("/owner/promotions"),
  savePromotion: (id, body) => request(`/owner/promotions${id ? `/${id}` : ""}`, { method: id ? "PUT" : "POST", body }),
  deletePromotion: (id) => request(`/owner/promotions/${id}`, { method: "DELETE" }),
  reviews: () => request("/owner/reviews"),
  reply: (id, reply) => request(`/owner/reviews/${id}/reply`, { method: "PUT", body: { reply } }),
  deleteReply: (id) => request(`/owner/reviews/${id}/reply`, { method: "DELETE" }),
};

export function getCafes(filters = {}) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) query.set(key, value);
  });
  const suffix = query.size ? `?${query.toString()}` : "";
  return request(`/cafes${suffix}`);
}

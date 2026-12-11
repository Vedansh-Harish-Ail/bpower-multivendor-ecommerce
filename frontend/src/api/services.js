import { apiClient } from "./client";

export const authApi = {
  registerCustomer: (data) => apiClient.post("/auth/register", data).then((r) => r.data),
  registerVendor: (data) => apiClient.post("/vendors/register", data).then((r) => r.data),
  login: (data) => apiClient.post("/auth/login", data).then((r) => r.data),
  me: () => apiClient.get("/auth/me").then((r) => r.data),
};

export const catalogApi = {
  listCategories: () => apiClient.get("/categories").then((r) => r.data),
  listProducts: (params) => apiClient.get("/products", { params }).then((r) => r.data),
  getProduct: (id) => apiClient.get(`/products/${id}`).then((r) => r.data),
};

export const cartApi = {
  getCart: () => apiClient.get("/cart").then((r) => r.data),
  addItem: (data) => apiClient.post("/cart/items", data).then((r) => r.data),
  updateItem: (id, data) => apiClient.patch(`/cart/items/${id}`, data).then((r) => r.data),
  removeItem: (id) => apiClient.delete(`/cart/items/${id}`).then((r) => r.data),
};

export const ordersApi = {
  checkout: (data) => apiClient.post("/orders", data).then((r) => r.data),
  directOrder: (data) => apiClient.post("/orders/direct", data).then((r) => r.data),
  listOrders: () => apiClient.get("/orders").then((r) => r.data),
  getOrder: (id) => apiClient.get(`/orders/${id}`).then((r) => r.data),
};

export const sellerApi = {
  getProfile: () => apiClient.get("/vendors/me").then((r) => r.data),
  listProducts: () => apiClient.get("/seller/products").then((r) => r.data),
  createProduct: (data) => apiClient.post("/seller/products", data).then((r) => r.data),
  updateProduct: (id, data) => apiClient.patch(`/seller/products/${id}`, data).then((r) => r.data),
  deleteProduct: (id) => apiClient.delete(`/seller/products/${id}`),
  listOrders: () => apiClient.get("/seller/orders").then((r) => r.data),
  updateOrderItemStatus: (id, status) =>
    apiClient.patch(`/seller/order-items/${id}/status`, { status }).then((r) => r.data),
  getEarnings: () => apiClient.get("/seller/earnings").then((r) => r.data),
};

export const adminApi = {
  getStats: () => apiClient.get("/admin/stats").then((r) => r.data),
  listUsers: (role) => apiClient.get("/admin/users", { params: role ? { role } : {} }).then((r) => r.data),
  listVendors: () => apiClient.get("/admin/vendors").then((r) => r.data),
  approveVendor: (id) => apiClient.patch(`/admin/vendors/${id}/approve`).then((r) => r.data),
  rejectVendor: (id) => apiClient.patch(`/admin/vendors/${id}/reject`).then((r) => r.data),
  listProducts: () => apiClient.get("/admin/products").then((r) => r.data),
  toggleProductStatus: (id, isActive) =>
    apiClient.patch(`/admin/products/${id}/status`, null, { params: { is_active: isActive } }).then((r) => r.data),
  listCategories: () => apiClient.get("/admin/categories").then((r) => r.data),
  createCategory: (data) => apiClient.post("/admin/categories", data).then((r) => r.data),
  listOrders: () => apiClient.get("/admin/orders").then((r) => r.data),
  updateOrderStatus: (id, status) =>
    apiClient.patch(`/admin/orders/${id}/status`, { status }).then((r) => r.data),
  listCommissions: () => apiClient.get("/admin/commissions").then((r) => r.data),
  settleCommission: (id) => apiClient.patch(`/admin/commissions/${id}/settle`).then((r) => r.data),
};

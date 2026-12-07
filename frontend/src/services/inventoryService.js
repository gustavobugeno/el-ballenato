import { api } from "./api.js";

export const inventoryService = {
  getDashboard: async () => (await api.get("/dashboard/stats")).data,
  getProducts: async (params = {}) => (await api.get("/products", { params })).data,
  getProduct: async (id) => (await api.get(`/products/${id}`)).data,
  createProduct: async (data) => (await api.post("/products", data)).data,
  updateProduct: async (id, data) => (await api.put(`/products/${id}`, data)).data,
  deleteProduct: async (id) => api.delete(`/products/${id}`),
  getCategories: async () => (await api.get("/categories")).data,
  getMovements: async (params = {}) => (await api.get("/movements", { params })).data,
  createMovement: async (data) => (await api.post("/movements", data)).data,
};

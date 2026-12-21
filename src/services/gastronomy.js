import { axiosClient } from "../lib/axiosClient.js";

export * from "./gastronomyRules.js";

const base = "/api/gastronomy";

/* ---------- API ---------- */

export async function createGastronomyOrder(payload, requestKey) {
  return (await axiosClient.post(`${base}/orders`, { ...payload, requestKey })).data;
}
export async function payOrder(id, payments) {
  return (await axiosClient.post(`${base}/orders/${id}/payments`, { payments })).data;
}
export async function getKitchen() {
  const { data } = await axiosClient.get(`${base}/kitchen`);
  return Array.isArray(data) ? data : [];
}
export async function setKitchenState(id, state) {
  await axiosClient.put(`${base}/orders/${id}/kitchen`, { state });
}
export async function getCurrentCash() {
  const { data } = await axiosClient.get(`${base}/cash/current`);
  return data || null;
}
export async function openCash(openingAmount) {
  return (await axiosClient.post(`${base}/cash/open`, { openingAmount })).data;
}
export async function addCashMovement(kind, amount, reason) {
  return (await axiosClient.post(`${base}/cash/movements`, { kind, amount, reason })).data;
}
export async function closeCash(counted, note) {
  return (await axiosClient.post(`${base}/cash/close`, { counted, note: note || undefined })).data;
}
export async function getSalesReport(from, to) {
  return (await axiosClient.get(`${base}/reports/sales`, { params: { from, to } })).data;
}
export async function searchCustomers(q) {
  const { data } = await axiosClient.get(`${base}/customers`, { params: { q } });
  return Array.isArray(data) ? data : [];
}
export async function importCustomers(customers) {
  return (await axiosClient.post(`${base}/customers/import`, { customers })).data;
}

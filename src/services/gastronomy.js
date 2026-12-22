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
export async function getPaymentSettings() {
  return (await axiosClient.get(`${base}/payment-methods`)).data;
}
export async function savePaymentSettings(settings) {
  return (await axiosClient.put(`${base}/payment-methods`, settings)).data;
}
export async function getKitchen() {
  const { data } = await axiosClient.get(`${base}/kitchen`);
  return Array.isArray(data) ? data : [];
}
export async function setKitchenState(id, state) {
  await axiosClient.put(`${base}/orders/${id}/kitchen`, { state });
}
export async function getReadyOrders() {
  const { data } = await axiosClient.get(`${base}/orders/ready`);
  return Array.isArray(data) ? data : [];
}
export async function markOrderNotified(id) {
  await axiosClient.post(`${base}/orders/${id}/notified`);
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
export async function getResultsReport(from, to) {
  return (await axiosClient.get(`${base}/reports/results`, { params: { from, to } })).data;
}
export async function getCosts(from, to) {
  return (await axiosClient.get(`${base}/costs`, { params: { from, to } })).data;
}
export async function getStockItems() {
  const { data } = await axiosClient.get(`${base}/stock-items`);
  return Array.isArray(data) ? data : [];
}
export async function addExpense(expense, requestKey) {
  await axiosClient.post(`${base}/expenses`, { ...expense, requestKey });
}
export async function updateExpense(id, expense) {
  await axiosClient.put(`${base}/expenses/${id}`, expense);
}
export async function voidExpense(id) {
  await axiosClient.post(`${base}/expenses/${id}/void`);
}
export async function addPurchase(purchase, requestKey) {
  await axiosClient.post(`${base}/purchases`, { ...purchase, requestKey });
}
// Leer no guarda nada; el servidor puede tardar hasta un minuto.
export async function readReceipt(file, signal) {
  const form = new FormData();
  form.append("file", file);
  return (await axiosClient.post(`${base}/purchases/read`, form, { timeout: 75000, signal })).data;
}
export async function addPurchaseBatch(payload) {
  await axiosClient.post(`${base}/purchases/batch`, payload);
}
export async function addLoss(loss, requestKey) {
  await axiosClient.post(`${base}/losses`, { ...loss, requestKey });
}
export async function voidStockMovement(id) {
  await axiosClient.post(`${base}/stock-movements/${id}/void`);
}
export async function searchCustomers(q) {
  const { data } = await axiosClient.get(`${base}/customers`, { params: { q } });
  return Array.isArray(data) ? data : [];
}
export async function importCustomers(customers) {
  return (await axiosClient.post(`${base}/customers/import`, { customers })).data;
}
export async function getPendingOrders() {
  const { data } = await axiosClient.get(`${base}/orders/pending`);
  return Array.isArray(data) ? data : [];
}
export async function getTables() {
  const { data } = await axiosClient.get(`${base}/tables`);
  return Array.isArray(data) ? data : [];
}
export async function saveTables(tables) {
  await axiosClient.put(`${base}/tables`, { tables });
}
export async function getTable(id) {
  return (await axiosClient.get(`${base}/tables/${id}`)).data;
}
export async function addRound(id, payload, requestKey) {
  return (await axiosClient.post(`${base}/tables/${id}/rounds`, { ...payload, requestKey })).data;
}
export async function requestBill(id) {
  return (await axiosClient.post(`${base}/tables/${id}/bill`)).data;
}
export async function closeTable(id, payments, discountPercent) {
  return (await axiosClient.post(`${base}/tables/${id}/close`, { payments, discountPercent })).data;
}

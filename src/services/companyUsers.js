import { axiosClient } from "../lib/axiosClient";

const base = "/api/admin/users";
export async function listCompanyUsers(search = "", page = 1) {
  return (
    await axiosClient.get(base, { params: { search, page, pageSize: 20 } })
  ).data;
}
export async function getAssignableRoles() {
  return (await axiosClient.get("/api/admin/roles")).data;
}
export async function createCompanyUser(payload) {
  return (await axiosClient.post(base, payload)).data;
}
export async function updateCompanyUser(id, payload) {
  await axiosClient.put(`${base}/${id}`, payload);
}
export async function setCompanyUserActive(id, isActive) {
  await axiosClient.put(`${base}/${id}/active`, { isActive });
}
export async function resetCompanyUserPassword(id, temporaryPassword) {
  await axiosClient.post(`${base}/${id}/reset-password`, { temporaryPassword });
}
export async function getUserAccessHistory() {
  return (await axiosClient.get(`${base}/history`)).data;
}
export async function confirmPrimaryAdmin(userId) {
  await axiosClient.post(`${base}/primary-admin`, { userId });
}

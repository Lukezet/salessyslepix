import { axiosClient } from "../lib/axiosClient";

const base = "/api/inventory/ingredients";
export async function listIngredients() {
  return (await axiosClient.get(base, { params: { includeArchived: true } }))
    .data;
}
export async function getIngredient(id) {
  return (await axiosClient.get(`${base}/${id}`)).data;
}
export async function getIngredientHistory(id) {
  return (await axiosClient.get(`${base}/${id}/history`)).data;
}
export async function updateIngredient(id, input) {
  await axiosClient.put(`${base}/${id}`, input);
}
export async function archiveIngredient(id, input) {
  await axiosClient.post(`${base}/${id}/archive`, input);
}
export async function reactivateIngredient(id, input) {
  await axiosClient.post(`${base}/${id}/reactivate`, input);
}
export async function deleteIngredient(id, input) {
  await axiosClient.delete(`${base}/${id}`, { data: input });
}

import { axiosClient } from "../lib/axiosClient.js";

const base = "/api/collections";
const data = async (request) => (await request).data;

export const getSummary = () => data(axiosClient.get(`${base}/summary`));
export const getDue = () => data(axiosClient.get(`${base}/due`));
export const getSettings = () => data(axiosClient.get(`${base}/settings`));
export const saveSettings = (settings) => data(axiosClient.put(`${base}/settings`, settings));
export const sendNotice = (loanId) => data(axiosClient.post(`${base}/loans/${loanId}/notices`));
export const getCustomers = (params) => data(axiosClient.get(`${base}/customers`, { params }));
export const updateCustomer = (id, customer) => data(axiosClient.put(`${base}/customers/${id}`, customer));
export const getLoans = (params) => data(axiosClient.get(`${base}/loans`, { params }));
export const getLoanDefaults = () => data(axiosClient.get(`${base}/loans/defaults`));
export const quoteLoan = (terms) => data(axiosClient.post(`${base}/loans/quote`, terms));
export const createLoan = (loan) => data(axiosClient.post(`${base}/loans`, loan));
export const getLoan = (id) => data(axiosClient.get(`${base}/loans/${id}`));
export const updateLoan = (id, loan) => data(axiosClient.put(`${base}/loans/${id}`, loan));
export const deleteLoan = (id) => data(axiosClient.delete(`${base}/loans/${id}`));
export const saveInstallment = (loanId, installmentId, body) => data(installmentId
  ? axiosClient.put(`${base}/loans/${loanId}/installments/${installmentId}`, body)
  : axiosClient.post(`${base}/loans/${loanId}/installments`, body));
export const deleteInstallment = (loanId, installmentId) => data(axiosClient.delete(`${base}/loans/${loanId}/installments/${installmentId}`));
export const addPayment = (loanId, payment) => data(axiosClient.post(`${base}/loans/${loanId}/payments`, payment));
export const voidPayment = (loanId, paymentId) => data(axiosClient.post(`${base}/loans/${loanId}/payments/${paymentId}/void`));

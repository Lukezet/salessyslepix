import { registerSessionRenewal } from "../lib/axiosClient";
import { create } from "zustand";
import { authLogin, logoutAuthSession, refreshAuthSession, setAuthToken } from "../services/catalog";
import { createAuthState } from "../services/authSession";

export const useAuth = create((set) => createAuthState({
  set, authLogin, logoutAuthSession, refreshAuthSession, setAuthToken,
  sessionStorage: window.sessionStorage, localStorage: window.localStorage,
}));

window.addEventListener("apigrafa:session-expired", () => {
  if (useAuth.getState().isAuthenticated) useAuth.getState().logout();
});
registerSessionRenewal(() => useAuth.getState().renewSession());

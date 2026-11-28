import { resolveMediaSource } from "./mediaSource";

export function displayMedia(value) {
  return resolveMediaSource(value, import.meta.env?.VITE_API_BASE_URL, window.location.origin);
}

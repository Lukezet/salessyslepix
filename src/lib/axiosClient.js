import axios from "axios";
import { serverMessage } from "../services/companyErrors";

const baseURL = import.meta.env.VITE_API_BASE_URL;
const sendTenantHeader = String(import.meta.env.VITE_SEND_TENANT_HEADER) === "true";

export const axiosClient = axios.create({
  baseURL,
  timeout: 30000,
});

const retrySeconds = (retryAtUtc) => (retryAtUtc ? (Date.parse(retryAtUtc) - Date.now()) / 1000 : 0);

let renewSession;
let renewal;
export function registerSessionRenewal(handler) { renewSession = handler; }

// Interceptor de requests
axiosClient.interceptors.request.use((config) => {
  if (sendTenantHeader) {
    const empId = Number(import.meta.env.VITE_DEFAULT_EMPRESA_ID) || 1;
    config.headers["X-Empresa-Id"] = empId;
  }
  // Cuando PlatformAdmin opera dentro de /{cliente}/..., la API debe trabajar
  // sobre ese cliente y no sobre la empresa de origen de su sesión.
  const portalMatch = window.location.pathname.match(/^\/([^/?]+)(?:\/|$)/);
  const portalSlug = portalMatch?.[1]?.toLowerCase();
  const rootRoutes = new Set(["admin", "category", "product", "cart", "checkout", "search", "ordersdashboard"]);
  if (portalSlug && !rootRoutes.has(portalSlug)) {
    config.headers["X-Portal-Slug"] = portalSlug;
  }
  return config;
});

// Interceptor de responses - NUEVO
axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    if (error.response?.status === 401 && config && !config._sessionRetry && !config.url?.startsWith("/api/auth/") && renewSession) {
      config._sessionRetry = true;
      try {
        renewal ??= Promise.resolve(renewSession()).finally(() => { renewal = null; });
        const token = await renewal;
        if (token) { config.headers.Authorization = `Bearer ${token}`; return axiosClient.request(config); }
      } catch { /* The original request remains rejected when renewal fails. */ }
    }
    let errorMessage = 'Ha ocurrido un error inesperado';

    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      // Un timeout de axios también trae error.request: se detecta antes de "sin respuesta".
      errorMessage = 'La solicitud tardó demasiado. Intentá de nuevo.';
    } else if (error.response) {
      // El servidor respondió con un código de error
      const { status, data, headers } = error.response;
      const serverText = serverMessage(data);
      const fallbacks = {
        400: 'Los datos proporcionados no son válidos',
        401: 'Email o contraseña incorrectos',
        403: 'No tenés permiso para realizar esta acción.',
        404: 'El recurso solicitado no fue encontrado',
        422: 'Error de validación',
        500: 'Error interno del servidor. Intenta nuevamente.',
      };
      errorMessage = serverText || fallbacks[status] || `Error del servidor (${status})`;
      if (status === 429) {
        const seconds = Number(headers?.["retry-after"]) || retrySeconds(data?.retryAtUtc);
        if (seconds > 0) errorMessage += ` Intentá de nuevo en ${Math.ceil(seconds / 60)} minutos.`;
      }
    } else if (error.request) {
      // La petición se hizo pero no hubo respuesta
      errorMessage = 'No se pudo conectar con el servidor. Verifica tu conexión.';
    }

    // Crear un nuevo error con mensaje amigable
    // Conserva la forma de Axios para que las pantallas puedan tratar 404/422.
    const friendlyError = new Error(errorMessage);
    friendlyError.name = "ApiError";
    friendlyError.originalError = error;
    friendlyError.response = error.response;
    friendlyError.request = error.request;
    friendlyError.config = error.config;
    friendlyError.statusCode = error.response?.status;
    
    return Promise.reject(friendlyError);
  }
);

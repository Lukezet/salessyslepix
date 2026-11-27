// Mensaje legible de un cuerpo de error del servidor (ValidationProblemDetails, { message } o { Message }); null si no hay.
export function serverMessage(data) {
  if (!data || typeof data !== "object") return null;
  const validation = Object.values(data.errors ?? {}).flat().filter((value) => typeof value === "string" && value.trim());
  if (validation.length) return validation.join(" ");
  const text = [data.message, data.Message, data.error, data.title].find((value) => typeof value === "string" && value.trim());
  return text ?? null;
}

export function companyCreationError(error) {
  const status = error.response?.status;
  if (status === 401) return "Tu sesión venció o no es válida. Volvé a iniciar sesión para crear la empresa.";
  if (status === 403) return "No tenés permisos para crear empresas. Ingresá con una cuenta administradora de la plataforma.";
  if (!error.response) return "No pudimos confirmar la creación. Revisá tu conexión y el listado de empresas antes de volver a intentar.";
  if (status >= 500) return "El servidor no pudo completar la solicitud. Revisá el listado de empresas antes de volver a intentar.";
  const data = error.response.data;
  if (status === 400 || status === 409 || status === 422) {
    const message = serverMessage(data);
    if (message) return message;
  }
  return "No se pudo crear la empresa. Revisá los datos e intentá nuevamente.";
}

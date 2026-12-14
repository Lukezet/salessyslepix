export const MIN_PASSWORD_LENGTH = 12;

// Devuelve el mensaje de error en español, o "" si la nueva contraseña es válida.
export function validateNewPassword(newPassword, confirmation) {
  if (newPassword.length < MIN_PASSWORD_LENGTH) return `La nueva contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  if (newPassword !== confirmation) return "Las contraseñas nuevas no coinciden.";
  return "";
}

export function readResetToken(search) {
  return new URLSearchParams(search).get("token") ?? "";
}

// Única definición de qué se envía a la API como ubicación de una publicación.
export const hasLocationCoordinates = (location) =>
  location.pinLatitude != null || location.addressLatitude != null;

export const toLocationPayload = (location) => ({
  street: location.street || location.address,
  streetNumber: location.streetNumber || null,
  locality: location.locality || null,
  province: location.province || null,
  addressLatitude: location.addressLatitude,
  addressLongitude: location.addressLongitude,
  pinLatitude: location.pinLatitude,
  pinLongitude: location.pinLongitude,
});

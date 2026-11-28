export function validateImportFile(file) {
  if (!file || file.size > 10 * 1024 * 1024) throw new Error("La planilla no puede superar 10 MB.");
}

// Inspect ZIP central directory before any decompression, including XLSX containers.
export function validateArchive(data, maxBytes = 64 * 1024 * 1024, maxEntries = 2000) {
  const view = new DataView(data.buffer ?? data, data.byteOffset ?? 0, data.byteLength);
  if (view.byteLength < 4 || view.getUint32(0, true) !== 0x04034b50) return;
  let end = -1;
  for (let i = view.byteLength - 22; i >= Math.max(0, view.byteLength - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
  }
  if (end < 0) throw new Error("ZIP inválido.");
  const count = view.getUint16(end + 10, true);
  if (count > maxEntries || view.getUint16(end + 4, true) !== 0) throw new Error("El archivo contiene demasiadas entradas o un formato no admitido.");
  let offset = view.getUint32(end + 16, true), total = 0;
  for (let i = 0; i < count; i++) {
    if (offset + 46 > end || view.getUint32(offset, true) !== 0x02014b50) throw new Error("Directorio ZIP inválido.");
    const size = view.getUint32(offset + 24, true);
    total += size;
    if (size > 32 * 1024 * 1024 || total > maxBytes) throw new Error("El contenido descomprimido supera el límite permitido.");
    offset += 46 + view.getUint16(offset + 28, true) + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
  }
}

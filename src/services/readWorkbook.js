import { validateImportFile } from "./importLimits.js";

export async function readWorkbook(file, kind, signal) {
  validateImportFile(file);
  const buffer = await file.arrayBuffer();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new Error("Importación cancelada.")); return; }
    const worker = new Worker(new URL("./workbookWorker.js", import.meta.url), { type: "module" });
    let timer;
    const finish = (error, rows) => {
      clearTimeout(timer); worker.terminate(); signal?.removeEventListener("abort", abort);
      if (error) reject(error); else resolve(rows);
    };
    const abort = () => finish(new Error("Importación cancelada."));
    signal?.addEventListener("abort", abort, { once: true });
    timer = setTimeout(() => finish(new Error("La planilla tardó demasiado en procesarse.")), 15000);
    worker.onmessage = ({ data }) => finish(data.error ? new Error(data.error) : null, data.rows);
    worker.onerror = () => finish(new Error("No se pudo procesar la planilla."));
    worker.postMessage({ buffer, kind }, [buffer]);
  });
}

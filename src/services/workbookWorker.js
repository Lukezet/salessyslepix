import * as XLSX from "xlsx";
import { validateArchive } from "./importLimits.js";
import { readProductWorkbook } from "./productImport.js";

self.onmessage = ({ data: { buffer, kind } }) => {
  try {
    validateArchive(buffer);
    if (kind === "products") { self.postMessage({ rows: readProductWorkbook(buffer) }); return; }
    const book = XLSX.read(buffer, { type: "array", sheetRows: 1002 });
    const rows = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { defval: "" });
    if (rows.length > 1000) throw new Error("Importá hasta 1000 filas por planilla.");
    self.postMessage({ rows });
  } catch (error) { self.postMessage({ error: error.message }); }
};

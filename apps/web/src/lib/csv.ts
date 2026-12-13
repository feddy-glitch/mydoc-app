/** Ячейка CSV. Текст, который Excel принял бы за формулу, начинаем с апострофа */
const cell = (v: unknown) => {
  const s = String(v ?? "");
  return `"${(/^[=+\-@\t\r]/.test(s) && typeof v !== "number" ? `'${s}` : s).replace(/"/g, '""')}"`;
};

/** Скачать таблицу: BOM и «;» — чтобы Excel сразу открыл кириллицу по столбцам */
export function downloadCsv(name: string, rows: unknown[][]) {
  const url = URL.createObjectURL(new Blob(["﻿" + rows.map((r) => r.map(cell).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

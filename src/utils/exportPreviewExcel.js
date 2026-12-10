import * as XLSX from 'xlsx';

/**
 * Convert a displayed date string (dd/mm/yyyy, d/m/yyyy or yyyy-mm-dd[...])
 * into a real Date (UTC midnight) so Excel can sort/filter it as a date.
 * Returns the original value when it cannot be parsed.
 */
const toExcelDate = (value) => {
  if (value instanceof Date) return value;
  if (value === null || value === undefined) return '';
  const str = String(value).trim();
  if (!str || str === '-') return '';

  let y;
  let m;
  let d;
  let match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    [, y, m, d] = match;
  } else {
    match = str.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
    if (!match) return str;
    [, d, m, y] = match;
  }
  return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
};

/**
 * Export exactly the rows given (what the user sees in the preview, i.e.
 * already filtered and sorted) to an .xlsx file.
 *
 * @param {Object} options
 * @param {Array<{key: string, header: string, type?: 'date'|'number'}>} options.columns
 * @param {Array<Object>} options.rows
 * @param {string} options.fileName
 * @param {string} [options.sheetName]
 */
export const exportPreviewRowsToExcel = ({
  columns,
  rows,
  fileName,
  sheetName = 'Sheet1',
}) => {
  const aoa = [
    columns.map((c) => c.header),
    ...rows.map((row) =>
      columns.map((c) => {
        const value = row[c.key];
        if (c.type === 'date') return toExcelDate(value);
        if (c.type === 'number') return Number(value) || 0;
        return value ?? '';
      })
    ),
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(aoa, { cellDates: true });

  columns.forEach((c, colIndex) => {
    if (c.type !== 'date') return;
    for (let r = 1; r < aoa.length; r++) {
      const cell = worksheet[XLSX.utils.encode_cell({ r, c: colIndex })];
      if (cell && cell.t === 'd') cell.z = 'dd/mm/yyyy';
    }
  });

  worksheet['!cols'] = columns.map((c, i) => {
    const longest = rows.reduce((max, row) => {
      const len = String(row[c.key] ?? '').length;
      return len > max ? len : max;
    }, c.header.length);
    return { wch: Math.min(Math.max(longest + 2, 10), 45) };
  });

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, fileName);
};

/** yyyymmdd_hhmmss, same idea as the backend export file names. */
export const exportTimestamp = () => {
  const n = new Date();
  const p = (v) => String(v).padStart(2, '0');
  return `${n.getFullYear()}${p(n.getMonth() + 1)}${p(n.getDate())}_${p(n.getHours())}${p(n.getMinutes())}${p(n.getSeconds())}`;
};

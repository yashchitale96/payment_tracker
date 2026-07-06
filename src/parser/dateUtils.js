// dateUtils.js
// Handles the two date formats seen across Axis + BOI SMS.

const MONTHS = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
  Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
};

/**
 * Parses 'DD-MM-YY' format, e.g. '04-07-26' -> 2026-07-04
 */
function parseDDMMYY(dateStr) {
  const [d, mo, y] = dateStr.split('-').map(Number);
  const year = 2000 + y;
  return new Date(year, mo - 1, d);
}

/**
 * Parses 'DDMonYY' format, e.g. '24Jun26' -> 2026-06-24
 */
function parseDDMonYY(dateStr) {
  const match = dateStr.match(/(\d{1,2})([A-Za-z]{3})(\d{2})/);
  if (!match) return null;
  const [, d, mon, y] = match;
  const year = 2000 + Number(y);
  const month = MONTHS[mon];
  if (month === undefined) return null;
  return new Date(year, month, Number(d));
}

/**
 * Formats a Date object as 'YYYY-MM-DD' for SQLite storage.
 */
function toIsoDate(date) {
  if (!date) return null;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDate(dateStr, format) {
  let parsed;
  if (format === 'DD-MM-YY') parsed = parseDDMMYY(dateStr);
  else if (format === 'DDMonYY') parsed = parseDDMonYY(dateStr);
  else throw new Error(`Unknown date format: ${format}`);
  return toIsoDate(parsed);
}

module.exports = { parseDate, parseDDMMYY, parseDDMonYY, toIsoDate };

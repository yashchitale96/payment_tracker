// smsParser.js
// Regex-based parser for bank transaction SMS.
// Add new patterns here as new banks/formats are encountered (see docs/PARSER_ENGINE.md).

const { parseDate } = require('./dateUtils');

const BANK_PATTERNS = {
  AXIS_UPI_DEBIT: {
    bank: 'AXIS',
    type: 'debit',
    regex: /INR\s([\d,]+\.\d{2})\sdebited\s*\r?\nA\/c no\.\s*(\w+)\s*\r?\n(\d{2}-\d{2}-\d{2}),\s*(\d{2}:\d{2}:\d{2})\s*\r?\nUPI\/(P2M|P2P)\/(\d+)\/(.+)/,
    extract: (m) => ({
      bank: 'AXIS',
      type: 'debit',
      amount: parseFloat(m[1].replace(/,/g, '')),
      account: m[2],
      txnDate: parseDate(m[3], 'DD-MM-YY'),
      txnTime: m[4],
      transferType: 'UPI',
      refNo: m[6],
      merchant: m[7].trim(),
      balanceAfter: null,
    }),
  },

  AXIS_NEFT_CREDIT: {
    bank: 'AXIS',
    type: 'credit',
    regex: /INR\s([\d,]+\.\d{2})\scredited to A\/c no\.\s*(\w+)\s*on\s*(\d{2}-\d{2}-\d{2})\s*at\s*(\d{2}:\d{2}:\d{2})\s*IST\.\s*Info\s*-\s*(\w+)\/(\w+)/,
    extract: (m) => ({
      bank: 'AXIS',
      type: 'credit',
      amount: parseFloat(m[1].replace(/,/g, '')),
      account: m[2],
      txnDate: parseDate(m[3], 'DD-MM-YY'),
      txnTime: m[4],
      transferType: m[5], // NEFT, IMPS, etc
      refNo: m[6],
      merchant: null,
      balanceAfter: null,
    }),
  },

  BOI_UPI_DEBIT: {
    bank: 'BOI',
    type: 'debit',
    regex: /Rs\.([\d,]+\.\d{2})\sdebited\sA\/cXX(\d+)\sand credited to\s(.+?)\svia UPI Ref No\s(\d+)\son\s(\d{1,2}[A-Za-z]{3}\d{2})/,
    extract: (m) => ({
      bank: 'BOI',
      type: 'debit',
      amount: parseFloat(m[1].replace(/,/g, '')),
      account: 'XX' + m[2],
      merchant: m[3].trim(),
      transferType: 'UPI',
      refNo: m[4],
      txnDate: parseDate(m[5], 'DDMonYY'),
      txnTime: null,
      balanceAfter: null,
    }),
  },

  BOI_UPI_CREDIT: {
    bank: 'BOI',
    type: 'credit',
    regex: /Rs\.([\d,]+\.\d{2})\sCredited to your Ac\s*XX(\d+)\son\s(\d{2}-\d{2}-\d{2})\sby UPI ref No\.(\d+)\.Avl Bal\s([\d,]+\.\d{2})/,
    extract: (m) => ({
      bank: 'BOI',
      type: 'credit',
      amount: parseFloat(m[1].replace(/,/g, '')),
      account: 'XX' + m[2],
      txnDate: parseDate(m[3], 'DD-MM-YY'),
      txnTime: null,
      transferType: 'UPI',
      refNo: m[4],
      merchant: null,
      balanceAfter: parseFloat(m[5].replace(/,/g, '')),
    }),
  },
};

/**
 * Attempts to parse a raw SMS body against all known bank patterns.
 * Returns the first match, or null if nothing matched (caller should log
 * this to raw_sms_log with parse_status='failed' for later review).
 *
 * @param {string} smsBody
 * @returns {object|null}
 */
function parseSMS(smsBody) {
  for (const key of Object.keys(BANK_PATTERNS)) {
    const pattern = BANK_PATTERNS[key];
    const match = smsBody.match(pattern.regex);
    if (match) {
      return { ...pattern.extract(match), patternMatched: key };
    }
  }
  return null;
}

module.exports = { parseSMS, BANK_PATTERNS };

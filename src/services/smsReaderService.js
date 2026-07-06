// smsReaderService.js
// Wraps react-native-get-sms-android. Filters to known bank sender IDs BEFORE any regex
// matching happens, to avoid false-positive matches on promotional SMS.
//
// IMPORTANT: Verify the exact sender ID strings against your own SMS inbox — these vary by
// telecom operator DLT registration and can differ from the placeholders below.

import SmsAndroid from 'react-native-get-sms-android';
import { PermissionsAndroid, Platform } from 'react-native';

// Placeholder allowlist — replace with the exact sender IDs you see in your inbox.
// Tip: open a transaction SMS on your phone and check the sender field shown by your SMS app.
const KNOWN_SENDER_IDS = [
  'AXISBK',   // matches senders like 'AD-AXISBK', 'VM-AXISBK', etc. (substring match used below)
  'BOIIND',
];

async function requestPermission() {
  if (Platform.OS !== 'android') {
    throw new Error('SMS reading is only supported on Android.');
  }
  const granted = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.READ_SMS,
    {
      title: 'SMS Permission',
      message: 'This app reads bank transaction SMS to track your spending locally on-device.',
      buttonPositive: 'Allow',
    }
  );
  return granted === PermissionsAndroid.RESULTS.GRANTED;
}

function isKnownBankSender(sender) {
  const upper = (sender || '').toUpperCase();
  return KNOWN_SENDER_IDS.some((id) => upper.includes(id));
}

/**
 * Reads SMS from the inbox since a given timestamp, filtered to known bank senders.
 * @param {number} sinceTimestamp - epoch ms; omit to read the last 30 days (first-run default)
 * @returns {Promise<Array<{sender: string, body: string, receivedAt: number}>>}
 */
function readTransactionSms(sinceTimestamp) {
  const minDate = sinceTimestamp || Date.now() - 30 * 24 * 60 * 60 * 1000;

  const filter = {
    box: 'inbox',
    minDate,
    maxDate: Date.now(),
    // read a generous page size since we filter client-side by sender substring;
    // react-native-get-sms-android doesn't support "sender contains X" filtering natively
    indexFrom: 0,
    maxCount: 500,
  };

  return new Promise((resolve, reject) => {
    SmsAndroid.list(
      JSON.stringify(filter),
      (fail) => reject(new Error(fail)),
      (count, smsList) => {
        const parsed = JSON.parse(smsList);
        const filtered = parsed
          .filter((sms) => isKnownBankSender(sms.address))
          .map((sms) => ({
            sender: sms.address,
            body: sms.body,
            receivedAt: Number(sms.date),
          }));
        resolve(filtered);
      }
    );
  });
}

export default { requestPermission, readTransactionSms, isKnownBankSender };

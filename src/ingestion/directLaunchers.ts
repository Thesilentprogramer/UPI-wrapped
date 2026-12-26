export const GMAIL_STATEMENT_SEARCH_URL =
  'https://mail.google.com/mail/u/0/#search/' +
  encodeURIComponent(
    'has:attachment (filename:pdf OR filename:csv OR filename:xlsx) (statement OR phonepe OR paytm OR gpay OR hdfc OR sbi OR icici OR axis OR kotak OR upi)'
  );

export const GOOGLE_PAY_TAKEOUT_URL =
  'https://takeout.google.com/settings/takeout/custom/google_pay';

export const GOOGLE_CLOUD_CREDENTIALS_URL =
  'https://console.cloud.google.com/apis/credentials';

export const DIRECT_LAUNCHERS = [
  {
    id: 'gmail-search',
    label: 'Open Gmail Statements',
    subtitle: 'Pre-filtered search for bank & UPI PDFs',
    url: GMAIL_STATEMENT_SEARCH_URL,
  },
  {
    id: 'gpay-takeout',
    label: 'Google Pay Takeout',
    subtitle: 'Export My Activity.html archive in 1 tap',
    url: GOOGLE_PAY_TAKEOUT_URL,
  },
];

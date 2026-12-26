export interface GmailStatementAttachment {
  id: string;
  messageId: string;
  attachmentId: string;
  subject: string;
  from: string;
  date: string;
  fileName: string;
  mimeType: string;
  size: number;
}

const CLIENT_ID_STORAGE_KEY = 'rupeestory_gmail_client_id';
const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleAccountsGlobal {
  accounts?: {
    oauth2?: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        callback: (response: GoogleTokenResponse) => void;
        error_callback?: (err: { type?: string; message?: string }) => void;
      }) => {
        requestAccessToken: (opts?: { prompt?: string }) => void;
      };
      revoke: (token: string, done?: () => void) => void;
    };
  };
}

export function getSavedGoogleClientId(): string {
  const envId = (import.meta.env?.VITE_GOOGLE_CLIENT_ID as string | undefined) || '';
  if (envId.trim()) return envId.trim();
  try {
    return localStorage.getItem(CLIENT_ID_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveGoogleClientId(clientId: string): void {
  try {
    const clean = clientId.trim();
    if (clean) localStorage.setItem(CLIENT_ID_STORAGE_KEY, clean);
    else localStorage.removeItem(CLIENT_ID_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

let gsiLoadPromise: Promise<void> | null = null;

export function loadGoogleGsiScript(): Promise<void> {
  const g = (window as unknown as { google?: GoogleAccountsGlobal }).google;
  if (g?.accounts?.oauth2) return Promise.resolve();
  if (gsiLoadPromise) return gsiLoadPromise;

  gsiLoadPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gsiLoadPromise = null;
      reject(new Error('Could not load Google Identity Services. Check your internet connection.'));
    };
    document.head.appendChild(script);
  });
  return gsiLoadPromise;
}

export async function requestGmailAccessToken(clientId: string): Promise<string> {
  if (!clientId.trim()) {
    throw new Error('Add your Google OAuth Client ID first to enable 1-click Gmail Auto-Fetch.');
  }
  await loadGoogleGsiScript();

  const google = (window as unknown as { google?: GoogleAccountsGlobal }).google;
  if (!google?.accounts?.oauth2) {
    throw new Error('Google Sign-In library failed to initialize.');
  }

  return new Promise<string>((resolve, reject) => {
    const client = google.accounts!.oauth2!.initTokenClient({
      client_id: clientId.trim(),
      scope: GMAIL_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error_description || resp.error || 'Google authorization was cancelled.'));
          return;
        }
        resolve(resp.access_token);
      },
      error_callback: (err) => {
        reject(new Error(err?.message || 'Google OAuth popup was closed or blocked.'));
      },
    });
    client.requestAccessToken({ prompt: '' });
  });
}

export function revokeGmailToken(token: string): void {
  const google = (window as unknown as { google?: GoogleAccountsGlobal }).google;
  try {
    google?.accounts?.oauth2?.revoke(token);
  } catch {
    // Ignore revoke errors
  }
}

interface GmailPart {
  filename?: string;
  mimeType?: string;
  body?: { attachmentId?: string; size?: number };
  parts?: GmailPart[];
}

function collectAttachments(parts: GmailPart[] | undefined, out: GmailPart[]) {
  if (!parts) return;
  for (const p of parts) {
    if (p.filename && p.body?.attachmentId) {
      const lower = p.filename.toLowerCase();
      if (/\.(pdf|csv|xlsx|xls|json|html)$/i.test(lower)) {
        out.push(p);
      }
    }
    if (p.parts) collectAttachments(p.parts, out);
  }
}

function headerValue(headers: Array<{ name: string; value: string }> | undefined, key: string): string {
  return headers?.find((h) => h.name.toLowerCase() === key.toLowerCase())?.value || '';
}

export async function listStatementEmails(
  accessToken: string,
  monthsBack = 12
): Promise<GmailStatementAttachment[]> {
  const days = Math.max(30, monthsBack * 31);
  const query = `has:attachment (filename:pdf OR filename:csv OR filename:xlsx OR filename:xls) (statement OR phonepe OR paytm OR "google pay" OR gpay OR hdfc OR sbi OR icici OR axis OR kotak OR upi) newer_than:${days}d`;

  const searchUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=35&q=${encodeURIComponent(query)}`;
  const searchRes = await fetch(searchUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!searchRes.ok) {
    throw new Error('Gmail search failed. Check that Gmail API is enabled for your OAuth Client ID.');
  }

  const searchData = (await searchRes.json()) as { messages?: Array<{ id: string }> };
  const messageIds = (searchData.messages || []).map((m) => m.id).slice(0, 25);

  const attachments: GmailStatementAttachment[] = [];

  for (const messageId of messageIds) {
    const msgRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}?format=full`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!msgRes.ok) continue;

    const msg = (await msgRes.json()) as {
      payload?: {
        headers?: Array<{ name: string; value: string }>;
        parts?: GmailPart[];
      };
    };

    const parts: GmailPart[] = [];
    collectAttachments(msg.payload?.parts, parts);
    const subject = headerValue(msg.payload?.headers, 'Subject') || 'Bank / UPI Statement';
    const from = headerValue(msg.payload?.headers, 'From');
    const date = headerValue(msg.payload?.headers, 'Date');

    for (const part of parts) {
      if (!part.body?.attachmentId || !part.filename) continue;
      attachments.push({
        id: `${messageId}:${part.body.attachmentId}`,
        messageId,
        attachmentId: part.body.attachmentId,
        subject,
        from,
        date,
        fileName: part.filename,
        mimeType: part.mimeType || 'application/pdf',
        size: part.body.size || 0,
      });
    }
  }

  return attachments;
}

function base64UrlToBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const buf = new ArrayBuffer(bin.length);
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export async function downloadGmailAttachmentAsFile(
  accessToken: string,
  item: GmailStatementAttachment
): Promise<File> {
  const res = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${item.messageId}/attachments/${item.attachmentId}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) {
    throw new Error(`Could not download ${item.fileName} from Gmail.`);
  }
  const json = (await res.json()) as { data?: string };
  if (!json.data) {
    throw new Error(`Attachment ${item.fileName} was empty.`);
  }
  const bytes = base64UrlToBytes(json.data);
  return new File([bytes], item.fileName, { type: item.mimeType || 'application/pdf' });
}

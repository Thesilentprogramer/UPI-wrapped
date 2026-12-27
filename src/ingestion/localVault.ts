import {
  decryptVaultPayload,
  encryptVaultPayload,
  encryptWithSession,
  validateEnvelope,
  type EncryptedVaultEnvelope,
  type VaultKeySession,
  type VaultSnapshot,
} from '../security/cryptoVault';
import { scrubFreeTextPii, scrubTransactionsForVault } from '../security/piiScrubber';

const VAULT_DB_NAME = 'rupeestory_vault_v2';
const LEGACY_VAULT_DB_NAME = 'rupeestory_vault_v1';
const VAULT_STORE_NAME = 'envelopes';
const VAULT_KEY = 'primary';
const VAULT_PREF_KEY = 'rupeestory_vault_enabled';
// Gmail OAuth import was removed, but anyone who used it still has this key on
// disk. Panic Wipe promises to clear everything, so it stays.
const GMAIL_CLIENT_ID_KEY = 'rupeestory_gmail_client_id';

export type { EncryptedVaultEnvelope, VaultKeySession, VaultSnapshot };

export function isVaultEnabled(): boolean {
  try {
    return localStorage.getItem(VAULT_PREF_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setVaultEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(VAULT_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage restrictions
  }
}

function deleteDatabase(name: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return Promise.resolve();
  return new Promise((resolve) => {
    try {
      const req = indexedDB.deleteDatabase(name);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteLegacyPlaintextVault(): Promise<void> {
  await deleteDatabase(LEGACY_VAULT_DB_NAME);
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(VAULT_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(VAULT_STORE_NAME)) {
          db.createObjectStore(VAULT_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function readVaultEnvelope(): Promise<EncryptedVaultEnvelope | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VAULT_STORE_NAME, 'readonly');
      const req = tx.objectStore(VAULT_STORE_NAME).get(VAULT_KEY);
      req.onsuccess = () => {
        db.close();
        if (!req.result) {
          resolve(null);
          return;
        }
        try {
          resolve(validateEnvelope(req.result));
        } catch {
          resolve(null);
        }
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function saveVaultEnvelope(envelope: EncryptedVaultEnvelope): Promise<boolean> {
  const valid = validateEnvelope(envelope);
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VAULT_STORE_NAME, 'readwrite');
      tx.objectStore(VAULT_STORE_NAME).put(valid, VAULT_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

async function scrubSnapshot(snapshot: VaultSnapshot): Promise<VaultSnapshot> {
  const transactions = await scrubTransactionsForVault(snapshot.transactions);
  const fileNames = snapshot.fileNames.map((n) => scrubFreeTextPii(n));
  return {
    transactions,
    fileNames,
    updatedAt: snapshot.updatedAt,
  };
}

export async function createAndSaveEncryptedVault(
  snapshot: VaultSnapshot,
  passphrase: string
): Promise<{ envelope: EncryptedVaultEnvelope; session: VaultKeySession }> {
  const scrubbed = await scrubSnapshot(snapshot);
  const { envelope, session } = await encryptVaultPayload(scrubbed, passphrase);
  await saveVaultEnvelope(envelope);
  await deleteLegacyPlaintextVault();
  return { envelope, session };
}

export async function saveEncryptedSnapshot(
  snapshot: VaultSnapshot,
  session: VaultKeySession
): Promise<EncryptedVaultEnvelope | null> {
  const scrubbed = await scrubSnapshot(snapshot);
  const envelope = await encryptWithSession(scrubbed, session);
  const ok = await saveVaultEnvelope(envelope);
  return ok ? envelope : null;
}

export async function unlockEncryptedVault(
  passphrase: string
): Promise<{ snapshot: VaultSnapshot; session: VaultKeySession; envelope: EncryptedVaultEnvelope }> {
  const envelope = await readVaultEnvelope();
  if (!envelope) {
    throw new Error('No encrypted vault found on this device.');
  }
  const { snapshot, session } = await decryptVaultPayload(envelope, passphrase);
  return { snapshot, session, envelope };
}

export async function clearVault(): Promise<void> {
  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(VAULT_STORE_NAME, 'readwrite');
        tx.objectStore(VAULT_STORE_NAME).delete(VAULT_KEY);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      } catch {
        db.close();
        resolve();
      }
    });
  }
  await Promise.all([deleteDatabase(VAULT_DB_NAME), deleteDatabase(LEGACY_VAULT_DB_NAME)]);
}

export async function panicWipeAllData(): Promise<void> {
  await clearVault();
  if (typeof caches !== 'undefined') {
    try {
      const cacheKeys = await caches.keys();
      await Promise.all(cacheKeys.map((k) => caches.delete(k)));
    } catch {
      // Ignore cache deletion errors
    }
  }
  try {
    localStorage.removeItem(VAULT_PREF_KEY);
    localStorage.removeItem(GMAIL_CLIENT_ID_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

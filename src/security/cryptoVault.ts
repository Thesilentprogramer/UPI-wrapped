import type { TransactionRecord } from '../types/wrapped';

export const VAULT_KDF_ITERATIONS = 600_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

export type VaultCryptoErrorCode =
  | 'EMPTY_PASSPHRASE'
  | 'INVALID_FORMAT'
  | 'WRONG_PASSPHRASE_OR_TAMPERED'
  | 'CRYPTO_UNAVAILABLE';

export class VaultCryptoError extends Error {
  code: VaultCryptoErrorCode;

  constructor(code: VaultCryptoErrorCode, message: string) {
    super(message);
    this.name = 'VaultCryptoError';
    this.code = code;
  }
}

export interface VaultSnapshot {
  transactions: TransactionRecord[];
  fileNames: string[];
  updatedAt: string;
}

export interface VaultEnvelopeMeta {
  txCount: number;
  fileCount: number;
  updatedAt: string;
}

export interface EncryptedVaultEnvelope {
  format: 'rupeestory-vault';
  version: 2;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  cipher: 'AES-256-GCM';
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
  meta: VaultEnvelopeMeta;
}

export interface VaultKeySession {
  key: CryptoKey;
  salt: Uint8Array<ArrayBuffer>;
  iterations: number;
}

function getSubtle(): SubtleCrypto {
  if (!globalThis.crypto?.subtle) {
    throw new VaultCryptoError(
      'CRYPTO_UNAVAILABLE',
      'Web Crypto API is unavailable in this browser context.'
    );
  }
  return globalThis.crypto.subtle;
}

function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  if (!globalThis.crypto?.getRandomValues) {
    throw new VaultCryptoError(
      'CRYPTO_UNAVAILABLE',
      'Secure random number generator is unavailable.'
    );
  }
  const buf = new ArrayBuffer(length);
  const bytes = new Uint8Array(buf);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  try {
    const binary = atob(base64);
    const buf = new ArrayBuffer(binary.length);
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    throw new VaultCryptoError('INVALID_FORMAT', 'Corrupted base64 data inside vault envelope.');
  }
}

export function validateEnvelope(input: unknown): EncryptedVaultEnvelope {
  if (!input || typeof input !== 'object') {
    throw new VaultCryptoError('INVALID_FORMAT', 'Vault file is not a valid JSON object.');
  }
  const obj = input as Partial<EncryptedVaultEnvelope>;
  if (
    obj.format !== 'rupeestory-vault' ||
    obj.version !== 2 ||
    obj.kdf !== 'PBKDF2-SHA256' ||
    obj.cipher !== 'AES-256-GCM' ||
    typeof obj.iterations !== 'number' ||
    !Number.isFinite(obj.iterations) ||
    obj.iterations < 1000 ||
    typeof obj.saltB64 !== 'string' ||
    typeof obj.ivB64 !== 'string' ||
    typeof obj.ciphertextB64 !== 'string' ||
    !obj.meta ||
    typeof obj.meta.txCount !== 'number' ||
    typeof obj.meta.fileCount !== 'number' ||
    typeof obj.meta.updatedAt !== 'string'
  ) {
    throw new VaultCryptoError(
      'INVALID_FORMAT',
      'Invalid .rupeevault backup format or unsupported vault version.'
    );
  }
  return obj as EncryptedVaultEnvelope;
}

export async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations = VAULT_KDF_ITERATIONS
): Promise<CryptoKey> {
  const clean = passphrase;
  if (!clean || clean.length === 0) {
    throw new VaultCryptoError('EMPTY_PASSPHRASE', 'Passphrase cannot be empty.');
  }
  const subtle = getSubtle();
  const passphraseBytes = new TextEncoder().encode(clean);
  const keyMaterial = await subtle.importKey('raw', passphraseBytes, 'PBKDF2', false, [
    'deriveKey',
  ]);
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptWithSession(
  snapshot: VaultSnapshot,
  session: VaultKeySession
): Promise<EncryptedVaultEnvelope> {
  const subtle = getSubtle();
  const iv = randomBytes(IV_BYTES);
  const plaintext = new TextEncoder().encode(JSON.stringify(snapshot));
  const encryptedBuf = await subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
    },
    session.key,
    plaintext
  );
  const ciphertext = new Uint8Array(encryptedBuf);
  return {
    format: 'rupeestory-vault',
    version: 2,
    kdf: 'PBKDF2-SHA256',
    iterations: session.iterations,
    cipher: 'AES-256-GCM',
    saltB64: bytesToBase64(session.salt),
    ivB64: bytesToBase64(iv),
    ciphertextB64: bytesToBase64(ciphertext),
    meta: {
      txCount: snapshot.transactions.length,
      fileCount: snapshot.fileNames.length,
      updatedAt: snapshot.updatedAt,
    },
  };
}

export async function encryptVaultPayload(
  snapshot: VaultSnapshot,
  passphrase: string,
  iterations = VAULT_KDF_ITERATIONS
): Promise<{ envelope: EncryptedVaultEnvelope; session: VaultKeySession }> {
  if (!passphrase || passphrase.length === 0) {
    throw new VaultCryptoError('EMPTY_PASSPHRASE', 'Passphrase cannot be empty.');
  }
  const salt = randomBytes(SALT_BYTES);
  const key = await deriveAesKey(passphrase, salt, iterations);
  const session: VaultKeySession = { key, salt, iterations };
  const envelope = await encryptWithSession(snapshot, session);
  return { envelope, session };
}

export async function decryptVaultPayload(
  envelope: EncryptedVaultEnvelope,
  passphrase: string
): Promise<{ snapshot: VaultSnapshot; session: VaultKeySession }> {
  const valid = validateEnvelope(envelope);
  if (!passphrase || passphrase.length === 0) {
    throw new VaultCryptoError('EMPTY_PASSPHRASE', 'Passphrase cannot be empty.');
  }
  const subtle = getSubtle();
  const salt = base64ToBytes(valid.saltB64);
  const iv = base64ToBytes(valid.ivB64);
  const ciphertext = base64ToBytes(valid.ciphertextB64);

  if (iv.byteLength !== IV_BYTES) {
    throw new VaultCryptoError('INVALID_FORMAT', 'Invalid IV length in vault envelope.');
  }

  const key = await deriveAesKey(passphrase, salt, valid.iterations);
  let decryptedBuf: ArrayBuffer;
  try {
    decryptedBuf = await subtle.decrypt(
      {
        name: 'AES-GCM',
        iv,
      },
      key,
      ciphertext
    );
  } catch {
    throw new VaultCryptoError(
      'WRONG_PASSPHRASE_OR_TAMPERED',
      'Wrong passphrase or vault file was modified.'
    );
  }

  try {
    const decoded = new TextDecoder().decode(decryptedBuf);
    const parsed = JSON.parse(decoded) as VaultSnapshot;
    if (!parsed || !Array.isArray(parsed.transactions) || !Array.isArray(parsed.fileNames)) {
      throw new Error('Malformed snapshot');
    }
    return {
      snapshot: parsed,
      session: { key, salt, iterations: valid.iterations },
    };
  } catch {
    throw new VaultCryptoError(
      'WRONG_PASSPHRASE_OR_TAMPERED',
      'Decrypted vault payload is corrupted.'
    );
  }
}

export function serializeBackupFile(envelope: EncryptedVaultEnvelope): string {
  const valid = validateEnvelope(envelope);
  return JSON.stringify(valid, null, 2);
}

export function parseBackupFile(rawJson: string): EncryptedVaultEnvelope {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new VaultCryptoError('INVALID_FORMAT', 'Selected file is not valid JSON.');
  }
  return validateEnvelope(parsed);
}

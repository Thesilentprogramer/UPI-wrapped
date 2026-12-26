import { describe, expect, it } from 'vitest';
import type { TransactionRecord } from '../types/wrapped';
import {
  attachUtrHashes,
  scrubFreeTextPii,
  scrubTransactionForVault,
  sha256Hex,
} from '../security/piiScrubber';
import {
  VaultCryptoError,
  VAULT_KDF_ITERATIONS,
  decryptVaultPayload,
  encryptVaultPayload,
  encryptWithSession,
  parseBackupFile,
  serializeBackupFile,
  type VaultSnapshot,
} from '../security/cryptoVault';
import { deduplicateAndFlagSelfTransfers } from '../engine/deduplicator';

const sampleTx: TransactionRecord = {
  id: 'tx-1',
  utr: '512345678901',
  date: '2026-01-14T18:22:00.000Z',
  hasTime: true,
  rawDescription:
    'UPI/DR/512345678901/SWIGGY/swiggy@icici/PAN ABCDE1234F/IFSC HDFC0001234/9876543210/XXXX9993/user@example.com/12345678901234',
  cleanMerchant: 'Swiggy 9876543210',
  vpa: 'swiggy@icici',
  amount: 640,
  type: 'DEBIT',
  category: 'Food Delivery',
  source: 'phonepe',
  sourceFile: 'HDFC_123456789012_Statement.pdf',
  isSelfTransfer: false,
  isRecurring: false,
};

describe('piiScrubber', () => {
  it('redacts PAN, IFSC, emails, phone numbers, and account numbers', () => {
    const raw =
      'PAN ABCDE1234F IFSC HDFC0001234 Mail me@bank.in Call +91 9876543210 Acct XXXX9993 Full 12345678901234';
    const scrubbed = scrubFreeTextPii(raw);
    expect(scrubbed).toContain('[PAN]');
    expect(scrubbed).toContain('[IFSC]');
    expect(scrubbed).toContain('[EMAIL]');
    expect(scrubbed).toContain('[PHONE]');
    expect(scrubbed).toContain('[ACCT]');
    expect(scrubbed).not.toContain('ABCDE1234F');
    expect(scrubbed).not.toContain('HDFC0001234');
    expect(scrubbed).not.toContain('me@bank.in');
    expect(scrubbed).not.toContain('9876543210');
    expect(scrubbed).not.toContain('XXXX9993');
    expect(scrubbed).not.toContain('12345678901234');
  });

  it('strips raw UTR, VPA, and raw narration while keeping 64-char SHA-256 utrHash', async () => {
    const scrubbed = await scrubTransactionForVault(sampleTx);
    const expectedHash = await sha256Hex('512345678901');

    expect(scrubbed.utr).toBeUndefined();
    expect(scrubbed.vpa).toBeUndefined();
    expect(scrubbed.utrHash).toBe(expectedHash);
    expect(scrubbed.utrHash).toMatch(/^[a-f0-9]{64}$/);
    expect(scrubbed.rawDescription).toBe(scrubbed.cleanMerchant);
    expect(scrubbed.cleanMerchant).not.toContain('9876543210');
    expect(scrubbed.sourceFile).not.toContain('123456789012');
  });

  it('deduplicates a scrubbed vault record against a live parsed record via utrHash', async () => {
    const scrubbedVaultTx = await scrubTransactionForVault(sampleTx);
    const [liveTx] = await attachUtrHashes([
      {
        ...sampleTx,
        id: 'tx-2',
        source: 'bank_csv',
        sourceFile: 'bank.csv',
        hasTime: false,
      },
    ]);

    const result = deduplicateAndFlagSelfTransfers([scrubbedVaultTx, liveTx]);
    expect(result.transactions).toHaveLength(1);
    expect(result.duplicatesRemoved).toBe(1);
    expect(result.transactions[0].utrHash).toBe(scrubbedVaultTx.utrHash);
    expect(result.transactions[0].hasTime).toBe(true);
  });
});

describe('cryptoVault (AES-256-GCM + PBKDF2)', () => {
  const makeSnapshot = async (): Promise<VaultSnapshot> => ({
    transactions: [await scrubTransactionForVault(sampleTx)],
    fileNames: ['phonepe.pdf'],
    updatedAt: '2026-12-26T10:30:00.000Z',
  });

  it('round-trips encryption/decryption with default 600,000 PBKDF2 iterations', async () => {
    const snapshot = await makeSnapshot();
    const { envelope } = await encryptVaultPayload(snapshot, 'StrongPass!2026');
    expect(envelope.iterations).toBe(VAULT_KDF_ITERATIONS);
    expect(envelope.cipher).toBe('AES-256-GCM');
    expect(envelope.kdf).toBe('PBKDF2-SHA256');
    expect(envelope.version).toBe(2);

    const { snapshot: decrypted } = await decryptVaultPayload(envelope, 'StrongPass!2026');
    expect(decrypted.transactions).toHaveLength(1);
    expect(decrypted.transactions[0].amount).toBe(640);
    expect(decrypted.transactions[0].utr).toBeUndefined();
    expect(decrypted.transactions[0].utrHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('generates a fresh random IV on every write', async () => {
    const snapshot = await makeSnapshot();
    const { envelope: first, session } = await encryptVaultPayload(snapshot, 'Pass#12345', 1000);
    const second = await encryptWithSession(snapshot, session);
    expect(first.ivB64).not.toBe(second.ivB64);
    expect(first.ciphertextB64).not.toBe(second.ciphertextB64);
  });

  it('rejects wrong passphrase and 1-byte tampered ciphertext', async () => {
    const snapshot = await makeSnapshot();
    const { envelope } = await encryptVaultPayload(snapshot, 'CorrectHorse!9', 1000);

    await expect(decryptVaultPayload(envelope, 'WrongPassphrase!')).rejects.toMatchObject({
      name: 'VaultCryptoError',
      code: 'WRONG_PASSPHRASE_OR_TAMPERED',
    } satisfies Partial<VaultCryptoError>);

    const ctBytes = Uint8Array.from(atob(envelope.ciphertextB64), (c) => c.charCodeAt(0));
    ctBytes[0] ^= 0xff;
    const tampered = {
      ...envelope,
      ciphertextB64: btoa(String.fromCharCode(...ctBytes)),
    };

    await expect(decryptVaultPayload(tampered, 'CorrectHorse!9')).rejects.toMatchObject({
      name: 'VaultCryptoError',
      code: 'WRONG_PASSPHRASE_OR_TAMPERED',
    } satisfies Partial<VaultCryptoError>);
  });

  it('serializes and parses .rupeevault backups and rejects malformed JSON', async () => {
    const snapshot = await makeSnapshot();
    const { envelope } = await encryptVaultPayload(snapshot, 'BackupPass!42', 1000);
    const serialized = serializeBackupFile(envelope);
    const parsed = parseBackupFile(serialized);
    expect(parsed).toEqual(envelope);

    expect(() => parseBackupFile('not json')).toThrowError(VaultCryptoError);
    expect(() => parseBackupFile('{"foo":"bar"}')).toThrowError(VaultCryptoError);
  });
});

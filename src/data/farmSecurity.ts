import { nowDhakaIso } from './farmCalculators';
import type { FarmStateSnapshot } from './farmTypes';

const PIN_VAULT_KEY = 'tushar_agro_pin_vault_v1';
const PBKDF2_ITERATIONS = 120_000;
const MAX_ATTEMPTS_BEFORE_LOCK = 5;

export type ProtectedMutationKind =
  | 'edit'
  | 'delete'
  | 'restore'
  | 'reset'
  | 'security'
  | 'bulk';

export interface SecurityActivityItem {
  id: string;
  timestamp: string;
  event:
    | 'pin_created'
    | 'pin_changed'
    | 'pin_recovered'
    | 'pin_verified'
    | 'pin_failed'
    | 'lockout_triggered'
    | 'biometric_updated';
  detail: string;
}

export interface PinVaultRecord {
  pinSet: boolean;
  pinLength: 4 | 6;
  pinSalt: string;
  pinHash: string;
  recoveryQuestion: string;
  recoveryAnswerSalt: string;
  recoveryAnswerHash: string;
  recoveryCodeSalt: string;
  recoveryCodeHash: string;
  failedAttempts: number;
  totalFailedCount: number;
  lockoutUntilMs: number;
  lockoutStage: number;
  biometricEnabled: boolean;
  biometricCredentialId?: string;
  updatedAt: string;
  securityActivity: SecurityActivityItem[];
}

export interface ProtectedMutationToken {
  id: string;
  action: ProtectedMutationKind;
  scope: string;
  expiresAt: number;
}

// Ephemeral single-use authorization registry (in-memory only, cannot be forged from storage)
const activeTokens = new Map<string, ProtectedMutationToken>();

function emptyVault(): PinVaultRecord {
  return {
    pinSet: false,
    pinLength: 6,
    pinSalt: '',
    pinHash: '',
    recoveryQuestion: '',
    recoveryAnswerSalt: '',
    recoveryAnswerHash: '',
    recoveryCodeSalt: '',
    recoveryCodeHash: '',
    failedAttempts: 0,
    totalFailedCount: 0,
    lockoutUntilMs: 0,
    lockoutStage: 0,
    biometricEnabled: false,
    updatedAt: '',
    securityActivity: [],
  };
}

export function loadPinVault(): PinVaultRecord {
  try {
    const raw = localStorage.getItem(PIN_VAULT_KEY);
    if (!raw) return emptyVault();
    const parsed = JSON.parse(raw) as Partial<PinVaultRecord>;
    return {
      ...emptyVault(),
      ...parsed,
      securityActivity: Array.isArray(parsed.securityActivity)
        ? parsed.securityActivity
        : [],
    };
  } catch {
    return emptyVault();
  }
}

function savePinVault(vault: PinVaultRecord): void {
  const payload = JSON.stringify(vault);
  try {
    localStorage.setItem(PIN_VAULT_KEY, payload);
  } catch {
    for (const k of [
      'tushar_agro_weather_cache_v1',
      'tushar_agro_farm_previous_backup',
      'tushar_agro_farm_daily_backup',
    ]) {
      try {
        localStorage.removeItem(k);
        localStorage.setItem(PIN_VAULT_KEY, payload);
        return;
      } catch {
        // Ignore and continue
      }
    }
  }
}

function recordActivity(
  vault: PinVaultRecord,
  event: SecurityActivityItem['event'],
  detail: string,
): SecurityActivityItem[] {
  const item: SecurityActivityItem = {
    id: `SEC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    timestamp: nowDhakaIso(),
    event,
    detail,
  };
  return [item, ...vault.securityActivity].slice(0, 120);
}

export function hasMasterPin(): boolean {
  const v = loadPinVault();
  return Boolean(v.pinSet && v.pinHash && v.pinSalt);
}

export function getSecurityStatusSnapshot(): {
  pinSet: boolean;
  pinLength: 4 | 6;
  failedAttempts: number;
  totalFailedCount: number;
  lockoutUntilMs: number;
  remainingLockSeconds: number;
  lockoutStage: number;
  hasRecoveryQuestion: boolean;
  recoveryQuestion: string;
  biometricEnabled: boolean;
  biometricSupported: boolean;
  updatedAt: string;
  securityActivity: SecurityActivityItem[];
} {
  const v = loadPinVault();
  const remMs = Math.max(0, v.lockoutUntilMs - Date.now());
  return {
    pinSet: Boolean(v.pinSet && v.pinHash && v.pinSalt),
    pinLength: v.pinLength || 6,
    failedAttempts: v.failedAttempts || 0,
    totalFailedCount: v.totalFailedCount || 0,
    lockoutUntilMs: v.lockoutUntilMs || 0,
    remainingLockSeconds: Math.ceil(remMs / 1000),
    lockoutStage: v.lockoutStage || 0,
    hasRecoveryQuestion: Boolean(v.recoveryQuestion && v.recoveryAnswerHash),
    recoveryQuestion: v.recoveryQuestion || '',
    biometricEnabled: Boolean(v.biometricEnabled),
    biometricSupported:
      typeof window !== 'undefined' &&
      typeof window.PublicKeyCredential !== 'undefined',
    updatedAt: v.updatedAt || '',
    securityActivity: v.securityActivity || [],
  };
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4}$|^\d{6}$/.test(pin);
}

export function evaluatePinCreationMatch(
  pin1: string,
  pin2: string,
  lang: 'bn' | 'en',
): {
  status: 'neutral' | 'match' | 'mismatch' | 'invalid';
  message: string;
  canSubmit: boolean;
} {
  const bn = lang === 'bn';
  if (pin1.length === 0 && pin2.length === 0) {
    return {
      status: 'neutral',
      message: bn
        ? '৪ অথবা ৬ সংখ্যার শুধুমাত্র ডিজিট দিন'
        : 'Enter 4 or 6 numeric digits',
      canSubmit: false,
    };
  }
  if (/[^0-9]/.test(pin1) || /[^0-9]/.test(pin2)) {
    return {
      status: 'invalid',
      message: bn
        ? 'শুধুমাত্র সংখ্যা (0-9) ব্যবহার করুন'
        : 'Digits (0-9) only',
      canSubmit: false,
    };
  }
  if (!isValidPinFormat(pin1)) {
    return {
      status: 'neutral',
      message: bn
        ? 'নতুন PIN ৪ অথবা ৬ সংখ্যার হতে হবে'
        : 'PIN must be exactly 4 or 6 digits',
      canSubmit: false,
    };
  }
  if (pin2.length === 0) {
    return {
      status: 'neutral',
      message: bn ? 'নিশ্চিত করতে একই PIN আবার দিন' : 'Re-enter the same PIN',
      canSubmit: false,
    };
  }
  if (pin1 !== pin2) {
    return {
      status: 'mismatch',
      message: bn ? 'PIN দুটি মিলছে না' : 'PINs do not match',
      canSubmit: false,
    };
  }
  return {
    status: 'match',
    message: bn ? 'PIN দুটি মিলেছে' : 'PINs match',
    canSubmit: true,
  };
}

// ---------------------------------------------------------------------------
// Cryptographic Helpers (Web Crypto PBKDF2-SHA256)
// ---------------------------------------------------------------------------
function generateSaltHex(bytes = 16): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateRecoveryCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const rnd = new Uint8Array(8);
  crypto.getRandomValues(rnd);
  let chars = '';
  for (let i = 0; i < 8; i++) {
    chars += alphabet[rnd[i] % alphabet.length];
  }
  return `TAF-${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
}

async function derivePbkdf2Hash(secret: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const saltBytes = new Uint8Array(
    saltHex.match(/.{1,2}/g)?.map((h) => Number.parseInt(h, 16)) || [],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    256,
  );
  return Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function constantTimeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function getLockoutDurationMs(stage: number): number {
  const secondsByStage = [30, 60, 120, 300, 900];
  const idx = Math.min(Math.max(0, stage - 1), secondsByStage.length - 1);
  return secondsByStage[idx] * 1000;
}

// ---------------------------------------------------------------------------
// Core PIN Operations (Never Stores Plaintext PIN)
// ---------------------------------------------------------------------------
export async function createMasterPin(params: {
  pin: string;
  confirmPin: string;
  recoveryQuestion?: string;
  recoveryAnswer?: string;
}): Promise<{ ok: boolean; error?: string; recoveryCode?: string }> {
  const p1 = params.pin.trim();
  const p2 = params.confirmPin.trim();
  if (!isValidPinFormat(p1)) {
    return { ok: false, error: 'PIN must be 4 or 6 digits.' };
  }
  if (p1 !== p2) {
    return { ok: false, error: 'PINs do not match.' };
  }

  const existing = loadPinVault();
  if (existing.pinSet) {
    return { ok: false, error: 'Master Security PIN is already configured.' };
  }

  const pinSalt = generateSaltHex(16);
  const pinHash = await derivePbkdf2Hash(p1, pinSalt);

  const recoveryCode = generateRecoveryCode();
  const recoveryCodeSalt = generateSaltHex(16);
  const recoveryCodeHash = await derivePbkdf2Hash(
    recoveryCode.replace(/[-\s]/g, '').toUpperCase(),
    recoveryCodeSalt,
  );

  const q = (params.recoveryQuestion || '').trim();
  const ans = (params.recoveryAnswer || '').trim().toLowerCase();
  let recoveryAnswerSalt = '';
  let recoveryAnswerHash = '';
  if (q && ans) {
    recoveryAnswerSalt = generateSaltHex(16);
    recoveryAnswerHash = await derivePbkdf2Hash(ans, recoveryAnswerSalt);
  }

  const next: PinVaultRecord = {
    ...existing,
    pinSet: true,
    pinLength: p1.length === 4 ? 4 : 6,
    pinSalt,
    pinHash,
    recoveryQuestion: q,
    recoveryAnswerSalt,
    recoveryAnswerHash,
    recoveryCodeSalt,
    recoveryCodeHash,
    failedAttempts: 0,
    lockoutUntilMs: 0,
    lockoutStage: 0,
    updatedAt: nowDhakaIso(),
    securityActivity: recordActivity(
      existing,
      'pin_created',
      `Master ${p1.length}-digit PIN initialized (PBKDF2-SHA256)`,
    ),
  };
  savePinVault(next);
  return { ok: true, recoveryCode };
}

export async function verifyMasterPin(
  pin: string,
): Promise<{
  ok: boolean;
  locked?: boolean;
  remainingSeconds?: number;
  attemptsLeft?: number;
  error?: string;
}> {
  const vault = loadPinVault();
  if (!vault.pinSet || !vault.pinHash || !vault.pinSalt) {
    return { ok: false, error: 'No Security PIN configured yet.' };
  }

  const now = Date.now();
  if (vault.lockoutUntilMs > now) {
    return {
      ok: false,
      locked: true,
      remainingSeconds: Math.ceil((vault.lockoutUntilMs - now) / 1000),
      attemptsLeft: 0,
      error: 'Too many failed attempts. Wait until cooldown finishes.',
    };
  }

  const candidate = await derivePbkdf2Hash(pin.trim(), vault.pinSalt);
  if (constantTimeEqual(candidate, vault.pinHash)) {
    const next: PinVaultRecord = {
      ...vault,
      failedAttempts: 0,
      lockoutUntilMs: 0,
      lockoutStage: 0,
      securityActivity: recordActivity(vault, 'pin_verified', 'PIN verified'),
    };
    savePinVault(next);
    return { ok: true };
  }

  const failedAttempts = (vault.failedAttempts || 0) + 1;
  const totalFailedCount = (vault.totalFailedCount || 0) + 1;
  let lockoutStage = vault.lockoutStage || 0;
  let lockoutUntilMs = 0;
  let activity = recordActivity(
    vault,
    'pin_failed',
    `Failed PIN verification attempt (#${totalFailedCount})`,
  );

  if (failedAttempts >= MAX_ATTEMPTS_BEFORE_LOCK) {
    lockoutStage += 1;
    const duration = getLockoutDurationMs(lockoutStage);
    lockoutUntilMs = Date.now() + duration;
    activity = recordActivity(
      { ...vault, securityActivity: activity },
      'lockout_triggered',
      `Lockout ${Math.round(duration / 1000)}s after ${failedAttempts} failures`,
    );
  }

  savePinVault({
    ...vault,
    failedAttempts: failedAttempts >= MAX_ATTEMPTS_BEFORE_LOCK ? 0 : failedAttempts,
    totalFailedCount,
    lockoutStage,
    lockoutUntilMs,
    securityActivity: activity,
  });

  if (lockoutUntilMs > Date.now()) {
    return {
      ok: false,
      locked: true,
      remainingSeconds: Math.ceil((lockoutUntilMs - Date.now()) / 1000),
      attemptsLeft: 0,
    };
  }

  return {
    ok: false,
    locked: false,
    attemptsLeft: Math.max(0, MAX_ATTEMPTS_BEFORE_LOCK - failedAttempts),
  };
}

export async function changeMasterPin(params: {
  currentPin: string;
  newPin: string;
  confirmPin: string;
}): Promise<{
  ok: boolean;
  locked?: boolean;
  remainingSeconds?: number;
  recoveryCode?: string;
  error?: string;
}> {
  const cur = params.currentPin.trim();
  const nextPin = params.newPin.trim();
  const conf = params.confirmPin.trim();

  if (!isValidPinFormat(nextPin)) {
    return { ok: false, error: 'New PIN must be 4 or 6 digits.' };
  }
  if (nextPin !== conf) {
    return { ok: false, error: 'New PIN confirmation does not match.' };
  }
  if (cur === nextPin) {
    return { ok: false, error: 'SAME_AS_OLD_PIN' };
  }

  const ver = await verifyMasterPin(cur);
  if (!ver.ok) {
    return {
      ok: false,
      locked: ver.locked,
      remainingSeconds: ver.remainingSeconds,
      error: ver.locked ? 'LOCKED' : 'WRONG_CURRENT_PIN',
    };
  }

  const vault = loadPinVault();
  const pinSalt = generateSaltHex(16);
  const pinHash = await derivePbkdf2Hash(nextPin, pinSalt);
  const recoveryCode = generateRecoveryCode();
  const recoveryCodeSalt = generateSaltHex(16);
  const recoveryCodeHash = await derivePbkdf2Hash(
    recoveryCode.replace(/[-\s]/g, '').toUpperCase(),
    recoveryCodeSalt,
  );

  savePinVault({
    ...vault,
    pinSet: true,
    pinLength: nextPin.length === 4 ? 4 : 6,
    pinSalt,
    pinHash,
    recoveryCodeSalt,
    recoveryCodeHash,
    failedAttempts: 0,
    lockoutUntilMs: 0,
    lockoutStage: 0,
    updatedAt: nowDhakaIso(),
    securityActivity: recordActivity(
      vault,
      'pin_changed',
      'Master Security PIN rotated; old PIN invalidated',
    ),
  });

  return { ok: true, recoveryCode };
}

export async function recoverMasterPin(params: {
  method: 'code' | 'question';
  secretInput: string;
  newPin: string;
  confirmPin: string;
}): Promise<{
  ok: boolean;
  locked?: boolean;
  remainingSeconds?: number;
  recoveryCode?: string;
  error?: string;
}> {
  const vault = loadPinVault();
  if (!vault.pinSet) {
    return { ok: false, error: 'No PIN exists.' };
  }
  if (vault.lockoutUntilMs > Date.now()) {
    return {
      ok: false,
      locked: true,
      remainingSeconds: Math.ceil((vault.lockoutUntilMs - Date.now()) / 1000),
      error: 'LOCKED',
    };
  }

  const nextPin = params.newPin.trim();
  const conf = params.confirmPin.trim();
  if (!isValidPinFormat(nextPin) || nextPin !== conf) {
    return { ok: false, error: 'INVALID_NEW_PIN' };
  }

  let matched = false;
  if (params.method === 'code') {
    const cleanCode = params.secretInput.trim().replace(/[-\s]/g, '').toUpperCase();
    if (vault.recoveryCodeSalt && vault.recoveryCodeHash) {
      const candidate = await derivePbkdf2Hash(cleanCode, vault.recoveryCodeSalt);
      matched = constantTimeEqual(candidate, vault.recoveryCodeHash);
    }
  } else {
    const cleanAns = params.secretInput.trim().toLowerCase();
    if (vault.recoveryAnswerSalt && vault.recoveryAnswerHash) {
      const candidate = await derivePbkdf2Hash(cleanAns, vault.recoveryAnswerSalt);
      matched = constantTimeEqual(candidate, vault.recoveryAnswerHash);
    }
  }

  if (!matched) {
    const failedAttempts = (vault.failedAttempts || 0) + 1;
    const totalFailedCount = (vault.totalFailedCount || 0) + 1;
    let lockoutStage = vault.lockoutStage || 0;
    let lockoutUntilMs = 0;
    if (failedAttempts >= MAX_ATTEMPTS_BEFORE_LOCK) {
      lockoutStage += 1;
      lockoutUntilMs = Date.now() + getLockoutDurationMs(lockoutStage);
    }
    savePinVault({
      ...vault,
      failedAttempts: failedAttempts >= MAX_ATTEMPTS_BEFORE_LOCK ? 0 : failedAttempts,
      totalFailedCount,
      lockoutStage,
      lockoutUntilMs,
      securityActivity: recordActivity(vault, 'pin_failed', 'Failed PIN recovery attempt'),
    });
    return {
      ok: false,
      locked: lockoutUntilMs > Date.now(),
      remainingSeconds:
        lockoutUntilMs > Date.now()
          ? Math.ceil((lockoutUntilMs - Date.now()) / 1000)
          : undefined,
      error: 'RECOVERY_MISMATCH',
    };
  }

  const pinSalt = generateSaltHex(16);
  const pinHash = await derivePbkdf2Hash(nextPin, pinSalt);
  const newRecoveryCode = generateRecoveryCode();
  const recoveryCodeSalt = generateSaltHex(16);
  const recoveryCodeHash = await derivePbkdf2Hash(
    newRecoveryCode.replace(/[-\s]/g, '').toUpperCase(),
    recoveryCodeSalt,
  );

  savePinVault({
    ...vault,
    pinLength: nextPin.length === 4 ? 4 : 6,
    pinSalt,
    pinHash,
    recoveryCodeSalt,
    recoveryCodeHash,
    failedAttempts: 0,
    lockoutUntilMs: 0,
    lockoutStage: 0,
    updatedAt: nowDhakaIso(),
    securityActivity: recordActivity(
      vault,
      'pin_recovered',
      'Master PIN reset via verified recovery credential',
    ),
  });

  return { ok: true, recoveryCode: newRecoveryCode };
}

// ---------------------------------------------------------------------------
// Single-Use Authorization Token Guard (Anti-Bypass Enforcement)
// ---------------------------------------------------------------------------
export function issueProtectedToken(
  action: ProtectedMutationKind,
  scope: string,
): ProtectedMutationToken {
  const token: ProtectedMutationToken = {
    id: crypto.randomUUID(),
    action,
    scope,
    expiresAt: Date.now() + 90_000,
  };
  activeTokens.set(token.id, token);
  return token;
}

export function consumeProtectedToken(
  token: ProtectedMutationToken | null | undefined,
  expectedAction?: ProtectedMutationKind,
): void {
  if (!token) {
    throw new Error('SECURITY_PIN_REQUIRED: Protected operation lacked PIN authorization token.');
  }
  const stored = activeTokens.get(token.id);
  activeTokens.delete(token.id);
  if (!stored || stored.expiresAt < Date.now()) {
    throw new Error('SECURITY_TOKEN_EXPIRED: Authorization token expired or reused.');
  }
  if (expectedAction && stored.action !== expectedAction) {
    throw new Error('SECURITY_TOKEN_SCOPE_MISMATCH');
  }
}

// ---------------------------------------------------------------------------
// Biometric / Fingerprint App Lock (WebAuthn, App Unlock Only)
// ---------------------------------------------------------------------------
export async function toggleBiometricAppLock(enable: boolean): Promise<{
  ok: boolean;
  error?: string;
}> {
  const vault = loadPinVault();
  if (!enable) {
    savePinVault({
      ...vault,
      biometricEnabled: false,
      securityActivity: recordActivity(vault, 'biometric_updated', 'Biometric app unlock disabled'),
    });
    return { ok: true };
  }
  if (
    typeof window === 'undefined' ||
    !window.PublicKeyCredential ||
    !navigator.credentials
  ) {
    return {
      ok: false,
      error: 'Biometric WebAuthn unavailable in this browser environment.',
    };
  }
  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const userId = new Uint8Array(16);
    crypto.getRandomValues(userId);
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'Tushar Green Agro' },
        user: {
          id: userId,
          name: 'farm-owner',
          displayName: 'Farm Owner',
        },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
        },
        timeout: 45_000,
      },
    })) as PublicKeyCredential | null;
    if (!cred) {
      return { ok: false, error: 'Biometric setup cancelled.' };
    }
    savePinVault({
      ...vault,
      biometricEnabled: true,
      biometricCredentialId: cred.id,
      securityActivity: recordActivity(vault, 'biometric_updated', 'Biometric app unlock enabled'),
    });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Biometric device verification failed.',
    };
  }
}

export async function verifyBiometricAppUnlock(): Promise<boolean> {
  const vault = loadPinVault();
  if (!vault.biometricEnabled || !navigator.credentials || !window.PublicKeyCredential) {
    return false;
  }
  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        userVerification: 'required',
        timeout: 45_000,
      },
    });
    return Boolean(assertion);
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Export / Cloud Sanitizer — Zero PIN Hashes/Salts/Recovery Ever Exported
// ---------------------------------------------------------------------------
export function sanitizeSnapshotForExport(snapshot: FarmStateSnapshot): FarmStateSnapshot {
  return {
    ...snapshot,
    security: {
      ...snapshot.security,
      appPinHash: '',
      editPinHash: '',
      deletePinHash: '',
    },
  };
}

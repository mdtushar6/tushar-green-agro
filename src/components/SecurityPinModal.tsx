import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  changeMasterPin,
  createMasterPin,
  evaluatePinCreationMatch,
  getSecurityStatusSnapshot,
  issueProtectedToken,
  recoverMasterPin,
  verifyMasterPin,
  type ProtectedMutationKind,
  type ProtectedMutationToken,
} from '../data/farmSecurity';

export interface DeleteImpactPreview {
  title: string;
  isPermanent?: boolean;
  linkedCounts: Array<{ labelBn: string; labelEn: string; count: number }>;
}

interface SecurityPinModalProps {
  open: boolean;
  bn: boolean;
  initialMode: 'create' | 'verify' | 'recover';
  actionKind: ProtectedMutationKind;
  actionScope: string;
  actionSummary: string;
  deleteImpact?: DeleteImpactPreview;
  onAuthorized: (token: ProtectedMutationToken) => void;
  onPinConfigured?: () => void;
  onCancel: () => void;
}

export function SecurityPinModal({
  open,
  bn,
  initialMode,
  actionKind,
  actionScope,
  actionSummary,
  deleteImpact,
  onAuthorized,
  onPinConfigured,
  onCancel,
}: SecurityPinModalProps) {
  const [step, setStep] = useState<
    'create' | 'recovery_saved' | 'verify' | 'recover' | 'delete_confirm'
  >(initialMode);

  const [pin1, setPin1] = useState('');
  const [pin2, setPin2] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [recoveryQ, setRecoveryQ] = useState('');
  const [recoveryAns, setRecoveryAns] = useState('');
  const [savedRecoveryCode, setSavedRecoveryCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const [verifyPin, setVerifyPin] = useState('');
  const [recoverMethod, setRecoverMethod] = useState<'code' | 'question'>('code');
  const [recoverSecret, setRecoverSecret] = useState('');
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [lockSeconds, setLockSeconds] = useState(0);

  const syncLockout = () => {
    const snap = getSecurityStatusSnapshot();
    setLockSeconds(snap.remainingLockSeconds);
    return snap;
  };

  useEffect(() => {
    if (!open) return;
    setStep(initialMode);
    setPin1('');
    setPin2('');
    setVerifyPin('');
    setRecoverSecret('');
    setRecoveryQ('');
    setRecoveryAns('');
    setSavedRecoveryCode('');
    setCopiedCode(false);
    setShowPin(false);
    setError('');
    setInfoMsg('');
    syncLockout();
  }, [open, initialMode, actionScope]);

  useEffect(() => {
    if (!open || lockSeconds <= 0) return;
    const t = setInterval(() => {
      const snap = getSecurityStatusSnapshot();
      setLockSeconds(snap.remainingLockSeconds);
    }, 1000);
    return () => clearInterval(t);
  }, [open, lockSeconds]);

  if (!open) return null;

  const statusSnap = getSecurityStatusSnapshot();
  const matchEval = evaluatePinCreationMatch(pin1, pin2, bn ? 'bn' : 'en');
  const isLocked = lockSeconds > 0;

  const handleCreateSubmit = async () => {
    if (!matchEval.canSubmit || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await createMasterPin({
        pin: pin1,
        confirmPin: pin2,
        recoveryQuestion: recoveryQ,
        recoveryAnswer: recoveryAns,
      });
      if (!res.ok) {
        setError(res.error || 'Failed to save PIN');
        return;
      }
      onPinConfigured?.();
      setSavedRecoveryCode(res.recoveryCode || '');
      setInfoMsg(
        bn
          ? 'Security PIN সফলভাবে সেট হয়েছে।'
          : 'Security PIN configured successfully.',
      );
      setPin1('');
      setPin2('');
      setStep('recovery_saved');
    } finally {
      setBusy(false);
    }
  };

  const handleContinueAfterCreate = () => {
    if (actionKind === 'security' && actionScope === 'setup_only') {
      const tok = issueProtectedToken('security', 'setup_only');
      onAuthorized(tok);
      return;
    }
    setVerifyPin('');
    setError('');
    setStep('verify');
  };

  const handleVerifySubmit = async () => {
    if (!verifyPin.trim() || busy || isLocked) return;
    setBusy(true);
    setError('');
    try {
      const res = await verifyMasterPin(verifyPin);
      if (!res.ok) {
        setVerifyPin('');
        syncLockout();
        if (res.locked) {
          setError(
            bn
              ? `একাধিক ভুল PIN দেওয়ায় ${res.remainingSeconds || 30} সেকেন্ডের জন্য লক হয়েছে।`
              : `Too many failed attempts. Locked for ${res.remainingSeconds || 30}s.`,
          );
        } else {
          setError(
            bn
              ? `ভুল PIN দিয়েছেন। সঠিক PIN দিন। (বাকি চেষ্টা: ${res.attemptsLeft ?? 0})`
              : `Incorrect PIN. Try again. (Attempts left: ${res.attemptsLeft ?? 0})`,
          );
        }
        return;
      }
      setVerifyPin('');
      if (deleteImpact) {
        setStep('delete_confirm');
        return;
      }
      const token = issueProtectedToken(actionKind, actionScope);
      onAuthorized(token);
    } finally {
      setBusy(false);
    }
  };

  const handleRecoverSubmit = async () => {
    if (!recoverSecret.trim() || !matchEval.canSubmit || busy || isLocked) return;
    setBusy(true);
    setError('');
    try {
      const res = await recoverMasterPin({
        method: recoverMethod,
        secretInput: recoverSecret,
        newPin: pin1,
        confirmPin: pin2,
      });
      if (!res.ok) {
        syncLockout();
        if (res.locked) {
          setError(
            bn
              ? `অতিরিক্ত ভুল চেষ্টার কারণে ${res.remainingSeconds || 30} সেকেন্ড অপেক্ষা করুন।`
              : `Locked out for ${res.remainingSeconds || 30}s.`,
          );
        } else {
          setError(
            bn
              ? 'রিকভারি কোড বা উত্তর সঠিক নয়।'
              : 'Recovery backup code or answer is incorrect.',
          );
        }
        return;
      }
      onPinConfigured?.();
      setSavedRecoveryCode(res.recoveryCode || '');
      setInfoMsg(
        bn
          ? 'নতুন Security PIN সফলভাবে রিসেট হয়েছে।'
          : 'Security PIN reset successfully.',
      );
      setPin1('');
      setPin2('');
      setRecoverSecret('');
      setStep('recovery_saved');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/60 p-3 sm:p-4 overflow-y-auto scroll-touch">
      <div
        className="w-full max-w-md rounded-3xl border p-5 sm:p-6 space-y-4 shadow-2xl relative max-h-[92dvh] overflow-y-auto scroll-touch my-auto"
        style={{
          backgroundColor: 'var(--m3-surface)',
          borderColor: 'var(--m3-outline)',
          color: 'var(--m3-on-surface)',
        }}
      >
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close"
          className="absolute top-4 right-4 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full cursor-pointer"
          style={{ color: 'var(--m3-on-surface-variant)' }}
        >
          <X className="w-5 h-5" />
        </button>

        {/* STEP 1: CREATE SECURITY PIN */}
        {step === 'create' && (
          <div className="space-y-4">
            <div className="text-center space-y-1.5 pt-1">
              <div
                className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--m3-primary-container)',
                  color: 'var(--m3-primary)',
                }}
              >
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold">Create Security PIN</h3>
              <p className="text-xs" style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn
                  ? 'আপনার খামারের তথ্য সুরক্ষিত রাখুন (প্রথমবার Edit/Delete-এর আগে একবার সেট করুন)'
                  : 'Protect farm records before any edit or deletion'}
              </p>
            </div>

            {actionSummary && actionScope !== 'setup_only' && (
              <div
                className="rounded-xl border px-3 py-2 text-xs text-center"
                style={{
                  borderColor: 'var(--m3-outline)',
                  backgroundColor: 'var(--m3-background)',
                }}
              >
                {actionSummary}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <label className="block space-y-1.5">
                <span className="font-semibold">
                  {bn ? 'নতুন PIN' : 'New PIN'}
                </span>
                <input
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  value={pin1}
                  onChange={(e) => setPin1(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder={bn ? '৪ অথবা ৬ সংখ্যার PIN' : '4 or 6 digit PIN'}
                  className="w-full rounded-2xl border px-4 py-3 text-sm tracking-widest outline-none tabular-nums"
                  style={{
                    backgroundColor: 'var(--m3-background)',
                    borderColor: 'var(--m3-outline)',
                  }}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="font-semibold">
                  {bn ? 'PIN আবার দিন' : 'Confirm PIN'}
                </span>
                <input
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={6}
                  value={pin2}
                  onChange={(e) => setPin2(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && matchEval.canSubmit) {
                      void handleCreateSubmit();
                    }
                  }}
                  placeholder={bn ? 'একই PIN আবার দিন' : 'Re-enter the same PIN'}
                  className="w-full rounded-2xl border px-4 py-3 text-sm tracking-widest outline-none tabular-nums"
                  style={{
                    backgroundColor: 'var(--m3-background)',
                    borderColor:
                      matchEval.status === 'mismatch'
                        ? 'var(--m3-error)'
                        : matchEval.status === 'match'
                          ? 'var(--m3-success)'
                          : 'var(--m3-outline)',
                  }}
                />
              </label>

              {/* Live Match Indicator */}
              <div
                className="flex items-center gap-1.5 text-xs font-medium min-h-[20px]"
                style={{
                  color:
                    matchEval.status === 'match'
                      ? 'var(--m3-success)'
                      : matchEval.status === 'mismatch' || matchEval.status === 'invalid'
                        ? 'var(--m3-error)'
                        : 'var(--m3-on-surface-variant)',
                }}
              >
                {matchEval.status === 'match' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                {(matchEval.status === 'mismatch' || matchEval.status === 'invalid') && (
                  <XCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{matchEval.message}</span>
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer py-1">
                <input
                  type="checkbox"
                  checked={showPin}
                  onChange={(e) => setShowPin(e.target.checked)}
                  className="w-4 h-4 accent-[#075E45]"
                />
                <span className="text-sm">{bn ? 'PIN দেখুন' : 'Show PIN'}</span>
              </label>

              {/* Optional Recovery Q&A */}
              <div
                className="rounded-2xl border p-3 space-y-2"
                style={{
                  borderColor: 'var(--m3-outline)',
                  backgroundColor: 'var(--m3-background)',
                }}
              >
                <div className="font-semibold text-[11px]">
                  {bn
                    ? 'PIN ভুলে গেলে পুনরুদ্ধারের প্রশ্ন (ঐচ্ছিক, কিন্তু সহায়ক)'
                    : 'Optional Recovery Question (recommended)'}
                </div>
                <input
                  type="text"
                  value={recoveryQ}
                  onChange={(e) => setRecoveryQ(e.target.value)}
                  placeholder={bn ? 'যেমন: আমার প্রথম গরু বা গ্রামের নাম কী?' : 'e.g. Name of my first farm village?'}
                  className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--m3-surface)',
                    borderColor: 'var(--m3-outline)',
                  }}
                />
                {recoveryQ.trim() && (
                  <input
                    type="text"
                    value={recoveryAns}
                    onChange={(e) => setRecoveryAns(e.target.value)}
                    placeholder={bn ? 'গোপন উত্তর লিখুন' : 'Secret answer'}
                    className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                    style={{
                      backgroundColor: 'var(--m3-surface)',
                      borderColor: 'var(--m3-outline)',
                    }}
                  />
                )}
              </div>
            </div>

            {error && (
              <p className="text-xs font-medium" style={{ color: 'var(--m3-error)' }}>
                {error}
              </p>
            )}

            <button
              type="button"
              disabled={!matchEval.canSubmit || busy}
              onClick={() => void handleCreateSubmit()}
              className="w-full min-h-[46px] rounded-2xl font-semibold text-sm cursor-pointer disabled:opacity-40 transition-opacity"
              style={{
                backgroundColor: 'var(--m3-primary)',
                color: 'var(--m3-on-primary)',
              }}
            >
              {busy ? (bn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : 'Save Security PIN'}
            </button>
          </div>
        )}

        {/* STEP 1B: ONE-TIME RECOVERY CODE BACKUP */}
        {step === 'recovery_saved' && (
          <div className="space-y-4 text-center">
            <div
              className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
              style={{
                backgroundColor: 'var(--m3-primary-container)',
                color: 'var(--m3-success)',
              }}
            >
              <KeyRound className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold">
              {infoMsg || (bn ? 'Security PIN সংরক্ষিত ✓' : 'Security PIN Saved ✓')}
            </h3>
            <p className="text-xs" style={{ color: 'var(--m3-on-surface-variant)' }}>
              {bn
                ? 'কখনো PIN ভুলে গেলে রিসেট করার জন্য এই Recovery Backup Code-টি নিরাপদ স্থানে লিখে বা কপি করে রাখুন। অ্যাপে কোনো গোপন ডিফল্ট PIN নেই।'
                : 'Save this one-time Recovery Backup Code somewhere safe to reset your PIN if forgotten. There is no hidden default PIN.'}
            </p>
            <div
              className="rounded-2xl border p-4 font-mono text-lg font-bold tracking-wider select-all"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-primary)',
                color: 'var(--m3-primary)',
              }}
            >
              {savedRecoveryCode}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard?.writeText(savedRecoveryCode);
                  setCopiedCode(true);
                }}
                className="flex-1 min-h-[44px] rounded-xl border font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)', color: 'var(--m3-primary)' }}
              >
                <Copy className="w-4 h-4" />
                {copiedCode ? (bn ? 'কপি হয়েছে ✓' : 'Copied ✓') : bn ? 'কোড কপি করুন' : 'Copy Code'}
              </button>
              <button
                type="button"
                onClick={handleContinueAfterCreate}
                className="flex-1 min-h-[44px] rounded-xl font-semibold text-xs cursor-pointer"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                {actionScope === 'setup_only'
                  ? bn ? 'সম্পন্ন' : 'Done'
                  : bn ? 'এখন যাচাই করুন →' : 'Verify Now →'}
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: VERIFY SECURITY PIN */}
        {step === 'verify' && (
          <div className="space-y-4">
            <div className="text-center space-y-1.5 pt-1">
              <div
                className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--m3-primary-container)',
                  color: 'var(--m3-primary)',
                }}
              >
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold">Verify Security PIN</h3>
              <p className="text-xs" style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn
                  ? 'Edit অথবা Delete করার জন্য PIN দিন'
                  : 'Enter your Security PIN to authorize this change'}
              </p>
            </div>

            <div
              className="rounded-xl border px-3 py-2 text-xs flex items-center gap-2"
              style={{
                borderColor: 'var(--m3-outline)',
                backgroundColor: 'var(--m3-background)',
              }}
            >
              <Lock className="w-4 h-4 shrink-0" style={{ color: 'var(--m3-primary)' }} />
              <span className="truncate font-medium">{actionSummary}</span>
            </div>

            {isLocked && (
              <div
                className="rounded-xl border p-3 text-xs font-semibold flex items-center gap-2"
                style={{
                  backgroundColor: 'var(--m3-error-container)',
                  borderColor: 'var(--m3-error)',
                  color: 'var(--m3-error)',
                }}
              >
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>
                  {bn
                    ? `লকড আউট: অনুগ্রহ করে ${lockSeconds} সেকেন্ড অপেক্ষা করুন`
                    : `Locked out: please wait ${lockSeconds} seconds`}
                </span>
              </div>
            )}

            <div className="space-y-3 text-xs">
              <label className="block space-y-1.5">
                <span className="font-semibold">Security PIN</span>
                <input
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  disabled={isLocked}
                  value={verifyPin}
                  onChange={(e) => setVerifyPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleVerifySubmit();
                  }}
                  placeholder={bn ? '৪ অথবা ৬ সংখ্যার PIN' : '4 or 6 digit PIN'}
                  className="w-full rounded-2xl border px-4 py-3 text-sm tracking-widest outline-none tabular-nums disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--m3-background)',
                    borderColor: error ? 'var(--m3-error)' : 'var(--m3-outline)',
                  }}
                />
              </label>

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showPin}
                    onChange={(e) => setShowPin(e.target.checked)}
                    className="w-4 h-4 accent-[#075E45]"
                  />
                  <span>{bn ? 'PIN দেখুন' : 'Show PIN'}</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setPin1('');
                    setPin2('');
                    setError('');
                    setStep('recover');
                  }}
                  className="font-semibold underline cursor-pointer"
                  style={{ color: 'var(--m3-primary)' }}
                >
                  {bn ? 'PIN ভুলে গেছেন?' : 'Forgot PIN?'}
                </button>
              </div>
            </div>

            {error && !isLocked && (
              <p className="text-xs font-medium" style={{ color: 'var(--m3-error)' }}>
                {error}
              </p>
            )}

            <button
              type="button"
              disabled={busy || isLocked || !/^\d{4}$|^\d{6}$/.test(verifyPin)}
              onClick={() => void handleVerifySubmit()}
              className="w-full min-h-[46px] rounded-2xl font-semibold text-sm cursor-pointer disabled:opacity-40"
              style={{
                backgroundColor: 'var(--m3-primary)',
                color: 'var(--m3-on-primary)',
              }}
            >
              {busy ? (bn ? 'যাচাই চলছে...' : 'Verifying...') : 'Verify & Continue'}
            </button>
          </div>
        )}

        {/* STEP 3: DELETE CONFIRMATION IMPACT DIALOG */}
        {step === 'delete_confirm' && deleteImpact && (
          <div className="space-y-4">
            <div className="text-center space-y-1.5 pt-1">
              <div
                className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--m3-error-container)',
                  color: 'var(--m3-error)',
                }}
              >
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold" style={{ color: 'var(--m3-error)' }}>
                {deleteImpact.isPermanent
                  ? bn
                    ? 'স্থায়ীভাবে মুছে ফেলা নিশ্চিত করুন'
                    : 'Confirm Permanent Deletion'
                  : bn
                    ? 'ডিলিট নিশ্চিত করুন'
                    : 'Confirm Deletion'}
              </h3>
              <p className="text-xs font-semibold">{deleteImpact.title}</p>
            </div>

            <div
              className="rounded-2xl border p-3.5 space-y-2 text-xs"
              style={{
                borderColor: 'var(--m3-outline)',
                backgroundColor: 'var(--m3-background)',
              }}
            >
              <p>
                {deleteImpact.isPermanent
                  ? bn
                    ? 'সতর্কতা: এটি স্থায়ীভাবে মুছে ফেলা হবে এবং Recycle Bin থেকেও আর পুনরুদ্ধার করা যাবে না।'
                    : 'Warning: This permanently purges the item and cannot be undone.'
                  : bn
                    ? 'মুছে ফেলা হলে এই রেকর্ড Recycle Bin-এ চলে যাবে (প্রয়োজনে পরে PIN দিয়ে পুনরুদ্ধার করা যাবে)।'
                    : 'This record will move to Recycle Bin (recoverable later with PIN verification).'}
              </p>
              {deleteImpact.linkedCounts.length > 0 && (
                <div className="pt-1 border-t space-y-1" style={{ borderColor: 'var(--m3-outline)' }}>
                  <div className="font-semibold">
                    {bn ? 'সম্পর্কিত রেকর্ডসমূহ (লিংকড থাকবে):' : 'Related Linked Records:'}
                  </div>
                  <div className="grid grid-cols-2 gap-1 text-[11px] tabular-nums">
                    {deleteImpact.linkedCounts.map((c, idx) => (
                      <div key={idx}>
                        • {bn ? c.labelBn : c.labelEn}: <b>{c.count}</b>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="flex-1 min-h-[44px] rounded-2xl border font-semibold text-xs cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)' }}
              >
                {bn ? 'বাতিল (Cancel)' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const token = issueProtectedToken(actionKind, actionScope);
                  onAuthorized(token);
                }}
                className="flex-1 min-h-[44px] rounded-2xl font-semibold text-xs text-white cursor-pointer"
                style={{ backgroundColor: 'var(--m3-error)' }}
              >
                {deleteImpact.isPermanent
                  ? bn
                    ? 'হ্যাঁ, স্থায়ীভাবে মুছুন'
                    : 'Permanent Purge'
                  : bn
                    ? 'হ্যাঁ, ডিলিট করুন'
                    : 'Confirm Delete'}
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: RECOVER PIN (ZERO DEFAULT BACKDOOR) */}
        {step === 'recover' && (
          <div className="space-y-4 text-xs">
            <div className="text-center space-y-1 pt-1">
              <div
                className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--m3-primary-container)',
                  color: 'var(--m3-primary)',
                }}
              >
                <KeyRound className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold">
                {bn ? 'Security PIN পুনরুদ্ধার করুন' : 'Recover Security PIN'}
              </h3>
              <p style={{ color: 'var(--m3-on-surface-variant)' }}>
                {bn
                  ? 'আপনার সংরক্ষিত Recovery Backup Code অথবা গোপন প্রশ্নের উত্তর ব্যবহার করুন'
                  : 'Use your saved Recovery Backup Code or Recovery Question'}
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRecoverMethod('code')}
                className="flex-1 py-2 rounded-xl border font-semibold cursor-pointer"
                style={{
                  borderColor:
                    recoverMethod === 'code' ? 'var(--m3-primary)' : 'var(--m3-outline)',
                  backgroundColor:
                    recoverMethod === 'code'
                      ? 'var(--m3-primary-container)'
                      : 'transparent',
                }}
              >
                {bn ? 'Recovery কোড' : 'Backup Code'}
              </button>
              {statusSnap.hasRecoveryQuestion && (
                <button
                  type="button"
                  onClick={() => setRecoverMethod('question')}
                  className="flex-1 py-2 rounded-xl border font-semibold cursor-pointer"
                  style={{
                    borderColor:
                      recoverMethod === 'question'
                        ? 'var(--m3-primary)'
                        : 'var(--m3-outline)',
                    backgroundColor:
                      recoverMethod === 'question'
                        ? 'var(--m3-primary-container)'
                        : 'transparent',
                  }}
                >
                  {bn ? 'নিরাপত্তা প্রশ্ন' : 'Security Question'}
                </button>
              )}
            </div>

            {recoverMethod === 'question' && statusSnap.recoveryQuestion && (
              <div
                className="rounded-xl border p-2.5 font-medium"
                style={{
                  borderColor: 'var(--m3-outline)',
                  backgroundColor: 'var(--m3-background)',
                }}
              >
                {statusSnap.recoveryQuestion}
              </div>
            )}

            <input
              type="text"
              disabled={isLocked}
              value={recoverSecret}
              onChange={(e) => setRecoverSecret(e.target.value)}
              placeholder={
                recoverMethod === 'code'
                  ? 'TAF-XXXX-XXXX'
                  : bn
                    ? 'আপনার উত্তর লিখুন'
                    : 'Your secret answer'
              }
              className="w-full rounded-xl border px-3 py-2.5 font-mono outline-none"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            />

            <input
              type={showPin ? 'text' : 'password'}
              inputMode="numeric"
              maxLength={6}
              disabled={isLocked}
              value={pin1}
              onChange={(e) => setPin1(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder={bn ? 'নতুন ৪ বা ৬ সংখ্যার PIN' : 'New 4 or 6 digit PIN'}
              className="w-full rounded-xl border px-3 py-2.5 outline-none tabular-nums"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            />

            <input
              type={showPin ? 'text' : 'password'}
              inputMode="numeric"
              maxLength={6}
              disabled={isLocked}
              value={pin2}
              onChange={(e) => setPin2(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder={bn ? 'নতুন PIN আবার দিন' : 'Confirm new PIN'}
              className="w-full rounded-xl border px-3 py-2.5 outline-none tabular-nums"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            />

            <div className="flex items-center justify-between">
              <span
                className="font-medium"
                style={{
                  color:
                    matchEval.status === 'match'
                      ? 'var(--m3-success)'
                      : matchEval.status === 'mismatch'
                        ? 'var(--m3-error)'
                        : 'var(--m3-on-surface-variant)',
                }}
              >
                {matchEval.message}
              </span>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showPin}
                  onChange={(e) => setShowPin(e.target.checked)}
                  className="accent-[#075E45]"
                />
                <span>{bn ? 'PIN দেখুন' : 'Show PIN'}</span>
              </label>
            </div>

            {error && (
              <p className="text-xs font-medium" style={{ color: 'var(--m3-error)' }}>
                {error}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep('verify');
                }}
                className="px-4 py-2.5 rounded-xl border font-medium cursor-pointer"
                style={{ borderColor: 'var(--m3-outline)' }}
              >
                {bn ? 'ফিরে যান' : 'Back'}
              </button>
              <button
                type="button"
                disabled={busy || isLocked || !recoverSecret.trim() || !matchEval.canSubmit}
                onClick={() => void handleRecoverSubmit()}
                className="flex-1 py-2.5 rounded-xl font-semibold cursor-pointer disabled:opacity-40"
                style={{ backgroundColor: 'var(--m3-primary)', color: 'var(--m3-on-primary)' }}
              >
                {bn ? 'নতুন PIN সেট করুন' : 'Reset Security PIN'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function ChangeSecurityPinCard({
  bn,
  onPinChanged,
}: {
  bn: boolean;
  onPinChanged?: () => void;
}) {
  const [curPin, setCurPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confPin, setConfPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [newRecoveryCode, setNewRecoveryCode] = useState('');

  const matchEval = evaluatePinCreationMatch(newPin, confPin, bn ? 'bn' : 'en');
  const snap = getSecurityStatusSnapshot();

  const submitChange = async () => {
    if (!curPin.trim() || !matchEval.canSubmit || busy) return;
    if (curPin.trim() === newPin.trim()) {
      setError(
        bn
          ? 'নতুন PIN অবশ্যই বর্তমান PIN থেকে আলাদা হতে হবে।'
          : 'New PIN must differ from current PIN.',
      );
      return;
    }
    setBusy(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await changeMasterPin({
        currentPin: curPin,
        newPin,
        confirmPin: confPin,
      });
      if (!res.ok) {
        if (res.error === 'SAME_AS_OLD_PIN') {
          setError(
            bn
              ? 'নতুন PIN অবশ্যই বর্তমান PIN থেকে আলাদা হতে হবে।'
              : 'New PIN cannot match current PIN.',
          );
        } else if (res.locked) {
          setError(
            bn
              ? `লকড আউট: ${res.remainingSeconds || 30} সেকেন্ড অপেক্ষা করুন`
              : `Locked: wait ${res.remainingSeconds || 30}s`,
          );
        } else {
          setError(
            bn
              ? 'বর্তমান PIN সঠিক নয়।'
              : 'Current PIN is incorrect.',
          );
        }
        return;
      }
      setCurPin('');
      setNewPin('');
      setConfPin('');
      setNewRecoveryCode(res.recoveryCode || '');
      setSuccessMsg(
        bn
          ? 'আপনার Security PIN সফলভাবে পরিবর্তন করা হয়েছে ✓'
          : 'Your Security PIN has been changed successfully ✓',
      );
      onPinChanged?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="rounded-2xl border p-5 space-y-3"
      style={{
        backgroundColor: 'var(--m3-surface)',
        borderColor: 'var(--m3-outline)',
      }}
    >
      <div className="flex items-center gap-2.5">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center"
          style={{
            backgroundColor: 'var(--m3-primary-container)',
            color: 'var(--m3-primary)',
          }}
        >
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div>
          <div className="font-bold text-sm">Change Security PIN</div>
          <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
            {bn ? 'আপনার খামারের তথ্য সুরক্ষিত রাখুন' : 'Keep your farm records protected'}
          </div>
        </div>
      </div>

      {!snap.pinSet ? (
        <p className="text-xs" style={{ color: 'var(--m3-on-surface-variant)' }}>
          {bn
            ? 'এখনও কোনো Security PIN সেট করা হয়নি। উপরে "Create Security PIN" বাটন দিয়ে তৈরি করুন।'
            : 'No Security PIN is set yet. Use "Create Security PIN" above first.'}
        </p>
      ) : (
        <div className="space-y-2.5 text-xs">
          <label className="block space-y-1">
            <span className="font-semibold">{bn ? 'বর্তমান PIN' : 'Current PIN'}</span>
            <input
              type={showPin ? 'text' : 'password'}
              inputMode="numeric"
              maxLength={6}
              value={curPin}
              onChange={(e) => setCurPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder={bn ? 'বর্তমান PIN দিন' : 'Enter current PIN'}
              className="w-full rounded-xl border px-3.5 py-2.5 text-xs outline-none tabular-nums"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">{bn ? 'নতুন PIN' : 'New PIN'}</span>
            <input
              type={showPin ? 'text' : 'password'}
              inputMode="numeric"
              maxLength={6}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder={bn ? '৪ অথবা ৬ সংখ্যার PIN' : '4 or 6 digit PIN'}
              className="w-full rounded-xl border px-3.5 py-2.5 text-xs outline-none tabular-nums"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            />
          </label>
          <label className="block space-y-1">
            <span className="font-semibold">{bn ? 'PIN আবার দিন' : 'Confirm New PIN'}</span>
            <input
              type={showPin ? 'text' : 'password'}
              inputMode="numeric"
              maxLength={6}
              value={confPin}
              onChange={(e) => setConfPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder={bn ? 'একই PIN আবার দিন' : 'Re-enter same PIN'}
              className="w-full rounded-xl border px-3.5 py-2.5 text-xs outline-none tabular-nums"
              style={{
                backgroundColor: 'var(--m3-background)',
                borderColor: 'var(--m3-outline)',
              }}
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showPin}
                onChange={(e) => setShowPin(e.target.checked)}
                className="accent-[#075E45]"
              />
              <span>{bn ? 'PIN দেখুন' : 'Show PIN'}</span>
            </label>
            <span
              className="font-medium"
              style={{
                color:
                  matchEval.status === 'match'
                    ? 'var(--m3-success)'
                    : matchEval.status === 'mismatch'
                      ? 'var(--m3-error)'
                      : 'var(--m3-on-surface-variant)',
              }}
            >
              {matchEval.message}
            </span>
          </div>

          {error && (
            <p className="text-xs font-semibold" style={{ color: 'var(--m3-error)' }}>
              {error}
            </p>
          )}
          {successMsg && (
            <div
              className="rounded-xl border p-2.5 space-y-1"
              style={{
                backgroundColor: 'var(--m3-primary-container)',
                borderColor: 'var(--m3-primary)',
                color: 'var(--m3-on-primary-container)',
              }}
            >
              <div className="font-semibold">{successMsg}</div>
              {newRecoveryCode && (
                <div className="text-[11px]">
                  {bn ? 'নতুন রিকভারি কোড:' : 'New Recovery Code:'}{' '}
                  <span className="font-mono font-bold select-all">{newRecoveryCode}</span>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={busy || !curPin.trim() || !matchEval.canSubmit}
            onClick={() => void submitChange()}
            className="w-full min-h-[42px] rounded-xl font-semibold text-xs cursor-pointer disabled:opacity-40"
            style={{
              backgroundColor: 'var(--m3-primary)',
              color: 'var(--m3-on-primary)',
            }}
          >
            {busy ? (bn ? 'পরিবর্তন হচ্ছে...' : 'Changing...') : 'Change PIN'}
          </button>
        </div>
      )}
    </div>
  );
}

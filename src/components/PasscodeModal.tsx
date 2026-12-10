import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2, Lock, X } from 'lucide-react';
import { useLanguage } from '../lib/i18n';
import { verifyOrganizerPasscode } from '../services/eventSync';

interface PasscodeModalProps {
  onClose: () => void;
  onUnlock: (verifiedKey: string) => void;
}

export function PasscodeModal({ onClose, onUnlock }: PasscodeModalProps) {
  const { lang } = useLanguage();
  const [code, setCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!code.trim()) {
      setError(lang === 'ar' ? 'يرجى إدخال رمز الدخول.' : 'Please enter the passcode.');
      return;
    }
    setError('');
    setChecking(true);
    const res = await verifyOrganizerPasscode(code);
    setChecking(false);

    if (res.ok) {
      onUnlock(code.trim());
      return;
    }
    setError(
      lang === 'ar'
        ? 'رمز الدخول غير صحيح. يرجى التحقق والمحاولة مرة أخرى.'
        : 'Incorrect passcode. Please check and try again.'
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050C17]/85"
      role="dialog"
      aria-modal="true"
      aria-labelledby="passcode-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md axp-card rounded-2xl p-6 sm:p-8 relative animate-tab-in">
        <button
          type="button"
          onClick={onClose}
          title={lang === 'ar' ? 'إغلاق (Esc)' : 'Close (Esc)'}
          aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
          className="absolute top-4 end-4 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#D6CFC2] hover:text-[#F7F3EA] hover:bg-white/5"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="w-12 h-12 rounded-full border border-[#D6B86C]/45 bg-[#081322] flex items-center justify-center text-[#E5CA84]">
            <Lock className="w-5 h-5" />
          </div>
          <h2 id="passcode-title" className="mt-4 font-display text-2xl font-bold text-[#F7F3EA]">
            {lang === 'ar' ? 'لوحة المنظمين والشاشة' : 'Organizer & Big Screen'}
          </h2>
          <p className="mt-2 text-sm text-[#D6CFC2] leading-relaxed">
            {lang === 'ar'
              ? 'أدخل رمز المرور للوصول إلى مراجعة المسرح، قائمة داليا، والشاشة الكبيرة.'
              : 'Enter the passcode to open Stage Review, Dalia DJ Queue, and the Big Screen.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="relative">
            <input
              type={showCode ? 'text' : 'password'}
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                if (error) setError('');
              }}
              dir="ltr"
              autoFocus
              placeholder="Passcode"
              className="w-full min-h-[48px] text-[16px] px-4 pl-12 py-3 rounded-xl bg-[#081322] border border-[#D6B86C]/35 text-[#F7F3EA] text-center tracking-[0.2em] font-semibold placeholder:tracking-normal placeholder:text-slate-500 focus:outline-none focus:border-[#E5CA84]"
            />
            <button
              type="button"
              onClick={() => setShowCode((v) => !v)}
              title={
                showCode
                  ? lang === 'ar'
                    ? 'إخفاء الرمز'
                    : 'Hide passcode'
                  : lang === 'ar'
                    ? 'إظهار الرمز'
                    : 'Show passcode'
              }
              aria-label={
                showCode
                  ? lang === 'ar'
                    ? 'إخفاء الرمز'
                    : 'Hide passcode'
                  : lang === 'ar'
                    ? 'إظهار الرمز'
                    : 'Show passcode'
              }
              className="absolute left-2 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-[#D6CFC2] hover:text-[#E5CA84]"
            >
              {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {error && (
            <p role="alert" className="text-sm text-amber-300 text-center font-medium">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={checking}
            className="axp-pressable w-full min-h-[48px] px-6 py-3 rounded-xl axp-gold-gradient text-[#081322] font-bold text-base flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {checking ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            <span>{lang === 'ar' ? 'دخول' : 'Unlock'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

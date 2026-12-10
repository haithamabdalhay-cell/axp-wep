import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2, Lock, X } from 'lucide-react';
import { verifyOrganizerPasscode } from '../services/eventSync';

interface PasscodeModalProps {
  onClose: () => void;
  onUnlock: (verifiedKey: string) => void;
}

export function PasscodeModal({ onClose, onUnlock }: PasscodeModalProps) {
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
      setError('يرجى إدخال رمز الدخول.');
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
    setError('رمز الدخول غير صحيح. يرجى التحقق والمحاولة مرة أخرى.');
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
      <div className="w-full max-w-md axp-card rounded-3xl p-6 sm:p-8 relative animate-tab-in">
        <button
          type="button"
          onClick={onClose}
          title="إغلاق (Esc)"
          aria-label="إغلاق"
          className="absolute top-4 left-4 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#D4D0C5] hover:text-white hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-2xl axp-medallion flex items-center justify-center text-[#F3E5AB]">
            <Lock className="w-6 h-6" />
          </div>
          <h2 id="passcode-title" className="mt-4 font-display text-xl font-bold text-white">
            لوحة المنظمين والشاشة
          </h2>
          <p className="mt-1.5 text-sm text-[#D4D0C5]">
            أدخل رمز المرور للوصول إلى شاشة سكالا، قائمة داليا، والشاشة الكبيرة.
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
              className="w-full min-h-[48px] text-[16px] px-4 pl-12 py-3 rounded-xl bg-[#0A1628]/90 border border-[#D4AF37]/35 text-white text-center tracking-[0.2em] font-semibold placeholder:tracking-normal placeholder:text-slate-500 focus:outline-none focus:border-[#FFF3C4]"
            />
            <button
              type="button"
              onClick={() => setShowCode((v) => !v)}
              title={showCode ? 'إخفاء الرمز' : 'إظهار الرمز'}
              aria-label={showCode ? 'إخفاء الرمز' : 'إظهار الرمز'}
              className="absolute left-2 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-[#F3E5AB]"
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
            className="axp-pressable w-full min-h-[48px] px-6 py-3 rounded-xl axp-gold-gradient text-[#0A1628] font-display font-bold text-base flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {checking ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            <span>دخول</span>
          </button>
        </form>
      </div>
    </div>
  );
}

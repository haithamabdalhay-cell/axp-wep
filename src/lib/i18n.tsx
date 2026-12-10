import { createContext, ReactNode, useContext, useEffect, useState } from 'react';

export type Language = 'ar' | 'en';

const LANG_STORAGE_KEY = 'axp_2026_lang';

function readInitialLanguage(): Language {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'ar') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

interface LanguageContextValue {
  lang: Language;
  isRtl: boolean;
  setLang: (next: Language) => void;
  toggleLang: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  isRtl: false,
  setLang: () => {},
  toggleLang: () => {},
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => readInitialLanguage());

  useEffect(() => {
    const isRtl = lang === 'ar';
    document.documentElement.lang = lang;
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    document.title =
      lang === 'ar'
        ? 'احتفالية رأس السنة — AXP New Year Celebration'
        : 'AXP New Year Celebration — Dec 12, 2026';

    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors
    }
  }, [lang]);

  const setLang = (next: Language) => {
    setLangState(next);
  };

  const toggleLang = () => {
    setLangState((prev) => (prev === 'ar' ? 'en' : 'ar'));
  };

  return (
    <LanguageContext.Provider value={{ lang, isRtl: lang === 'ar', setLang, toggleLang }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { lang, setLang } = useLanguage();

  return (
    <div
      role="group"
      aria-label={lang === 'ar' ? 'اختيار اللغة' : 'Language selection'}
      dir="ltr"
      className={`inline-flex items-center rounded-lg border border-[#D6B86C]/35 bg-[#0A172A] p-0.5 text-xs font-medium shrink-0 ${
        compact ? 'min-h-[38px]' : 'min-h-[42px]'
      }`}
    >
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={`px-2.5 sm:px-3 py-1.5 rounded-md transition-colors whitespace-nowrap ${
          lang === 'en'
            ? 'bg-[#D6B86C] text-[#081322] font-bold'
            : 'text-[#D6CFC2] hover:text-[#F7F3EA]'
        }`}
      >
        English
      </button>
      <span className="text-[#D6B86C]/40 px-0.5 select-none" aria-hidden="true">
        |
      </span>
      <button
        type="button"
        onClick={() => setLang('ar')}
        aria-pressed={lang === 'ar'}
        className={`px-2.5 sm:px-3 py-1.5 rounded-md transition-colors whitespace-nowrap ${
          lang === 'ar'
            ? 'bg-[#D6B86C] text-[#081322] font-bold'
            : 'text-[#D6CFC2] hover:text-[#F7F3EA]'
        }`}
      >
        العربية
      </button>
    </div>
  );
}

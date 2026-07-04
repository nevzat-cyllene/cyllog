import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import type { AppLanguage } from "../types";
import { LANG_HTML, translate, type MessageKey } from "./messages";

type I18nContextValue = {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: (key: MessageKey, params?: Record<string, string | number>) => string;
};

const I18nContext = createContext<I18nContextValue>({
  language: "tr",
  setLanguage: () => {},
  t: (key, params) => translate("tr", key, params),
});

export function I18nProvider({
  language,
  setLanguage,
  children,
}: {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  children: ReactNode;
}) {
  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      setLanguage,
      t: (key, params) => translate(language, key, params),
    }),
    [language, setLanguage]
  );

  useEffect(() => {
    document.documentElement.lang = LANG_HTML[language] ?? "tr";
  }, [language]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

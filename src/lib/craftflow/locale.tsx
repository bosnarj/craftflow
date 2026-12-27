import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Locale = "en" | "de";

type LocaleValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
};

const LocaleContext = createContext<LocaleValue>({
  locale: "de",
  setLocale: () => undefined,
});

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale] = useState<Locale>("de");

  useEffect(() => {
    window.localStorage.setItem("craftflow-locale", "de");
    document.documentElement.lang = "hr";
  }, []);

  return (
    <LocaleContext.Provider value={{ locale, setLocale: () => undefined }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  return useContext(LocaleContext);
}

export function useCopy<T>(dict: Record<Locale, T>): T {
  const { locale } = useLocale();
  return dict[locale];
}

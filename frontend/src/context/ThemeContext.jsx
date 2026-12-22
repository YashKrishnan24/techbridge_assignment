import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const ThemeContext = createContext(null);

const THEME_KEY = 'fintrack_theme';
const CURRENCY_KEY = 'fintrack_currency_v2';

// INR is the base database currency (rate = 1)
export const CURRENCIES = [
  { code: 'INR', symbol: '₹', label: 'INR (₹)', rate: 1, locale: 'en-IN' },
  { code: 'USD', symbol: '$', label: 'USD ($)', rate: 1 / 84, locale: 'en-US' },
  { code: 'EUR', symbol: '€', label: 'EUR (€)', rate: 1 / 91, locale: 'en-IE' },
  { code: 'GBP', symbol: '£', label: 'GBP (£)', rate: 1 / 106, locale: 'en-GB' },
];

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [currency, setCurrencyState] = useState(() => {
    const stored = localStorage.getItem(CURRENCY_KEY);
    return CURRENCIES.some((c) => c.code === stored) ? stored : 'INR';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const setCurrency = useCallback((code) => {
    setCurrencyState(code);
    localStorage.setItem(CURRENCY_KEY, code);
  }, []);

  const formatCurrency = useCallback(
    (amount, { compact = false, signed = false } = {}) => {
      const num = Number(amount) || 0;
      const currencyObj = CURRENCIES.find((c) => c.code === currency) || CURRENCIES[0];
      const converted = num * currencyObj.rate;
      const abs = Math.abs(converted);

      let formatted;
      if (compact && currencyObj.code === 'INR') {
        if (abs >= 10000000) {
          formatted = `₹${(abs / 10000000).toFixed(1)}Cr`;
        } else if (abs >= 100000) {
          formatted = `₹${(abs / 100000).toFixed(1)}L`;
        } else if (abs >= 1000) {
          formatted = `₹${(abs / 1000).toFixed(1)}K`;
        } else {
          formatted = `₹${abs.toFixed(0)}`;
        }
      } else {
        const formatter = new Intl.NumberFormat(currencyObj.locale, {
          style: 'currency',
          currency: currencyObj.code,
          notation: compact && abs >= 10000 ? 'compact' : 'standard',
          maximumFractionDigits: compact && abs >= 10000 ? 1 : abs % 1 === 0 ? 0 : 2,
          minimumFractionDigits: compact && abs >= 10000 ? 0 : abs % 1 === 0 ? 0 : 2,
        });
        formatted = formatter.format(abs);
      }

      if (converted < 0) return `-${formatted}`;
      if (signed && converted > 0) return `+${formatted}`;
      return formatted;
    },
    [currency]
  );

  const value = useMemo(
    () => ({
      theme,
      isDark: theme === 'dark',
      toggleTheme,
      currency,
      setCurrency,
      currencies: CURRENCIES,
      formatCurrency,
    }),
    [theme, toggleTheme, currency, setCurrency, formatCurrency]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}

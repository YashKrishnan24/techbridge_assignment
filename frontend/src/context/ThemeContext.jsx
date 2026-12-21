import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const ThemeContext = createContext(null);

const THEME_KEY = 'ledgerly_theme';
const CURRENCY_KEY = 'ledgerly_currency';

export const CURRENCIES = [
  { code: 'USD', symbol: '$', label: 'USD ($)', rate: 1 },
  { code: 'EUR', symbol: '€', label: 'EUR (€)', rate: 0.92 },
  { code: 'GBP', symbol: '£', label: 'GBP (£)', rate: 0.79 },
  { code: 'INR', symbol: '₹', label: 'INR (₹)', rate: 84 },
];

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [currency, setCurrencyState] = useState(() => {
    const stored = localStorage.getItem(CURRENCY_KEY);
    return CURRENCIES.some((c) => c.code === stored) ? stored : 'USD';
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
      const formatter = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currencyObj.code,
        notation: compact && abs >= 10000 ? 'compact' : 'standard',
        maximumFractionDigits: compact && abs >= 10000 ? 1 : 2,
        minimumFractionDigits: compact && abs >= 10000 ? 0 : 2,
      });
      const formatted = formatter.format(abs);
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


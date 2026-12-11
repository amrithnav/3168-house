import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest, clearAuth, getSavedUser, getToken, saveAuth } from '../lib/api';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('3168_lang') || 'en');
  const [user, setUser] = useState(() => getSavedUser());
  const [settings, setSettings] = useState({
    store_name: '3168 House',
    store_subtitle_km: 'លក់សម្ភារៈ គ្រឿងសម្អាងគ្រប់ប្រភេទ',
    store_subtitle_en: 'Professional Cosmetics, Makeup Stations & Beauty Equipment',
    telegram: '086 46 09 31',
    phone: '086 46 09 31',
    address: 'Phnom Penh, Cambodia',
    exchange_rate: '4100',
    tax_rate: '0',
    receipt_footer: 'Thank you for shopping at 3168 House! Telegram: 086 46 09 31',
  });

  const refreshSettings = useCallback(async () => {
    try {
      const data = await apiRequest('/api/settings');
      if (data.settings) setSettings((prev) => ({ ...prev, ...data.settings }));
    } catch {
      // keep defaults
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    apiRequest('/api/auth/me')
      .then((res) => {
        if (res.user) {
          setUser(res.user);
          saveAuth(token, res.user);
        }
      })
      .catch(() => {
        clearAuth();
        setUser(null);
      });
  }, []);

  const toggleLang = () => {
    setLang((prev) => {
      const next = prev === 'en' ? 'km' : 'en';
      localStorage.setItem('3168_lang', next);
      return next;
    });
  };

  const login = async (username, password) => {
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { username, password },
    });
    saveAuth(res.token, res.user);
    setUser(res.user);
    return res.user;
  };

  const logout = () => {
    clearAuth();
    setUser(null);
  };

  const t = (en, km) => (lang === 'km' && km ? km : en);

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        t,
        user,
        login,
        logout,
        settings,
        refreshSettings,
        exchangeRate: Number(settings.exchange_rate) || 4100,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchSettings, DEFAULT_SETTINGS } from '../services/settings';
import { fetchCategoryTree } from '../services/categories';
import { formatPrice as fmt } from '../utils/format';

const StoreContext = createContext(null);

/** Site settings + category tree, loaded once and shared. */
export function StoreProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    try {
      const [s, c] = await Promise.all([fetchSettings(), fetchCategoryTree()]);
      setSettings(s);
      setCategories(c);
      setError(null);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const formatPrice = useCallback(
    (amount) => fmt(amount, settings.currency || 'PKR', settings.locale || 'en-PK'),
    [settings.currency, settings.locale],
  );

  const activeCategories = useMemo(
    () => categories.filter((c) => c.is_active).map((c) => ({
      ...c, subcategories: (c.subcategories || []).filter((s) => s.is_active),
    })),
    [categories],
  );

  const value = useMemo(() => ({
    settings, categories, activeCategories, loading, error, reload, formatPrice,
  }), [settings, categories, activeCategories, loading, error, reload, formatPrice]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export const useStore = () => useContext(StoreContext);
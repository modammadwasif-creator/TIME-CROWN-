import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import * as api from '../services/wishlist';
import { friendlyError } from '../utils/errors';

const WishlistContext = createContext(null);
const LS_KEY = 'tc_wishlist_v1';

function readLocal() {
  try { const v = JSON.parse(localStorage.getItem(LS_KEY) || '[]'); return Array.isArray(v) ? v : []; }
  catch { return []; }
}
function writeLocal(ids) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(ids)); } catch { /* storage unavailable */ }
}

export function WishlistProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [ids, setIds] = useState([]);
  const userId = user?.id;

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    (async () => {
      try {
        if (userId) {
          const local = readLocal();
          for (const pid of local) await api.addToWishlist(userId, pid).catch(() => {});
          if (local.length) writeLocal([]);
          const remote = await api.fetchWishlist();
          if (!cancelled) setIds(remote);
        } else if (!cancelled) setIds(readLocal());
      } catch (e) {
        if (!cancelled) toast(friendlyError(e), { type: 'error' });
      }
    })();
    return () => { cancelled = true; };
  }, [userId, authLoading, toast]);

  const has = useCallback((pid) => ids.includes(pid), [ids]);

  const toggle = useCallback(async (product) => {
    const exists = ids.includes(product.id);
    const next = exists ? ids.filter((x) => x !== product.id) : [product.id, ...ids];
    setIds(next);
    if (!userId) writeLocal(next);
    try {
      if (userId) {
        if (exists) await api.removeFromWishlist(product.id);
        else await api.addToWishlist(userId, product.id);
      }
      toast(exists ? 'Removed from wishlist' : 'Saved to your wishlist', exists ? {} : { link: '/wishlist', linkLabel: 'View' });
    } catch (e) {
      setIds(ids);
      toast(friendlyError(e), { type: 'error' });
    }
  }, [ids, userId, toast]);

  const value = useMemo(() => ({ ids, has, toggle, count: ids.length }), [ids, has, toggle]);
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export const useWishlist = () => useContext(WishlistContext);
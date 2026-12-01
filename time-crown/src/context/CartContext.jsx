import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { useStore } from './StoreContext';
import { useToast } from './ToastContext';
import * as cartApi from '../services/cart';
import { getProductsByIds } from '../services/products';
import { activeVariants, availableStock, calculateTotals } from '../utils/pricing';
import { friendlyError } from '../utils/errors';

const CartContext = createContext(null);
const LS_KEY = 'tc_cart_v1';

const keyOf = (e) => `${e.product_id}:${e.variant_id || ''}`;

function readLocal() {
  try {
    const v = JSON.parse(localStorage.getItem(LS_KEY) || '[]');
    return Array.isArray(v) ? v.filter((e) => e.product_id && e.quantity > 0) : [];
  } catch { return []; }
}
function writeLocal(entries) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(entries)); } catch { /* storage unavailable */ }
}

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const { settings } = useStore();
  const { toast } = useToast();
  const [entries, setEntries] = useState([]);
  const [products, setProducts] = useState({});
  const [loading, setLoading] = useState(true);
  const userId = user?.id;
  const userRef = useRef(userId);
  userRef.current = userId;

  // Load cart: guests from localStorage; signed-in users from DB (merging any guest cart first)
  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        if (userId) {
          const local = readLocal();
          if (local.length) {
            const remote = await cartApi.fetchCart();
            for (const l of local) {
              const r = remote.find((x) => keyOf(x) === keyOf(l));
              await cartApi.upsertCartItem(userId, { ...l, quantity: Math.min((r?.quantity || 0) + l.quantity, 99) })
                .catch(() => {});
            }
            writeLocal([]);
          }
          const rows = await cartApi.fetchCart();
          if (!cancelled) setEntries(rows);
        } else if (!cancelled) {
          setEntries(readLocal());
        }
      } catch (e) {
        if (!cancelled) toast(friendlyError(e), { type: 'error' });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [userId, authLoading, toast]);

  // Keep product details fresh for every product in the cart
  const idsKey = [...new Set(entries.map((e) => e.product_id))].sort().join(',');
  useEffect(() => {
    if (!idsKey) { setProducts({}); return; }
    let cancelled = false;
    getProductsByIds(idsKey.split(','))
      .then((list) => { if (!cancelled) setProducts(Object.fromEntries(list.map((p) => [p.id, p]))); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [idsKey]);

  const persist = useCallback((next) => {
    setEntries(next);
    if (!userRef.current) writeLocal(next);
  }, []);

  const add = useCallback(async (product, variant, quantity = 1) => {
    const entry = { product_id: product.id, variant_id: variant?.id || null };
    const stock = availableStock(product, variant);
    const existing = entries.find((e) => keyOf(e) === keyOf(entry));
    const qty = Math.min((existing?.quantity || 0) + quantity, stock, 99);
    if (qty <= (existing?.quantity || 0)) {
      toast(stock <= 0 ? 'This item is out of stock.' : `Only ${stock} available.`, { type: 'error' });
      return false;
    }
    const next = existing
      ? entries.map((e) => (keyOf(e) === keyOf(entry) ? { ...e, quantity: qty } : e))
      : [...entries, { ...entry, quantity: qty }];
    setProducts((p) => ({ ...p, [product.id]: p[product.id] || product }));
    persist(next);
    if (userRef.current) {
      try { await cartApi.upsertCartItem(userRef.current, { ...entry, quantity: qty }); }
      catch (e) { toast(friendlyError(e), { type: 'error' }); }
    }
    toast(`${product.name} added to your bag`, { link: '/cart', linkLabel: 'View bag' });
    return true;
  }, [entries, persist, toast]);

  const updateQuantity = useCallback(async (entry, quantity) => {
    const q = Math.max(1, Math.min(quantity, 99));
    persist(entries.map((e) => (keyOf(e) === keyOf(entry) ? { ...e, quantity: q } : e)));
    if (userRef.current) {
      try { await cartApi.upsertCartItem(userRef.current, { ...entry, quantity: q }); }
      catch (e) { toast(friendlyError(e), { type: 'error' }); }
    }
  }, [entries, persist, toast]);

  const remove = useCallback(async (entry) => {
    persist(entries.filter((e) => keyOf(e) !== keyOf(entry)));
    if (userRef.current) {
      try { await cartApi.removeCartItem(entry); }
      catch (e) { toast(friendlyError(e), { type: 'error' }); }
    }
  }, [entries, persist, toast]);

  /** Called after a successful order (the DB cart is already cleared by place_order). */
  const clearAfterOrder = useCallback(() => {
    setEntries([]);
    writeLocal([]);
  }, []);

  const lines = useMemo(() => entries.map((e) => {
    const product = products[e.product_id];
    const variants = activeVariants(product);
    const variant = e.variant_id ? variants.find((v) => v.id === e.variant_id) : null;
    const stock = product ? availableStock(product, variant) : 0;
    const unavailable = product !== undefined && (
      !product || product.status !== 'published' || (e.variant_id && !variant) || (!e.variant_id && variants.length > 0) || stock <= 0
    );
    return { ...e, key: keyOf(e), product, variant, stock, unavailable, overStock: product && e.quantity > stock };
  }), [entries, products]);

  const totals = useMemo(() => calculateTotals(lines, settings), [lines, settings]);
  const count = entries.reduce((n, e) => n + e.quantity, 0);

  const value = useMemo(() => ({
    lines, totals, count, loading, add, updateQuantity, remove, clearAfterOrder,
  }), [lines, totals, count, loading, add, updateQuantity, remove, clearAfterOrder]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
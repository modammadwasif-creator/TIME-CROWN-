 import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from './Icon';
import { useDebounce } from '../hooks/useDebounce';
import { searchSuggestions } from '../services/products';
import { useStore } from '../context/StoreContext';

/** Search with live product suggestions. Submitting goes to /shop?q=… */
export default function SearchBox({ autoFocus = false, onDone }) {
  const navigate = useNavigate();
  const { formatPrice } = useStore();
  const [term, setTerm] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const debounced = useDebounce(term, 250);
  const inputRef = useRef(null);

  useEffect(() => { if (autoFocus) inputRef.current?.focus(); }, [autoFocus]);

  useEffect(() => {
    let cancelled = false;
    if (debounced.trim().length < 2) { setResults([]); return undefined; }
    setLoading(true);
    searchSuggestions(debounced)
      .then((r) => { if (!cancelled) setResults(r); })
      .catch(() => { if (!cancelled) setResults([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [debounced]);

  const submit = (e) => {
    e.preventDefault();
    const q = term.trim();
    if (!q) return;
    setOpen(false);
    navigate(`/shop?q=${encodeURIComponent(q)}`);
    onDone?.();
  };

  const showPanel = open && term.trim().length >= 2;

  return (
    <form className="search-box" role="search" onSubmit={submit}>
      <Icon name="search" size={18} />
      <input
        ref={inputRef}
        type="search"
        placeholder="Search watches, gadgets, suits…"
        value={term}
        onChange={(e) => { setTerm(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        aria-label="Search products"
        maxLength={80}
      />
      {term && (
        <button type="button" className="search-box__clear" aria-label="Clear search" onClick={() => { setTerm(''); inputRef.current?.focus(); }}>
          <Icon name="close" size={16} />
        </button>
      )}
      {showPanel && (
        <div className="search-box__panel">
          {loading && !results.length && <p className="search-box__msg">Searching…</p>}
          {!loading && !results.length && <p className="search-box__msg">No products match “{term.trim()}”.</p>}
          {results.map((p) => (
            <Link key={p.id} to={`/product/${p.slug}`} className="search-box__item" onClick={() => { setOpen(false); setTerm(''); onDone?.(); }}>
              <span className="search-box__thumb">
                {p.images?.[0] ? <img src={p.images[0].url} alt="" loading="lazy" /> : <Icon name="image" size={16} />}
              </span>
              <span className="search-box__name">{p.name}</span>
              <span className="search-box__price">{formatPrice(p.effective_price)}</span>
            </Link>
          ))}
          {results.length > 0 && (
            <button type="submit" className="search-box__all">See all results <Icon name="arrowRight" size={14} /></button>
          )}
        </div>
      )}
    </form>
  );
}
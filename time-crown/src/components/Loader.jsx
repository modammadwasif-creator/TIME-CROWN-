import { LogoMark } from './Logo';

export default function Loader({ full = false, label = 'Loading' }) {
  return (
    <div className={`loader ${full ? 'loader--full' : ''}`} role="status" aria-live="polite">
      <LogoMark size={full ? 54 : 34} className="loader__mark" />
      <span className="sr-only">{label}…</span>
    </div>
  );
}

export function Skeleton({ className = '', style }) {
  return <span className={`skeleton ${className}`} style={style} aria-hidden="true" />;
}

export function ProductGridSkeleton({ count = 4 }) {
  return (
    <div className="product-grid">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="product-card product-card--skeleton">
          <Skeleton className="skeleton--media" />
          <Skeleton style={{ width: '40%', height: 10, marginTop: 14 }} />
          <Skeleton style={{ width: '80%', height: 16, marginTop: 10 }} />
          <Skeleton style={{ width: '30%', height: 14, marginTop: 10 }} />
        </div>
      ))}
    </div>
  );
}
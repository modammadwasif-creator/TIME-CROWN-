import { Link } from 'react-router-dom';

/** The TIME CROWN mark: a crown resting on a watch dial (hands at 10:10 — the classic watchmaker's smile). */
export function LogoMark({ size = 36, className = '' }) {
  return (
    <svg className={`logo-mark ${className}`} width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
        <path d="M11 17l6 5 7-9 7 9 6-5-2 9H13z" />
        <circle cx="24" cy="33" r="10" />
        <path d="M24 33l-4.5-3.2M24 33l5-3.6" />
        <circle cx="24" cy="33" r=".9" fill="currentColor" />
      </g>
    </svg>
  );
}

export default function Logo({ to = '/', compact = false, className = '', onClick }) {
  return (
    <Link to={to} className={`logo ${compact ? 'logo--compact' : ''} ${className}`} aria-label="TIME CROWN — home" onClick={onClick}>
      <LogoMark />
      <span className="logo-text">
        <span className="logo-word">TIME CROWN</span>
        {!compact && <span className="logo-sub">Luxury · Lifestyle</span>}
      </span>
    </Link>
  );
}
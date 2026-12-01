import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../Icon';
import { LogoMark } from '../Logo';
import { useStore } from '../../context/StoreContext';

function prefersLightweight() {
  if (typeof window === 'undefined') return false;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const saveData = navigator.connection?.saveData;
  const slow = /(^|-)2g$/.test(navigator.connection?.effectiveType || '');
  return Boolean(reduced || saveData || slow);
}

/**
 * Cinematic hero. The video, poster and optional soundtrack are managed by the
 * admin (Settings → Hero media, stored in Supabase Storage).
 * - Video always starts muted (browsers forbid unmuted autoplay; we never force audio).
 * - Sound only plays after the visitor presses the sound button.
 * - Reduced-motion / data-saver / 2G visitors get the poster instead of the video.
 */
export default function Hero() {
  const { settings } = useStore();
  const videoRef = useRef(null);
  const audioRef = useRef(null);
  const [soundOn, setSoundOn] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [lightweight] = useState(prefersLightweight);

  const videoUrl = settings.hero_video_url;
  const posterUrl = settings.hero_poster_url;
  const audioUrl = settings.hero_audio_url;
  const showVideo = Boolean(videoUrl) && !lightweight;
  // Sound control is offered when there is a separate soundtrack, or the video itself carries audio.
  const canSound = Boolean(audioUrl) || showVideo;

  // Pause the video when the hero scrolls out of view (saves battery/CPU).
  useEffect(() => {
    const v = videoRef.current;
    if (!v || typeof IntersectionObserver === 'undefined') return undefined;
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) v.play().catch(() => {});
      else v.pause();
    }, { threshold: 0.1 });
    obs.observe(v);
    return () => obs.disconnect();
  }, [showVideo]);

  const toggleSound = async () => {
    const next = !soundOn;
    try {
      if (audioUrl && audioRef.current) {
        if (next) { audioRef.current.volume = 0.5; await audioRef.current.play(); } else audioRef.current.pause();
      } else if (videoRef.current) {
        videoRef.current.muted = !next;
        if (next) await videoRef.current.play();
      }
      setSoundOn(next);
    } catch {
      setSoundOn(false);
    }
  };

  const words = (settings.tagline || 'Where every second wears a crown.').split(' ');

  return (
    <section className="hero" aria-label="Welcome to TIME CROWN">
      <div className="hero__media" aria-hidden="true">
        {posterUrl && <img className="hero__poster" src={posterUrl} alt="" fetchpriority="high" decoding="async" />}
        {showVideo && (
          <video
            ref={videoRef}
            className={`hero__video ${videoReady ? 'is-ready' : ''}`}
            src={videoUrl}
            poster={posterUrl || undefined}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            onCanPlay={() => setVideoReady(true)}
          />
        )}
        {!showVideo && !posterUrl && (
          // Built-in cinematic backdrop used until the admin uploads hero media.
          <div className="hero__fallback">
            <svg viewBox="0 0 600 600" className="hero__dial">
              <circle cx="300" cy="300" r="270" />
              <circle cx="300" cy="300" r="230" className="thin" />
              {Array.from({ length: 60 }, (_, i) => (
                <line key={i} x1="300" y1={i % 5 === 0 ? 42 : 52} x2="300" y2="62" transform={`rotate(${i * 6} 300 300)`} className={i % 5 === 0 ? 'major' : ''} />
              ))}
              <line x1="300" y1="300" x2="300" y2="140" className="hand hand--hour" />
              <line x1="300" y1="300" x2="300" y2="90" className="hand hand--minute" />
              <line x1="300" y1="330" x2="300" y2="70" className="hand hand--second" />
              <circle cx="300" cy="300" r="6" className="pin" />
            </svg>
          </div>
        )}
        <div className="hero__veil" />
        <div className="hero__grain" />
      </div>
      {audioUrl && <audio ref={audioRef} src={audioUrl} loop preload="none" />}

      <div className="container hero__content">
        <LogoMark size={52} className="hero__mark" />
        <h1 className="hero__title">
          <span className="hero__brand">TIME CROWN</span>
          <span className="hero__tagline">
            {words.map((w, i) => <span key={i} style={{ '--d': `${600 + i * 90}ms` }}>{w}&nbsp;</span>)}
          </span>
        </h1>
        <p className="hero__lede">Luxury timepieces, refined technology and couture for every generation.</p>
        <div className="hero__cta">
          <a href="#collections" className="btn btn--gold btn--lg">Explore Collection</a>
          <Link to="/shop" className="btn btn--outline-light btn--lg">Shop Now</Link>
        </div>
      </div>

      {canSound && (
        <button type="button" className="hero__sound" onClick={toggleSound} aria-pressed={soundOn}
          aria-label={soundOn ? 'Mute background sound' : 'Play background sound'}>
          <Icon name={soundOn ? 'volume' : 'volumeOff'} size={18} />
          <span>{soundOn ? 'Sound on' : 'Sound off'}</span>
        </button>
      )}
      <a href="#collections" className="hero__scroll" aria-label="Scroll to collections"><span /></a>
    </section>
  );
}
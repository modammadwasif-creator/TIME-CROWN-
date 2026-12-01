import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { Modal } from './ui';

/** Product gallery: thumbnails, hover lens zoom (desktop), swipe (mobile), fullscreen lightbox. */
export default function ImageGallery({ images = [], name }) {
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState({ on: false, x: 50, y: 50 });
  const [lightbox, setLightbox] = useState(false);
  const touch = useRef(null);
  const count = images.length;

  useEffect(() => { setActive(0); }, [images]);

  const go = useCallback((dir) => setActive((i) => (i + dir + count) % count), [count]);

  if (!count) {
    return (
      <div className="gallery">
        <div className="gallery__main gallery__main--empty"><Icon name="image" size={48} /><span>No images yet</span></div>
      </div>
    );
  }

  const img = images[Math.min(active, count - 1)];

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setZoom({ on: true, x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  };

  return (
    <div className="gallery">
      {count > 1 && (
        <div className="gallery__thumbs" role="tablist" aria-label="Product images">
          {images.map((im, i) => (
            <button key={im.id || im.url} type="button" role="tab" aria-selected={i === active}
              className={i === active ? 'is-active' : ''} onClick={() => setActive(i)} aria-label={`Image ${i + 1}`}>
              <img src={im.url} alt="" loading="lazy" decoding="async" />
            </button>
          ))}
        </div>
      )}
      <div
        className={`gallery__main ${zoom.on ? 'is-zooming' : ''}`}
        onMouseMove={onMove}
        onMouseLeave={() => setZoom((z) => ({ ...z, on: false }))}
        onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touch.current == null || count < 2) return;
          const dx = e.changedTouches[0].clientX - touch.current;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          touch.current = null;
        }}
      >
        <img src={img.url} alt={img.alt_text || name} decoding="async" fetchpriority="high" />
        <span
          className="gallery__lens"
          style={{ backgroundImage: `url("${img.url}")`, backgroundPosition: `${zoom.x}% ${zoom.y}%` }}
          aria-hidden="true"
        />
        <button type="button" className="gallery__expand icon-btn" aria-label="View fullscreen" onClick={() => setLightbox(true)}>
          <Icon name="zoom" size={18} />
        </button>
        {count > 1 && (
          <>
            <button type="button" className="gallery__nav gallery__nav--prev" aria-label="Previous image" onClick={() => go(-1)}><Icon name="chevronLeft" /></button>
            <button type="button" className="gallery__nav gallery__nav--next" aria-label="Next image" onClick={() => go(1)}><Icon name="chevronRight" /></button>
            <span className="gallery__count">{active + 1} / {count}</span>
          </>
        )}
      </div>

      <Modal open={lightbox} title={name} onClose={() => setLightbox(false)} wide>
        <div className="lightbox">
          <img src={img.url} alt={img.alt_text || name} />
          {count > 1 && (
            <div className="lightbox__nav">
              <button type="button" className="btn btn--ghost" onClick={() => go(-1)}><Icon name="chevronLeft" /> Prev</button>
              <span>{active + 1} / {count}</span>
              <button type="button" className="btn btn--ghost" onClick={() => go(1)}>Next <Icon name="chevronRight" /></button>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
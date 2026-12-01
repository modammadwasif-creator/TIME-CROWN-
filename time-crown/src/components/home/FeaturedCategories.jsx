import { Link } from 'react-router-dom';
import { Reveal, SectionHeading } from '../ui';
import { LogoMark } from '../Logo';
import { useStore } from '../../context/StoreContext';

export default function FeaturedCategories() {
  const { activeCategories, loading } = useStore();
  if (!loading && !activeCategories.length) return null;

  return (
    <section className="section" id="collections">
      <div className="container">
        <SectionHeading eyebrow="The Houses" title="Featured Categories" subtitle="Five worlds, one standard of excellence." />
        <div className="cat-grid">
          {activeCategories.map((c, i) => (
            <Reveal key={c.id} delay={i * 90} className={`cat-card ${i === 0 ? 'cat-card--hero' : ''}`}>
              <Link to={`/category/${c.slug}`}>
                {c.image_url ? (
                  <img src={c.image_url} alt="" loading="lazy" decoding="async" />
                ) : (
                  <span className="cat-card__art" aria-hidden="true"><LogoMark size={64} /></span>
                )}
                <span className="cat-card__shade" />
                <span className="cat-card__text">
                  <span className="cat-card__count">{c.subcategories.length} collections</span>
                  <span className="cat-card__name">{c.name}</span>
                  {c.description && <span className="cat-card__desc">{c.description}</span>}
                  <span className="cat-card__cta">Discover</span>
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
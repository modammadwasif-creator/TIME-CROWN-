import { Link } from 'react-router-dom';
import { Reveal, SectionHeading } from '../ui';
import ProductRail from './ProductRail';
import { useAsync } from '../../hooks/useAsync';
import { listActiveBanners } from '../../services/misc';

function BannerLink({ banner, children, className }) {
  const href = banner.link_url || '/shop?sale=1';
  return /^https?:\/\//i.test(href)
    ? <a className={className} href={href} target="_blank" rel="noopener noreferrer">{children}</a>
    : <Link className={className} to={href}>{children}</Link>;
}

/** Admin-managed offer banners + live list of discounted products. */
export default function SpecialOffers() {
  const { data: banners } = useAsync(() => listActiveBanners('offer'), []);

  return (
    <>
      {banners?.length > 0 && (
        <section className="section section--tight">
          <div className="container">
            <SectionHeading eyebrow="Private Offers" title="Special Offers" />
            <div className={`offer-grid offer-grid--${Math.min(banners.length, 3)}`}>
              {banners.slice(0, 3).map((b, i) => (
                <Reveal key={b.id} delay={i * 120} className="offer-card">
                  <BannerLink banner={b} className="offer-card__link">
                    {b.image_url && <img src={b.image_url} alt="" loading="lazy" decoding="async" />}
                    <span className="offer-card__shade" />
                    <span className="offer-card__text">
                      <span className="offer-card__title">{b.title}</span>
                      {b.subtitle && <span className="offer-card__sub">{b.subtitle}</span>}
                      <span className="btn btn--gold btn--sm">{b.cta_label || 'Shop the offer'}</span>
                    </span>
                  </BannerLink>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}
      <ProductRail
        eyebrow={banners?.length ? 'On Offer' : 'Private Offers'}
        title={banners?.length ? 'Reduced for a limited time' : 'Special Offers'}
        query={{ onSale: true, sort: 'discount' }}
        viewAllTo="/shop?sale=1&sort=discount"
        limit={4}
      />
    </>
  );
}
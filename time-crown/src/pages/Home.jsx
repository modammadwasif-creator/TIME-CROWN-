import { useMemo } from 'react';
import Hero from '../components/home/Hero';
import FeaturedCategories from '../components/home/FeaturedCategories';
import ProductRail from '../components/home/ProductRail';
import SpecialOffers from '../components/home/SpecialOffers';
import ReviewsSection from '../components/home/ReviewsSection';
import NewsletterForm from '../components/NewsletterForm';
import Icon from '../components/Icon';
import { Reveal } from '../components/ui';
import { useStore } from '../context/StoreContext';
import { useSeo } from '../hooks/useSeo';

const PROMISES = [
  ['shield', 'Authenticity guaranteed', 'Every piece inspected before dispatch'],
  ['truck', 'Nationwide delivery', 'Tracked, insured and carefully packed'],
  ['refresh', 'Easy exchanges', 'Hassle-free within 7 days'],
  ['phone', 'Personal concierge', 'Real people, ready to help'],
];

export default function Home() {
  const { activeCategories, loading } = useStore();
  useSeo({
    description: 'TIME CROWN — premium lifestyle & luxury shopping: watches, smart gadgets, and refined suits for ladies, gents and babies.',
  });

  const bySlug = useMemo(() => Object.fromEntries(activeCategories.map((c) => [c.slug, c])), [activeCategories]);
  const watches = bySlug.watches;
  const gadgets = bySlug.gadgets;
  const clothingIds = useMemo(
    () => activeCategories.filter((c) => /suit|dress|cloth|wear/i.test(c.slug)).map((c) => c.id),
    [activeCategories],
  );

  return (
    <>
      <Hero />

      <section className="promises" aria-label="Our promises">
        <div className="container promises__grid">
          {PROMISES.map(([icon, title, text], i) => (
            <Reveal key={title} delay={i * 80} className="promise">
              <Icon name={icon} size={22} />
              <div><strong>{title}</strong><span>{text}</span></div>
            </Reveal>
          ))}
        </div>
      </section>

      <FeaturedCategories />

      <ProductRail eyebrow="Just Arrived" title="New Arrivals" query={{ sort: 'newest' }} viewAllTo="/shop?sort=newest" hideWhenEmpty={false} />
      <ProductRail eyebrow="Most Wanted" title="Trending Now" query={{ trending: true }} viewAllTo="/shop?trending=1" dark />
      <ProductRail eyebrow="Client Favourites" title="Best Sellers" query={{ sort: 'best_selling' }} viewAllTo="/shop?sort=best_selling" />

      <ProductRail
        eyebrow="Haute Horlogerie" title="Premium Watches Collection"
        subtitle="Precision movements and timeless design, from everyday elegance to statement pieces."
        query={{ categoryId: watches?.id }} viewAllTo={watches ? `/category/${watches.slug}` : '/shop'}
        enabled={!loading && Boolean(watches)} dark
      />
      <ProductRail
        eyebrow="Smart Living" title="Gadgets Collection"
        query={{ categoryId: gadgets?.id }} viewAllTo={gadgets ? `/category/${gadgets.slug}` : '/shop'}
        enabled={!loading && Boolean(gadgets)}
      />
      <ProductRail
        eyebrow="Atelier" title="Clothing Collection"
        subtitle="Tailored suits and graceful dresses for ladies, gentlemen and little ones."
        query={{ categoryIds: clothingIds }} viewAllTo="/shop"
        enabled={!loading && clothingIds.length > 0}
      />

      <SpecialOffers />
      <ReviewsSection />

      <section className="section newsletter-band">
        <div className="container newsletter-band__inner">
          <Reveal>
            <span className="eyebrow">The Crown Letter</span>
            <h2>Be first to the finest</h2>
            <p>Subscribe for new arrivals, private offers and invitations to exclusive releases.</p>
            <NewsletterForm />
          </Reveal>
        </div>
      </section>
    </>
  );
}
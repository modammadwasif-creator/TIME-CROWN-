import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Modal, Reveal, SectionHeading, Stars } from '../ui';
import ReviewForm from '../ReviewForm';
import { useAsync } from '../../hooks/useAsync';
import { listApprovedReviews } from '../../services/reviews';
import { formatDate } from '../../utils/format';

export default function ReviewsSection() {
  const { data: reviews, loading } = useAsync(() => listApprovedReviews({ limit: 6 }), []);
  const [open, setOpen] = useState(false);

  return (
    <section className="section section--ivory">
      <div className="container">
        <SectionHeading
          eyebrow="In Their Words"
          title="Customer Reviews"
          subtitle={reviews?.length ? 'Every review is from a real TIME CROWN client and approved by our team.' : 'Be the first to share your TIME CROWN experience.'}
        />
        {!loading && reviews?.length > 0 && (
          <div className="review-grid">
            {reviews.map((r, i) => (
              <Reveal key={r.id} delay={i * 80} as="figure" className="review-card">
                <Stars value={r.rating} />
                <blockquote>“{r.comment}”</blockquote>
                <figcaption>
                  <strong>{r.name}</strong>
                  <span>
                    {r.product ? <Link to={`/product/${r.product.slug}`}>{r.product.name}</Link> : 'Verified client'}
                    {' · '}{formatDate(r.created_at)}
                  </span>
                </figcaption>
              </Reveal>
            ))}
          </div>
        )}
        <div className="center mt-lg">
          <button type="button" className="btn btn--outline" onClick={() => setOpen(true)}>Write a review</button>
        </div>
      </div>
      <Modal open={open} title="Share your experience" onClose={() => setOpen(false)}>
        <ReviewForm />
      </Modal>
    </section>
  );
}
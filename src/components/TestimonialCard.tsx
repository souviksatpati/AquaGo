import type { Testimonial } from '../types';

interface TestimonialCardProps {
  testimonial: Testimonial;
}

export default function TestimonialCard({ testimonial }: TestimonialCardProps) {
  return (
    <div className="testi-card glass">
      <div className="stars">{'⭐'.repeat(testimonial.rating)}</div>
      <p>{testimonial.quote}</p>
      <div className="testi-author">
        <div className="avatar">{testimonial.initials}</div>
        <div>
          <strong>{testimonial.name}</strong>
          <span>{testimonial.location}</span>
        </div>
      </div>
    </div>
  );
}

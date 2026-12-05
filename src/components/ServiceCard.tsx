import type { ServiceItem } from '../types';

interface ServiceCardProps {
  service: ServiceItem;
  delay?: string;
}

export default function ServiceCard({ service, delay }: ServiceCardProps) {
  return (
    <div
      className="service-card glass animate-up"
      style={delay ? { '--d': delay } as React.CSSProperties : undefined}
    >
      <div className="svc-icon">{service.icon}</div>
      <h3>{service.title}</h3>
      <p>{service.description}</p>
    </div>
  );
}

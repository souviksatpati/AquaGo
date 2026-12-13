import React from 'react';
import { Droplets } from 'lucide-react';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="ago-empty">
      <div className="ago-empty__icon">{icon || <Droplets size={24} />}</div>
      <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>{title}</h3>
      {description && (
        <p style={{ margin: 0, maxWidth: 380, fontSize: '0.92rem' }}>{description}</p>
      )}
      {action && <div style={{ marginTop: '0.5rem' }}>{action}</div>}
    </div>
  );
}

export default EmptyState;

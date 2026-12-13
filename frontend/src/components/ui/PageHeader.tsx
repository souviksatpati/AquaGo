import React from 'react';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
}

export function PageHeader({ title, subtitle, actions, badge }: PageHeaderProps) {
  return (
    <div className="ago-page-header">
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <h1 className="ago-page-header__title">{title}</h1>
          {badge}
        </div>
        {subtitle && <p className="ago-page-header__sub">{subtitle}</p>}
      </div>
      {actions && <div className="ago-page-header__actions">{actions}</div>}
    </div>
  );
}

export default PageHeader;

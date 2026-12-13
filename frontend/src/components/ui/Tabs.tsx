import { Button } from './Button';

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  count?: number;
}

export interface TabsProps<T extends string = string> {
  items: TabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  className?: string;
}

export function Tabs<T extends string = string>({
  items,
  activeId,
  onChange,
  className = '',
}: TabsProps<T>) {
  return (
    <div className={`ago-tabs ${className}`.trim()} role="tablist">
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <Button
            key={item.id}
            role="tab"
            aria-selected={active}
            variant={active ? 'primary' : 'ghost'}
            size="sm"
            className={`ago-tab ${active ? 'ago-tab--active' : ''}`}
            onClick={() => onChange(item.id)}
          >
            {item.label}
            {typeof item.count === 'number' ? ` (${item.count})` : ''}
          </Button>
        );
      })}
    </div>
  );
}

export default Tabs;

import type { Product } from '../types';

interface SizeSelectorProps {
  products: Product[];
  selectedSize: number;
  onSelect: (product: Product) => void;
}

export default function SizeSelector({ products, selectedSize, onSelect }: SizeSelectorProps) {
  return (
    <div className="size-options">
      {products.map((p) => (
        <div
          key={p.size}
          className={`size-card ${selectedSize === p.size ? 'active' : ''}`}
          onClick={() => onSelect(p)}
        >
          <span className="size-emoji">{p.emoji}</span>
          <strong>{p.label}</strong>
          <span>₹{p.price} / jar</span>
        </div>
      ))}
    </div>
  );
}

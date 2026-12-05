interface QuantityControlProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}

export default function QuantityControl({ value, min = 1, max = 20, onChange }: QuantityControlProps) {
  const handleChange = (delta: number) => {
    const newVal = Math.max(min, Math.min(max, value + delta));
    onChange(newVal);
  };

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseInt(e.target.value, 10);
    if (!isNaN(val)) {
      onChange(Math.max(min, Math.min(max, val)));
    }
  };

  return (
    <div className="qty-control">
      <button className="qty-btn" onClick={() => handleChange(-1)}>−</button>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        onChange={handleInput}
      />
      <button className="qty-btn" onClick={() => handleChange(1)}>+</button>
    </div>
  );
}

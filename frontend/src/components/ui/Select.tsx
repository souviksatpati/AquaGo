import React, { useId } from 'react';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  containerClassName?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, containerClassName = '', className = '', id, children, ...rest }, ref) => {
    const generatedId = useId();
    const selectId = id || generatedId;

    return (
      <div className={`ago-field ${containerClassName}`.trim()}>
        {label && (
          <label htmlFor={selectId} className="ago-field__label">
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          className={className}
          aria-invalid={Boolean(error) || undefined}
          {...rest}
        >
          {children}
        </select>
        {error && <span className="ago-field__error">{error}</span>}
      </div>
    );
  }
);

Select.displayName = 'Select';
export default Select;

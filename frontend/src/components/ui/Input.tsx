import React, { useId } from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
  containerClassName?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      leftIcon,
      rightElement,
      containerClassName = '',
      className = '',
      id,
      ...rest
    },
    ref
  ) => {
    const generatedId = useId();
    const inputId = id || generatedId;

    return (
      <div className={`ago-field ${containerClassName}`.trim()}>
        {label && (
          <label htmlFor={inputId} className="ago-field__label">
            {label}
          </label>
        )}
        <div className="ago-input-wrap">
          {leftIcon && <span className="ago-input-wrap__icon">{leftIcon}</span>}
          <input
            ref={ref}
            id={inputId}
            className={[
              leftIcon ? 'ago-input--has-icon' : '',
              rightElement ? 'ago-input--has-right' : '',
              className,
            ]
              .filter(Boolean)
              .join(' ')}
            aria-invalid={Boolean(error) || undefined}
            {...rest}
          />
          {rightElement && <span className="ago-input-wrap__right">{rightElement}</span>}
        </div>
        {error && <span className="ago-field__error">{error}</span>}
      </div>
    );
  }
);

Input.displayName = 'Input';
export default Input;

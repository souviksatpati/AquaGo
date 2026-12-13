import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'icon';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  responsiveIconOnly?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'md',
      loading = false,
      fullWidth = false,
      leftIcon,
      rightIcon,
      responsiveIconOnly = false,
      disabled,
      className = '',
      type = 'button',
      children,
      ...rest
    },
    ref
  ) => {
    const classes = [
      'ago-btn',
      `ago-btn--${variant}`,
      `ago-btn--${size}`,
      fullWidth ? 'ago-btn--full' : '',
      responsiveIconOnly ? 'ago-btn--responsive-icon' : '',
      loading ? 'ago-btn--loading' : '',
      className,
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={classes}
        {...rest}
      >
        {loading ? (
          <Loader2 size={17} className="ago-spin" aria-hidden="true" />
        ) : (
          leftIcon && <span className="ago-btn__icon">{leftIcon}</span>
        )}
        {children !== undefined && children !== null && (
          <span className="ago-btn__label">{children}</span>
        )}
        {!loading && rightIcon && <span className="ago-btn__icon">{rightIcon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';
export default Button;

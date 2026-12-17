import { forwardRef } from 'react';
import './Button.css';

/**
 * Reusable Button component implementing DESIGN.md variants, sizes, and loading states.
 */
const Button = forwardRef(function Button(
  {
    children,
    variant = 'primary',
    size = 'md',
    type = 'button',
    loading = false,
    disabled = false,
    fullWidth = false,
    icon = null,
    className = '',
    ...props
  },
  ref
) {
  const classes = [
    'bms-btn',
    `bms-btn--${variant}`,
    `bms-btn--${size}`,
    fullWidth ? 'bms-btn--full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      ref={ref}
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {icon ? (
        <span className="bms-btn__icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
      {loading ? <span className="bms-btn__spinner" aria-hidden="true" /> : null}
    </button>
  );
});

export default Button;

import { forwardRef, useId } from 'react';
import { AlertCircle } from 'lucide-react';
import './Input.css';

/**
 * Accessible form Input with label, optional prefix/suffix affixes, and inline error state.
 */
const Input = forwardRef(function Input(
  {
    label,
    id,
    required = false,
    error = '',
    hint = '',
    prefix = null,
    suffix = null,
    numeric = false,
    disabled = false,
    className = '',
    inputClassName = '',
    ...props
  },
  ref
) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const errorId = error ? `${inputId}-error` : undefined;
  const hintId = hint && !error ? `${inputId}-hint` : undefined;

  return (
    <div className={['bms-field', className].filter(Boolean).join(' ')}>
      {label ? (
        <label htmlFor={inputId} className="bms-field__label">
          {label}
          {required ? (
            <span className="bms-field__req" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}
      <div
        className={[
          'bms-input-wrap',
          error ? 'bms-input-wrap--error' : '',
          disabled ? 'bms-input-wrap--disabled' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {prefix ? <span className="bms-input-wrap__affix">{prefix}</span> : null}
        <input
          ref={ref}
          id={inputId}
          disabled={disabled}
          required={required}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={errorId || hintId}
          className={[
            'bms-input-wrap__input',
            prefix ? 'bms-input-wrap__input--with-prefix' : '',
            suffix ? 'bms-input-wrap__input--with-suffix' : '',
            numeric ? 'tabular-nums' : '',
            inputClassName,
          ]
            .filter(Boolean)
            .join(' ')}
          {...props}
        />
        {suffix ? <span className="bms-input-wrap__affix">{suffix}</span> : null}
      </div>
      {error ? (
        <p id={errorId} className="bms-field__error" role="alert">
          <AlertCircle size={13} aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={hintId} className="bms-field__hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

export default Input;

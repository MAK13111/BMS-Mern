import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import './Select.css';

/**
 * Searchable Select / Combobox supporting keyboard navigation and optional quick-add footer.
 */
function Select({
  label,
  id,
  options = [],
  value = '',
  onChange,
  placeholder = 'Select an option...',
  searchable = false,
  required = false,
  disabled = false,
  error = '',
  footerAction = null,
  className = '',
}) {
  const generatedId = useId();
  const controlId = id || generatedId;
  const listboxId = `${controlId}-listbox`;
  const containerRef = useRef(null);
  const searchRef = useRef(null);

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return options;
    return options.filter((opt) => opt.label.toLowerCase().includes(trimmed));
  }, [options, query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && searchable) {
      searchRef.current?.focus();
    }
  }, [isOpen, searchable]);

  const handleSelect = (option) => {
    onChange?.(option.value, option);
    setIsOpen(false);
    setQuery('');
  };

  const handleKeyDown = (event) => {
    if (disabled) return;
    if (!isOpen && (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex(0);
      return;
    }

    if (!isOpen) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      setIsOpen(false);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (filteredOptions.length ? (prev + 1) % filteredOptions.length : 0));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) =>
        filteredOptions.length ? (prev - 1 + filteredOptions.length) % filteredOptions.length : 0
      );
    } else if (event.key === 'Enter' && filteredOptions[activeIndex]) {
      event.preventDefault();
      handleSelect(filteredOptions[activeIndex]);
    }
  };

  return (
    <div
      ref={containerRef}
      className={['bms-select', className].filter(Boolean).join(' ')}
      onKeyDown={handleKeyDown}
    >
      {label ? (
        <label htmlFor={controlId} className="bms-field__label">
          {label}
          {required ? (
            <span className="bms-field__req" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}
      <button
        id={controlId}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listboxId : undefined}
        className={['bms-select__trigger', error ? 'bms-select__trigger--error' : '']
          .filter(Boolean)
          .join(' ')}
        onClick={() => {
          setIsOpen((prev) => !prev);
          setActiveIndex(0);
        }}
      >
        <span className={selectedOption ? '' : 'bms-select__placeholder'}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown size={16} className="bms-select__chevron" aria-hidden="true" />
      </button>

      {isOpen ? (
        <div className="bms-select__menu">
          {searchable ? (
            <div className="bms-select__search">
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                placeholder="Search..."
                aria-label={`Search ${label || 'options'}`}
                className="bms-select__search-input"
              />
            </div>
          ) : null}
          <ul id={listboxId} role="listbox" className="bms-select__list">
            {filteredOptions.length === 0 ? (
              <li className="bms-select__empty">No matching options</li>
            ) : (
              filteredOptions.map((option, idx) => {
                const isSelected = option.value === value;
                const isActive = idx === activeIndex;
                return (
                  <li
                    key={option.value}
                    role="option"
                    aria-selected={isSelected}
                    className={[
                      'bms-select__option',
                      isActive ? 'bms-select__option--active' : '',
                      isSelected ? 'bms-select__option--selected' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelect(option)}
                  >
                    <span>{option.label}</span>
                    {isSelected ? <Check size={14} aria-hidden="true" /> : null}
                  </li>
                );
              })
            )}
          </ul>
          {footerAction ? <div className="bms-select__footer">{footerAction}</div> : null}
        </div>
      ) : null}

      {error ? (
        <p className="bms-field__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export default Select;

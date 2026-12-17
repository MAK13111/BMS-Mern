import { useEffect, useRef, useState } from 'react';
import { Calendar } from 'lucide-react';
import Button from '../Button/index.jsx';
import './DateRangePicker.css';

const PRESETS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'this_week', label: 'This Week' },
  { id: 'last_week', label: 'Last Week' },
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'all_time', label: 'All Time' },
  { id: 'custom', label: 'Custom' },
];

/**
 * DateRangePicker with DESIGN.md preset list and custom From/To date inputs.
 */
function DateRangePicker({
  value = { preset: 'today', startDate: '', endDate: '' },
  onChange,
  presets = PRESETS,
  className = '',
}) {
  const containerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [draftStart, setDraftStart] = useState(value.startDate || '');
  const [draftEnd, setDraftEnd] = useState(value.endDate || '');

  useEffect(() => {
    setDraftStart(value.startDate || '');
    setDraftEnd(value.endDate || '');
  }, [value.startDate, value.endDate]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const activePreset = presets.find((p) => p.id === value.preset);
  const displayLabel =
    value.preset === 'custom' && value.startDate && value.endDate
      ? `${value.startDate} – ${value.endDate}`
      : activePreset?.label || 'Select period';

  const selectPreset = (presetId) => {
    if (presetId === 'custom') {
      onChange?.({ preset: 'custom', startDate: draftStart, endDate: draftEnd });
      return;
    }
    onChange?.({ preset: presetId, startDate: '', endDate: '' });
    setOpen(false);
  };

  const applyCustom = () => {
    onChange?.({ preset: 'custom', startDate: draftStart, endDate: draftEnd });
    setOpen(false);
  };

  return (
    <div ref={containerRef} className={['bms-drp', className].filter(Boolean).join(' ')}>
      <button
        type="button"
        className="bms-drp__trigger"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <Calendar size={15} aria-hidden="true" />
        <span className="tabular-nums">{displayLabel}</span>
      </button>

      {open ? (
        <div className="bms-drp__popover" role="dialog" aria-label="Select date range">
          <div className="bms-drp__presets">
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={[
                  'bms-drp__preset',
                  value.preset === preset.id ? 'bms-drp__preset--active' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => selectPreset(preset.id)}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="bms-drp__custom">
            <label className="bms-drp__date-label">
              <span>From</span>
              <input
                type="date"
                className="bms-drp__date-input"
                value={draftStart}
                onChange={(e) => setDraftStart(e.target.value)}
              />
            </label>
            <label className="bms-drp__date-label">
              <span>To</span>
              <input
                type="date"
                className="bms-drp__date-input"
                value={draftEnd}
                onChange={(e) => setDraftEnd(e.target.value)}
              />
            </label>
            <div className="bms-drp__actions">
              <Button size="sm" variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button size="sm" variant="primary" onClick={applyCustom}>
                Apply
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default DateRangePicker;

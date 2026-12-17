import './Skeleton.css';

/**
 * Loading placeholder bars using DESIGN.md skeleton tokens.
 */
function Skeleton({ width = '100%', height = '16px', count = 1, borderRadius, className = '' }) {
  if (count <= 1) {
    return (
      <span
        className={['bms-skeleton', className].filter(Boolean).join(' ')}
        style={{ width, height, borderRadius }}
        aria-hidden="true"
      />
    );
  }

  return (
    <div className="bms-skeleton-group" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <span
          key={index}
          className={['bms-skeleton', className].filter(Boolean).join(' ')}
          style={{ width, height, borderRadius }}
        />
      ))}
    </div>
  );
}

export default Skeleton;

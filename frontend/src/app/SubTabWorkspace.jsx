import './SubTabWorkspace.css';

/**
 * Underline sub-tab bar matching DESIGN.md Section 4.3 & 5.2.
 */
function SubTabWorkspace({ tabs = [], activePath = '', onNavigate, children }) {
  return (
    <div className="bms-subnav">
      <nav className="bms-subnav__bar" aria-label="Module sub-tabs" role="tablist">
        {tabs.map((tab, idx) => {
          const isActive = activePath === tab.path;
          return (
            <span key={tab.path} className="bms-subnav__item-wrap">
              {idx > 0 ? <span className="bms-subnav__divider" aria-hidden="true" /> : null}
              <button
                type="button"
                role="tab"
                aria-selected={isActive}
                className={['bms-subnav__tab', isActive ? 'bms-subnav__tab--active' : '']
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => onNavigate(tab.path)}
              >
                {tab.label}
              </button>
            </span>
          );
        })}
      </nav>
      <div>{children}</div>
    </div>
  );
}

export default SubTabWorkspace;

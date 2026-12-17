import { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { Button, Input, Modal } from '../../../../shared/index.js';
import { encodeCode128B, formatInrFromPaise } from '../../utils/barcodeSvg.js';
import './BarcodeLabelSheetModal.css';

function BarcodeSvg({ value }) {
  const { bars, totalWidth } = useMemo(() => encodeCode128B(value), [value]);
  return (
    <svg
      viewBox={`0 0 ${totalWidth} 38`}
      style={{ width: '100%', height: '38px', display: 'block' }}
      role="img"
      aria-label={`Barcode ${value}`}
    >
      <rect x="0" y="0" width={totalWidth} height="38" fill="#ffffff" />
      {bars.map((bar, idx) => (
        <rect key={idx} x={bar.x} y="2" width={bar.width} height="34" fill="#000000" />
      ))}
    </svg>
  );
}

/**
 * Printable A4 Barcode Label Sheet modal per DESIGN.md Section 6.5 & 7.2 (FR-05).
 */
function BarcodeLabelSheetModal({
  open = false,
  onClose,
  billNumber = '',
  shopName = 'BMS Store',
  barcodes = [],
}) {
  const [columns, setColumns] = useState(4);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [showShop, setShowShop] = useState(true);
  const [showItem, setShowItem] = useState(true);
  const [showSize, setShowSize] = useState(true);
  const [showPrice, setShowPrice] = useState(true);

  const maxPreview = Math.max(1, columns * rowsPerPage);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Barcodes — ${billNumber} (${barcodes.length} units)`}
      size="xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button variant="primary" icon={<Printer size={16} />} onClick={() => window.print()}>
            Print Barcode Sheet
          </Button>
        </>
      }
    >
      <div className="bms-bc-controls no-print">
        <div style={{ width: '110px' }}>
          <Input
            label="Columns (2–5)"
            type="number"
            min={2}
            max={5}
            numeric
            value={columns}
            onChange={(e) => setColumns(Math.min(5, Math.max(2, Number(e.target.value) || 4)))}
          />
        </div>
        <div style={{ width: '110px' }}>
          <Input
            label="Rows / Sheet"
            type="number"
            min={4}
            max={14}
            numeric
            value={rowsPerPage}
            onChange={(e) => setRowsPerPage(Math.min(14, Math.max(4, Number(e.target.value) || 10)))}
          />
        </div>

        <div className="bms-bc-toggles">
          <label>
            <input
              type="checkbox"
              checked={showShop}
              onChange={(e) => setShowShop(e.target.checked)}
            />
            Shop Name
          </label>
          <label>
            <input
              type="checkbox"
              checked={showItem}
              onChange={(e) => setShowItem(e.target.checked)}
            />
            Item Name
          </label>
          <label>
            <input
              type="checkbox"
              checked={showSize}
              onChange={(e) => setShowSize(e.target.checked)}
            />
            Size
          </label>
          <label>
            <input
              type="checkbox"
              checked={showPrice}
              onChange={(e) => setShowPrice(e.target.checked)}
            />
            Price
          </label>
        </div>
      </div>

      <div
        className="bms-bc-sheet"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {barcodes.slice(0, maxPreview).map((unit) => (
          <div key={unit.id || unit.barcode} className="bms-bc-label">
            {showShop ? <div className="bms-bc-label__shop">{shopName}</div> : null}
            {showItem ? (
              <div className="bms-bc-label__item">
                {unit.itemName}
                {showSize && unit.size ? ` (${unit.size})` : ''}
              </div>
            ) : showSize && unit.size ? (
              <div className="bms-bc-label__item">{unit.size}</div>
            ) : null}
            <BarcodeSvg value={unit.barcode} />
            <div className="bms-bc-label__meta">
              <span className="bms-bc-label__id">{unit.barcode}</span>
              {showPrice ? (
                <span className="bms-bc-label__price">{formatInrFromPaise(unit.sellPricePaise)}</span>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export default BarcodeLabelSheetModal;

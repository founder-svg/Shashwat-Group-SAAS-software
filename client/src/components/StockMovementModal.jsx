import React, { useState } from 'react';
import { X, ArrowDownRight, ArrowUpRight, ShieldCheck, HardDrive } from 'lucide-react';
import { driveService } from '../services/driveService';
import DriveSelector from './DriveSelector';

export default function StockMovementModal({ isOpen, onClose, onSave, inventoryItems, initialType = 'STOCK_IN' }) {
  const [type, setType] = useState(initialType);
  const [itemId, setItemId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unitCost, setUnitCost] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [partyName, setPartyName] = useState('');
  const [notes, setNotes] = useState('');
  // Stock OUT measurements. (Unit Selling Price field removed as requested -
  // valuation uses the item's cost price; CFT/AVG are calculated below.)
  const [sizeLabel, setSizeLabel] = useState('');
  const [timberType, setTimberType] = useState('');
  const [cftOverride, setCftOverride] = useState('');
  const [avgOverride, setAvgOverride] = useState('');
  const [movementDriveId, setMovementDriveId] = useState(() => driveService.getDefaultTargetDrive());

  // Sync mode & reset stale form inputs on every open
  React.useEffect(() => {
    if (isOpen) {
      setType(initialType);
      setItemId('');
      setQuantity('');
      setUnitCost('');
      setReferenceNumber('');
      setPartyName('');
      setNotes('');
      setSizeLabel('');
      setTimberType('');
      setCftOverride('');
      setAvgOverride('');
      setMovementDriveId(driveService.getDefaultTargetDrive() || 'drive_a');
    }
  }, [isOpen, initialType]);

  // Close on Escape key press
  React.useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isStockIn = type === 'STOCK_IN';
  const selectedItem = inventoryItems.find(i => i.id === itemId);

  // Prefill Size / Timber from the selected item whenever it changes.
  const handleSelectItem = (id) => {
    setItemId(id);
    const it = inventoryItems.find(i => i.id === id);
    if (it) {
      const parts = [];
      if (it.length) parts.push(`${it.length}ft`);
      if (it.width) parts.push(`${it.width}in`);
      if (it.thickness) parts.push(`${it.thickness}in`);
      setSizeLabel(it.dimensions || parts.join(' × '));
      setTimberType(it.category || '');
    } else {
      setSizeLabel('');
      setTimberType('');
    }
    setCftOverride('');
    setAvgOverride('');
  };

  // Auto CFT = (L x W x T / 144) x Quantity (fallback: per-piece CFT x Qty).
  const qtyNum = parseFloat(quantity) || 0;
  const autoCft = (() => {
    if (!selectedItem || !(qtyNum > 0)) return null;
    const L = parseFloat(String(selectedItem.length || '').replace(/[^\d.]/g, ''));
    const W = parseFloat(String(selectedItem.width || '').replace(/[^\d.]/g, ''));
    const T = parseFloat(String(selectedItem.thickness || '').replace(/[^\d.]/g, ''));
    if (L > 0 && W > 0 && T > 0) return Number(((L * W * T / 144) * qtyNum).toFixed(3));
    const perPiece = Number(selectedItem.cft || 0) && Number(selectedItem.peace || selectedItem.pieces || 0)
      ? Number(selectedItem.cft) / Number(selectedItem.peace || selectedItem.pieces)
      : 0;
    return perPiece > 0 ? Number((perPiece * qtyNum).toFixed(3)) : null;
  })();
  const effectiveCft = cftOverride ? (parseFloat(cftOverride) || 0) : (autoCft || 0);
  // AVG (₹ / CFT) = (Qty x Cost Price) / CFT - cost basis from the item master.
  const autoAvg = effectiveCft > 0 && selectedItem
    ? Number(((qtyNum * (Number(selectedItem.cost_price ?? selectedItem.unit_price ?? 0))) / effectiveCft).toFixed(2))
    : null;
  const effectiveAvg = avgOverride ? (parseFloat(avgOverride) || 0) : (autoAvg || 0);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!itemId) {
      alert('Please select an inventory item');
      return;
    }
    const qty = parseFloat(quantity);
    if (!qty || qty <= 0) {
      alert('Please enter a valid positive quantity');
      return;
    }

    if (!isStockIn && selectedItem && Number(selectedItem.current_stock) < qty) {
      alert(`Insufficient stock! Available: ${selectedItem.current_stock} ${selectedItem.unit}`);
      return;
    }

    onSave({
      type,
      itemId,
      quantity: qty,
      unitCost: parseFloat(unitCost) || (selectedItem ? Number(selectedItem.cost_price ?? selectedItem.unit_price ?? 0) : 0),
      referenceNumber: referenceNumber || (isStockIn ? `PO-${Date.now().toString().slice(-4)}` : `DISP-${Date.now().toString().slice(-4)}`),
      partyName: partyName || (isStockIn ? 'Supplier' : 'Customer'),
      driveId: movementDriveId || driveService.getDefaultTargetDrive(),
      notes,
      // Stock OUT measurement capture (saved into the transaction audit notes
      // and local record fields cft / avg_rate / size / timber)
      cft: isStockIn ? undefined : (effectiveCft || undefined),
      avg: isStockIn ? undefined : (effectiveAvg || undefined),
      size: isStockIn ? undefined : (sizeLabel.trim() || undefined),
      timber: isStockIn ? undefined : (timberType.trim() || undefined)
    });

    onClose();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
        {/* Header with Type Switch */}
        <div className={`px-6 py-4 flex items-center justify-between text-white ${isStockIn ? 'bg-emerald-700' : 'bg-rose-700'}`}>
          <div className="flex items-center space-x-2">
            {isStockIn ? <ArrowDownRight className="w-5 h-5" /> : <ArrowUpRight className="w-5 h-5" />}
            <h2 className="text-base font-bold">
              {isStockIn ? 'Stock In (Inward Goods Input)' : 'Stock Out (Dispatch Output)'}
            </h2>
          </div>
          <button 
            type="button"
            onClick={onClose} 
            className="flex items-center gap-1 px-3 py-1 bg-black/30 hover:bg-black/50 text-white font-bold text-xs rounded-xl border border-white/20 transition cursor-pointer"
            title="Close (Esc)"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
            <span>Close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Movement Type Toggle */}
          <div className="flex p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setType('STOCK_IN')}
              className={`flex-1 py-1.5 text-xs font-bold rounded-md transition ${
                isStockIn ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Stock IN (Purchase / Input)
            </button>
            <button
              type="button"
              onClick={() => setType('STOCK_OUT')}
              className={`flex-1 py-1.5 text-xs font-bold rounded-md transition ${
                !isStockIn ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Stock OUT (Sales / Dispatch)
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Select Item / Material *</label>
            <select
              required
              value={itemId}
              onChange={(e) => handleSelectItem(e.target.value)}
              className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none bg-white"
            >
              <option value="">-- Choose Stock Item --</option>
              {inventoryItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.sku}) - Current Stock: {item.current_stock} {item.unit}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Quantity {selectedItem ? `(${selectedItem.unit})` : ''} *
              </label>
              <input
                type="number"
                step="any"
                required
                min="0.01"
                placeholder="e.g. 50"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
              />
            </div>
            {isStockIn ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Unit Cost Price (₹)
                </label>
                <input
                  type="number"
                  step="any"
                  placeholder={selectedItem ? selectedItem.cost_price : '0.00'}
                  value={unitCost}
                  onChange={(e) => setUnitCost(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  CFT (auto L×W×T/144 × Qty)
                </label>
                <input
                  type="number"
                  step="any"
                  placeholder={autoCft !== null ? autoCft.toFixed(3) : 'Enter CFT'}
                  value={cftOverride}
                  onChange={(e) => setCftOverride(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none bg-emerald-50/60"
                />
                <p className="text-[10px] text-slate-500 mt-0.5">
                  {cftOverride ? `Using entered CFT ${effectiveCft}` : autoCft !== null ? `Auto CFT: ${autoCft.toFixed(3)}` : 'Enter CFT manually'}
                  {effectiveAvg > 0 ? ` • AVG ₹${effectiveAvg.toFixed(2)}/CFT` : ''}
                </p>
              </div>
            )}
          </div>

          {!isStockIn && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Size (L × W × T)</label>
                <input
                  type="text"
                  placeholder="e.g. 10ft × 4in × 2in"
                  value={sizeLabel}
                  onChange={(e) => setSizeLabel(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Timber Type</label>
                <input
                  type="text"
                  placeholder="e.g. Teak Wood"
                  value={timberType}
                  onChange={(e) => setTimberType(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isStockIn ? 'PO / Bill Reference No' : 'Delivery Challan / Slip No'}
              </label>
              <input
                type="text"
                placeholder={isStockIn ? 'PO-2026-001' : 'CH-2026-001'}
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {isStockIn ? 'Supplier / Vendor Name' : 'Supplier / Customer Name'}
              </label>
              <input
                type="text"
                placeholder={isStockIn ? 'Supplier Name' : 'Supplier / Customer Name'}
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes / Remarks</label>
            <input
              type="text"
              placeholder="Warehouse location, vehicle number, or condition notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
            />
          </div>

          {/* 1-Click Drive Selection */}
          <DriveSelector
            value={movementDriveId}
            onChange={setMovementDriveId}
            label="Save Voucher to Cloud Drive"
            helpText="Stock voucher & warehouse verification audit will be saved to this 25 GB pool drive."
          />

          <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-[11px] text-slate-600 flex items-center justify-between">
            <span className="flex items-center gap-1 font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Auto-generates secure audit voucher
            </span>
            <span className="font-semibold text-slate-800">
              {quantity && selectedItem
                ? isStockIn
                  ? `New Stock: ${Number(selectedItem.current_stock) + Number(quantity)} ${selectedItem.unit}`
                  : `Remaining: ${Number(selectedItem.current_stock) - Number(quantity)} ${selectedItem.unit}`
                : 'Real-time balance'}
            </span>
          </div>

          <div className="flex justify-end space-x-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`px-5 py-2 text-xs font-bold text-white rounded-lg shadow-sm transition ${
                isStockIn ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {isStockIn ? 'Record Stock IN' : 'Record Stock OUT'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { calculateCft, calculatePlywoodTotalSqFt } from '../utils/woodCalculator';

export function createEmptyBatchLine(overrides = {}) {
  return {
    id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: overrides.name || '',
    sku: overrides.sku || '',
    width: overrides.width ?? '4',
    thickness: overrides.thickness ?? '18',
    thicknessUnit: overrides.thicknessUnit || 'mm',
    length: overrides.length ?? '8',
    peace: overrides.peace ?? '1',
    stock: overrides.stock ?? '0',
    cftOverride: ''
  };
}

export function computeLineMetrics(line, isPlywood = false) {
  const l = parseFloat(line.length) || 0;
  const w = parseFloat(line.width) || 0;
  const t = parseFloat(line.thickness) || 0;
  const tUnit = line.thicknessUnit || 'mm';
  const pcs = parseFloat(line.peace) || 1;
  const sqft = l > 0 && w > 0 ? (isPlywood ? calculatePlywoodTotalSqFt(l, w, pcs) : Number(((l * (w / 12)) * pcs).toFixed(2))) : 0;
  const tIn = tUnit === 'mm' ? t / 25.4 : t;
  const autoCft = isPlywood ? sqft : (l > 0 && w > 0 && tIn > 0 ? Number(((l * w * tIn * pcs) / 144).toFixed(3)) : 0);
  const cft = line.cftOverride !== '' && line.cftOverride !== undefined ? (parseFloat(line.cftOverride) || 0) : autoCft;
  return { l, w, t, tUnit, pcs, sqft, cft };
}

export default function BatchLineEntryTable({
  lines = [],
  onChange,
  isPlywood = false,
  showStockColumn = false,
  itemPlaceholder = 'e.g. Pine Wood / Teak Plank'
}) {
  const handleFieldChange = (idx, key, value) => {
    const next = lines.map((row, i) => (i === idx ? { ...row, [key]: value } : row));
    onChange(next);
  };

  const handleAddLine = () => {
    const last = lines[lines.length - 1] || {};
    onChange([
      ...lines,
      createEmptyBatchLine({
        name: last.name || '',
        width: last.width ?? '4',
        thickness: last.thickness ?? '18',
        thicknessUnit: last.thicknessUnit || 'mm',
        length: last.length ?? '8',
        peace: last.peace ?? '1',
        stock: last.stock ?? '0'
      })
    ]);
  };

  const handleRemoveLine = (idx) => {
    if (lines.length <= 1) return;
    onChange(lines.filter((_, i) => i !== idx));
  };

  const totals = lines.reduce(
    (acc, line) => {
      const m = computeLineMetrics(line, isPlywood);
      acc.pcs += m.pcs;
      acc.cft += m.cft;
      acc.stock += parseFloat(line.stock) || 0;
      return acc;
    },
    { pcs: 0, cft: 0, stock: 0 }
  );

  return (
    <div className="border border-slate-300 rounded-xl overflow-hidden bg-white">
      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300 text-[11px]">
              <th className="py-2 px-1.5 text-center w-8">#</th>
              <th className="py-2 px-2 min-w-[130px]">Item / Species *</th>
              <th className="py-2 px-2 min-w-[105px]">SKU</th>
              <th className="py-2 px-1.5 text-center">{isPlywood ? "W'" : 'W"'}</th>
              <th className="py-2 px-1.5 text-center">T (mm/in)</th>
              <th className="py-2 px-1.5 text-center">L&apos;</th>
              <th className="py-2 px-1.5 text-right">Pcs</th>
              <th className="py-2 px-2 text-right">{isPlywood ? 'Sq.Ft' : 'CFT'}</th>
              {showStockColumn && <th className="py-2 px-1.5 text-right">In-Stock</th>}
              <th className="py-2 px-1.5 text-center w-20">Remove</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {lines.map((line, idx) => {
              const m = computeLineMetrics(line, isPlywood);
              return (
                <tr key={line.id || idx} className="hover:bg-slate-50/70">
                  <td className="py-2 px-1.5 text-center font-bold text-slate-500">{idx + 1}</td>
                  <td className="py-1.5 px-2">
                    <input
                      type="text"
                      required={idx === 0}
                      placeholder={itemPlaceholder}
                      value={line.name}
                      onChange={(e) => handleFieldChange(idx, 'name', e.target.value)}
                      className="w-full border border-slate-300 rounded px-2 py-1 text-xs bg-white font-semibold"
                    />
                  </td>
                  <td className="py-1.5 px-2">
                    <input
                      type="text"
                      placeholder="Auto if blank"
                      value={line.sku}
                      onChange={(e) => handleFieldChange(idx, 'sku', e.target.value)}
                      className="w-full border border-slate-300 rounded px-2 py-1 text-xs bg-white font-mono"
                    />
                  </td>
                  <td className="py-1.5 px-1.5 text-center">
                    <input
                      type="number"
                      step="any"
                      value={line.width}
                      onChange={(e) => handleFieldChange(idx, 'width', e.target.value)}
                      className="w-14 text-center border border-slate-300 rounded px-1 py-1 text-xs bg-white font-mono"
                    />
                  </td>
                  <td className="py-1.5 px-1.5 text-center">
                    <div className="inline-flex items-center gap-0.5">
                      <input
                        type="number"
                        step="any"
                        value={line.thickness}
                        onChange={(e) => handleFieldChange(idx, 'thickness', e.target.value)}
                        className="w-12 text-center border border-slate-300 rounded px-1 py-1 text-xs bg-white font-mono"
                      />
                      <select
                        value={line.thicknessUnit || 'mm'}
                        onChange={(e) => handleFieldChange(idx, 'thicknessUnit', e.target.value)}
                        aria-label="Thickness unit"
                        className="border border-slate-300 rounded px-1 py-1 text-[10px] font-bold bg-white text-slate-700"
                      >
                        <option value="mm">mm</option>
                        <option value="in">in</option>
                      </select>
                    </div>
                  </td>
                  <td className="py-1.5 px-1.5 text-center">
                    <input
                      type="number"
                      step="any"
                      value={line.length}
                      onChange={(e) => handleFieldChange(idx, 'length', e.target.value)}
                      className="w-14 text-center border border-slate-300 rounded px-1 py-1 text-xs bg-white font-mono"
                    />
                  </td>
                  <td className="py-1.5 px-1.5 text-right">
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={line.peace}
                      onChange={(e) => handleFieldChange(idx, 'peace', e.target.value)}
                      className="w-16 text-right border border-slate-300 rounded px-1.5 py-1 text-xs bg-white font-mono font-bold"
                    />
                  </td>
                  <td className="py-1.5 px-2 text-right">
                    <input
                      type="number"
                      step="0.01"
                      value={line.cftOverride !== '' ? line.cftOverride : m.cft.toFixed(2)}
                      onChange={(e) => handleFieldChange(idx, 'cftOverride', e.target.value)}
                      className="w-20 text-right border border-slate-300 rounded px-1.5 py-1 text-xs bg-white font-mono font-bold text-slate-800"
                    />
                  </td>
                  {showStockColumn && (
                    <td className="py-1.5 px-1.5 text-right">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={line.stock}
                        onChange={(e) => handleFieldChange(idx, 'stock', e.target.value)}
                        className="w-16 text-right border border-emerald-300 rounded px-1.5 py-1 text-xs bg-emerald-50/40 font-mono font-bold text-emerald-800"
                      />
                    </td>
                  )}
                  <td className="py-1.5 px-1.5 text-center">
                    <button
                      type="button"
                      onClick={() => handleRemoveLine(idx)}
                      disabled={lines.length <= 1}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      title="Remove row"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove</span>
                    </button>
                  </td>
                </tr>
              );
            })}

            <tr className="bg-slate-100 font-black text-slate-900 border-t-2 border-slate-300">
              <td colSpan={6} className="py-2 px-3 uppercase tracking-wider text-[11px]">
                TOTAL ({lines.length} {lines.length === 1 ? 'Line' : 'Lines'})
              </td>
              <td className="py-2 px-1.5 text-right font-mono">{totals.pcs.toLocaleString('en-IN')}</td>
              <td className="py-2 px-2 text-right font-mono text-[#D9651C]">{totals.cft.toFixed(2)}</td>
              {showStockColumn && (
                <td className="py-2 px-1.5 text-right font-mono text-emerald-700">{totals.stock.toLocaleString('en-IN')}</td>
              )}
              <td></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="p-2.5 bg-slate-50 border-t border-slate-200 text-center">
        <button
          type="button"
          onClick={handleAddLine}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg text-xs font-bold text-slate-700 shadow-2xs transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 text-emerald-600" />
          <span>+ Add Line Item</span>
        </button>
      </div>
    </div>
  );
}

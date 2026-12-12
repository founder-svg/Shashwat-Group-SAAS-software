import React, { useState } from 'react';
import { 
  Calculator, 
  Plus, 
  Trash2, 
  Sparkles, 
  ChevronDown, 
  ChevronUp, 
  FileSpreadsheet,
  CheckCircle2,
  Table as TableIcon
} from 'lucide-react';
import { 
  DEMO_SIZE_PCS_CFT_SECTIONS, 
  DEMO_TALLY_DATE, 
  computeRowCft, 
  computeSectionTotals, 
  computeGrandTotals 
} from '../data/tallyDemoData';

export default function SizePcsCftTallyTable({
  sections = [],
  onChange,
  readOnly = false,
  defaultWidth = '3.875',
  defaultThickness = '2.75',
  defaultThicknessUnit = 'mm',
  defaultLength = '8',
  date = DEMO_TALLY_DATE
}) {
  const [isExpanded, setIsExpanded] = useState(false);

  // Fallback to demo sections if none provided in readOnly mode
  const displaySections = sections && sections.length > 0 
    ? sections 
    : (readOnly ? DEMO_SIZE_PCS_CFT_SECTIONS : []);

  const { grandPcs, grandCft } = computeGrandTotals(displaySections);

  // Action: Load full sample from client PDF
  const handleLoadDemoSheet = () => {
    if (onChange) {
      onChange(JSON.parse(JSON.stringify(DEMO_SIZE_PCS_CFT_SECTIONS)));
      setIsExpanded(true);
    }
  };

  // Action: Add new section
  const handleAddSection = () => {
    const nextNum = (displaySections.length || 0) + 1;
    const newSec = {
      id: `sec-${Date.now()}`,
      sectionNumber: nextNum,
      title: `${nextNum}. ${defaultWidth} × ${defaultThickness}${defaultThicknessUnit}`,
      width: parseFloat(defaultWidth) || 3.875,
      thickness: parseFloat(defaultThickness) || 2.75,
      thicknessUnit: defaultThicknessUnit,
      rows: [
        {
          id: `row-${Date.now()}-1`,
          size: defaultLength || '8',
          pcs: 100,
          cft: computeRowCft(defaultLength || '8', defaultWidth || 3.875, defaultThickness || 2.75, 100, defaultThicknessUnit)
        }
      ],
      totalCft: computeRowCft(defaultLength || '8', defaultWidth || 3.875, defaultThickness || 2.75, 100, defaultThicknessUnit),
      totalPcs: 100
    };
    if (onChange) {
      onChange([...displaySections, newSec]);
      setIsExpanded(true);
    }
  };

  // Action: Add row to section
  const handleAddRow = (secIndex) => {
    const updated = [...displaySections];
    const sec = updated[secIndex];
    const newRow = {
      id: `row-${Date.now()}`,
      size: '16',
      pcs: 50,
      cft: computeRowCft('16', sec.width, sec.thickness, 50)
    };
    sec.rows.push(newRow);
    const totals = computeSectionTotals(sec);
    sec.totalCft = totals.totalCft;
    sec.totalPcs = totals.totalPcs;
    if (onChange) onChange(updated);
  };

  // Action: Remove row
  const handleRemoveRow = (secIndex, rowIndex) => {
    const updated = [...displaySections];
    updated[secIndex].rows.splice(rowIndex, 1);
    if (updated[secIndex].rows.length === 0) {
      updated.splice(secIndex, 1);
    } else {
      const totals = computeSectionTotals(updated[secIndex]);
      updated[secIndex].totalCft = totals.totalCft;
      updated[secIndex].totalPcs = totals.totalPcs;
    }
    if (onChange) onChange(updated);
  };

  // Action: Update row values
  const handleRowChange = (secIndex, rowIndex, field, value) => {
    const updated = [...displaySections];
    const sec = updated[secIndex];
    const row = sec.rows[rowIndex];
    row[field] = value;

    row.cft = computeRowCft(row.size, sec.width, sec.thickness, row.pcs);
    const totals = computeSectionTotals(sec);
    sec.totalCft = totals.totalCft;
    sec.totalPcs = totals.totalPcs;
    if (onChange) onChange(updated);
  };

  // READ-ONLY VIEW (used in Product Preview Modal)
  if (readOnly) {
    return (
      <div className="bg-slate-50/90 rounded-2xl border border-slate-200/90 p-4 space-y-4">
        {/* Document Header Bar */}
        <div className="flex flex-wrap items-center justify-between pb-3 border-b border-slate-200 gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-blue-100 text-blue-700">
                <FileSpreadsheet className="w-4 h-4" />
              </span>
              <h4 className="text-sm font-black text-slate-900 tracking-tight">
                SIZE, PCS &amp; CFT DETAILS
              </h4>
            </div>
            <p className="text-[11px] text-slate-500 font-medium ml-8">
              Verified Tally Sheet &bull; Formula: (Length_ft &times; Width_in &times; Thick_in / 144) &times; Pcs
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700">
              📅 Date: {date}
            </span>
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
              {displaySections.length} Sections
            </span>
          </div>
        </div>

        {/* Section Tables Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {displaySections.map((sec, idx) => (
            <div 
              key={sec.id || idx}
              className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs"
            >
              {/* Section Header */}
              <div className="bg-slate-800 text-white px-3.5 py-2 flex items-center justify-between">
                <span className="text-xs font-black tracking-wide font-mono">
                  {sec.title || `${idx + 1}. ${sec.width} × ${sec.thickness}`}
                </span>
                <span className="text-[10px] font-mono text-slate-300">
                  {sec.rows?.length || 0} Sizes
                </span>
              </div>

              {/* Table */}
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100/80 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
                  <tr>
                    <th className="py-1.5 px-3 font-semibold">Size (ft)</th>
                    <th className="py-1.5 px-3 text-right font-semibold">Pcs</th>
                    <th className="py-1.5 px-3 text-right font-semibold">CFT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-slate-800 text-[11px]">
                  {(sec.rows || []).map((r, rIdx) => (
                    <tr key={r.id || rIdx} className="hover:bg-slate-50/80 transition">
                      <td className="py-1.5 px-3 font-bold text-slate-900">{r.size}</td>
                      <td className="py-1.5 px-3 text-right">{Number(r.pcs).toLocaleString('en-IN')}</td>
                      <td className="py-1.5 px-3 text-right font-bold text-blue-900">{Number(r.cft).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50 border-t border-slate-200 font-bold text-xs font-mono">
                  <tr>
                    <td className="py-2 px-3 text-slate-900">Total CFT</td>
                    <td className="py-2 px-3 text-right text-slate-600">
                      {Number(sec.totalPcs || sec.rows?.reduce((s, r) => s + Number(r.pcs || 0), 0) || 0).toLocaleString('en-IN')} Pcs
                    </td>
                    <td className="py-2 px-3 text-right font-black text-slate-950">
                      {Number(sec.totalCft || 0).toFixed(2)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ))}
        </div>

        {/* Grand Total Summary Bar */}
        <div className="bg-gradient-to-r from-blue-900 via-slate-900 to-blue-950 text-white rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-md">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <div>
              <span className="text-xs font-black uppercase tracking-wider block">Consignment Grand Total</span>
              <span className="text-[10px] text-blue-200 font-medium">Full lot measurement verified &bull; Ready for Drive archiving</span>
            </div>
          </div>

          <div className="flex items-center gap-4 font-mono">
            <div className="text-right">
              <span className="text-[10px] text-slate-300 uppercase block font-sans font-bold">Total Pieces</span>
              <span className="text-sm font-black text-amber-300">
                {grandPcs.toLocaleString('en-IN')} Pcs
              </span>
            </div>
            <div className="h-7 w-px bg-white/20"></div>
            <div className="text-right">
              <span className="text-[10px] text-slate-300 uppercase block font-sans font-bold">Total Volume</span>
              <span className="text-base font-black text-emerald-400">
                {grandCft.toFixed(2)} CFT
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // EDITABLE VIEW (used in Add / Edit forms)
  return (
    <div className="bg-slate-50 rounded-xl border border-slate-200 overflow-hidden">
      {/* Accordion Toggle Bar */}
      <div 
        onClick={() => setIsExpanded(!isExpanded)}
        className="px-3.5 py-2.5 bg-slate-100/90 hover:bg-slate-200/70 transition flex items-center justify-between cursor-pointer select-none"
      >
        <div className="flex items-center gap-2">
          <TableIcon className="w-4 h-4 text-blue-600" />
          <span className="text-xs font-bold text-slate-900">
            📐 Size, Pcs &amp; CFT Tally Sheet (Multi-Size Breakdown)
          </span>
          {displaySections.length > 0 && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
              {displaySections.length} sections &bull; {grandPcs.toLocaleString('en-IN')} Pcs &bull; {grandCft.toFixed(2)} CFT
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {displaySections.length === 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleLoadDemoSheet();
              }}
              className="text-[10px] font-bold px-2 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded-md transition shadow-2xs flex items-center gap-1 cursor-pointer"
              title="Autofill the authentic consignment from 21/11/2026 PDF"
            >
              <Sparkles className="w-3 h-3" />
              <span>Load 21/11/2026 PDF Sheet</span>
            </button>
          )}
          {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
        </div>
      </div>

      {/* Expanded Form Content */}
      {isExpanded && (
        <div className="p-3.5 space-y-3 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <p className="text-[11px] text-slate-500">
              Add individual timber cross-sections with specific lengths (Size in ft) and piece counts. CFT calculates automatically.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLoadDemoSheet}
                className="text-[10px] font-bold px-2.5 py-1 bg-amber-50 text-amber-900 border border-amber-300 rounded-lg hover:bg-amber-100 transition flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3 h-3 text-amber-600" />
                <span>Load 21/11/2026 Sample Tally</span>
              </button>
              <button
                type="button"
                onClick={handleAddSection}
                className="text-[10px] font-bold px-2.5 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>+ Add Section</span>
              </button>
            </div>
          </div>

          {displaySections.length === 0 ? (
            <div className="p-4 bg-slate-50 border border-dashed border-slate-300 rounded-lg text-center text-slate-500 text-xs">
              No breakdown sections added yet. Click <strong>&quot;Load 21/11/2026 Sample Tally&quot;</strong> or <strong>&quot;+ Add Section&quot;</strong>.
            </div>
          ) : (
            <div className="space-y-3">
              {displaySections.map((sec, sIdx) => (
                <div key={sec.id || sIdx} className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50/50">
                  <div className="px-3 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800 font-mono">
                      {sec.title} (Width: {sec.width}&quot; &times; Thick: {sec.thickness}{sec.thicknessUnit || defaultThicknessUnit})
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono font-bold text-slate-700">
                        {sec.totalPcs || 0} Pcs &bull; {Number(sec.totalCft || 0).toFixed(2)} CFT
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAddRow(sIdx)}
                        className="text-[10px] font-bold px-2 py-0.5 bg-white border border-slate-300 rounded text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        + Size Row
                      </button>
                    </div>
                  </div>

                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[10px] text-slate-500 font-semibold uppercase">
                      <tr>
                        <th className="py-1 px-3">Size (Length ft)</th>
                        <th className="py-1 px-3">Pcs (Count)</th>
                        <th className="py-1 px-3 text-right">CFT (Auto)</th>
                        <th className="py-1 px-2 text-center w-8"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white text-xs">
                      {(sec.rows || []).map((r, rIdx) => (
                        <tr key={r.id || rIdx}>
                          <td className="py-1 px-3">
                            <input
                              type="text"
                              value={r.size}
                              onChange={(e) => handleRowChange(sIdx, rIdx, 'size', e.target.value)}
                              className="w-24 px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs font-mono font-bold text-slate-900"
                              placeholder="e.g. 16"
                            />
                          </td>
                          <td className="py-1 px-3">
                            <input
                              type="number"
                              min="1"
                              value={r.pcs}
                              onChange={(e) => handleRowChange(sIdx, rIdx, 'pcs', e.target.value)}
                              className="w-28 px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs font-mono font-bold text-slate-900"
                              placeholder="e.g. 100"
                            />
                          </td>
                          <td className="py-1 px-3 text-right font-mono font-bold text-blue-900">
                            {Number(r.cft || 0).toFixed(2)}
                          </td>
                          <td className="py-1 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveRow(sIdx, rIdx)}
                              className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                              title="Delete row"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}

              {/* Editable Grand Totals Bar */}
              <div className="p-2.5 bg-blue-50/80 border border-blue-200 rounded-lg flex items-center justify-between text-xs">
                <span className="font-bold text-blue-950">
                  Total Across All Sections:
                </span>
                <span className="font-mono font-black text-blue-900 text-sm">
                  {grandPcs.toLocaleString('en-IN')} Pieces &bull; {grandCft.toFixed(2)} Total CFT
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

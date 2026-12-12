/**
 * Size, Pcs & CFT tally helpers.
 * Demo tally sections removed for client delivery (factory reset) -
 * sections start empty and are created from real data entry.
 * Formula: CFT = (Length_ft × Width_in × Thickness_in / 144) × Pcs
 */

export const DEMO_TALLY_DATE = '21/11/2026';

export const DEMO_SIZE_PCS_CFT_SECTIONS = [];

export function computeRowCft(sizeFt, widthIn, thickVal, pcs, thicknessUnit = 'in') {
  const l = parseFloat(sizeFt) || 0;
  const w = parseFloat(widthIn) || 0;
  const rawT = parseFloat(thickVal) || 0;
  const t = thicknessUnit === 'mm' ? rawT / 25.4 : rawT;
  const count = parseFloat(pcs) || 0;
  if (!l || !w || !t || !count) return 0;
  const cft = ((l * w * t) / 144) * count;
  return Math.round(cft * 100) / 100;
}

export function computeSectionTotals(section) {
  let totalCft = 0;
  let totalPcs = 0;
  (section.rows || []).forEach(r => {
    totalPcs += Number(r.pcs || 0);
    totalCft += Number(r.cft || 0);
  });
  return {
    totalPcs,
    totalCft: Math.round(totalCft * 100) / 100
  };
}

export function computeGrandTotals(sections = []) {
  let grandPcs = 0;
  let grandCft = 0;
  sections.forEach(sec => {
    (sec.rows || []).forEach(r => {
      grandPcs += Number(r.pcs || 0);
      grandCft += Number(r.cft || 0);
    });
  });
  return {
    grandPcs,
    grandCft: Math.round(grandCft * 100) / 100
  };
}

/**
 * Authentic Size, Pcs & CFT Measurement Tally Data
 * Source: size_pcs_cft_total_cft_21-11-2026.pdf
 * Formula: CFT = (Length_ft × Width_in × Thickness_in / 144) × Pcs
 */

export const DEMO_TALLY_DATE = '21/11/2026';

export const DEMO_SIZE_PCS_CFT_SECTIONS = [
  {
    id: 'sec-1',
    sectionNumber: 1,
    title: '1. 3.875 × 2.75',
    width: 3.875,
    thickness: 2.75,
    rows: [
      { id: 'r1-1', size: '8', pcs: 1270, cft: 751.86 },
      { id: 'r1-2', size: '12.75', pcs: 270, cft: 254.75 },
      { id: 'r1-3', size: '16', pcs: 280, cft: 331.53 },
      { id: 'r1-4', size: '18', pcs: 414, cft: 551.46 },
      { id: 'r1-5', size: '19.25', pcs: 5, cft: 7.12 }
    ],
    totalCft: 1896.72,
    totalPcs: 2239
  },
  {
    id: 'sec-2',
    sectionNumber: 2,
    title: '2. 3.75 × 0.875',
    width: 3.75,
    thickness: 0.875,
    rows: [
      { id: 'r2-1', size: '8', pcs: 223, cft: 40.65 },
      { id: 'r2-2', size: '16', pcs: 1939, cft: 706.93 },
      { id: 'r2-3', size: '18', pcs: 532, cft: 218.20 },
      { id: 'r2-4', size: '19.25', pcs: 29, cft: 12.72 }
    ],
    totalCft: 978.50,
    totalPcs: 2723
  },
  {
    id: 'sec-3',
    sectionNumber: 3,
    title: '3. 2.75 × 1.75',
    width: 2.75,
    thickness: 1.75,
    rows: [
      { id: 'r3-1', size: '8', pcs: 3414, cft: 912.77 },
      { id: 'r3-2', size: '12.75', pcs: 162, cft: 69.03 },
      { id: 'r3-3', size: '16', pcs: 1216, cft: 650.22 },
      { id: 'r3-4', size: '18', pcs: 1186, cft: 713.45 },
      { id: 'r3-5', size: '19.25', pcs: 196, cft: 127.38 }
    ],
    totalCft: 2472.86,
    totalPcs: 6174
  },
  {
    id: 'sec-4',
    sectionNumber: 4,
    title: '4. 2.50 × 1.25',
    width: 2.50,
    thickness: 1.25,
    rows: [
      { id: 'r4-1', size: '8', pcs: 9672, cft: 1672.17 },
      { id: 'r4-2', size: '12.75', pcs: 132, cft: 36.52 },
      { id: 'r4-3', size: '16', pcs: 1620, cft: 562.50 },
      { id: 'r4-4', size: '18', pcs: 1212, cft: 473.44 }
    ],
    totalCft: 2751.63,
    totalPcs: 12636
  },
  {
    id: 'sec-5',
    sectionNumber: 5,
    title: '5. 4 × 2.75',
    width: 4.0,
    thickness: 2.75,
    rows: [
      { id: 'r5-1', size: '16', pcs: 498, cft: 608.67 }
    ],
    totalCft: 608.67,
    totalPcs: 498
  },
  {
    id: 'sec-6',
    sectionNumber: 6,
    title: '6. 3.875 × 2.75 — Band Pcs',
    width: 3.875,
    thickness: 2.75,
    note: 'Band Pcs',
    rows: [
      { id: 'r6-1', size: '16', pcs: 120, cft: 142.08 }
    ],
    totalCft: 142.08,
    totalPcs: 120
  }
];

export function computeRowCft(sizeFt, widthIn, thickIn, pcs) {
  const l = parseFloat(sizeFt) || 0;
  const w = parseFloat(widthIn) || 0;
  const t = parseFloat(thickIn) || 0;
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

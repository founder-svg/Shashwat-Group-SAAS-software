import React, { useState, useEffect, useMemo } from 'react';
import {
  Clock,
  Truck,
  Building2,
  Plus,
  Search,
  Filter,
  Eye,
  Edit2,
  Trash2,
  Download,
  Share2,
  HardDrive,
  Calendar,
  Layers,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  X,
  Phone,
  ArrowDownRight,
  ArrowUpRight,
  BadgePercent,
  Ruler,
  TrendingUp,
  PackageCheck,
  Calculator,
  Percent,
  Divide,
  Scale,
  RefreshCw,
  Send,
  ArrowLeftRight,
  Printer
} from 'lucide-react';
import { pendingOrdersService, getTodayYMD } from '../services/pendingOrdersService';
import { driveService } from '../services/driveService';
import { belongsToFirm } from '../utils/firmScope';
import DriveSelector from '../components/DriveSelector';
import SizePcsCftTallyTable from '../components/SizePcsCftTallyTable';
import PendingOrderPreviewModal from '../components/PendingOrderPreviewModal';
import LiquidNavbar from '../components/ui/liquid-glass-navbar';
import { clientMicroPdf } from '../utils/microPdfGenerator';
import { moduleWhatsApp } from '../utils/moduleWhatsAppSharer';
import { computeGrandTotals } from '../data/tallyDemoData';
import { excelExporter } from '../utils/excelExport';

export default function PendingOrders({ firm, onRefreshHistory, onOpenOrderConfirmation }) {
  const isAshapura = firm?.id === 'shashwat_ashapura_woods' || firm?.name?.toLowerCase().includes('ashapura');
  const firmName = firm?.name || (isAshapura ? 'SHASHWAT ASHAPURA WOODS' : 'SHASHWAT WOODS');

  // Sub-tabs: 'overview' | 'stock_in_out' | 'avg_analysis' | 'vendor_orders'
  const [activeSubTab, setActiveSubTab] = useState('overview');

  // Stock In / Out view filter: 'ALL' | 'STOCK_INPUT' | 'STOCK_OUTPUT'
  const [stockViewMode, setStockViewMode] = useState('ALL');

  // Data states (kept in sync with cloud sync / factory reset / demo reload)
  const [rawChallans, setRawChallans] = useState(() => pendingOrdersService.getChallans());
  const [rawVendorOrders, setRawVendorOrders] = useState(() => pendingOrdersService.getVendorOrders());
  const [rawAvgEntries, setRawAvgEntries] = useState(() => pendingOrdersService.getAvgEntries());

  const refreshPendingState = () => {
    setRawChallans(pendingOrdersService.getChallans());
    setRawVendorOrders(pendingOrdersService.getVendorOrders());
    setRawAvgEntries(pendingOrdersService.getAvgEntries());
  };

  useEffect(() => {
    refreshPendingState();
    const onSyncEvent = () => refreshPendingState();
    window.addEventListener('shashwat-work-logs-updated', onSyncEvent);
    window.addEventListener('shashwat-cloud-config-updated', onSyncEvent);
    window.addEventListener('focus', onSyncEvent);
    return () => {
      window.removeEventListener('shashwat-work-logs-updated', onSyncEvent);
      window.removeEventListener('shashwat-cloud-config-updated', onSyncEvent);
      window.removeEventListener('focus', onSyncEvent);
    };
  }, [firm?.id]);

  // Firm isolation: keep Shashwat Woods and Shashwat Ashapura Woods strictly separate
  const challans = useMemo(() => rawChallans.filter(c => belongsToFirm(c, firm?.id)), [rawChallans, firm?.id]);
  const vendorOrders = useMemo(() => rawVendorOrders.filter(o => belongsToFirm(o, firm?.id)), [rawVendorOrders, firm?.id]);
  const avgEntries = useMemo(() => rawAvgEntries.filter(a => belongsToFirm(a, firm?.id)), [rawAvgEntries, firm?.id]);
  const [voManualTotal, setVoManualTotal] = useState(false);

  const setChallans = (list) => setRawChallans(list);
  const setVendorOrders = (list) => setRawVendorOrders(list);
  const setAvgEntries = (list) => setRawAvgEntries(list);

  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [vendorStatusFilter, setVendorStatusFilter] = useState('ALL'); // ALL, PENDING, PARTIALLY_RECEIVED, COMPLETED
  const [driveFilter, setDriveFilter] = useState('ALL');

  // Preview Modal
  const [previewData, setPreviewData] = useState(null);
  const [previewType, setPreviewType] = useState('challan');

  // Modals
  const [showAddChallanModal, setShowAddChallanModal] = useState(false);
  const [editingChallan, setEditingChallan] = useState(null);
  const [showAddVendorModal, setShowAddVendorModal] = useState(false);
  const [editingVendorOrder, setEditingVendorOrder] = useState(null);

  // --------------------------------------------------------------------------
  // FORM STATES: STOCK IN / OUT
  // --------------------------------------------------------------------------
  const [chNo, setChNo] = useState('');
  const [chDate, setChDate] = useState(getTodayYMD(0));
  const [chMovement, setChMovement] = useState('STOCK_INPUT');
  const [chPartyName, setChPartyName] = useState('');
  const [chPartyPhone, setChPartyPhone] = useState('');
  const [chPartyAddress, setChPartyAddress] = useState('');
  const [chVehicleNo, setChVehicleNo] = useState('GJ-12-AZ-4821');
  const [chDriverName, setChDriverName] = useState('');
  const [chDriverPhone, setChDriverPhone] = useState('');
  const [chItemName, setChItemName] = useState('');
  const [chSku, setChSku] = useState('');
  const [chLength, setChLength] = useState('8');
  const [chWidth, setChWidth] = useState('3.875');
  const [chThickness, setChThickness] = useState('2.75');
  const [chThicknessUnit, setChThicknessUnit] = useState('mm');
  const [chPeace, setChPeace] = useState('100');
  const [chSqft, setChSqft] = useState('');
  const [chCft, setChCft] = useState('');
  const [chSpecifics, setChSpecifics] = useState('Grade A Kiln Seasoned');
  const [chDescription, setChDescription] = useState('');
  const [chDriveId, setChDriveId] = useState(() => driveService.getDefaultTargetDrive() || 'drive_a');
  const [chTallySections, setChTallySections] = useState([]);
  const [chExtraLines, setChExtraLines] = useState([]);

  const addChLine = () => setChExtraLines(prev => [...prev, { id: `ch-l-${Date.now()}-${prev.length}`, itemName: chItemName || '', length: chLength || '8', width: chWidth || '3.875', thickness: chThickness || '2.75', thicknessUnit: chThicknessUnit || 'mm', peace: '100' }]);
  const removeChLine = (idx) => setChExtraLines(prev => prev.filter((_, i) => i !== idx));
  const updateChLine = (idx, key, val) => setChExtraLines(prev => prev.map((r, i) => (i === idx ? { ...r, [key]: val } : r)));

  // --------------------------------------------------------------------------
  // FORM STATES: AVG (AVERAGE) CALCULATOR: Formula AVG = weighted / cft
  // --------------------------------------------------------------------------
  const [avgBatchRef, setAvgBatchRef] = useState('');
  const [avgDate, setAvgDate] = useState(getTodayYMD(0));
  const [avgItemName, setAvgItemName] = useState('');
  const [avgWeighted, setAvgWeighted] = useState('');
  const [avgCft, setAvgCft] = useState('');
  const [avgUnit, setAvgUnit] = useState('₹ / CFT');
  const [avgNotes, setAvgNotes] = useState('');
  const [avgDriveId, setAvgDriveId] = useState(() => driveService.getDefaultTargetDrive() || 'drive_a');
  const [avgResult, setAvgResult] = useState(0);
  const [editingAvgId, setEditingAvgId] = useState(null);

  // --------------------------------------------------------------------------
  // FORM STATES: VENDOR ORDERS
  // --------------------------------------------------------------------------
  const [voPoNumber, setVoPoNumber] = useState('');
  const [voOrderDate, setVoOrderDate] = useState(getTodayYMD(0));
  const [voExpectedDate, setVoExpectedDate] = useState(getTodayYMD(-5));
  const [voVendorName, setVoVendorName] = useState('');
  const [voContactPerson, setVoContactPerson] = useState('');
  const [voVendorPhone, setVoVendorPhone] = useState('');
  const [voVendorAddress, setVoVendorAddress] = useState('');
  const [voVendorGstin, setVoVendorGstin] = useState('');
  const [voItemName, setVoItemName] = useState('');
  const [voSku, setVoSku] = useState('');
  const [voLength, setVoLength] = useState('10');
  const [voWidth, setVoWidth] = useState('4');
  const [voThickness, setVoThickness] = useState('2');
  const [voThicknessUnit, setVoThicknessUnit] = useState('mm');
  const [voPeace, setVoPeace] = useState('500');
  const [voSqft, setVoSqft] = useState('');
  const [voCft, setVoCft] = useState('');
  const [voRate, setVoRate] = useState('');
  const [voTotalAmount, setVoTotalAmount] = useState('');
  const [voAdvancePaid, setVoAdvancePaid] = useState('');
  const [voPriority, setVoPriority] = useState('NORMAL');
  const [voStatus, setVoStatus] = useState('PENDING');
  const [voSpecifics, setVoSpecifics] = useState('Kiln Dried Construction Grade');
  const [voNotes, setVoNotes] = useState('');
  const [voDriveId, setVoDriveId] = useState(() => driveService.getDefaultTargetDrive() || 'drive_a');
  const [voTallySections, setVoTallySections] = useState([]);
  const [voExtraLines, setVoExtraLines] = useState([]);

  const addVoLine = () => setVoExtraLines(prev => [...prev, { id: `vo-l-${Date.now()}-${prev.length}`, itemName: voItemName || '', length: voLength || '10', width: voWidth || '4', thickness: voThickness || '2', thicknessUnit: voThicknessUnit || 'mm', peace: '100' }]);
  const removeVoLine = (idx) => setVoExtraLines(prev => prev.filter((_, i) => i !== idx));
  const updateVoLine = (idx, key, val) => setVoExtraLines(prev => prev.map((r, i) => (i === idx ? { ...r, [key]: val } : r)));

  // Auto-calculate Sq.Ft and CFT for Stock In / Out
  useEffect(() => {
    const l = parseFloat(chLength) || 0;
    const w = parseFloat(chWidth) || 0;
    const rawT = parseFloat(chThickness) || 0;
    const t = chThicknessUnit === 'mm' ? rawT / 25.4 : rawT;
    const p = chPeace !== '' ? (parseFloat(chPeace) ?? 0) : 1;
    if (l > 0 && w > 0) {
      setChSqft(((l * (w / 12)) * p).toFixed(2));
    } else {
      setChSqft('');
    }
    if (l > 0 && w > 0 && t > 0) {
      setChCft((((l * w * t) / 144) * p).toFixed(3));
    } else {
      setChCft('');
    }
  }, [chLength, chWidth, chThickness, chThicknessUnit, chPeace]);

  // Auto-calculate Sq.Ft and CFT for Vendor Orders
  useEffect(() => {
    const l = parseFloat(voLength) || 0;
    const w = parseFloat(voWidth) || 0;
    const rawT = parseFloat(voThickness) || 0;
    const t = voThicknessUnit === 'mm' ? rawT / 25.4 : rawT;
    const p = voPeace !== '' ? (parseFloat(voPeace) ?? 0) : 1;
    if (l > 0 && w > 0) {
      setVoSqft(((l * (w / 12)) * p).toFixed(2));
    } else {
      setVoSqft('');
    }
    if (l > 0 && w > 0 && t > 0) {
      setVoCft((((l * w * t) / 144) * p).toFixed(3));
    } else {
      setVoCft('');
    }
  }, [voLength, voWidth, voThickness, voThicknessUnit, voPeace]);

  // Auto-calculate valuation for Vendor Orders (updates cleanly until user manually overrides total)
  useEffect(() => {
    if (voManualTotal) return;
    const p = parseFloat(voPeace) || 0;
    const cftNum = parseFloat(voCft) || 0;
    const r = parseFloat(voRate) || 0;
    const qtyBasis = cftNum > 0 ? cftNum : p;
    const total = Math.round(qtyBasis * r);
    setVoTotalAmount(total > 0 ? String(total) : '');
  }, [voPeace, voCft, voRate, voManualTotal]);

  // Real-time calculation of AVG = weighted / cft
  useEffect(() => {
    const w = parseFloat(avgWeighted) || 0;
    const c = parseFloat(avgCft) || 0;
    if (c > 0) {
      setAvgResult(Number((w / c).toFixed(2)));
    } else {
      setAvgResult(0);
    }
  }, [avgWeighted, avgCft]);

  // --------------------------------------------------------------------------
  // KPI CALCULATIONS FOR OVERVIEW & ANALYTICS
  // --------------------------------------------------------------------------
  const inputChallans = useMemo(() => challans.filter(c => c.movement_type === 'STOCK_INPUT'), [challans]);
  const outputChallans = useMemo(() => challans.filter(c => c.movement_type === 'STOCK_OUTPUT'), [challans]);

  const kpis = useMemo(() => {
    const totalInputPcs = inputChallans.reduce((s, c) => s + (Number(c.peace) || 0), 0);
    const totalOutputPcs = outputChallans.reduce((s, c) => s + (Number(c.peace) || 0), 0);
    const totalInputCft = inputChallans.reduce((s, c) => s + (Number(c.cft) || 0), 0);
    const totalOutputCft = outputChallans.reduce((s, c) => s + (Number(c.cft) || 0), 0);

    const pendingPOs = vendorOrders.filter(o => o.status === 'PENDING' || o.status === 'PARTIALLY_RECEIVED');
    const totalPoAmount = vendorOrders.reduce((s, o) => s + (Number(o.total_amount) || 0), 0);
    const pendingPoAmount = pendingPOs.reduce((s, o) => s + (Number(o.total_amount) || 0), 0);
    const totalBalanceDue = vendorOrders.reduce((s, o) => s + (Number(o.balance_due) || 0), 0);
    const totalPoPcs = pendingPOs.reduce((s, o) => s + (Number(o.peace) || 0), 0);
    const totalPoCft = pendingPOs.reduce((s, o) => s + (Number(o.cft) || 0), 0);

    // Dynamic Average Calculations: matched population for pending POs
    const avgVendorRate = totalPoCft > 0 ? (pendingPoAmount / totalPoCft).toFixed(2) : '0.00';
    const overallAvgResult = (avgEntries.length > 0)
      ? (avgEntries.reduce((s, a) => s + (Number(a.avg) || 0), 0) / avgEntries.length).toFixed(2)
      : '0.00';

    return {
      challansCount: challans.length,
      inputChallansCount: inputChallans.length,
      outputChallansCount: outputChallans.length,
      totalInputPcs,
      totalOutputPcs,
      totalInputCft: totalInputCft.toFixed(2),
      totalOutputCft: totalOutputCft.toFixed(2),
      netCftBalance: (totalInputCft - totalOutputCft).toFixed(2),
      vendorOrdersCount: vendorOrders.length,
      pendingPOsCount: pendingPOs.length,
      totalPoAmount,
      totalBalanceDue,
      totalPoPcs,
      totalPoCft: totalPoCft.toFixed(2),
      avgVendorRate,
      overallAvgResult,
      avgEntriesCount: avgEntries.length
    };
  }, [challans, inputChallans, outputChallans, vendorOrders, avgEntries]);

  // --------------------------------------------------------------------------
  // ACTIONS: STOCK IN / OUT
  // --------------------------------------------------------------------------
  const handleOpenAddStockIn = () => {
    setChMovement('STOCK_INPUT');
    setChNo(`IN-2026-${Date.now().toString().slice(-4)}`);
    setShowAddChallanModal(true);
  };

  const handleOpenAddStockOut = () => {
    setChMovement('STOCK_OUTPUT');
    setChNo(`OUT-2026-${Date.now().toString().slice(-4)}`);
    setShowAddChallanModal(true);
  };

  const handleAddChallanSubmit = (e) => {
    e.preventDefault();
    if (!chPartyName.trim() || !chItemName.trim()) {
      alert('Party Name and Item Name are required');
      return;
    }

    let pCount = parseFloat(chPeace) || 1;
    let finalCft = chCft;
    if (chTallySections && chTallySections.length > 0) {
      const grand = computeGrandTotals(chTallySections);
      if (grand.grandPcs > 0) pCount = grand.grandPcs;
      if (grand.grandCft > 0) finalCft = grand.grandCft.toFixed(2);
    }

    const created = pendingOrdersService.addChallan({
      challan_number: chNo.trim() || `${chMovement === 'STOCK_INPUT' ? 'IN' : 'OUT'}-2026-${Date.now().toString().slice(-4)}`,
      challan_date: chDate,
      movement_type: chMovement,
      firm_id: firm?.id || 'shashwat_woods',
      party_name: chPartyName.trim(),
      party_phone: chPartyPhone.trim(),
      party_address: chPartyAddress.trim(),
      vehicle_no: chVehicleNo.trim(),
      driver_name: chDriverName.trim(),
      driver_phone: chDriverPhone.trim(),
      item_name: chItemName.trim(),
      sku: chSku.trim() || 'STOCK-ITEM',
      length: chLength,
      width: chWidth,
      thickness: chThickness,
      thickness_unit: chThicknessUnit,
      peace: pCount,
      pieces: pCount,
      sqft: chSqft,
      cft: finalCft,
      specifics: chSpecifics.trim(),
      description: chDescription.trim(),
      drive_id: chDriveId,
      tally_sections: chTallySections,
      tally_date: chDate,
      status: 'VERIFIED'
    });

    chExtraLines.forEach((line, idx) => {
      const lName = (line.itemName || chItemName || '').trim();
      if (!lName) return;
      const lL = parseFloat(line.length) || 0;
      const lW = parseFloat(line.width) || 0;
      const rawT = parseFloat(line.thickness) || 0;
      const lU = line.thicknessUnit || 'mm';
      const lT = lU === 'mm' ? rawT / 25.4 : rawT;
      const lP = parseFloat(line.peace) || 1;
      const lSq = lL > 0 && lW > 0 ? ((lL * (lW / 12)) * lP).toFixed(2) : '';
      const lCft = lL > 0 && lW > 0 && lT > 0 ? (((lL * lW * lT) / 144) * lP).toFixed(3) : '';
      pendingOrdersService.addChallan({
        challan_number: `${created.challan_number}-${idx + 2}`,
        challan_date: chDate,
        movement_type: chMovement,
        firm_id: firm?.id || 'shashwat_woods',
        party_name: chPartyName.trim(),
        party_phone: chPartyPhone.trim(),
        party_address: chPartyAddress.trim(),
        vehicle_no: chVehicleNo.trim(),
        driver_name: chDriverName.trim(),
        driver_phone: chDriverPhone.trim(),
        item_name: lName,
        sku: chSku.trim() || `STOCK-${idx + 2}`,
        length: line.length,
        width: line.width,
        thickness: line.thickness,
        thickness_unit: lU,
        peace: lP,
        pieces: lP,
        sqft: lSq,
        cft: lCft,
        specifics: chSpecifics.trim(),
        description: chDescription.trim(),
        drive_id: chDriveId,
        tally_date: chDate,
        status: 'VERIFIED'
      });
    });

    setChallans(pendingOrdersService.getChallans());
    setShowAddChallanModal(false);
    if (onRefreshHistory) onRefreshHistory();

    // Reset form
    setChNo('');
    setChPartyName('');
    setChPartyPhone('');
    setChItemName('');
    setChTallySections([]);
    setChExtraLines([]);
  };

  const handleDeleteChallan = async (id) => {
    if (confirm('Are you sure you want to delete this record?')) {
      const res = await pendingOrdersService.deleteChallan(id);
      setChallans(pendingOrdersService.getChallans());
      if (res?.error) {
        alert(`Deleted on this device, but the server delete failed (${res.error.message}). Please check your connection and delete it again so it is removed everywhere.`);
      }
      if (onRefreshHistory) onRefreshHistory();
    }
  };

  // --------------------------------------------------------------------------
  // ACTIONS: AVG (AVERAGE) CALCULATOR & ANALYSIS
  // --------------------------------------------------------------------------
  const handleAddAvgSubmit = (e) => {
    e.preventDefault();
    const w = parseFloat(avgWeighted);
    const c = parseFloat(avgCft);
    if (!w || !c || c <= 0) {
      alert('Please enter valid Weighted Value and CFT (> 0) to calculate AVG = weighted / cft.');
      return;
    }

    const payload = {
      batch_ref: avgBatchRef.trim() || `AVG-${Date.now().toString().slice(-4)}`,
      date: avgDate,
      item_name: avgItemName.trim() || 'Consignment Analysis',
      weighted_value: w,
      cft: c,
      unit: avgUnit,
      notes: avgNotes.trim(),
      drive_id: avgDriveId,
      firm_id: firm?.id || 'shashwat_woods'
    };

    if (editingAvgId) {
      const updated = pendingOrdersService.updateAvgEntry(editingAvgId, payload);
      setAvgEntries(pendingOrdersService.getAvgEntries());
      if (onRefreshHistory) onRefreshHistory();
      setAvgBatchRef('');
      setAvgItemName('');
      setAvgWeighted('');
      setAvgCft('');
      setAvgNotes('');
      setEditingAvgId(null);
      alert(`✅ AVG Calculation Updated: ${updated?.avg} ${updated?.unit} recorded into ${String(updated?.drive_id || '').toUpperCase()}.`);
      return;
    }

    const created = pendingOrdersService.addAvgEntry(payload);

    setAvgEntries(pendingOrdersService.getAvgEntries());
    if (onRefreshHistory) onRefreshHistory();

    // Reset form
    setAvgBatchRef('');
    setAvgItemName('');
    setAvgWeighted('');
    setAvgCft('');
    setAvgNotes('');
    alert(`✅ AVG Calculation Saved: ${created.avg} ${created.unit} recorded into ${created.drive_id.toUpperCase()}.`);
  };

  const handleEditAvg = (entry) => {
    setEditingAvgId(entry.id);
    setAvgDate(entry.date || getTodayYMD(0));
    setAvgBatchRef(entry.batch_ref || '');
    setAvgItemName(entry.item_name || '');
    setAvgWeighted(String(entry.weighted_value ?? ''));
    setAvgCft(String(entry.cft ?? ''));
    setAvgUnit(entry.unit || '₹ / CFT');
    setAvgNotes(entry.notes || '');
    setAvgDriveId(entry.drive_id || driveService.getDefaultTargetDrive() || 'drive_a');
    setTimeout(() => {
      document.getElementById('avg-entry-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleDeleteAvg = async (id) => {
    if (confirm('Are you sure you want to delete this AVG analysis record?')) {
      const res = await pendingOrdersService.deleteAvgEntry(id);
      setAvgEntries(pendingOrdersService.getAvgEntries());
      if (res?.error) {
        alert(`Deleted on this device, but the server delete failed (${res.error.message}). Please check your connection and delete it again so it is removed everywhere.`);
      }
      if (onRefreshHistory) onRefreshHistory();
    }
  };

  const handleDownloadAvgPdf = (entry) => {
    clientMicroPdf.downloadAvgPdf({ entry, firm });
  };

  const handleShareAvgWhatsApp = (entry) => {
    moduleWhatsApp.shareAvgReport({ entry, firm });
  };

  // Quick fill AVG from Stock In / Out or Vendor Order
  const handleQuickFillAvgFromStockIn = () => {
    if (inputChallans.length > 0) {
      const first = inputChallans[0];
      setAvgBatchRef(`AVG-${first.challan_number}`);
      setAvgItemName(first.item_name);
      setAvgCft(first.cft?.toString() || '100');
      // Approximate weighted value (e.g. Rate * CFT or Pcs * weight)
      setAvgWeighted((parseFloat(first.cft || 100) * 500).toString());
      setAvgUnit('₹ / CFT');
    }
  };

  const handleQuickFillAvgFromVendorOrder = () => {
    if (vendorOrders.length > 0) {
      const first = vendorOrders[0];
      setAvgBatchRef(`AVG-${first.po_number}`);
      setAvgItemName(first.item_name);
      setAvgWeighted(first.total_amount?.toString() || '500000');
      setAvgCft(first.cft?.toString() || '1000');
      setAvgUnit('₹ / CFT');
    }
  };

  // --------------------------------------------------------------------------
  // ACTIONS: VENDOR ORDER
  // --------------------------------------------------------------------------
  const handleAddVendorSubmit = (e) => {
    e.preventDefault();
    if (!voVendorName.trim() || !voItemName.trim()) {
      alert('Vendor Name and Material Name are required');
      return;
    }

    let pCount = parseFloat(voPeace) || 1;
    let finalCft = voCft;
    if (voTallySections && voTallySections.length > 0) {
      const grand = computeGrandTotals(voTallySections);
      if (grand.grandPcs > 0) pCount = grand.grandPcs;
      if (grand.grandCft > 0) finalCft = grand.grandCft.toFixed(2);
    }

    const tAmount = parseFloat(voTotalAmount) || 0;
    const adv = parseFloat(voAdvancePaid) || 0;
    const bal = Math.max(0, tAmount - adv);

    const created = pendingOrdersService.addVendorOrder({
      po_number: voPoNumber.trim() || `PO-VND-2026-${Date.now().toString().slice(-4)}`,
      order_date: voOrderDate,
      expected_delivery_date: voExpectedDate,
      firm_id: firm?.id || 'shashwat_woods',
      vendor_name: voVendorName.trim(),
      contact_person: voContactPerson.trim(),
      vendor_phone: voVendorPhone.trim(),
      vendor_address: voVendorAddress.trim(),
      vendor_gstin: voVendorGstin.trim(),
      item_name: voItemName.trim(),
      sku: voSku.trim() || 'VND-ITEM',
      length: voLength,
      width: voWidth,
      thickness: voThickness,
      thickness_unit: voThicknessUnit,
      peace: pCount,
      pieces: pCount,
      sqft: voSqft,
      cft: finalCft,
      rate: parseFloat(voRate) || 0,
      total_amount: tAmount,
      advance_paid: adv,
      balance_due: bal,
      priority: voPriority,
      status: voStatus,
      specifics: voSpecifics.trim(),
      notes: voNotes.trim(),
      drive_id: voDriveId,
      tally_sections: voTallySections,
      tally_date: voOrderDate
    });

    voExtraLines.forEach((line, idx) => {
      const lName = (line.itemName || voItemName || '').trim();
      if (!lName) return;
      const lL = parseFloat(line.length) || 0;
      const lW = parseFloat(line.width) || 0;
      const rawT = parseFloat(line.thickness) || 0;
      const lU = line.thicknessUnit || 'mm';
      const lT = lU === 'mm' ? rawT / 25.4 : rawT;
      const lP = parseFloat(line.peace) || 1;
      const lSq = lL > 0 && lW > 0 ? ((lL * (lW / 12)) * lP).toFixed(2) : '';
      const lCft = lL > 0 && lW > 0 && lT > 0 ? (((lL * lW * lT) / 144) * lP).toFixed(3) : '';
      pendingOrdersService.addVendorOrder({
        po_number: `${created.po_number}-${idx + 2}`,
        order_date: voOrderDate,
        expected_delivery_date: voExpectedDate,
        firm_id: firm?.id || 'shashwat_woods',
        vendor_name: voVendorName.trim(),
        contact_person: voContactPerson.trim(),
        vendor_phone: voVendorPhone.trim(),
        vendor_address: voVendorAddress.trim(),
        vendor_gstin: voVendorGstin.trim(),
        item_name: lName,
        sku: voSku.trim() || `VND-${idx + 2}`,
        length: line.length,
        width: line.width,
        thickness: line.thickness,
        thickness_unit: lU,
        peace: lP,
        pieces: lP,
        sqft: lSq,
        cft: lCft,
        rate: parseFloat(voRate) || 0,
        total_amount: 0,
        advance_paid: 0,
        balance_due: 0,
        priority: voPriority,
        status: voStatus,
        specifics: voSpecifics.trim(),
        notes: voNotes.trim(),
        drive_id: voDriveId,
        tally_date: voOrderDate
      });
    });

    setVendorOrders(pendingOrdersService.getVendorOrders());
    setShowAddVendorModal(false);
    if (onRefreshHistory) onRefreshHistory();

    // Reset form
    setVoPoNumber('');
    setVoVendorName('');
    setVoContactPerson('');
    setVoVendorPhone('');
    setVoVendorAddress('');
    setVoVendorGstin('');
    setVoItemName('');
    setVoRate('');
    setVoTotalAmount('');
    setVoAdvancePaid('');
    setVoNotes('');
    setVoManualTotal(false);
    setVoTallySections([]);
    setVoExtraLines([]);
  };

  const handleDeleteVendorOrder = async (id) => {
    if (confirm('Are you sure you want to delete this vendor pending order?')) {
      const res = await pendingOrdersService.deleteVendorOrder(id);
      setVendorOrders(pendingOrdersService.getVendorOrders());
      if (res?.error) {
        alert(`Deleted on this device, but the server delete failed (${res.error.message}). Please check your connection and delete it again so it is removed everywhere.`);
      }
      if (onRefreshHistory) onRefreshHistory();
    }
  };

  // Filtered Stock In / Out
  const filteredChallans = useMemo(() => {
    return challans.filter(c => {
      const matchesSearch = 
        (c.challan_number || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.party_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.item_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.vehicle_no || '').toLowerCase().includes(searchTerm.toLowerCase());
      const matchesMov = stockViewMode === 'ALL' || c.movement_type === stockViewMode;
      const matchesDrive = driveFilter === 'ALL' || c.drive_id === driveFilter;
      return matchesSearch && matchesMov && matchesDrive;
    });
  }, [challans, searchTerm, stockViewMode, driveFilter]);

  // Filtered Vendor Orders
  const filteredVendorOrders = useMemo(() => {
    return vendorOrders.filter(o => {
      const matchesSearch = 
        (o.po_number || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (o.vendor_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (o.item_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (o.contact_person || '').toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = vendorStatusFilter === 'ALL' || o.status === vendorStatusFilter;
      const matchesDrive = driveFilter === 'ALL' || o.drive_id === driveFilter;
      return matchesSearch && matchesStatus && matchesDrive;
    });
  }, [vendorOrders, searchTerm, vendorStatusFilter, driveFilter]);

  // Filtered AVG Entries
  const filteredAvgEntries = useMemo(() => {
    return avgEntries.filter(a => {
      const matchesSearch =
        (a.batch_ref || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (a.item_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (a.notes || '').toLowerCase().includes(searchTerm.toLowerCase());
      const matchesDrive = driveFilter === 'ALL' || a.drive_id === driveFilter;
      return matchesSearch && matchesDrive;
    });
  }, [avgEntries, searchTerm, driveFilter]);

  // Navigation Tabs definition (No Part 1 or Part 2 text!)
  const subTabs = [
    { id: 'overview', label: '📊 Overview', fx: 'glow' },
    { id: 'stock_in_out', label: '🚚 Stock In / Out', fx: 'drop' },
    { id: 'avg_analysis', label: '📐 Avg (Average)', fx: 'spin' },
    { id: 'vendor_orders', label: '🏢 Vendor Pending Orders', fx: 'pop' }
  ];
  const activeSubTabIdx = Math.max(0, subTabs.findIndex(t => t.id === activeSubTab));

  return (
    <div className="space-y-6">
      {/* Print-Only Auspicious Header for Pending Orders */}
      <div className="hidden print:block text-center mb-5 pb-3 border-b-2 border-slate-900">
        <p className="text-sm font-black text-red-600 tracking-widest font-serif mb-1">
          ॥ श्री गणेशाय नमः ॥
        </p>
        <h1 className="text-2xl font-black text-slate-900 uppercase tracking-wide">
          {firmName}
        </h1>
        <p className="text-xs font-bold text-slate-700 uppercase tracking-wider mt-0.5">
          Pending Orders, Stock In/Out &amp; Procurement Register
        </p>
        <p className="text-[11px] font-mono text-slate-600 mt-1">
          Printed: {new Date().toLocaleDateString('en-IN')}
        </p>
      </div>

      {/* ===================================================================== */}
      {/* 1. MODULE BANNER (SHASHWAT TERRACOTTA & TEAK WOOD THEME)               */}
      {/* ===================================================================== */}
      <div className="bg-gradient-to-r from-[#2E0F07] via-[#5C2314] to-[#BD5338] rounded-2xl p-6 text-white shadow-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border border-[#BD5338]/30 no-print">
        <div>
          <div className="flex items-center space-x-2">
            <span className="p-2 rounded-xl bg-white/10 text-[#F7D6CB] border border-[#DE886D]/40">
              <Clock className="w-5 h-5" />
            </span>
            <span className="text-xs font-mono font-black tracking-wider text-[#F7D6CB] uppercase">
              {firmName} &bull; INDEPENDENT DATA MODULE
            </span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white mt-1">
            Pending Orders Management
          </h1>
          <p className="text-xs text-slate-100 font-medium mt-1.5 max-w-2xl leading-relaxed">
            Separate Stock In &amp; Stock Out tracking, authentic multi-size measurement tallies, Avg (Average = weighted / cft) analysis, vendor procurement register, and direct multi-drive cloud archiving.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenOrderConfirmation && onOpenOrderConfirmation({
              firmName,
              customerName: 'Shashwat Woods',
              state: 'Gujarat',
              deliveryDays: '7 days',
              paymentTerms: '45 days from the date of dispatch'
            })}
            className="flex items-center space-x-1.5 px-3 py-2 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white rounded-xl text-xs font-black transition shadow-xs cursor-pointer"
            title="Create Official Order Confirmation (OC) PDF & Excel"
          >
            <FileSpreadsheet className="w-4 h-4 text-amber-200" />
            <span>+ Order Confirmation (OC)</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAddStockIn}
            className="flex items-center space-x-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            title="Record Material Inward"
          >
            <ArrowDownRight className="w-4 h-4 text-emerald-200" />
            <span>+ Stock In (+)</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAddStockOut}
            className="flex items-center space-x-1.5 px-3 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            title="Record Material Dispatch"
          >
            <ArrowUpRight className="w-4 h-4 text-rose-200" />
            <span>+ Stock Out (-)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('avg_analysis')}
            className="flex items-center space-x-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            title="Formula: AVG = weighted / cft"
          >
            <Calculator className="w-4 h-4 text-indigo-200" />
            <span>Avg Calculator</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddVendorModal(true)}
            className="flex items-center space-x-1.5 px-3 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Vendor Order</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center space-x-1.5 px-3 py-2 bg-white hover:bg-slate-100 text-slate-900 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            title="Print Pending Orders & Stock Sheet"
          >
            <Printer className="w-4 h-4 text-[#BD5338]" />
            <span>Print Sheet</span>
          </button>

          <button
            type="button"
            onClick={() => excelExporter.exportPendingOrdersOverviewToExcel({ challans, avgEntries, vendorOrders, firm })}
            className="flex items-center space-x-1.5 px-3 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            title="Download multi-sheet Excel workbook of entire module"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-200" />
            <span>Export to Excel</span>
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 2. LIQUID GLASS SUB-NAVBAR (No Part 1 / Part 2)                       */}
      {/* ===================================================================== */}
      <div className="overflow-x-auto overflow-y-hidden no-scrollbar py-2 px-1 max-w-full no-print">
        <LiquidNavbar
          tone="light"
          sound={false}
          active={activeSubTabIdx}
          onChange={(idx) => {
            if (subTabs[idx]) setActiveSubTab(subTabs[idx].id);
          }}
          items={subTabs}
        />
      </div>

      {/* ===================================================================== */}
      {/* SUB-VIEW 1: OVERVIEW / DASHBOARD                                      */}
      {/* ===================================================================== */}
      {activeSubTab === 'overview' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          
          {/* Top KPI Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {/* 1. Inward Stock */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Stock In (Input)</span>
              <span className="text-xl font-black text-emerald-700 font-mono mt-1 block">
                {kpis.inputChallansCount} <span className="text-xs font-normal text-slate-500">Entries</span>
              </span>
              <span className="text-[11px] text-emerald-800 font-bold font-mono block mt-0.5">
                +{kpis.totalInputPcs.toLocaleString('en-IN')} Pcs &bull; {kpis.totalInputCft} CFT
              </span>
            </div>

            {/* 2. Outward Stock */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Stock Out (Output)</span>
              <span className="text-xl font-black text-rose-700 font-mono mt-1 block">
                {kpis.outputChallansCount} <span className="text-xs font-normal text-slate-500">Entries</span>
              </span>
              <span className="text-[11px] text-rose-800 font-bold font-mono block mt-0.5">
                -{kpis.totalOutputPcs.toLocaleString('en-IN')} Pcs &bull; {kpis.totalOutputCft} CFT
              </span>
            </div>

            {/* 3. Average Metric (AVG = weighted / cft) */}
            <div className="bg-white p-4 rounded-xl border border-indigo-200 shadow-2xs bg-indigo-50/20">
              <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider block flex items-center gap-1">
                <Calculator className="w-3 h-3 text-indigo-600" />
                Avg (Average)
              </span>
              <span className="text-xl font-black text-indigo-800 font-mono mt-1 block">
                {kpis.avgVendorRate} <span className="text-xs font-normal text-slate-600">₹/CFT</span>
              </span>
              <span className="text-[10px] text-indigo-600 font-mono font-bold block mt-0.5">
                Formula: AVG = weighted / cft
              </span>
            </div>

            {/* 4. Total Volume Pending */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Pending PO Volume</span>
              <span className="text-xl font-black text-blue-700 font-mono mt-1 block">
                {kpis.totalPoCft} <span className="text-xs font-normal text-slate-500">CFT</span>
              </span>
              <span className="text-[10px] text-blue-600 font-medium block mt-0.5">
                Across {kpis.pendingPOsCount} pending orders
              </span>
            </div>

            {/* 5. Total Order Valuation */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total PO Value</span>
              <span className="text-xl font-black text-slate-900 font-mono mt-1 block">
                ₹{(kpis.totalPoAmount / 100000).toFixed(2)}L
              </span>
              <span className="text-[10px] text-slate-500 font-medium block mt-0.5">
                ₹{kpis.totalPoAmount.toLocaleString('en-IN')} gross
              </span>
            </div>

            {/* 6. Balance Due to Vendors */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Balance Payable</span>
              <span className="text-xl font-black text-rose-800 font-mono mt-1 block">
                ₹{(kpis.totalBalanceDue / 100000).toFixed(2)}L
              </span>
              <span className="text-[11px] font-bold text-rose-600 font-mono block mt-0.5">
                ₹{kpis.totalBalanceDue.toLocaleString('en-IN')} Due
              </span>
            </div>
          </div>

          {/* Quick Shortcuts & Storage Drives Banner */}
          <div className="bg-gradient-to-r from-blue-900 to-slate-900 rounded-xl p-4 text-white shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="p-2 rounded-lg bg-blue-500/20 text-blue-300">
                <HardDrive className="w-5 h-5" />
              </span>
              <div>
                <span className="text-xs font-black uppercase tracking-wider block">Multi-Drive Cloud Storage Architecture</span>
                <span className="text-[11px] text-blue-200">
                  Every stock inward/outward note, AVG calculation, and PO document saves to your chosen 25 GB pool Drive (A-H).
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => excelExporter.exportPendingOrdersOverviewToExcel({ challans, avgEntries, vendorOrders, firm })}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow-xs"
                title="Download entire Pending Orders register as Excel (.xlsx)"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-200" />
                <span>Export Overview (Excel)</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('stock_in_out')}
                className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-bold transition cursor-pointer"
              >
                Stock In / Out &rarr;
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('avg_analysis')}
                className="px-3 py-1.5 bg-indigo-500 hover:bg-indigo-400 text-white rounded-lg text-xs font-bold transition cursor-pointer"
              >
                Avg Calculator &rarr;
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('vendor_orders')}
                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg text-xs font-bold transition cursor-pointer"
              >
                Vendor Orders &rarr;
              </button>
            </div>
          </div>

          {/* Dual Feed: Recent Stock In/Out & Recent Vendor Orders */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Left: Recent Stock In / Out */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <ArrowLeftRight className="w-4 h-4 text-blue-600" />
                  Recent Stock In / Out
                </span>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('stock_in_out')}
                  className="text-[11px] text-blue-600 font-bold hover:underline"
                >
                  View All ({challans.length}) &rarr;
                </button>
              </div>

              <div className="space-y-2.5">
                {challans.slice(0, 3).map(c => (
                  <div 
                    key={c.id}
                    onClick={() => {
                      setPreviewData(c);
                      setPreviewType('challan');
                    }}
                    className="p-3 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 transition cursor-pointer flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded font-mono ${
                          c.movement_type === 'STOCK_INPUT' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}>
                          {c.movement_type === 'STOCK_INPUT' ? '📥 STOCK IN' : '📤 STOCK OUT'}
                        </span>
                        <span className="text-xs font-mono font-bold text-slate-900">{c.challan_number}</span>
                        <span className="text-[10px] text-slate-400 font-medium">📅 {c.challan_date}</span>
                      </div>
                      <p className="text-xs font-bold text-slate-800 mt-1">{c.item_name}</p>
                      <p className="text-[11px] text-slate-500">Party: {c.party_name}</p>
                    </div>

                    <div className="text-right">
                      <span className="text-xs font-mono font-black text-blue-900 block">
                        {Number(c.peace || 1).toLocaleString('en-IN')} Pcs
                      </span>
                      <span className="text-[10px] font-mono text-slate-500 block">
                        {c.cft || '-'} CFT
                      </span>
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 font-mono mt-1 inline-block">
                        💾 {(c.drive_id || 'drive_a').replace('_', ' ').toUpperCase()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Recent Vendor Orders */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-amber-600" />
                  Recent Vendor Pending Orders
                </span>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('vendor_orders')}
                  className="text-[11px] text-amber-700 font-bold hover:underline"
                >
                  View All ({vendorOrders.length}) &rarr;
                </button>
              </div>

              <div className="space-y-2.5">
                {vendorOrders.slice(0, 3).map(o => (
                  <div 
                    key={o.id}
                    onClick={() => {
                      setPreviewData(o);
                      setPreviewType('vendor_order');
                    }}
                    className="p-3 rounded-lg border border-slate-200 hover:border-amber-300 hover:bg-amber-50/40 transition cursor-pointer flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded font-mono ${
                          o.status === 'PENDING' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {o.status}
                        </span>
                        <span className="text-xs font-mono font-bold text-slate-900">{o.po_number}</span>
                        <span className="text-[10px] text-slate-400 font-medium">Due: {o.expected_delivery_date}</span>
                      </div>
                      <p className="text-xs font-bold text-slate-800 mt-1">{o.vendor_name}</p>
                      <p className="text-[11px] text-slate-500">Material: {o.item_name}</p>
                    </div>

                    <div className="text-right">
                      <span className="text-xs font-mono font-black text-rose-800 block">
                        ₹{Number(o.balance_due || 0).toLocaleString('en-IN')} Due
                      </span>
                      <span className="text-[10px] font-mono text-slate-500 block">
                        Total ₹{Number(o.total_amount || 0).toLocaleString('en-IN')}
                      </span>
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 font-mono mt-1 inline-block">
                        💾 {(o.drive_id || 'drive_a').replace('_', ' ').toUpperCase()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-VIEW 2: STOCK IN / OUT (Distinct In & Out Views)                  */}
      {/* ===================================================================== */}
      {activeSubTab === 'stock_in_out' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          
          {/* Distinct Segmented Controls for In and Out */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            
            {/* Segmented Switcher for Distinct In & Out */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setStockViewMode('ALL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  stockViewMode === 'ALL'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Movements ({challans.length})
              </button>

              <button
                type="button"
                onClick={() => setStockViewMode('STOCK_INPUT')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  stockViewMode === 'STOCK_INPUT'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                <ArrowDownRight className="w-3.5 h-3.5" />
                <span>Stock In ({inputChallans.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setStockViewMode('STOCK_OUTPUT')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  stockViewMode === 'STOCK_OUTPUT'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-rose-700 hover:bg-rose-50'
                }`}
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>Stock Out ({outputChallans.length})</span>
              </button>
            </div>

            {/* Quick In / Out Action Buttons */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleOpenAddStockIn}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
              >
                <ArrowDownRight className="w-4 h-4 text-emerald-200" />
                <span>+ Stock In (+)</span>
              </button>

              <button
                type="button"
                onClick={handleOpenAddStockOut}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
              >
                <ArrowUpRight className="w-4 h-4 text-rose-200" />
                <span>+ Stock Out (-)</span>
              </button>
            </div>
          </div>

          {/* Search & Cloud Drive Filters */}
          <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search by Reference, Party, Material, Vehicle..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium"
              />
            </div>

            <select
              value={driveFilter}
              onChange={(e) => setDriveFilter(e.target.value)}
              className="text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg font-bold font-mono"
            >
              <option value="ALL">All Cloud Drives</option>
              <option value="drive_a">💾 Drive A (Primary - 25 GB pool)</option>
              <option value="drive_b">💾 Drive B (Secondary - 25 GB pool)</option>
              <option value="drive_c">💾 Drive C (Archive - 25 GB pool)</option>
              <option value="drive_d">💾 Drive D (Backup - 25 GB pool)</option>
              <option value="drive_e">💾 Drive E (Extended - 25 GB pool)</option>
              <option value="drive_f">💾 Drive F (Extended - 25 GB pool)</option>
              <option value="drive_g">💾 Drive G (Extended - 25 GB pool)</option>
              <option value="drive_h">💾 Drive H (Extended - 25 GB pool)</option>
              <option value="recycle_bin">🗑 Drive I (Recycle Bin)</option>
            </select>

            <button
              type="button"
              onClick={() => excelExporter.exportStockInOutToExcel({ challans: filteredChallans, firm, type: stockViewMode })}
              className="flex items-center space-x-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer shrink-0"
              title="Download Stock In/Out register as Excel (.xlsx)"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-200" />
              <span>Export Excel</span>
            </button>
          </div>

          {/* Stock In / Out Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto max-h-[54vh] min-h-[240px] overflow-y-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px] shadow-2xs">
                  <tr>
                    <th className="py-3 px-3.5">Ref &amp; Date</th>
                    <th className="py-3 px-3.5">Movement Type</th>
                    <th className="py-3 px-3.5">
                      {stockViewMode === 'STOCK_INPUT' ? 'Supplier / Source' : (stockViewMode === 'STOCK_OUTPUT' ? 'Customer / Consignee' : 'Party / Consignee')}
                    </th>
                    <th className="py-3 px-3.5">Vehicle &amp; Driver</th>
                    <th className="py-3 px-3.5">Material &amp; Dimensions</th>
                    <th className="py-3 px-3.5 text-right">Pcs</th>
                    <th className="py-3 px-3.5 text-right">CFT Volume</th>
                    <th className="py-3 px-3.5 text-center">Drive</th>
                    <th className="py-3 px-3.5 text-center no-print">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredChallans.length === 0 ? (
                    <tr>
                      <td colSpan="9" className="py-10 text-center text-slate-400">
                        No stock records found for this view. Click &quot;+ Stock In&quot; or &quot;+ Stock Out&quot; above.
                      </td>
                    </tr>
                  ) : (
                    filteredChallans.map((c) => {
                      const isIn = c.movement_type === 'STOCK_INPUT';
                      return (
                        <tr key={c.id} className="hover:bg-slate-50/80 transition">
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <span className="font-mono font-bold text-slate-900 block">{c.challan_number}</span>
                            <span className="text-[10px] text-slate-500">📅 {c.challan_date}</span>
                          </td>

                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1 font-mono text-[10px] font-bold px-2 py-0.5 rounded border ${
                              isIn ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-rose-50 text-rose-800 border-rose-300'
                            }`}>
                              {isIn ? <ArrowDownRight className="w-3 h-3 text-emerald-600" /> : <ArrowUpRight className="w-3 h-3 text-rose-600" />}
                              {isIn ? 'STOCK IN (INPUT)' : 'STOCK OUT (OUTPUT)'}
                            </span>
                          </td>

                          <td className="py-3 px-3.5 max-w-xs">
                            <span className="font-bold text-slate-900 block truncate">{c.party_name}</span>
                            <span className="text-[10px] text-slate-500 truncate block">{c.party_address || '-'}</span>
                          </td>

                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <span className="font-mono font-bold text-slate-800 block">🚛 {c.vehicle_no || '-'}</span>
                            <span className="text-[10px] text-slate-500">Driver: {c.driver_name || '-'}</span>
                          </td>

                          <td className="py-3 px-3.5 max-w-xs">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-slate-900">{c.item_name}</span>
                              {c.tally_sections?.length > 0 && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-blue-100 text-blue-900 border border-blue-300 font-mono">
                                  📐 {c.tally_sections.length} Tally Sections
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] font-mono text-slate-500 block">
                              {c.length}ft × {c.width}&quot; × {c.thickness}{c.thickness_unit || 'mm'} &bull; {c.specifics || '-'}
                            </span>
                          </td>

                          <td className="py-3 px-3.5 text-right font-mono font-bold whitespace-nowrap">
                            <span className={isIn ? 'text-emerald-700' : 'text-rose-700'}>
                              {isIn ? '+' : '-'}{Number(c.peace || 1).toLocaleString('en-IN')}
                            </span>
                          </td>

                          <td className="py-3 px-3.5 text-right font-mono font-bold whitespace-nowrap">
                            <span className="text-slate-900">{c.cft || '-'} CFT</span>
                          </td>

                          <td className="py-3 px-3.5 text-center whitespace-nowrap">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-mono">
                              💾 {(c.drive_id || 'drive_a').replace('_', ' ').toUpperCase()}
                            </span>
                          </td>

                          <td className="py-3 px-3.5 text-center whitespace-nowrap no-print">
                            <div className="flex items-center justify-center gap-1.5">
                              {/* Preview Eye */}
                              <button
                                type="button"
                                onClick={() => {
                                  setPreviewData(c);
                                  setPreviewType('challan');
                                }}
                                className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition cursor-pointer"
                                title="Preview Document"
                              >
                                <Eye className="w-4 h-4" />
                              </button>

                              {/* Download PDF */}
                              <button
                                type="button"
                                onClick={() => clientMicroPdf.downloadChallanPdf({ challan: c, firm })}
                                className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded transition cursor-pointer"
                                title="Download PDF"
                              >
                                <Download className="w-4 h-4" />
                              </button>

                              {/* Share PDF via WhatsApp */}
                              <button
                                type="button"
                                onClick={() => moduleWhatsApp.sharePendingOrder({ type: 'challan', data: c, firm })}
                                className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded transition cursor-pointer"
                                title="Share Challan PDF on WhatsApp"
                              >
                                <Send className="w-3.5 h-3.5" />
                              </button>

                              {/* Download Excel */}
                              <button
                                type="button"
                                onClick={() => excelExporter.exportSingleChallanToExcel({ challan: c, firm })}
                                className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded transition cursor-pointer"
                                title="Download Excel (.xlsx)"
                              >
                                <FileSpreadsheet className="w-4 h-4" />
                              </button>

                              {/* Generate Order Confirmation (OC) */}
                              <button
                                type="button"
                                onClick={() => onOpenOrderConfirmation && onOpenOrderConfirmation({
                                  firmName,
                                  ocNumber: `OC/26-27/${c.challan_number || '0129'}`,
                                  customerName: c.party_name || firmName,
                                  phone: c.party_phone || c.driver_phone || c.contact_phone || '+91 9825363210',
                                  deliveryDays: '7 days',
                                  paymentTerms: '45 days from the date of dispatch',
                                  driveId: c.drive_id || 'drive_a',
                                  items: [{
                                    species: c.species || c.item_name || 'Nz/pine',
                                    width: c.width ? `${c.width}"` : '4.0"',
                                    thickness: c.thickness ? `${c.thickness}${c.thickness_unit || 'mm'}` : '1.0mm',
                                    length: c.length ? `${c.length}'` : "16.0'",
                                    pcs: Number(c.peace ?? c.pieces ?? 100),
                                    cft: Number(c.cft || 0),
                                    rate: 700
                                  }]
                                })}
                                className="px-2 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 text-[10px] font-black transition cursor-pointer"
                                title="Generate Order Confirmation (OC) PDF & Excel"
                              >
                                OC
                              </button>

                              {/* Delete */}
                              <button
                                type="button"
                                onClick={() => handleDeleteChallan(c.id)}
                                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded transition cursor-pointer"
                                title="Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-VIEW 3: AVG (AVERAGE): Formula AVG = weighted / cft               */}
      {/* ===================================================================== */}
      {activeSubTab === 'avg_analysis' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          
          {/* Formula Banner */}
          <div className="bg-gradient-to-r from-indigo-900 via-blue-900 to-slate-900 rounded-2xl p-6 text-white shadow-md flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <div className="flex items-center space-x-2">
                <span className="p-2 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                  <Calculator className="w-5 h-5" />
                </span>
                <span className="text-xs font-mono font-bold tracking-wider text-indigo-300 uppercase">
                  TIMBER &amp; PLYWOOD AVERAGE CALCULATION ENGINE
                </span>
              </div>
              <h2 className="text-2xl font-black tracking-tight text-white mt-1">
                Average Analysis (AVG)
              </h2>
              <div className="mt-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 border border-white/20">
                <span className="text-xs font-black uppercase text-amber-300">CORE FORMULA:</span>
                <code className="text-sm font-mono font-black text-white bg-slate-950/60 px-2.5 py-0.5 rounded-lg border border-amber-400/40">
                  AVG = weighted / cft
                </code>
              </div>
              <p className="text-xs text-indigo-200 mt-2 max-w-xl">
                Calculates weighted average rate (₹/CFT), density (kg/CFT), or size distribution by dividing total weighted metric by volume in Cubic Feet (CFT).
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <button
                type="button"
                onClick={handleQuickFillAvgFromStockIn}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                title="Fill inputs using latest Stock In record"
              >
                <ArrowDownRight className="w-4 h-4" />
                <span>Fill from Stock In</span>
              </button>
              <button
                type="button"
                onClick={handleQuickFillAvgFromVendorOrder}
                className="px-3.5 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                title="Fill inputs using latest Vendor PO"
              >
                <Building2 className="w-4 h-4" />
                <span>Fill from Vendor PO</span>
              </button>
            </div>
          </div>

          {/* Interactive Live AVG Calculator */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <Scale className="w-4 h-4 text-indigo-600" />
                  Interactive AVG Calculator &bull; Formula: AVG = weighted / cft
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Enter Weighted Metric and Total CFT to calculate and record into your designated 25 GB pool Cloud Drive.
                </p>
              </div>

              {/* Live Computed Display */}
              <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-2 text-right">
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 block">Calculated Result (AVG)</span>
                <span className="text-2xl font-black font-mono text-indigo-950 block">
                  {avgResult.toFixed(2)} <span className="text-xs font-bold text-slate-600">{avgUnit}</span>
                </span>
              </div>
            </div>

            {editingAvgId && (
              <div className="mt-4 px-3 py-2 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-bold flex items-center justify-between">
                <span>✏️ Editing AVG record — changes will update the saved entry (same Drive & devices).</span>
                <button
                  type="button"
                  onClick={() => { setEditingAvgId(null); setAvgBatchRef(''); setAvgItemName(''); setAvgWeighted(''); setAvgCft(''); setAvgNotes(''); }}
                  className="px-2 py-0.5 bg-white border border-indigo-300 rounded text-[11px] font-bold cursor-pointer"
                >
                  Cancel Edit
                </button>
              </div>
            )}

            <form id="avg-entry-form" onSubmit={handleAddAvgSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                {/* 1. Date */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Calculation Date</label>
                  <input
                    type="date"
                    value={avgDate}
                    onChange={(e) => setAvgDate(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                {/* 2. Batch Reference */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Batch / Consignment Ref</label>
                  <input
                    type="text"
                    placeholder="e.g. BATCH-TK-2026-05"
                    value={avgBatchRef}
                    onChange={(e) => setAvgBatchRef(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>

                {/* 3. Material Description */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Consignment / Item Description</label>
                  <input
                    type="text"
                    placeholder="e.g. Teak Sawn Timber Grade A Planks"
                    value={avgItemName}
                    onChange={(e) => setAvgItemName(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {/* Core Math Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                {/* Input: Weighted */}
                <div>
                  <label className="block text-xs font-black text-slate-800 mb-1 flex items-center justify-between">
                    <span>Weighted Value / Metric *</span>
                    <span className="text-[10px] font-mono text-indigo-600 font-bold">Numerator</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="e.g. 4425230 (₹ or Kg)"
                    value={avgWeighted}
                    onChange={(e) => setAvgWeighted(e.target.value)}
                    className="w-full text-sm px-3 py-2.5 bg-white border border-indigo-300 rounded-lg font-mono font-black text-indigo-950 focus:ring-2 focus:ring-indigo-400"
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">
                    Gross valuation ₹, total kg weight, or weighted sum
                  </span>
                </div>

                {/* Input: CFT */}
                <div>
                  <label className="block text-xs font-black text-slate-800 mb-1 flex items-center justify-between">
                    <span>Volume in CFT *</span>
                    <span className="text-[10px] font-mono text-indigo-600 font-bold">Denominator</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="e.g. 8850.46"
                    value={avgCft}
                    onChange={(e) => setAvgCft(e.target.value)}
                    className="w-full text-sm px-3 py-2.5 bg-white border border-indigo-300 rounded-lg font-mono font-black text-indigo-950 focus:ring-2 focus:ring-indigo-400"
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">
                    Total volume in Cubic Feet (CFT)
                  </span>
                </div>

                {/* Unit Selector */}
                <div>
                  <label className="block text-xs font-black text-slate-800 mb-1">Average Unit</label>
                  <select
                    value={avgUnit}
                    onChange={(e) => setAvgUnit(e.target.value)}
                    className="w-full text-xs px-3 py-2.5 bg-white border border-slate-300 rounded-lg font-bold"
                  >
                    <option value="₹ / CFT">₹ / CFT (Average Rate)</option>
                    <option value="Kg / CFT">Kg / CFT (Timber Density)</option>
                    <option value="Inches / CFT">Inches / CFT (Dimension Ratio)</option>
                    <option value="Ratio">Pure Ratio</option>
                  </select>
                  <span className="text-[10px] text-slate-500 mt-0.5 block">
                    Unit of the calculated AVG result
                  </span>
                </div>
              </div>

              {/* Cloud Drive & Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <DriveSelector
                    selectedDrive={avgDriveId}
                    onChange={setAvgDriveId}
                    label="Save AVG Record To Cloud Drive"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Notes / Context</label>
                  <input
                    type="text"
                    placeholder="e.g. Verified against physical invoice and weight bridge receipt"
                    value={avgNotes}
                    onChange={(e) => setAvgNotes(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs font-mono font-bold text-slate-600">
                  {avgWeighted && avgCft ? `${avgWeighted} ÷ ${avgCft} = ${avgResult.toFixed(2)} ${avgUnit}` : 'Formula: AVG = weighted / cft'}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAvgWeighted('');
                      setAvgCft('');
                      setAvgBatchRef('');
                      setAvgItemName('');
                      setAvgNotes('');
                      setEditingAvgId(null);
                    }}
                    className="px-4 py-2 border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    Clear Form
                  </button>

                  <button
                    type="submit"
                    className="flex items-center space-x-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
                  >
                    <HardDrive className="w-4 h-4" />
                    <span>{editingAvgId ? '↻ Update AVG Record' : '💾 Save AVG Record to Drive'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Saved Average Analyses Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
                  Saved Average (AVG) Calculations Register
                </h4>
                <p className="text-[11px] text-slate-500">
                  Historical archive of all consignment averages computed via AVG = weighted / cft.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => excelExporter.exportAvgBatchesToExcel({ avgEntries: filteredAvgEntries, firm })}
                  className="flex items-center space-x-1.5 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
                  title="Download AVG register as Excel (.xlsx)"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-200" />
                  <span>Export Excel</span>
                </button>

                <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-900 border border-indigo-300">
                  {avgEntries.length} Records Stored
                </span>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[54vh] min-h-[240px] overflow-y-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px] shadow-2xs">
                  <tr>
                    <th className="py-3 px-3.5">Ref &amp; Date</th>
                    <th className="py-3 px-3.5">Material / Consignment</th>
                    <th className="py-3 px-3.5 text-right">Weighted Input</th>
                    <th className="py-3 px-3.5 text-right">CFT Volume</th>
                    <th className="py-3 px-3.5 text-right">Computed AVG</th>
                    <th className="py-3 px-3.5">Unit</th>
                    <th className="py-3 px-3.5 text-center">Drive</th>
                    <th className="py-3 px-3.5 text-center no-print">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAvgEntries.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="py-8 text-center text-slate-400">
                        No average analysis records found. Use the calculator above to compute and save your first record.
                      </td>
                    </tr>
                  ) : (
                    filteredAvgEntries.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span className="font-mono font-bold text-slate-900 block">{a.batch_ref}</span>
                          <span className="text-[10px] text-slate-500">📅 {a.date}</span>
                        </td>

                        <td className="py-3 px-3.5">
                          <span className="font-bold text-slate-900 block">{a.item_name}</span>
                          {a.notes && <span className="text-[10px] text-slate-500 block truncate max-w-xs">{a.notes}</span>}
                        </td>

                        <td className="py-3 px-3.5 text-right font-mono font-bold text-slate-800 whitespace-nowrap">
                          {Number(a.weighted_value).toLocaleString('en-IN')}
                        </td>

                        <td className="py-3 px-3.5 text-right font-mono font-bold text-blue-900 whitespace-nowrap">
                          {Number(a.cft).toLocaleString('en-IN')} CFT
                        </td>

                        <td className="py-3 px-3.5 text-right font-mono font-black text-indigo-700 whitespace-nowrap">
                          {Number(a.avg).toFixed(2)}
                        </td>

                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono">
                            {a.unit || '₹ / CFT'}
                          </span>
                        </td>

                        <td className="py-3 px-3.5 text-center whitespace-nowrap">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-mono">
                            💾 {(a.drive_id || 'drive_a').replace('_', ' ').toUpperCase()}
                          </span>
                        </td>

                        <td className="py-3 px-3.5 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            {/* Edit */}
                            <button
                              type="button"
                              onClick={() => handleEditAvg(a)}
                              className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded transition cursor-pointer"
                              title="Edit AVG Record"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>

                            {/* Download PDF */}
                            <button
                              type="button"
                              onClick={() => handleDownloadAvgPdf(a)}
                              className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded transition cursor-pointer"
                              title="Download PDF Analysis Report"
                            >
                              <Download className="w-4 h-4" />
                            </button>

                            {/* Download Excel */}
                            <button
                              type="button"
                              onClick={() => excelExporter.exportSingleAvgBatchToExcel({ entry: a, firm })}
                              className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded transition cursor-pointer"
                              title="Download Excel (.xlsx)"
                            >
                              <FileSpreadsheet className="w-4 h-4" />
                            </button>

                            {/* Share to WhatsApp */}
                            <button
                              type="button"
                              onClick={() => handleShareAvgWhatsApp(a)}
                              className="p-1.5 text-green-600 hover:bg-green-50 rounded transition cursor-pointer"
                              title="Send to WhatsApp"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>

                            {/* Delete */}
                            <button
                              type="button"
                              onClick={() => handleDeleteAvg(a.id)}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded transition cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUB-VIEW 4: VENDOR PENDING ORDERS (No Part 2)                         */}
      {/* ===================================================================== */}
      {activeSubTab === 'vendor_orders' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          
          {/* Controls Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 max-w-2xl">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search PO Number, Vendor Name, Material, Contact..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full text-xs pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500 font-medium"
                />
              </div>

              {/* Status Filter */}
              <select
                value={vendorStatusFilter}
                onChange={(e) => setVendorStatusFilter(e.target.value)}
                className="text-xs px-2.5 py-2 bg-white border border-slate-300 rounded-lg font-bold"
              >
                <option value="ALL">All PO Statuses</option>
                <option value="PENDING">Pending Delivery</option>
                <option value="PARTIALLY_RECEIVED">Partially Received</option>
                <option value="COMPLETED">Completed</option>
              </select>

              {/* Drive Filter */}
              <select
                value={driveFilter}
                onChange={(e) => setDriveFilter(e.target.value)}
                className="text-xs px-2.5 py-2 bg-white border border-slate-300 rounded-lg font-bold font-mono"
              >
                <option value="ALL">All Cloud Drives</option>
                <option value="drive_a">💾 Drive A (25 GB pool)</option>
                <option value="drive_b">💾 Drive B (25 GB pool)</option>
                <option value="drive_c">💾 Drive C (25 GB pool)</option>
                <option value="drive_d">💾 Drive D (25 GB pool)</option>
                <option value="drive_e">💾 Drive E (25 GB pool)</option>
                <option value="drive_f">💾 Drive F (25 GB pool)</option>
                <option value="drive_g">💾 Drive G (25 GB pool)</option>
                <option value="drive_h">💾 Drive H (25 GB pool)</option>
                <option value="recycle_bin">🗑 Drive I (Recycle)</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => excelExporter.exportVendorOrdersToExcel({ orders: filteredVendorOrders, firm })}
                className="flex items-center space-x-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
                title="Download Vendor Orders register as Excel (.xlsx)"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-200" />
                <span>Export Excel</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAddVendorModal(true)}
                className="flex items-center space-x-1.5 px-3.5 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>+ Record Vendor Order</span>
              </button>
            </div>
          </div>

          {/* Vendor Orders Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto max-h-[54vh] min-h-[240px] overflow-y-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px] shadow-2xs">
                  <tr>
                    <th className="py-3 px-3.5">PO Number &amp; Date</th>
                    <th className="py-3 px-3.5">Vendor Name &amp; Contact</th>
                    <th className="py-3 px-3.5">Material &amp; Dimensions</th>
                    <th className="py-3 px-3.5 text-right">Pcs</th>
                    <th className="py-3 px-3.5 text-right">CFT</th>
                    <th className="py-3 px-3.5 text-right">Total Amount</th>
                    <th className="py-3 px-3.5 text-right">Balance Due</th>
                    <th className="py-3 px-3.5 text-center">Status</th>
                    <th className="py-3 px-3.5 text-center">Drive</th>
                    <th className="py-3 px-3.5 text-center no-print">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredVendorOrders.length === 0 ? (
                    <tr>
                      <td colSpan="10" className="py-10 text-center text-slate-400">
                        No vendor pending orders found. Click &quot;+ Record Vendor Order&quot; to register new procurement orders.
                      </td>
                    </tr>
                  ) : (
                    filteredVendorOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span className="font-mono font-bold text-slate-900 block">{o.po_number}</span>
                          <span className="text-[10px] text-slate-500">📅 {o.order_date} &bull; Due: {o.expected_delivery_date}</span>
                        </td>

                        <td className="py-3 px-3.5 max-w-xs">
                          <span className="font-bold text-slate-900 block truncate">{o.vendor_name}</span>
                          <span className="text-[10px] text-slate-500 truncate block">
                            👤 {o.contact_person} &bull; 📞 {o.vendor_phone}
                          </span>
                        </td>

                        <td className="py-3 px-3.5 max-w-xs">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-slate-900">{o.item_name}</span>
                            {o.tally_sections?.length > 0 && (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 font-mono">
                                📐 {o.tally_sections.length} Tally Sections
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-mono text-slate-500 block">
                            {o.length}ft × {o.width}&quot; × {o.thickness}{o.thickness_unit || 'mm'} &bull; {o.specifics || '-'}
                          </span>
                        </td>

                        <td className="py-3 px-3.5 text-right font-mono font-bold whitespace-nowrap">
                          {Number(o.peace || 1).toLocaleString('en-IN')}
                        </td>

                        <td className="py-3 px-3.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                          {o.cft || '-'} CFT
                        </td>

                        <td className="py-3 px-3.5 text-right font-mono font-bold text-slate-800 whitespace-nowrap">
                          ₹{Number(o.total_amount || 0).toLocaleString('en-IN')}
                        </td>

                        <td className="py-3 px-3.5 text-right font-mono font-black text-rose-700 whitespace-nowrap">
                          ₹{Number(o.balance_due || 0).toLocaleString('en-IN')}
                        </td>

                        <td className="py-3 px-3.5 text-center whitespace-nowrap">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            o.status === 'PENDING'
                              ? 'bg-amber-50 text-amber-800 border-amber-300'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          }`}>
                            {o.status}
                          </span>
                        </td>

                        <td className="py-3 px-3.5 text-center whitespace-nowrap">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-mono">
                            💾 {(o.drive_id || 'drive_a').replace('_', ' ').toUpperCase()}
                          </span>
                        </td>

                        <td className="py-3 px-3.5 text-center whitespace-nowrap no-print">
                          <div className="flex items-center justify-center gap-1.5">
                            {/* Preview Eye */}
                            <button
                              type="button"
                              onClick={() => {
                                setPreviewData(o);
                                setPreviewType('vendor_order');
                              }}
                              className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition cursor-pointer"
                              title="Preview Document"
                            >
                              <Eye className="w-4 h-4" />
                            </button>

                            {/* Download PDF */}
                            <button
                              type="button"
                              onClick={() => clientMicroPdf.downloadVendorOrderPdf({ order: o, firm })}
                              className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded transition cursor-pointer"
                              title="Download PDF"
                            >
                              <Download className="w-4 h-4" />
                            </button>

                            {/* Share PDF via WhatsApp */}
                            <button
                              type="button"
                              onClick={() => moduleWhatsApp.sharePendingOrder({ type: 'vendor', data: o, firm })}
                              className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded transition cursor-pointer"
                              title="Share Purchase Order PDF on WhatsApp"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>

                            {/* Download Excel */}
                            <button
                              type="button"
                              onClick={() => excelExporter.exportSingleVendorOrderToExcel({ order: o, firm })}
                              className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded transition cursor-pointer"
                              title="Download Excel (.xlsx)"
                            >
                              <FileSpreadsheet className="w-4 h-4" />
                            </button>

                            {/* Generate Order Confirmation (OC) */}
                            <button
                              type="button"
                              onClick={() => onOpenOrderConfirmation && onOpenOrderConfirmation({
                                firmName,
                                ocNumber: `OC/26-27/${o.po_number || o.order_number || '0129'}`,
                                customerName: o.vendor_name || firmName,
                                phone: o.vendor_phone || '+91 9825363210',
                                deliveryDays: o.expected_delivery_date || o.expected_delivery || '7 days',
                                paymentTerms: o.payment_terms || '45 days from the date of dispatch',
                                driveId: o.drive_id || 'drive_a',
                                items: [{
                                  species: o.item_name || o.wood_species || 'Nz/pine',
                                  width: o.width ? `${o.width}"` : '4.0"',
                                  thickness: o.thickness ? `${o.thickness}${o.thickness_unit || 'mm'}` : '1.0mm',
                                  length: o.length ? `${o.length}'` : "16.0'",
                                  pcs: Number(o.peace ?? o.pieces ?? o.quantity_pieces ?? 100),
                                  cft: Number(o.cft ?? o.cft_volume ?? 0),
                                  rate: Number(o.rate || o.unit_price || (Number(o.total_amount) && Number(o.cft) ? (Number(o.total_amount) / Number(o.cft)).toFixed(0) : 700))
                                }]
                              })}
                              className="px-2 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 text-[10px] font-black transition cursor-pointer"
                              title="Generate Order Confirmation (OC) PDF & Excel"
                            >
                              OC
                            </button>

                            {/* Delete */}
                            <button
                              type="button"
                              onClick={() => handleDeleteVendorOrder(o.id)}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded transition cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 1: ADD NEW STOCK IN / OUT                                       */}
      {/* ===================================================================== */}
      {showAddChallanModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
            <div className={`p-5 text-white flex items-center justify-between ${
              chMovement === 'STOCK_INPUT' ? 'bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900' : 'bg-gradient-to-r from-slate-900 via-rose-950 to-slate-900'
            }`}>
              <div className="flex items-center space-x-2">
                {chMovement === 'STOCK_INPUT' ? <ArrowDownRight className="w-5 h-5 text-emerald-400" /> : <ArrowUpRight className="w-5 h-5 text-rose-400" />}
                <h3 className="text-base font-black text-white">
                  {chMovement === 'STOCK_INPUT' ? '📥 Record Stock In (Material Inward)' : '📤 Record Stock Out (Material Dispatch)'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddChallanModal(false)}
                className="p-2 bg-red-600 hover:bg-red-500 text-white rounded-lg transition cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>

            <form onSubmit={handleAddChallanSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* Distinct Movement Type Switcher */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Movement Type *</label>
                  <select
                    value={chMovement}
                    onChange={(e) => setChMovement(e.target.value)}
                    className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                  >
                    <option value="STOCK_INPUT">📥 Stock In (Input)</option>
                    <option value="STOCK_OUTPUT">📤 Stock Out (Output)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Reference Number</label>
                  <input
                    type="text"
                    placeholder="e.g. IN-2026-105"
                    value={chNo}
                    onChange={(e) => setChNo(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={chDate}
                    onChange={(e) => setChDate(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              {/* Party & Fleet */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {chMovement === 'STOCK_INPUT' ? 'Supplier / Inward From *' : 'Customer / Dispatched To *'}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={chMovement === 'STOCK_INPUT' ? 'e.g. Forest Depot Gandhidham' : 'e.g. Modern Joiners & Interiors'}
                    value={chPartyName}
                    onChange={(e) => setChPartyName(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Transit Vehicle No</label>
                  <input
                    type="text"
                    placeholder="e.g. GJ-12-AZ-4821"
                    value={chVehicleNo}
                    onChange={(e) => setChVehicleNo(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
              </div>

              {/* Material Name & Dimensions */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider block">Material Specifications</span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Item / Timber Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Teak Sawn Timber Planks"
                      value={chItemName}
                      onChange={(e) => setChItemName(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Specifics / Grade</label>
                    <input
                      type="text"
                      placeholder="e.g. Kiln Dried, Grade A"
                      value={chSpecifics}
                      onChange={(e) => setChSpecifics(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                {/* Dimensions */}
                <div className="grid grid-cols-4 gap-2 pt-1">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600">Length (ft)</label>
                    <input
                      type="number"
                      step="any"
                      value={chLength}
                      onChange={(e) => setChLength(e.target.value)}
                      className="w-full text-xs px-2 py-1.5 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600">Width (in)</label>
                    <input
                      type="number"
                      step="any"
                      value={chWidth}
                      onChange={(e) => setChWidth(e.target.value)}
                      className="w-full text-xs px-2 py-1.5 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600">Thickness ({chThicknessUnit})</label>
                    <div className="flex gap-1">
                      <input
                        type="number"
                        step="any"
                        value={chThickness}
                        onChange={(e) => setChThickness(e.target.value)}
                        className="w-full min-w-0 text-xs px-2 py-1.5 border border-slate-300 rounded-lg font-mono"
                      />
                      <select
                        value={chThicknessUnit}
                        onChange={(e) => setChThicknessUnit(e.target.value)}
                        aria-label="Challan thickness unit"
                        className="text-xs px-1.5 py-1.5 border border-slate-300 rounded-lg font-bold text-slate-700 bg-white"
                      >
                        <option value="mm">mm</option>
                        <option value="in">in</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600">Pieces (Peace)</label>
                    <input
                      type="number"
                      value={chPeace}
                      onChange={(e) => setChPeace(e.target.value)}
                      className="w-full text-xs px-2 py-1.5 border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="p-2 rounded bg-white border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">Calculated Sq.Ft</span>
                    <span className="text-xs font-mono font-bold text-slate-900">{chSqft || '0.00'} sq.ft</span>
                  </div>
                  <div className="p-2 rounded bg-white border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">Calculated CFT</span>
                    <span className="text-xs font-mono font-black text-blue-700">{chCft || '0.000'} CFT</span>
                  </div>
                </div>

                {/* Multi-Line Batch Entry (+ Add Line / Remove) */}
                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">Additional Line Items ({chExtraLines.length})</span>
                    <button
                      type="button"
                      onClick={addChLine}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-bold cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add Line
                    </button>
                  </div>
                  {chExtraLines.map((line, idx) => (
                    <div key={line.id} className="p-2 bg-white border border-slate-200 rounded-lg space-y-1.5">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder={`Line #${idx + 2} Item Name`}
                          value={line.itemName}
                          onChange={(e) => updateChLine(idx, 'itemName', e.target.value)}
                          className="flex-1 text-[11px] px-2 py-1 border border-slate-300 rounded"
                        />
                        <button type="button" onClick={() => removeChLine(idx)} className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer" title="Remove Line">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        <input type="number" step="any" placeholder="L (ft)" value={line.length} onChange={(e) => updateChLine(idx, 'length', e.target.value)} className="text-[11px] px-1.5 py-1 border border-slate-300 rounded font-mono" />
                        <input type="number" step="any" placeholder="W (in)" value={line.width} onChange={(e) => updateChLine(idx, 'width', e.target.value)} className="text-[11px] px-1.5 py-1 border border-slate-300 rounded font-mono" />
                        <div className="flex gap-0.5">
                          <input type="number" step="any" placeholder="T" value={line.thickness} onChange={(e) => updateChLine(idx, 'thickness', e.target.value)} className="w-full min-w-0 text-[11px] px-1 py-1 border border-slate-300 rounded font-mono" />
                          <select value={line.thicknessUnit} onChange={(e) => updateChLine(idx, 'thicknessUnit', e.target.value)} className="text-[10px] px-1 border border-slate-300 rounded bg-white font-bold">
                            <option value="mm">mm</option>
                            <option value="in">in</option>
                          </select>
                        </div>
                        <input type="number" min="1" placeholder="Pcs" value={line.peace} onChange={(e) => updateChLine(idx, 'peace', e.target.value)} className="text-[11px] px-1.5 py-1 border border-slate-300 rounded font-mono font-bold" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Multi-Section Tally Table */}
              <div className="border border-slate-200 rounded-xl p-3 bg-white space-y-2">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                  Detailed Size, Pcs &amp; CFT Tally Sheet (Adobe 21/11/2026 Format)
                </span>
                <p className="text-[11px] text-slate-500">
                  Optional multi-row measurement breakdown. You can load the 21/11/2026 sheet with one click.
                </p>
                <SizePcsCftTallyTable
                  sections={chTallySections}
                  onChange={setChTallySections}
                  firm={firm}
                  editable={true}
                />
              </div>

              {/* Cloud Drive Target */}
              <DriveSelector
                selectedDrive={chDriveId}
                onChange={setChDriveId}
                label="Target Cloud Drive for Document Archival"
              />

              {/* Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddChallanModal(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`px-5 py-2 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer ${
                    chMovement === 'STOCK_INPUT' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
                  }`}
                >
                  {chMovement === 'STOCK_INPUT' ? 'Save Stock In (+) Entry' : 'Save Stock Out (-) Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 2: ADD NEW VENDOR ORDER                                         */}
      {/* ===================================================================== */}
      {showAddVendorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-gradient-to-r from-slate-900 via-amber-950 to-slate-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Building2 className="w-5 h-5 text-amber-400" />
                <h3 className="text-base font-black text-white">
                  + Record Vendor Procurement Order
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddVendorModal(false)}
                className="p-2 bg-red-600 hover:bg-red-500 text-white rounded-lg transition cursor-pointer"
              >
                <X className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>

            <form onSubmit={handleAddVendorSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {/* PO Number, Order Date & Due Date */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">PO Number</label>
                  <input
                    type="text"
                    placeholder="e.g. PO-VND-2026-099"
                    value={voPoNumber}
                    onChange={(e) => setVoPoNumber(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Order Date</label>
                  <input
                    type="date"
                    value={voOrderDate}
                    onChange={(e) => setVoOrderDate(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Expected Delivery</label>
                  <input
                    type="date"
                    value={voExpectedDate}
                    onChange={(e) => setVoExpectedDate(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold text-amber-900"
                  />
                </div>
              </div>

              {/* Vendor Profile & Contact */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Vendor / Supplier Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Malaysian Hardwood &amp; Timber Importers"
                    value={voVendorName}
                    onChange={(e) => setVoVendorName(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Contact Person &amp; Phone</label>
                  <input
                    type="text"
                    placeholder="e.g. Arvind Bhai (+91 98250 11234)"
                    value={voVendorPhone}
                    onChange={(e) => setVoVendorPhone(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {/* Financials: Rate, Total, Advance */}
              <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200/80 space-y-2">
                <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wider block">Financial Terms &bull; ₹ Valuation</span>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600">Rate / Unit (₹)</label>
                    <input
                      type="number"
                      placeholder="e.g. 550"
                      value={voRate}
                      onChange={(e) => {
                        setVoManualTotal(false);
                        setVoRate(e.target.value);
                      }}
                      className="w-full text-xs px-2 py-1.5 border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600">Total PO Amount (₹)</label>
                    <input
                      type="number"
                      placeholder="e.g. 275000"
                      value={voTotalAmount}
                      onChange={(e) => {
                        setVoManualTotal(e.target.value.trim() !== '');
                        setVoTotalAmount(e.target.value);
                      }}
                      className="w-full text-xs px-2 py-1.5 border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600">Advance Paid (₹)</label>
                    <input
                      type="number"
                      placeholder="e.g. 75000"
                      value={voAdvancePaid}
                      onChange={(e) => setVoAdvancePaid(e.target.value)}
                      className="w-full text-xs px-2 py-1.5 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Material Details */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider block">Material Specifications</span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Item / Timber Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Gurjan Hardwood Logs"
                      value={voItemName}
                      onChange={(e) => setVoItemName(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Quantity / Pcs</label>
                    <input
                      type="number"
                      value={voPeace}
                      onChange={(e) => setVoPeace(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 pt-1">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600">Length (ft)</label>
                    <input
                      type="number"
                      step="any"
                      value={voLength}
                      onChange={(e) => setVoLength(e.target.value)}
                      className="w-full text-xs px-2 py-1.5 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600">Width (in)</label>
                    <input
                      type="number"
                      step="any"
                      value={voWidth}
                      onChange={(e) => setVoWidth(e.target.value)}
                      className="w-full text-xs px-2 py-1.5 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600">Thickness ({voThicknessUnit})</label>
                    <div className="flex gap-1">
                      <input
                        type="number"
                        step="any"
                        value={voThickness}
                        onChange={(e) => setVoThickness(e.target.value)}
                        className="w-full min-w-0 text-xs px-2 py-1.5 border border-slate-300 rounded-lg font-mono"
                      />
                      <select
                        value={voThicknessUnit}
                        onChange={(e) => setVoThicknessUnit(e.target.value)}
                        aria-label="Vendor order thickness unit"
                        className="text-xs px-1.5 py-1.5 border border-slate-300 rounded-lg font-bold text-slate-700 bg-white"
                      >
                        <option value="mm">mm</option>
                        <option value="in">in</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600">Volume CFT</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="Auto / CFT"
                      value={voCft}
                      onChange={(e) => setVoCft(e.target.value)}
                      className="w-full text-xs px-2 py-1.5 border border-slate-300 rounded-lg font-mono font-black text-amber-800"
                    />
                  </div>
                </div>

                {/* Multi-Line Batch Entry (+ Add Line / Remove) */}
                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">Additional Line Items ({voExtraLines.length})</span>
                    <button
                      type="button"
                      onClick={addVoLine}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-bold cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add Line
                    </button>
                  </div>
                  {voExtraLines.map((line, idx) => (
                    <div key={line.id} className="p-2 bg-white border border-slate-200 rounded-lg space-y-1.5">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder={`Line #${idx + 2} Item Name`}
                          value={line.itemName}
                          onChange={(e) => updateVoLine(idx, 'itemName', e.target.value)}
                          className="flex-1 text-[11px] px-2 py-1 border border-slate-300 rounded"
                        />
                        <button type="button" onClick={() => removeVoLine(idx)} className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer" title="Remove Line">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        <input type="number" step="any" placeholder="L (ft)" value={line.length} onChange={(e) => updateVoLine(idx, 'length', e.target.value)} className="text-[11px] px-1.5 py-1 border border-slate-300 rounded font-mono" />
                        <input type="number" step="any" placeholder="W (in)" value={line.width} onChange={(e) => updateVoLine(idx, 'width', e.target.value)} className="text-[11px] px-1.5 py-1 border border-slate-300 rounded font-mono" />
                        <div className="flex gap-0.5">
                          <input type="number" step="any" placeholder="T" value={line.thickness} onChange={(e) => updateVoLine(idx, 'thickness', e.target.value)} className="w-full min-w-0 text-[11px] px-1 py-1 border border-slate-300 rounded font-mono" />
                          <select value={line.thicknessUnit} onChange={(e) => updateVoLine(idx, 'thicknessUnit', e.target.value)} className="text-[10px] px-1 border border-slate-300 rounded bg-white font-bold">
                            <option value="mm">mm</option>
                            <option value="in">in</option>
                          </select>
                        </div>
                        <input type="number" min="1" placeholder="Pcs" value={line.peace} onChange={(e) => updateVoLine(idx, 'peace', e.target.value)} className="text-[11px] px-1.5 py-1 border border-slate-300 rounded font-mono font-bold" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tally Sheet for Vendor PO */}
              <div className="border border-slate-200 rounded-xl p-3 bg-white space-y-2">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                  Procurement Measurement Tally Sheet (Adobe Format)
                </span>
                <SizePcsCftTallyTable
                  sections={voTallySections}
                  onChange={setVoTallySections}
                  firm={firm}
                  editable={true}
                />
              </div>

              {/* Cloud Drive Target */}
              <DriveSelector
                selectedDrive={voDriveId}
                onChange={setVoDriveId}
                label="Target Cloud Drive for PO Archival"
              />

              {/* Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddVendorModal(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  Save Vendor Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PREVIEW MODAL (Stock In/Out OR Vendor Order)                          */}
      {/* ===================================================================== */}
      <PendingOrderPreviewModal
        isOpen={!!previewData}
        onClose={() => setPreviewData(null)}
        data={previewData}
        type={previewType}
        firm={firm}
      />

    </div>
  );
}

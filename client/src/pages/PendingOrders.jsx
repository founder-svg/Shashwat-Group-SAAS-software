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
  PackageCheck
} from 'lucide-react';
import { pendingOrdersService, getTodayYMD } from '../services/pendingOrdersService';
import { driveService } from '../services/driveService';
import DriveSelector from '../components/DriveSelector';
import SizePcsCftTallyTable from '../components/SizePcsCftTallyTable';
import PendingOrderPreviewModal from '../components/PendingOrderPreviewModal';
import LiquidNavbar from '../components/ui/liquid-glass-navbar';
import { clientMicroPdf } from '../utils/microPdfGenerator';
import { computeGrandTotals } from '../data/tallyDemoData';

export default function PendingOrders({ firm }) {
  const isAshapura = firm?.id === 'shashwat_ashapura_woods' || firm?.name?.toLowerCase().includes('ashapura');
  const firmName = firm?.name || (isAshapura ? 'SHASHWAT ASHAPURA WOODS' : 'SHASHWAT WOODS');

  // Sub-tabs: 'overview' | 'part1_challans' | 'part2_vendors'
  const [activeSubTab, setActiveSubTab] = useState('overview');

  // Data state
  const [challans, setChallans] = useState(() => pendingOrdersService.getChallans());
  const [vendorOrders, setVendorOrders] = useState(() => pendingOrdersService.getVendorOrders());

  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [movementFilter, setMovementFilter] = useState('ALL'); // ALL, STOCK_INPUT, STOCK_OUTPUT
  const [vendorStatusFilter, setVendorStatusFilter] = useState('ALL'); // ALL, PENDING, PARTIALLY_RECEIVED, COMPLETED
  const [driveFilter, setDriveFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('date_desc'); // date_desc, date_asc, challan_asc

  // Preview Modal
  const [previewData, setPreviewData] = useState(null);
  const [previewType, setPreviewType] = useState('challan');

  // Modals
  const [showAddChallanModal, setShowAddChallanModal] = useState(false);
  const [editingChallan, setEditingChallan] = useState(null);
  const [showAddVendorModal, setShowAddVendorModal] = useState(false);
  const [editingVendorOrder, setEditingVendorOrder] = useState(null);

  // --------------------------------------------------------------------------
  // FORM STATES: PART 1 CHALLAN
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
  const [chPeace, setChPeace] = useState('100');
  const [chSqft, setChSqft] = useState('');
  const [chCft, setChCft] = useState('');
  const [chSpecifics, setChSpecifics] = useState('Grade A Kiln Seasoned');
  const [chDescription, setChDescription] = useState('');
  const [chDriveId, setChDriveId] = useState(() => driveService.getDefaultTargetDrive() || 'drive_a');
  const [chTallySections, setChTallySections] = useState([]);

  // --------------------------------------------------------------------------
  // FORM STATES: PART 2 VENDOR ORDERS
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

  // Auto-calculate Sq.Ft and CFT for Part 1 Challan
  useEffect(() => {
    const l = parseFloat(chLength) || 0;
    const w = parseFloat(chWidth) || 0;
    const t = parseFloat(chThickness) || 0;
    const p = parseFloat(chPeace) || 1;
    if (l && w) {
      setChSqft(((l * (w / 12)) * p).toFixed(2));
    }
    if (l && w && t) {
      setChCft((((l * w * t) / 144) * p).toFixed(3));
    }
  }, [chLength, chWidth, chThickness, chPeace]);

  // Auto-calculate valuation for Part 2 Vendor Orders
  useEffect(() => {
    const p = parseFloat(voPeace) || 0;
    const r = parseFloat(voRate) || 0;
    const total = p * r;
    if (total > 0 && !voTotalAmount) {
      setVoTotalAmount(total.toString());
    }
  }, [voPeace, voRate]);

  // --------------------------------------------------------------------------
  // KPI CALCULATIONS FOR OVERVIEW
  // --------------------------------------------------------------------------
  const kpis = useMemo(() => {
    const inputChallans = challans.filter(c => c.movement_type === 'STOCK_INPUT');
    const outputChallans = challans.filter(c => c.movement_type === 'STOCK_OUTPUT');
    const totalInputPcs = inputChallans.reduce((s, c) => s + (Number(c.peace) || 0), 0);
    const totalOutputPcs = outputChallans.reduce((s, c) => s + (Number(c.peace) || 0), 0);
    const totalInputCft = inputChallans.reduce((s, c) => s + (Number(c.cft) || 0), 0);
    const totalOutputCft = outputChallans.reduce((s, c) => s + (Number(c.cft) || 0), 0);

    const pendingPOs = vendorOrders.filter(o => o.status === 'PENDING' || o.status === 'PARTIALLY_RECEIVED');
    const totalPoAmount = vendorOrders.reduce((s, o) => s + (Number(o.total_amount) || 0), 0);
    const totalBalanceDue = vendorOrders.reduce((s, o) => s + (Number(o.balance_due) || 0), 0);
    const totalPoPcs = pendingPOs.reduce((s, o) => s + (Number(o.peace) || 0), 0);
    const totalPoCft = pendingPOs.reduce((s, o) => s + (Number(o.cft) || 0), 0);

    return {
      challansCount: challans.length,
      inputChallansCount: inputChallans.length,
      outputChallansCount: outputChallans.length,
      totalInputPcs,
      totalOutputPcs,
      totalInputCft: totalInputCft.toFixed(2),
      totalOutputCft: totalOutputCft.toFixed(2),
      vendorOrdersCount: vendorOrders.length,
      pendingPOsCount: pendingPOs.length,
      totalPoAmount,
      totalBalanceDue,
      totalPoPcs,
      totalPoCft: totalPoCft.toFixed(2)
    };
  }, [challans, vendorOrders]);

  // --------------------------------------------------------------------------
  // ACTIONS: CHALLAN
  // --------------------------------------------------------------------------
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
      challan_number: chNo.trim() || `CH-2026-${Date.now().toString().slice(-4)}`,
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
      sku: chSku.trim() || 'CH-ITEM',
      length: chLength,
      width: chWidth,
      thickness: chThickness,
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

    setChallans(pendingOrdersService.getChallans());
    setShowAddChallanModal(false);
    // Reset form
    setChNo('');
    setChPartyName('');
    setChPartyPhone('');
    setChItemName('');
    setChTallySections([]);
  };

  const handleDeleteChallan = (id) => {
    if (confirm('Are you sure you want to delete this challan entry?')) {
      pendingOrdersService.deleteChallan(id);
      setChallans(pendingOrdersService.getChallans());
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

    const tot = parseFloat(voTotalAmount) || (pCount * (parseFloat(voRate) || 0));
    const adv = parseFloat(voAdvancePaid) || 0;
    const bal = Math.max(0, tot - adv);

    const created = pendingOrdersService.addVendorOrder({
      po_number: voPoNumber.trim() || `PO-VND-${Date.now().toString().slice(-4)}`,
      order_date: voOrderDate,
      expected_delivery_date: voExpectedDate,
      firm_id: firm?.id || 'shashwat_woods',
      vendor_name: voVendorName.trim(),
      contact_person: voContactPerson.trim(),
      vendor_phone: voVendorPhone.trim(),
      vendor_address: voVendorAddress.trim(),
      vendor_gstin: voVendorGstin.trim(),
      item_name: voItemName.trim(),
      sku: voSku.trim() || 'PO-ITEM',
      length: voLength,
      width: voWidth,
      thickness: voThickness,
      peace: pCount,
      pieces: pCount,
      sqft: voSqft,
      cft: finalCft,
      rate: parseFloat(voRate) || 0,
      total_amount: tot,
      advance_paid: adv,
      balance_due: bal,
      priority: voPriority,
      status: voStatus,
      specifics: voSpecifics.trim(),
      notes: voNotes.trim(),
      drive_id: voDriveId,
      tally_sections: voTallySections
    });

    setVendorOrders(pendingOrdersService.getVendorOrders());
    setShowAddVendorModal(false);
    // Reset form
    setVoPoNumber('');
    setVoVendorName('');
    setVoVendorPhone('');
    setVoItemName('');
    setVoTallySections([]);
  };

  const handleDeleteVendorOrder = (id) => {
    if (confirm('Are you sure you want to delete this vendor pending order?')) {
      pendingOrdersService.deleteVendorOrder(id);
      setVendorOrders(pendingOrdersService.getVendorOrders());
    }
  };

  // Filtered Challans
  const filteredChallans = useMemo(() => {
    return challans.filter(c => {
      const matchesSearch = 
        (c.challan_number || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.party_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.item_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.vehicle_no || '').toLowerCase().includes(searchTerm.toLowerCase());
      const matchesMov = movementFilter === 'ALL' || c.movement_type === movementFilter;
      const matchesDrive = driveFilter === 'ALL' || c.drive_id === driveFilter;
      return matchesSearch && matchesMov && matchesDrive;
    });
  }, [challans, searchTerm, movementFilter, driveFilter]);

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

  // Liquid Glass Navigation Tabs definition
  const subTabs = [
    { id: 'overview', label: '📊 Pending Orders Overview', fx: 'glow' },
    { id: 'part1_challans', label: '🚚 Part 1: Challan Stock In/Out', fx: 'drop' },
    { id: 'part2_vendors', label: '🏢 Part 2: Vendor Pending Orders', fx: 'pop' }
  ];
  const activeSubTabIdx = Math.max(0, subTabs.findIndex(t => t.id === activeSubTab));

  return (
    <div className="space-y-6">
      
      {/* ===================================================================== */}
      {/* 1. MODULE BANNER (Clean Blue Theme)                                    */}
      {/* ===================================================================== */}
      <div className="bg-linear-to-r from-slate-900 via-blue-950 to-slate-900 rounded-2xl p-6 text-white shadow-md flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="p-2 rounded-xl bg-blue-500/20 text-blue-300 border border-blue-400/30">
              <Clock className="w-5 h-5" />
            </span>
            <span className="text-xs font-mono font-bold tracking-wider text-blue-400 uppercase">
              {firmName} &bull; INDEPENDENT DATA MODULE
            </span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white mt-1">
            Pending Orders Management
          </h1>
          <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
            Challan-wise stock input/output tracking, authentic multi-size measurement tallies, vendor procurement register, and direct multi-drive cloud archiving.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddChallanModal(true)}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ New Challan (Part 1)</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddVendorModal(true)}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ New Vendor Order (Part 2)</span>
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 2. LIQUID GLASS 3-PART SUB-NAVBAR                                     */}
      {/* ===================================================================== */}
      <div className="overflow-x-auto py-1">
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
            {/* 1. Inward Challans */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Inward Input</span>
              <span className="text-xl font-black text-emerald-700 font-mono mt-1 block">
                {kpis.inputChallansCount} <span className="text-xs font-normal text-slate-500">Challans</span>
              </span>
              <span className="text-[11px] text-emerald-800 font-bold font-mono block mt-0.5">
                +{kpis.totalInputPcs.toLocaleString('en-IN')} Pcs &bull; {kpis.totalInputCft} CFT
              </span>
            </div>

            {/* 2. Outward Challans */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Outward Output</span>
              <span className="text-xl font-black text-rose-700 font-mono mt-1 block">
                {kpis.outputChallansCount} <span className="text-xs font-normal text-slate-500">Challans</span>
              </span>
              <span className="text-[11px] text-rose-800 font-bold font-mono block mt-0.5">
                -{kpis.totalOutputPcs.toLocaleString('en-IN')} Pcs &bull; {kpis.totalOutputCft} CFT
              </span>
            </div>

            {/* 3. Pending Vendor POs */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Pending POs</span>
              <span className="text-xl font-black text-amber-700 font-mono mt-1 block">
                {kpis.pendingPOsCount} <span className="text-xs font-normal text-slate-500">Orders</span>
              </span>
              <span className="text-[11px] text-amber-800 font-bold block mt-0.5">
                {kpis.totalPoPcs.toLocaleString('en-IN')} Pcs awaiting delivery
              </span>
            </div>

            {/* 4. Total Volume Pending */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Volume in Transit</span>
              <span className="text-xl font-black text-blue-700 font-mono mt-1 block">
                {kpis.totalPoCft} <span className="text-xs font-normal text-slate-500">CFT</span>
              </span>
              <span className="text-[10px] text-blue-600 font-medium block mt-0.5">
                Across {kpis.vendorOrdersCount} vendor orders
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
          <div className="bg-linear-to-r from-blue-900 to-slate-900 rounded-xl p-4 text-white shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="p-2 rounded-lg bg-blue-500/20 text-blue-300">
                <HardDrive className="w-5 h-5" />
              </span>
              <div>
                <span className="text-xs font-black uppercase tracking-wider block">Multi-Drive Cloud Storage Architecture</span>
                <span className="text-[11px] text-blue-200">
                  Every challan and PO PDF automatically synchronizes into the designated 15GB Drive (Drive A, B, C, or D).
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveSubTab('part1_challans')}
                className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-bold transition cursor-pointer"
              >
                Go to Part 1: Challans &rarr;
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('part2_vendors')}
                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg text-xs font-bold transition cursor-pointer"
              >
                Go to Part 2: Vendor Orders &rarr;
              </button>
            </div>
          </div>

          {/* Dual Feed: Recent Challans & Recent Vendor Orders */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Left: Recent Challans */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-blue-600" />
                  Recent Stock In/Out Challans
                </span>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('part1_challans')}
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
                          {c.movement_type === 'STOCK_INPUT' ? '📥 INWARD' : '📤 OUTWARD'}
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
                  onClick={() => setActiveSubTab('part2_vendors')}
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
      {/* SUB-VIEW 2: PART 1 - CHALLAN STOCK IN / OUT                           */}
      {/* ===================================================================== */}
      {activeSubTab === 'part1_challans' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          
          {/* Controls Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 max-w-2xl">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search Challan No, Party, Material, Vehicle..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full text-xs pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium"
                />
              </div>

              {/* Movement Filter */}
              <select
                value={movementFilter}
                onChange={(e) => setMovementFilter(e.target.value)}
                className="text-xs px-2.5 py-2 bg-white border border-slate-300 rounded-lg font-bold"
              >
                <option value="ALL">All Movements (In &amp; Out)</option>
                <option value="STOCK_INPUT">📥 Stock Input (Inward)</option>
                <option value="STOCK_OUTPUT">📤 Stock Output (Outward)</option>
              </select>

              {/* Drive Filter */}
              <select
                value={driveFilter}
                onChange={(e) => setDriveFilter(e.target.value)}
                className="text-xs px-2.5 py-2 bg-white border border-slate-300 rounded-lg font-bold font-mono"
              >
                <option value="ALL">All Cloud Drives</option>
                <option value="drive_a">💾 Drive A (15GB)</option>
                <option value="drive_b">💾 Drive B (15GB)</option>
                <option value="drive_c">💾 Drive C (15GB)</option>
                <option value="drive_d">💾 Drive D (15GB)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowAddChallanModal(true)}
              className="flex items-center space-x-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ Record New Challan</span>
            </button>
          </div>

          {/* Challans Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-3.5">Challan No &amp; Date</th>
                    <th className="py-3 px-3.5">Type</th>
                    <th className="py-3 px-3.5">Party / Consignee</th>
                    <th className="py-3 px-3.5">Vehicle &amp; Driver</th>
                    <th className="py-3 px-3.5">Material &amp; Dimensions</th>
                    <th className="py-3 px-3.5 text-right">Pcs</th>
                    <th className="py-3 px-3.5 text-right">CFT Volume</th>
                    <th className="py-3 px-3.5 text-center">Drive</th>
                    <th className="py-3 px-3.5 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredChallans.length === 0 ? (
                    <tr>
                      <td colSpan="9" className="py-10 text-center text-slate-400">
                        No challans found. Click &quot;+ Record New Challan&quot; to register input/output delivery notes.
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
                              {isIn ? 'INWARD' : 'OUTWARD'}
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
                              {c.length}ft × {c.width}&quot; × {c.thickness}&quot; &bull; {c.specifics || '-'}
                            </span>
                          </td>

                          <td className="py-3 px-3.5 text-right font-mono font-black text-slate-900">
                            {Number(c.peace || 1).toLocaleString('en-IN')}
                          </td>

                          <td className="py-3 px-3.5 text-right font-mono font-black text-blue-900">
                            {c.cft || '-'}
                          </td>

                          <td className="py-3 px-3.5 text-center whitespace-nowrap">
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
                              💾 {(c.drive_id || 'drive_a').replace('_', ' ').toUpperCase()}
                            </span>
                          </td>

                          <td className="py-3 px-3.5 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center space-x-1">
                              {/* Eye Preview */}
                              <button
                                type="button"
                                onClick={() => {
                                  setPreviewData(c);
                                  setPreviewType('challan');
                                }}
                                className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 border border-blue-200 transition cursor-pointer"
                                title="Inspect Challan &amp; Tally Sheet Details"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              {/* Download PDF */}
                              <button
                                type="button"
                                onClick={() => clientMicroPdf.downloadChallanPdf({ challan: c, firm })}
                                className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 border border-emerald-200 transition cursor-pointer"
                                title="Download PDF Challan"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>

                              {/* Delete */}
                              <button
                                type="button"
                                onClick={() => handleDeleteChallan(c.id)}
                                className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 border border-red-200 transition cursor-pointer"
                                title="Delete Challan"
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
      {/* SUB-VIEW 3: PART 2 - VENDOR PENDING ORDERS                            */}
      {/* ===================================================================== */}
      {activeSubTab === 'part2_vendors' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          
          {/* Controls Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 max-w-2xl">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search PO Number, Vendor, Material, Contact..."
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
                <option value="ALL">All Order Statuses</option>
                <option value="PENDING">⏳ Pending Orders</option>
                <option value="PARTIALLY_RECEIVED">📦 Partially Received</option>
                <option value="COMPLETED">✅ Completed Orders</option>
              </select>

              {/* Drive Filter */}
              <select
                value={driveFilter}
                onChange={(e) => setDriveFilter(e.target.value)}
                className="text-xs px-2.5 py-2 bg-white border border-slate-300 rounded-lg font-bold font-mono"
              >
                <option value="ALL">All Cloud Drives</option>
                <option value="drive_a">💾 Drive A (15GB)</option>
                <option value="drive_b">💾 Drive B (15GB)</option>
                <option value="drive_c">💾 Drive C (15GB)</option>
                <option value="drive_d">💾 Drive D (15GB)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowAddVendorModal(true)}
              className="flex items-center space-x-1.5 px-3.5 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ Record Vendor Order</span>
            </button>
          </div>

          {/* Vendor Orders Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-3.5">PO Ref &amp; Date</th>
                    <th className="py-3 px-3.5">Vendor / Supplier Details</th>
                    <th className="py-3 px-3.5">Material Ordered</th>
                    <th className="py-3 px-3.5 text-right">Pcs</th>
                    <th className="py-3 px-3.5 text-right">CFT Volume</th>
                    <th className="py-3 px-3.5 text-right">Total PO Value (₹)</th>
                    <th className="py-3 px-3.5 text-right">Balance Due (₹)</th>
                    <th className="py-3 px-3.5 text-center">Status</th>
                    <th className="py-3 px-3.5 text-center">Drive</th>
                    <th className="py-3 px-3.5 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredVendorOrders.length === 0 ? (
                    <tr>
                      <td colSpan="10" className="py-10 text-center text-slate-400">
                        No vendor pending orders found. Click &quot;+ Record Vendor Order&quot; to issue purchase orders.
                      </td>
                    </tr>
                  ) : (
                    filteredVendorOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span className="font-mono font-bold text-slate-900 block">{o.po_number}</span>
                          <span className="text-[10px] text-slate-500">📅 {o.order_date} &bull; Due: {o.expected_delivery_date || '-'}</span>
                        </td>

                        <td className="py-3 px-3.5 max-w-xs">
                          <span className="font-bold text-slate-900 block truncate">{o.vendor_name}</span>
                          <span className="text-[10px] text-slate-500 flex items-center gap-1">
                            <Phone className="w-3 h-3 text-emerald-600" />
                            {o.contact_person} ({o.vendor_phone})
                          </span>
                        </td>

                        <td className="py-3 px-3.5 max-w-xs">
                          <span className="font-bold text-slate-900 block">{o.item_name}</span>
                          <span className="text-[10px] font-mono text-slate-500 block">
                            {o.length}ft × {o.width}&quot; × {o.thickness}&quot; &bull; {o.specifics}
                          </span>
                        </td>

                        <td className="py-3 px-3.5 text-right font-mono font-black text-slate-900">
                          {Number(o.peace || 1).toLocaleString('en-IN')}
                        </td>

                        <td className="py-3 px-3.5 text-right font-mono font-black text-amber-900">
                          {o.cft || '-'}
                        </td>

                        <td className="py-3 px-3.5 text-right font-mono font-bold text-slate-700">
                          ₹{Number(o.total_amount || 0).toLocaleString('en-IN')}
                        </td>

                        <td className="py-3 px-3.5 text-right font-mono font-black text-rose-700">
                          ₹{Number(o.balance_due || 0).toLocaleString('en-IN')}
                        </td>

                        <td className="py-3 px-3.5 text-center whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1 font-mono text-[9px] font-bold px-2 py-0.5 rounded border ${
                            o.status === 'PENDING' ? 'bg-amber-50 text-amber-900 border-amber-300' : 'bg-emerald-50 text-emerald-900 border-emerald-300'
                          }`}>
                            {o.status}
                          </span>
                        </td>

                        <td className="py-3 px-3.5 text-center whitespace-nowrap">
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200">
                            💾 {(o.drive_id || 'drive_a').replace('_', ' ').toUpperCase()}
                          </span>
                        </td>

                        <td className="py-3 px-3.5 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center space-x-1">
                            {/* Eye Preview */}
                            <button
                              type="button"
                              onClick={() => {
                                setPreviewData(o);
                                setPreviewType('vendor_order');
                              }}
                              className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 border border-blue-200 transition cursor-pointer"
                              title="Inspect Vendor Order"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>

                            {/* Download PDF */}
                            <button
                              type="button"
                              onClick={() => clientMicroPdf.downloadVendorOrderPdf({ order: o, firm })}
                              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 border border-emerald-200 transition cursor-pointer"
                              title="Download PO PDF"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>

                            {/* Delete */}
                            <button
                              type="button"
                              onClick={() => handleDeleteVendorOrder(o.id)}
                              className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 border border-red-200 transition cursor-pointer"
                              title="Delete Order"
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
      {/* MODAL 1: ADD NEW CHALLAN (PART 1)                                     */}
      {/* ===================================================================== */}
      {showAddChallanModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-linear-to-r from-slate-900 via-blue-950 to-slate-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Truck className="w-5 h-5 text-blue-400" />
                <h3 className="text-base font-black text-white">
                  + Record Stock In/Out Delivery Challan (Part 1)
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
              {/* Movement Type & Number */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Challan Type *</label>
                  <select
                    value={chMovement}
                    onChange={(e) => setChMovement(e.target.value)}
                    className="w-full text-xs px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                  >
                    <option value="STOCK_INPUT">📥 Stock Input (Inward)</option>
                    <option value="STOCK_OUTPUT">📤 Stock Output (Outward)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Challan Number</label>
                  <input
                    type="text"
                    placeholder="e.g. CH-2026-IN-105"
                    value={chNo}
                    onChange={(e) => setChNo(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Challan Date</label>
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
                  <label className="block text-xs font-bold text-slate-700 mb-1">Party / Consignor / Consignee *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Forest Depot Gandhidham / Modern Interiors"
                    value={chPartyName}
                    onChange={(e) => setChPartyName(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Vehicle No</label>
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
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Item Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Teak Sawn Timber Planks (Grade A)"
                      value={chItemName}
                      onChange={(e) => setChItemName(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Specifics / Grade</label>
                    <input
                      type="text"
                      placeholder="e.g. Kiln Seasoned, Grade A"
                      value={chSpecifics}
                      onChange={(e) => setChSpecifics(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Length (ft)</label>
                    <input
                      type="number"
                      step="any"
                      value={chLength}
                      onChange={(e) => setChLength(e.target.value)}
                      className="w-full text-xs px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Width (in)</label>
                    <input
                      type="number"
                      step="any"
                      value={chWidth}
                      onChange={(e) => setChWidth(e.target.value)}
                      className="w-full text-xs px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Thick (in)</label>
                    <input
                      type="number"
                      step="any"
                      value={chThickness}
                      onChange={(e) => setChThickness(e.target.value)}
                      className="w-full text-xs px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Peace (Pcs)</label>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      value={chPeace}
                      onChange={(e) => setChPeace(e.target.value)}
                      className="w-full text-xs px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono font-bold text-blue-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Sq.Ft</label>
                    <input
                      type="number"
                      step="any"
                      value={chSqft}
                      onChange={(e) => setChSqft(e.target.value)}
                      className="w-full text-xs px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono text-emerald-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">CFT Volume</label>
                    <input
                      type="number"
                      step="any"
                      value={chCft}
                      onChange={(e) => setChCft(e.target.value)}
                      className="w-full text-xs px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono font-bold text-amber-900"
                    />
                  </div>
                </div>
              </div>

              {/* Multi-Size Tally Sheet */}
              <SizePcsCftTallyTable
                sections={chTallySections}
                onChange={(secs) => setChTallySections(secs)}
                defaultWidth={chWidth || '3.875'}
                defaultThickness={chThickness || '2.75'}
                defaultLength={chLength || '8'}
              />

              {/* Drive Selection */}
              <DriveSelector
                value={chDriveId}
                onChange={setChDriveId}
                label="Target Cloud Drive for Challan Storage"
                helpText="Official vector PDF and measurement tally will be registered in this 15GB drive."
              />

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddChallanModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-xl shadow-xs"
                >
                  Save Challan Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 2: ADD NEW VENDOR ORDER (PART 2)                                */}
      {/* ===================================================================== */}
      {showAddVendorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-linear-to-r from-slate-900 via-amber-950 to-slate-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Building2 className="w-5 h-5 text-amber-400" />
                <h3 className="text-base font-black text-white">
                  + Record Vendor Procurement Order (Part 2)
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
                    placeholder="e.g. Malaysian Hardwood & Timber Importers"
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

              {/* Material Specs */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider block">Material Specifications</span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Material Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Malaysian Sal Wood Heavy Beams"
                      value={voItemName}
                      onChange={(e) => setVoItemName(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Specifics / Grade</label>
                    <input
                      type="text"
                      placeholder="e.g. Termite Proof Construction Hardwood"
                      value={voSpecifics}
                      onChange={(e) => setVoSpecifics(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Length (ft)</label>
                    <input
                      type="number"
                      step="any"
                      value={voLength}
                      onChange={(e) => setVoLength(e.target.value)}
                      className="w-full text-xs px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Width (in)</label>
                    <input
                      type="number"
                      step="any"
                      value={voWidth}
                      onChange={(e) => setVoWidth(e.target.value)}
                      className="w-full text-xs px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Thick (in)</label>
                    <input
                      type="number"
                      step="any"
                      value={voThickness}
                      onChange={(e) => setVoThickness(e.target.value)}
                      className="w-full text-xs px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Pieces</label>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      value={voPeace}
                      onChange={(e) => setVoPeace(e.target.value)}
                      className="w-full text-xs px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono font-bold text-amber-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Sq.Ft</label>
                    <input
                      type="number"
                      step="any"
                      value={voSqft}
                      onChange={(e) => setVoSqft(e.target.value)}
                      className="w-full text-xs px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">CFT Volume</label>
                    <input
                      type="number"
                      step="any"
                      value={voCft}
                      onChange={(e) => setVoCft(e.target.value)}
                      className="w-full text-xs px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono font-bold text-amber-900"
                    />
                  </div>
                </div>
              </div>

              {/* Commercials: Rate, Amount, Advance */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Rate per Unit (₹)</label>
                  <input
                    type="number"
                    step="any"
                    placeholder="e.g. 1250"
                    value={voRate}
                    onChange={(e) => setVoRate(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Total PO Amount (₹)</label>
                  <input
                    type="number"
                    step="any"
                    value={voTotalAmount}
                    onChange={(e) => setVoTotalAmount(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Advance Paid (₹)</label>
                  <input
                    type="number"
                    step="any"
                    placeholder="0"
                    value={voAdvancePaid}
                    onChange={(e) => setVoAdvancePaid(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold text-emerald-700"
                  />
                </div>
              </div>

              {/* Multi-Size Tally Sheet */}
              <SizePcsCftTallyTable
                sections={voTallySections}
                onChange={(secs) => setVoTallySections(secs)}
                defaultWidth={voWidth || '4'}
                defaultThickness={voThickness || '2'}
                defaultLength={voLength || '10'}
              />

              {/* Drive Selection */}
              <DriveSelector
                value={voDriveId}
                onChange={setVoDriveId}
                label="Target Cloud Drive for Vendor PO"
                helpText="Official purchase order PDF and procurement record will be saved in this 15GB drive."
              />

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddVendorModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-500 rounded-xl shadow-xs"
                >
                  Save Vendor Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PREVIEW MODAL (Part 1 Challan OR Part 2 Vendor Order)                 */}
      {/* ===================================================================== */}
      <PendingOrderPreviewModal
        isOpen={Boolean(previewData)}
        onClose={() => setPreviewData(null)}
        data={previewData}
        type={previewType}
        firm={firm}
      />

    </div>
  );
}

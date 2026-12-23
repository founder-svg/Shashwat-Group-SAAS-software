import React, { useMemo, useState } from 'react';
import {
  Boxes,
  AlertTriangle,
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  HardDrive,
  Truck,
  TrendingUp,
  PackageCheck,
  ShieldCheck,
  Send,
  Sparkles,
  Layers,
  Database,
  FileSpreadsheet,
  Receipt
} from 'lucide-react';
import { moduleWhatsApp } from '../utils/moduleWhatsAppSharer';
import WhatsAppModal from '../components/WhatsAppModal';
import BossWorkMonitor from '../components/BossWorkMonitor';
import { driveService } from '../services/driveService';
import { excelExporter } from '../utils/excelExport';
import { belongsToFirm } from '../utils/firmScope';
import { isPlywoodItem, parseSpecsFromDescription } from '../utils/woodCalculator';

export default function Dashboard({
  firm,
  user,
  registeredUsers = [],
  workLogs = [],
  inventory = [],
  transactions = [],
  invoices = [],
  vehicles = [],
  driveFiles = [],
  challans = [],
  vendorOrders = [],
  avgEntries = [],
  onOpenStockMovement,
  onOpenOrderConfirmation,
  onOpenInvoiceModal,
  onDeleteUserAccount,
  onRefreshData,
  setActiveTab
}) {
  const [showDashboardWhatsApp, setShowDashboardWhatsApp] = useState(false);
  const isAshapura = firm?.id === 'shashwat_ashapura_woods' || firm?.name?.toLowerCase().includes('ashapura');
  const activeFirmId = firm?.id || (isAshapura ? 'shashwat_ashapura_woods' : 'shashwat_woods');

  // Multi-drive stats (strictly scoped to active firm)
  const driveStats = driveService.getMultiDriveStats(activeFirmId);

  const findInventoryMatch = (t, list = inventory) => {
    if (!t || !Array.isArray(list)) return undefined;
    if (t.item_id) {
      const byId = list.find((i) => i.id && String(i.id) === String(t.item_id));
      if (byId) return byId;
    }
    if (t.sku) {
      const bySku = list.find((i) => i.sku && String(i.sku).trim() === String(t.sku).trim());
      if (bySku) return bySku;
    }
    if (t.item_name) {
      const matchesByName = list.filter((i) => i.name && i.name.toLowerCase() === t.item_name.toLowerCase());
      if (matchesByName.length === 1) return matchesByName[0];
    }
    return undefined;
  };

  const isPlywoodTransaction = (t) => {
    const matched = findInventoryMatch(t, inventory);
    if (matched) return isPlywoodItem(matched);
    return isPlywoodItem({ category: t?.category, name: t?.item_name, unit: t?.unit });
  };

  // Filter all records strictly by active firm AND material division (Timber vs Plywood)
  const cleanInventory = useMemo(
    () => inventory.filter((i) => {
      if (!belongsToFirm(i, activeFirmId)) return false;
      return isAshapura ? true : !isPlywoodItem(i);
    }),
    [inventory, activeFirmId, isAshapura]
  );

  const cleanTransactions = useMemo(
    () => transactions.filter((t) => {
      const matched = findInventoryMatch(t, inventory);
      const effectiveFirmRecord = t?.firm_id ? t : (matched?.firm_id ? matched : t);
      if (!belongsToFirm(effectiveFirmRecord, activeFirmId)) return false;
      return isAshapura ? true : !isPlywoodTransaction(t);
    }),
    [transactions, inventory, activeFirmId, isAshapura]
  );

  const cleanVehicles = vehicles.filter(v => belongsToFirm(v, activeFirmId));
  const cleanInvoices = invoices.filter(i => belongsToFirm(i, activeFirmId));

  // Separate Plywood (Sheets / Sq.Ft) and Wood (Pcs / CFT) strictly so they are NEVER added together
  const plywoodInventory = useMemo(() => cleanInventory.filter(isPlywoodItem), [cleanInventory]);
  const woodInventory = useMemo(() => cleanInventory.filter(i => !isPlywoodItem(i)), [cleanInventory]);

  const activeInventoryPool = isAshapura ? plywoodInventory : woodInventory;
  const activeTransactionsPool = useMemo(
    () => cleanTransactions.filter((t) => (isAshapura ? isPlywoodTransaction(t) : !isPlywoodTransaction(t))),
    [cleanTransactions, isAshapura]
  );

  // Stock movements (robust: case-insensitive type + numeric coercion)
  const stockInTransactions = useMemo(
    () => activeTransactionsPool.filter((t) => String(t?.transaction_type || '').toUpperCase() === 'STOCK_IN'),
    [activeTransactionsPool]
  );
  const stockOutTransactions = useMemo(
    () => activeTransactionsPool.filter((t) => String(t?.transaction_type || '').toUpperCase() === 'STOCK_OUT'),
    [activeTransactionsPool]
  );

  const totalStockOutQty = useMemo(
    () => stockOutTransactions.reduce((acc, t) => acc + (Number(t?.quantity) || 0), 0),
    [stockOutTransactions]
  );

  // Sum recorded STOCK_IN transactions plus any opening/existing item stock that
  // was added directly on the item before transaction tracking was enabled.
  const totalStockInQty = useMemo(() => {
    const recordedIn = stockInTransactions.reduce((acc, t) => acc + (Number(t?.quantity) || 0), 0);
    const untrackedOpeningIn = activeInventoryPool.reduce((acc, item) => {
      const hasInTrans = stockInTransactions.some(
        (t) =>
          (t.item_id && t.item_id === item.id) ||
          (t.sku && item.sku && t.sku === item.sku) ||
          (!t.item_id && !t.sku && t.item_name && t.item_name.toLowerCase() === (item.name || '').toLowerCase())
      );
      if (hasInTrans) return acc;
      const itemOut = stockOutTransactions
        .filter(
          (t) =>
            (t.item_id && t.item_id === item.id) ||
            (t.sku && item.sku && t.sku === item.sku) ||
            (!t.item_id && !t.sku && t.item_name && t.item_name.toLowerCase() === (item.name || '').toLowerCase())
        )
        .reduce((sum, t) => sum + (Number(t?.quantity) || 0), 0);
      const opening = Math.max(0, Number(item.current_stock ?? item.quantity ?? 0) + itemOut);
      return acc + opening;
    }, 0);
    return recordedIn + untrackedOpeningIn;
  }, [stockInTransactions, stockOutTransactions, activeInventoryPool]);

  const lowStockItems = activeInventoryPool.filter(i => Number(i.current_stock ?? i.quantity ?? 0) <= Number(i.min_reorder_level ?? 25));
  const availableVehicles = cleanVehicles.filter(v => (v.status || '').toLowerCase() === 'available');
  const onRouteVehicles = cleanVehicles.filter(v => {
    const s = (v.status || '').toLowerCase();
    return s === 'on_delivery' || s.includes('route') || s.includes('transit') || s === 'dispatch';
  });

  // Timber / Wood CFT helpers (strictly exclude Plywood items whose `cft` stores Sq.Ft)
  // Uses full floating-point precision (l * w * tIn * qty) / 144 to avoid per-piece rounding drift
  // (e.g. 0.611 * 4525 = 2764.77 instead of 5094.13).
  const getExactDimCft = (record, qty) => {
    if (!record || !(qty > 0)) return 0;
    const l = Number(record?.length) || 0;
    const w = Number(record?.width) || 0;
    const rawT = Number(record?.thickness) || 0;
    if (l > 0 && w > 0 && rawT > 0) {
      const tIn = (record?.thickness_unit || 'mm') === 'mm' ? rawT / 25.4 : rawT;
      return (l * w * tIn * qty) / 144;
    }
    return 0;
  };

  const getPerPieceCft = (item) => {
    if (!item || isPlywoodItem(item)) return 0;
    const exactOne = getExactDimCft(item, 1);
    if (exactOne > 0) return exactOne;
    const pcs = Number(item?.peace ?? item?.pieces ?? item?.current_stock ?? 1) || 1;
    const savedCft = Number(item?.cft) || 0;
    return savedCft > 0 ? savedCft / pcs : 0;
  };

  const getItemCft = (item) => {
    if (!item || isPlywoodItem(item)) return 0;
    const stock = Number(item?.current_stock ?? item?.peace ?? item?.pieces ?? 0) || 0;
    const exactDimCft = getExactDimCft(item, stock);
    const savedCft = Number(item?.cft) || 0;
    // Prefer exact dimensional calculation over rounded savedCft unless savedCft looks like a manual override (> 1 CFT diff)
    if (exactDimCft > 0) {
      if (savedCft > 0 && Math.abs(savedCft - exactDimCft) > 1) return savedCft;
      return exactDimCft;
    }
    return savedCft > 0 ? savedCft : 0;
  };

  const getTransactionCft = (t) => {
    if (!t || isPlywoodTransaction(t)) return 0;
    const qty = Number(t?.quantity ?? t?.pieces ?? 0) || 0;
    if (qty <= 0) return 0;

    // 1. Direct CFT saved on the transaction
    const explicit = Number(t?.cft) || 0;
    if (explicit > 0) return explicit;

    // 2. Specs embedded in transaction notes (`[Specs: L × W × T | CFT]`)
    const parsedNotes = parseSpecsFromDescription(t?.notes);
    if (parsedNotes?.cft > 0) return Number(parsedNotes.cft);
    if (parsedNotes) {
      const fromNotes = getExactDimCft(parsedNotes, qty);
      if (fromNotes > 0) return fromNotes;
    }

    // 3. Dimensions directly on the transaction or joined Supabase `inventory_items`
    const fromTxDims = getExactDimCft(t, qty);
    if (fromTxDims > 0) return fromTxDims;
    if (t?.inventory_items) {
      const joinedDesc = parseSpecsFromDescription(t.inventory_items.description);
      const fromJoined = getExactDimCft({
        ...t.inventory_items,
        thickness_unit: t.thickness_unit || joinedDesc?.thickness_unit || 'mm'
      }, qty);
      if (fromJoined > 0) return fromJoined;
    }

    // 4. Strictly match by item_id or SKU (never blindly grab the first same-named item)
    const matched = findInventoryMatch(t, woodInventory);
    if (!matched) return 0;
    const fromMatchedDims = getExactDimCft(matched, qty);
    if (fromMatchedDims > 0) return fromMatchedDims;
    const matchedPcs = Number(matched?.peace ?? matched?.pieces ?? matched?.current_stock ?? 1) || 1;
    const matchedSaved = Number(matched?.cft) || 0;
    return matchedSaved > 0 ? (matchedSaved / matchedPcs) * qty : 0;
  };

  // Plywood Sq.Ft helpers (kept strictly separate from Wood CFT)
  const getPerSheetSqft = (item) => {
    if (!item || !isPlywoodItem(item)) return 0;
    const sheets = Number(item?.peace ?? item?.pieces ?? item?.current_stock ?? 1) || 1;
    const savedSqft = Number(item?.sqft) || Number(item?.cft) || 0;
    if (savedSqft > 0) return savedSqft / sheets;
    const l = Number(item?.length) || 0;
    const w = Number(item?.width) || 0;
    return l > 0 && w > 0 ? l * w : 0;
  };

  const getItemSqft = (item) => {
    if (!item || !isPlywoodItem(item)) return 0;
    const savedSqft = Number(item?.sqft) || Number(item?.cft) || 0;
    if (savedSqft > 0) return savedSqft;
    const sheets = Number(item?.current_stock ?? item?.peace ?? item?.pieces ?? 0) || 0;
    return getPerSheetSqft(item) * sheets;
  };

  const getTransactionSqft = (t) => {
    if (!t || !isPlywoodTransaction(t)) return 0;
    const explicit = Number(t?.sqft) || Number(t?.cft) || 0;
    if (explicit > 0) return explicit;
    const qty = Number(t?.quantity ?? t?.pieces ?? 0) || 0;
    if (qty <= 0) return 0;
    const l = Number(t?.length ?? t?.inventory_items?.length) || 0;
    const w = Number(t?.width ?? t?.inventory_items?.width) || 0;
    if (l > 0 && w > 0) return l * w * qty;
    const matched = findInventoryMatch(t, plywoodInventory);
    return matched ? getPerSheetSqft(matched) * qty : 0;
  };

  // Live Timber CFT metrics (NO Plywood Sq.Ft mixed in, NO vehicle CFT double-counted)
  const cftMetrics = useMemo(() => {
    const woodInTx = cleanTransactions.filter(
      (t) => !isPlywoodTransaction(t) && String(t?.transaction_type || '').toUpperCase() === 'STOCK_IN'
    );
    const woodOutTx = cleanTransactions.filter(
      (t) => !isPlywoodTransaction(t) && String(t?.transaction_type || '').toUpperCase() === 'STOCK_OUT'
    );
    const inventoryCft = woodInventory.reduce((sum, item) => sum + getItemCft(item), 0);
    const recordedInCft = woodInTx.reduce((sum, t) => sum + getTransactionCft(t), 0);
    const dispatchedCft = woodOutTx.reduce((sum, t) => sum + getTransactionCft(t), 0);
    const stockInCft = recordedInCft > 0 ? recordedInCft : inventoryCft + dispatchedCft;
    const firmChallans = (challans || []).filter(c => belongsToFirm(c, activeFirmId) && !isPlywoodItem(c));
    const firmOrders = (vendorOrders || []).filter(o => belongsToFirm(o, activeFirmId) && !isPlywoodItem(o));
    const pendingOrderCft = [...firmChallans, ...firmOrders].reduce((sum, r) => sum + (Number(r.cft) || 0), 0);
    const vehicleCft = cleanVehicles.reduce((sum, v) => sum + (Number(v.cft) || 0), 0);
    return {
      totalCft: inventoryCft,
      inventoryCft,
      stockInCft,
      dispatchedCft,
      pendingOrderCft,
      vehicleCft
    };
  }, [woodInventory, cleanTransactions, challans, vendorOrders, cleanVehicles, activeFirmId]);

  // Live Plywood Sq.Ft metrics (strictly separate from Timber CFT)
  const plywoodMetrics = useMemo(() => {
    const plyInTx = cleanTransactions.filter(
      (t) => isPlywoodTransaction(t) && String(t?.transaction_type || '').toUpperCase() === 'STOCK_IN'
    );
    const plyOutTx = cleanTransactions.filter(
      (t) => isPlywoodTransaction(t) && String(t?.transaction_type || '').toUpperCase() === 'STOCK_OUT'
    );
    const inventorySqft = plywoodInventory.reduce((sum, item) => sum + getItemSqft(item), 0);
    const recordedInSqft = plyInTx.reduce((sum, t) => sum + getTransactionSqft(t), 0);
    const dispatchedSqft = plyOutTx.reduce((sum, t) => sum + getTransactionSqft(t), 0);
    const stockInSqft = recordedInSqft > 0 ? recordedInSqft : inventorySqft + dispatchedSqft;
    const totalSheets = plywoodInventory.reduce((sum, item) => sum + (Number(item?.current_stock ?? item?.peace ?? item?.pieces ?? 0) || 0), 0);
    return {
      inventorySqft,
      stockInSqft,
      dispatchedSqft,
      totalSheets
    };
  }, [plywoodInventory, cleanTransactions]);

  // Latest stock movements for the live activity feed (newest first, strictly scoped to active division)
  const recentStockMovements = useMemo(
    () => [...activeTransactionsPool]
      .sort((a, b) => new Date(b.created_at || b.transaction_date || 0) - new Date(a.created_at || a.transaction_date || 0))
      .slice(0, 8),
    [activeTransactionsPool]
  );

  const formatDashboardTime = (iso) => {
    if (!iso) return '-';
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return String(iso);
      return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return String(iso);
    }
  };

  return (
    <div className="space-y-6">
      {/* ===================================================================== */}
      {/* 1. WELCOME BANNER (SHASHWAT TERRACOTTA & TEAK WOOD GRADIENT)           */}
      {/* ===================================================================== */}
      <div className="bg-gradient-to-r from-[#2E0F07] via-[#5C2314] to-[#BD5338] rounded-2xl p-6 text-white shadow-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border border-[#BD5338]/30">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold text-[#F7D6CB] uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-[#F7D6CB]" />
              {firm?.name || 'Shashwat Group'} • Operations Suite
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight mt-1.5">
            Command Center Dashboard
          </h2>
          <p className="text-xs text-slate-200 mt-1 max-w-xl">
            Real-time tracking of warehouse stock inward (Stock In), customer dispatches (Stock Out), fleet logistics, and multi-drive cloud archiving.
          </p>
        </div>

        {/* Quick Operations Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenInvoiceModal && onOpenInvoiceModal()}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white rounded-xl text-xs font-black transition shadow-sm cursor-pointer"
            title="Create a new tax invoice / commercial bill"
          >
            <Receipt className="w-3.5 h-3.5 text-emerald-200" />
            <span>+ Create Invoice</span>
          </button>

          {/* USER REQUEST: Order Confirmation System */}
          <button
            type="button"
            onClick={() => onOpenOrderConfirmation && onOpenOrderConfirmation({
              firmName: firm?.name || 'Shashwat Woods',
              customerName: firm?.name || 'Shashwat Woods',
              state: 'Gujarat',
              deliveryDays: '7 days',
              paymentTerms: '45 days from the date of dispatch'
            })}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white rounded-xl text-xs font-black transition shadow-sm cursor-pointer"
            title="Create Official Order Confirmation (OC) Document"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-amber-200" />
            <span>+ Order Confirmation (OC)</span>
          </button>

          <button
            type="button"
            onClick={() => excelExporter.exportDashboardToExcel({ firm, invoices: cleanInvoices, inventory: cleanInventory, vehicles: cleanVehicles })}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
            title="Download Executive Operations Report as Excel Spreadsheet (.xlsx)"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-200" />
            <span>Executive Excel Report</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDashboardWhatsApp(true)}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
            title="Send Daily Operations Summary PDF to WhatsApp"
          >
            <Send className="w-3.5 h-3.5" />
            <span>WhatsApp Summary</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenStockMovement && onOpenStockMovement('STOCK_IN')}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-[#BD5338] hover:bg-[#A74229] text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer border border-[#E87A50]/40"
          >
            <ArrowDownRight className="w-4 h-4" />
            <span>Stock In (+)</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenStockMovement && onOpenStockMovement('STOCK_OUT')}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>Stock Out (-)</span>
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 2. KPI METRICS CARDS (CLEAN WHITE CARDS WITH SLATE/BLUE ACCENTS)      */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: STOCK INWARD (WAREHOUSE INPUT) */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Stock In</p>
              <h3 className="text-2xl font-black text-emerald-700 mt-2">
                +{isAshapura ? plywoodMetrics.stockInSqft.toFixed(2) : cftMetrics.stockInCft.toFixed(2)}{' '}
                <span className="text-xs font-semibold text-slate-500">{isAshapura ? 'Sq.Ft' : 'CFT'}</span>
              </h3>
            </div>
            <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100">
              <ArrowDownRight className="w-5 h-5" />
            </div>
          </div>
          <span className="text-[11px] text-slate-500 mt-3 pt-2 border-t border-slate-100 block">
            {totalStockInQty.toLocaleString()} {isAshapura ? 'Sheets' : 'Pcs'} &bull; {isAshapura ? 'Plywood Inward' : 'Timber Purchases'}
          </span>
        </div>

        {/* KPI 2: STOCK OUTWARD (CUSTOMER DISPATCHES) */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Dispatched</p>
              <h3 className="text-2xl font-black text-rose-700 mt-2">
                -{isAshapura ? plywoodMetrics.dispatchedSqft.toFixed(2) : cftMetrics.dispatchedCft.toFixed(2)}{' '}
                <span className="text-xs font-semibold text-slate-500">{isAshapura ? 'Sq.Ft' : 'CFT'}</span>
              </h3>
            </div>
            <div className="p-2.5 bg-rose-50 text-rose-600 rounded-xl border border-rose-100">
              <ArrowUpRight className="w-5 h-5" />
            </div>
          </div>
          <span className="text-[11px] text-slate-500 mt-3 pt-2 border-t border-slate-100 block">
            {totalStockOutQty.toLocaleString()} {isAshapura ? 'Sheets' : 'Pcs'} &bull; {isAshapura ? 'Plywood Dispatches' : 'Customer Dispatches'}
          </span>
        </div>

        {/* KPI 3: ACTIVE PRODUCT CATALOG */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Inventory Catalog</p>
              <h3 className="text-2xl font-black text-slate-900 mt-2">
                {activeInventoryPool.length} <span className="text-xs font-semibold text-slate-500">Products</span>
              </h3>
            </div>
            <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl border border-blue-100">
              <Boxes className="w-5 h-5" />
            </div>
          </div>
          <span className="text-[11px] text-slate-500 mt-3 pt-2 border-t border-slate-100 block flex items-center justify-between">
            <span>{isAshapura ? 'Plywoods & Doors' : 'Sawn Timber & Logs'}</span>
            {lowStockItems.length > 0 && (
              <span className="font-bold text-amber-600 text-[10px]">{lowStockItems.length} Low Stock</span>
            )}
          </span>
        </div>

        {/* KPI 4: TOTAL CFT VOLUME (WOODS) / TOTAL SQ.FT VOLUME (PLYWOOD) */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {isAshapura ? 'Total Plywood Sq.Ft' : 'Total CFT Volume'}
              </p>
              <h3 className="text-2xl font-black text-amber-700 mt-2">
                {isAshapura
                  ? plywoodMetrics.inventorySqft.toLocaleString('en-IN', { maximumFractionDigits: 2 })
                  : cftMetrics.totalCft.toLocaleString('en-IN', { maximumFractionDigits: 2 })}{' '}
                <span className="text-xs font-semibold text-slate-500">{isAshapura ? 'Sq.Ft' : 'CFT'}</span>
              </h3>
            </div>
            <div className="p-2.5 bg-amber-50 text-amber-600 rounded-xl border border-amber-100">
              <Layers className="w-5 h-5" />
            </div>
          </div>
          <span className="text-[11px] text-slate-500 mt-3 pt-2 border-t border-slate-100 block">
            {isAshapura
              ? `Sheets: ${plywoodMetrics.totalSheets.toLocaleString()} • Out: ${plywoodMetrics.dispatchedSqft.toFixed(1)} Sq.Ft`
              : `Inv: ${cftMetrics.inventoryCft.toFixed(1)} • Out: ${cftMetrics.dispatchedCft.toFixed(1)} • Orders: ${cftMetrics.pendingOrderCft.toFixed(1)}${cftMetrics.vehicleCft > 0 ? ` • Fleet: ${cftMetrics.vehicleCft.toFixed(1)}` : ''}`}
          </span>
        </div>

        {/* KPI 5: FLEET VEHICLES & LOGISTICS */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Fleet Logistics</p>
              <h3 className="text-2xl font-black text-slate-900 mt-2">
                {cleanVehicles.length} <span className="text-xs font-semibold text-slate-500">Registered</span>
              </h3>
            </div>
            <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100">
              <Truck className="w-5 h-5" />
            </div>
          </div>
          <span className="text-[11px] text-slate-500 mt-3 pt-2 border-t border-slate-100 block flex items-center justify-between">
            <span className="text-emerald-600 font-bold">{availableVehicles.length} Ready</span>
            <span className="text-blue-600 font-bold">{onRouteVehicles.length} In Transit</span>
          </span>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 2B. LIVE STOCK IN / STOCK OUT ACTIVITY FEED (REAL-TIME AUDIT)         */}
      {/* ===================================================================== */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-50 text-amber-600 rounded-xl border border-amber-100">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-base font-bold text-slate-900">Live Stock In / Out Activity</h4>
              <p className="text-xs text-slate-500">
                Every warehouse inward (Stock In) and customer dispatch (Stock Out) recorded on this firm&apos;s ledger.
              </p>
            </div>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
            {stockInTransactions.length} Inward • {stockOutTransactions.length} Outward Records
          </span>
        </div>

        {recentStockMovements.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No stock movements recorded yet. Use &quot;Stock In (+)&quot; or &quot;Stock Out (-)&quot; from the command center to record the first warehouse movement.
          </div>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {recentStockMovements.map((t) => {
              const isIn = String(t?.transaction_type || '').toUpperCase() === 'STOCK_IN';
              return (
                <div key={t.id || `${t.reference_number}-${t.created_at}`} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wide border ${
                      isIn
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}>
                      {isIn ? <ArrowDownRight className="w-3 h-3" /> : <ArrowUpRight className="w-3 h-3" />}
                      {isIn ? 'Stock In' : 'Stock Out'}
                    </span>
                    <p className="text-xs font-bold text-slate-800 truncate">
                      {t.item_name || t.inventory_items?.name || 'Stock Material'}
                    </p>
                    <p className="text-xs font-black font-mono text-slate-900">
                      {isIn ? '+' : '-'}{Number(t.quantity || 0)} <span className="text-slate-500 font-bold">{t.unit || (isPlywoodTransaction(t) ? 'Sheets' : 'Pcs')}</span>
                      {isPlywoodTransaction(t)
                        ? (getTransactionSqft(t) > 0 && (
                            <span className="text-amber-700 font-bold"> &bull; {getTransactionSqft(t).toFixed(2)} Sq.Ft</span>
                          ))
                        : (getTransactionCft(t) > 0 && (
                            <span className="text-amber-700 font-bold"> &bull; {getTransactionCft(t).toFixed(2)} CFT</span>
                          ))}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-700">Ref: {t.reference_number || '-'}</span>
                    <span className="font-semibold text-slate-700">Party: {t.party_name || '-'}</span>
                    <span className="font-medium">{formatDashboardTime(t.created_at || t.transaction_date)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* 3. 5x GOOGLE CLOUD DRIVES STORAGE OVERVIEW GAUGE                       */}
      {/* ===================================================================== */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl border border-blue-100">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-base font-bold text-slate-900">
                Cloud Drives Architecture
              </h4>
              <p className="text-xs text-slate-500">
                8 Dedicated Active Storage Drives (Drive A–H) + 1 Dedicated Recycle Bin (Drive I)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab && setActiveTab('data')}
            className="px-3.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition border border-blue-200 cursor-pointer shadow-xs"
          >
            Manage Cloud DATA
          </button>
        </div>

        {/* 9 Drives Mini Strip (A-H Active + I Recycle) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 mt-4">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-blue-700">Drive A (25 GB pool)</span>
              <span className="text-[10px] text-slate-500">Primary</span>
            </div>
            <p className="text-sm font-black text-slate-900">{(driveStats.drive_a?.used_kb || 0).toFixed(1)} KB Used</p>
            <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2 overflow-hidden">
              <div className="bg-blue-500 h-full rounded-full" style={{ width: '0.05%' }} />
            </div>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-emerald-700">Drive B (25 GB pool)</span>
              <span className="text-[10px] text-slate-500">Secondary</span>
            </div>
            <p className="text-sm font-black text-slate-900">{(driveStats.drive_b?.used_kb || 0).toFixed(1)} KB Used</p>
            <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2 overflow-hidden">
              <div className="bg-emerald-500 h-full rounded-full" style={{ width: '0.05%' }} />
            </div>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-purple-700">Drive C (25 GB pool)</span>
              <span className="text-[10px] text-slate-500">Archive</span>
            </div>
            <p className="text-sm font-black text-slate-900">{(driveStats.drive_c?.used_kb || 0).toFixed(1)} KB Used</p>
            <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2 overflow-hidden">
              <div className="bg-purple-500 h-full rounded-full" style={{ width: '0.05%' }} />
            </div>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-amber-700">Drive D (25 GB pool)</span>
              <span className="text-[10px] text-slate-500">Cold Backup</span>
            </div>
            <p className="text-sm font-black text-slate-900">{(driveStats.drive_d?.used_kb || 0).toFixed(1)} KB Used</p>
            <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2 overflow-hidden">
              <div className="bg-amber-500 h-full rounded-full" style={{ width: '0.05%' }} />
            </div>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-cyan-700">Drive E (25 GB pool)</span>
              <span className="text-[10px] text-slate-500">Extended</span>
            </div>
            <p className="text-sm font-black text-slate-900">{(driveStats.drive_e?.used_kb || 0).toFixed(1)} KB Used</p>
            <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2 overflow-hidden">
              <div className="bg-cyan-500 h-full rounded-full" style={{ width: '0.05%' }} />
            </div>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-indigo-700">Drive F (25 GB pool)</span>
              <span className="text-[10px] text-slate-500">Extended</span>
            </div>
            <p className="text-sm font-black text-slate-900">{(driveStats.drive_f?.used_kb || 0).toFixed(1)} KB Used</p>
            <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2 overflow-hidden">
              <div className="bg-indigo-500 h-full rounded-full" style={{ width: '0.05%' }} />
            </div>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-lime-700">Drive G (25 GB pool)</span>
              <span className="text-[10px] text-slate-500">Extended</span>
            </div>
            <p className="text-sm font-black text-slate-900">{(driveStats.drive_g?.used_kb || 0).toFixed(1)} KB Used</p>
            <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2 overflow-hidden">
              <div className="bg-lime-500 h-full rounded-full" style={{ width: '0.05%' }} />
            </div>
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-fuchsia-700">Drive H (25 GB pool)</span>
              <span className="text-[10px] text-slate-500">Extended</span>
            </div>
            <p className="text-sm font-black text-slate-900">{(driveStats.drive_h?.used_kb || 0).toFixed(1)} KB Used</p>
            <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2 overflow-hidden">
              <div className="bg-fuchsia-500 h-full rounded-full" style={{ width: '0.05%' }} />
            </div>
          </div>

          <div className="p-3 bg-rose-50/60 rounded-xl border border-rose-200">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-rose-700">Drive I (25 GB pool)</span>
              <span className="text-[10px] text-rose-600 font-bold">Recycle Bin</span>
            </div>
            <p className="text-sm font-black text-slate-900">{(driveStats.recycle_bin?.used_kb || 0).toFixed(1)} KB Used</p>
            <div className="w-full bg-rose-200 h-1.5 rounded-full mt-2 overflow-hidden">
              <div className="bg-rose-500 h-full rounded-full" style={{ width: '0.05%' }} />
            </div>
          </div>
        </div>
      </div>

      {/* BOSS WORK MONITOR & TEAM ENTRY LEDGER */}
      <BossWorkMonitor
        currentUser={user}
        users={registeredUsers}
        logs={workLogs}
        inventory={inventory}
        transactions={transactions}
        invoices={invoices}
        vehicles={vehicles}
        driveFiles={driveFiles}
        challans={challans}
        vendorOrders={vendorOrders}
        avgEntries={avgEntries}
        onDeleteUserAccount={onDeleteUserAccount}
        onRefreshData={onRefreshData}
      />

      {/* WHATSAPP REPORT MODAL */}
      {showDashboardWhatsApp && (
        <WhatsAppModal
          isOpen={true}
          onClose={() => setShowDashboardWhatsApp(false)}
          type="dashboard"
          firm={firm}
          data={{
            firm,
            invoices: cleanInvoices,
            totalStockInQty,
            totalStockOutQty,
            inventory: activeInventoryPool,
            vehicles: cleanVehicles
          }}
        />
      )}
    </div>
  );
}

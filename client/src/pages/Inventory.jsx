import React, { useState, useEffect } from 'react';
import {
  Boxes,
  Plus,
  ArrowDownRight,
  ArrowUpRight,
  AlertTriangle,
  Search,
  CheckCircle2,
  Package,
  X,
  Eye,
  Download,
  Printer,
  Edit2,
  Trash2,
  FileSpreadsheet,
  Send,
  HardDrive,
  Settings2
} from 'lucide-react';
import { calculateCft, isPlywoodItem } from '../utils/woodCalculator';
import { belongsToFirm } from '../utils/firmScope';
import StockSheetModal from '../components/StockSheetModal';
import WhatsAppModal from '../components/WhatsAppModal';
import LiquidNavbar from '../components/ui/liquid-glass-navbar';
import { driveService } from '../services/driveService';
import DriveSelector from '../components/DriveSelector';
import ProductPreviewModal from '../components/ProductPreviewModal';
import SizePcsCftTallyTable from '../components/SizePcsCftTallyTable';
import { computeGrandTotals } from '../data/tallyDemoData';
import { useLineItems } from '../hooks/useLineItems';
import { excelExporter } from '../utils/excelExport';
import { woodCategoryService } from '../services/woodCategoryService';
import WoodCategoryManagerModal from '../components/WoodCategoryManagerModal';

export default function Inventory({ 
  firm,
  inventory = [], 
  transactions = [],
  onOpenMovement, 
  onAddItem, 
  onUpdateItem, 
  onDeleteItem,
  onOpenOrderConfirmation
}) {
  const isAshapura = firm?.id === 'shashwat_ashapura_woods' || firm?.name?.toLowerCase().includes('ashapura');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  
  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [stockSheetItem, setStockSheetItem] = useState(null);
  const [isStockSheetOpen, setIsStockSheetOpen] = useState(false);
  const [autoPrintStockSheet, setAutoPrintStockSheet] = useState(false);
  const [whatsAppTarget, setWhatsAppTarget] = useState(null);
  const [previewProductItem, setPreviewProductItem] = useState(null);
  const [showWoodManager, setShowWoodManager] = useState(false);
  const [customCategoryMode, setCustomCategoryMode] = useState(false);
  const [editCustomCategoryMode, setEditCustomCategoryMode] = useState(false);
  const [, setWoodCatsVersion] = useState(0);

  useEffect(() => {
    woodCategoryService.syncFromInventory(inventory);
  }, [inventory]);

  useEffect(() => {
    const onUpdate = () => setWoodCatsVersion(v => v + 1);
    window.addEventListener('shashwat-wood-categories-updated', onUpdate);
    return () => window.removeEventListener('shashwat-wood-categories-updated', onUpdate);
  }, []);
  
  // Edit Item State
  const [editingItem, setEditingItem] = useState(null);
  const [editSku, setEditSku] = useState('');
  const [editName, setEditName] = useState('');
  // Default Category State synced with Wood Types
  const [editCategory, setEditCategory] = useState('');
  const [editItemType, setEditItemType] = useState('raw_material');
  const [editUnit, setEditUnit] = useState('pcs');
  const [editStock, setEditStock] = useState('0');
  const [editMinReorder, setEditMinReorder] = useState('10');
  const [editLength, setEditLength] = useState('');
  const [editWidth, setEditWidth] = useState('');
  const [editThickness, setEditThickness] = useState('');
  const [editThicknessUnit, setEditThicknessUnit] = useState('mm');
  const [editPeace, setEditPeace] = useState('1');
  const [editSqft, setEditSqft] = useState('');
  const [editSpecifics, setEditSpecifics] = useState('');
  const [editItemDriveId, setEditItemDriveId] = useState('drive_a');
  const [editTallySections, setEditTallySections] = useState([]);

  // New Item State
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [itemType, setItemType] = useState('raw_material');
  const [unit, setUnit] = useState('Peace');
  const [initialStock, setInitialStock] = useState('0');
  const [minReorderLevel, setMinReorderLevel] = useState('10');
  const [length, setLength] = useState('');
  const [width, setWidth] = useState('');
  const [thickness, setThickness] = useState('');
  const [thicknessUnit, setThicknessUnit] = useState('mm');
  const [peace, setPeace] = useState('1');
  const [sqft, setSqft] = useState('');
  const [specifics, setSpecifics] = useState('');
  const [itemDriveId, setItemDriveId] = useState(() => driveService.getDefaultTargetDrive());
  const [tallySections, setTallySections] = useState([]);
  const [extraLines, setExtraLines] = useState([]);

  const handleAddInvLine = () => {
    setExtraLines(prev => [
      ...prev,
      {
        id: `inv-line-${Date.now()}-${prev.length}`,
        sku: '',
        name: name || '',
        length: length || '',
        width: width || '',
        thickness: thickness || '',
        thicknessUnit: thicknessUnit || 'mm',
        peace: '1',
        initialStock: '0'
      }
    ]);
  };
  const handleRemoveInvLine = (idx) => setExtraLines(prev => prev.filter((_, i) => i !== idx));
  const handleChangeInvLine = (idx, key, val) => setExtraLines(prev => prev.map((r, i) => (i === idx ? { ...r, [key]: val } : r)));

  const openEditModal = (item) => {
    setEditingItem(item);
    setEditSku(item.sku || '');
    setEditName(item.name || '');
    setEditCategory(item.category || 'Raw Materials');
    setEditItemType(item.item_type || 'raw_material');
    setEditUnit(item.unit || 'pcs');
    setEditStock(item.current_stock !== undefined ? item.current_stock.toString() : '0');
    setEditMinReorder(item.min_reorder_level !== undefined ? item.min_reorder_level.toString() : '10');
    setEditLength(item.length !== undefined ? item.length.toString() : '');
    setEditWidth(item.width !== undefined ? item.width.toString() : '');
    setEditThickness(item.thickness !== undefined ? item.thickness.toString() : '');
    setEditThicknessUnit(item.thickness_unit || 'mm');
    setEditPeace(item.peace !== undefined ? item.peace.toString() : (item.pieces ? item.pieces.toString() : '1'));
    setEditSqft(item.sqft !== undefined ? item.sqft.toString() : (item.sq_ft ? item.sq_ft.toString() : ''));
    setEditSpecifics(item.specifics || item.specs || '');
    setEditItemDriveId(item.drive_id || 'drive_a');
    setEditTallySections(item.tally_sections || []);
  };

  const firmInventory = inventory.filter(i => {
    if (!belongsToFirm(i, firm?.id)) return false;
    if (!isAshapura && isPlywoodItem(i)) return false;
    return true;
  });
  const firmTransactions = (transactions || []).filter(t => belongsToFirm(t, firm?.id));

  const selectableWoodCategories = woodCategoryService.getSelectOptions({ isAshapura }).map(c => c.name);
  const keptFilterTabs = woodCategoryService.getFilterTabs({ isAshapura }).map(c => c.name);
  const inventoryItemCats = firmInventory.map(i => i.category).filter(Boolean);
  const categories = ['ALL', ...Array.from(new Set([...keptFilterTabs, ...inventoryItemCats]))];

  const filteredInventory = firmInventory.filter((item) => {
    const matchesSearch =
      item.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.sku?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.category?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCat = categoryFilter === 'ALL' || (item.category || '').toLowerCase() === categoryFilter.toLowerCase();
    return matchesSearch && matchesCat;
  });

  // Calculate Inward and Outward movements for an item from firm-filtered transactions
  const getItemMovements = (item) => {
    const itemTrans = firmTransactions.filter((t) => {
      if (t.item_id && item.id) return t.item_id === item.id;
      if (t.sku && item.sku) return t.sku === item.sku;
      return !t.item_id && !t.sku && t.item_name && t.item_name.toLowerCase() === (item.name || '').toLowerCase();
    });

    const recordedIn = itemTrans
      .filter((t) => String(t.transaction_type || '').toUpperCase() === 'STOCK_IN')
      .reduce((sum, t) => sum + Number(t.quantity || 0), 0);

    const totalOut = itemTrans
      .filter((t) => String(t.transaction_type || '').toUpperCase() === 'STOCK_OUT')
      .reduce((sum, t) => sum + Number(t.quantity || 0), 0);

    const currentStock = Number(item.current_stock || 0);
    const totalIn = recordedIn > 0 ? recordedIn : (currentStock + totalOut > 0 ? currentStock + totalOut : 0);

    return { totalIn, totalOut };
  };

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    if (!sku || !name) {
      alert('SKU and item name are required');
      return;
    }

    const finalCat = (category || 'General').trim();
    const isPlyCat = isPlywoodItem({ category: finalCat, name, unit });

    let pCount = parseFloat(peace) || 1;
    const lVal = parseFloat(length) || 0;
    const wVal = parseFloat(width) || 0;
    const tVal = parseFloat(thickness) || 0;
    let computedSq = parseFloat(sqft) || (lVal && wVal ? (isPlyCat ? (lVal * wVal * pCount) : (lVal * (wVal / 12) * pCount)) : 0);
    let finalCft = !isPlyCat && lVal && wVal && tVal ? (calculateCft(lVal, wVal, tVal, thicknessUnit) * pCount).toFixed(3) : null;

    let finalTally = tallySections;
    if (tallySections && tallySections.length > 0) {
      const grand = computeGrandTotals(tallySections);
      if (grand.grandPcs > 0) pCount = grand.grandPcs;
      if (grand.grandCft > 0) finalCft = grand.grandCft.toFixed(3);
    }

    woodCategoryService.ensureCategoryExists(finalCat, isPlyCat ? 'plywood' : 'wood');

    const parsedInitStock = initialStock !== '' && initialStock !== null && initialStock !== undefined
      ? (parseFloat(initialStock) || 0)
      : pCount;

    onAddItem({
      sku,
      name,
      firm_id: firm?.id || 'shashwat_woods',
      category: finalCat,
      item_type: itemType,
      unit: unit || 'Peace',
      length: lVal,
      width: wVal,
      thickness: tVal,
      thickness_unit: thicknessUnit,
      peace: pCount,
      pieces: pCount,
      sqft: Number(computedSq).toFixed(2),
      cft: finalCft || undefined,
      specifics: specifics.trim(),
      current_stock: parsedInitStock,
      initial_stock: parsedInitStock,
      min_reorder_level: parseFloat(minReorderLevel) || 10,
      drive_id: itemDriveId || driveService.getDefaultTargetDrive(),
      tally_sections: finalTally,
      tally_date: '21/11/2026'
    });

    // Save any additional batch lines added via "+ Add Line"
    extraLines.forEach((line, idx) => {
      const lName = (line.name || name || '').trim();
      const lSku = (line.sku || `${sku}-${idx + 2}`).trim();
      if (!lName || !lSku) return;
      const lP = parseFloat(line.peace) || 1;
      const lL = parseFloat(line.length) || 0;
      const lW = parseFloat(line.width) || 0;
      const lT = parseFloat(line.thickness) || 0;
      const lU = line.thicknessUnit || 'mm';
      const lSq = lL && lW ? (isPlyCat ? (lL * lW * lP) : (lL * (lW / 12) * lP)) : 0;
      const lCft = !isPlyCat && lL && lW && lT ? (calculateCft(lL, lW, lT, lU) * lP).toFixed(3) : undefined;
      const lStock = line.initialStock !== '' && line.initialStock !== undefined ? (parseFloat(line.initialStock) || 0) : lP;
      onAddItem({
        sku: lSku,
        name: lName,
        firm_id: firm?.id || 'shashwat_woods',
        category: finalCat,
        item_type: itemType,
        unit: unit || 'Peace',
        length: lL,
        width: lW,
        thickness: lT,
        thickness_unit: lU,
        peace: lP,
        pieces: lP,
        sqft: Number(lSq).toFixed(2),
        cft: lCft,
        specifics: specifics.trim(),
        current_stock: lStock,
        initial_stock: lStock,
        min_reorder_level: parseFloat(minReorderLevel) || 10,
        drive_id: itemDriveId || driveService.getDefaultTargetDrive()
      });
    });

    setCustomCategoryMode(false);

    setShowAddModal(false);
    setSku('');
    setName('');
    setInitialStock('0');
    setLength('');
    setWidth('');
    setThickness('');
    setPeace('1');
    setSqft('');
    setSpecifics('');
    setTallySections([]);
    setExtraLines([]);
  };

  const handleEditSubmit = (e) => {
    e.preventDefault();
    if (!editingItem) return;

    if (!editSku || !editName) {
      alert('SKU and item name are required');
      return;
    }

    const finalEditCat = (editCategory || 'General').trim();
    const isPlyEditCat = isPlywoodItem({ category: finalEditCat, name: editName, unit: editUnit });

    let editPCount = parseFloat(editPeace) || 1;
    const editLVal = parseFloat(editLength) || 0;
    const editWVal = parseFloat(editWidth) || 0;
    const editTVal = parseFloat(editThickness) || 0;
    let editComputedSq = parseFloat(editSqft) || (editLVal && editWVal ? (isPlyEditCat ? (editLVal * editWVal * editPCount) : (editLVal * (editWVal / 12) * editPCount)) : 0);
    let editFinalCft = (!isPlyEditCat && editLVal && editWVal && editTVal)
      ? (calculateCft(editLVal, editWVal, editTVal, editThicknessUnit) * editPCount).toFixed(3)
      : editingItem.cft;

    let finalEditTally = editTallySections;
    if (editTallySections && editTallySections.length > 0) {
      const grand = computeGrandTotals(editTallySections);
      if (grand.grandPcs > 0) editPCount = grand.grandPcs;
      if (grand.grandCft > 0) editFinalCft = grand.grandCft.toFixed(3);
    }

    woodCategoryService.ensureCategoryExists(finalEditCat, isPlyEditCat ? 'plywood' : 'wood');

    onUpdateItem(editingItem.id, {
      sku: editSku,
      name: editName,
      category: finalEditCat,
      item_type: editItemType,
      unit: editUnit,
      length: editLVal,
      width: editWVal,
      thickness: editTVal,
      thickness_unit: editThicknessUnit,
      peace: editPCount,
      pieces: editPCount,
      sqft: Number(editComputedSq).toFixed(2),
      cft: editFinalCft,
      specifics: editSpecifics.trim(),
      current_stock: parseFloat(editStock) || 0,
      min_reorder_level: parseFloat(editMinReorder) || 10,
      drive_id: editItemDriveId || 'drive_a',
      tally_sections: finalEditTally,
      tally_date: editingItem.tally_date || '21/11/2026'
    });

    setEditCustomCategoryMode(false);
    setEditingItem(null);
  };

  const handleDeleteItemClick = (item) => {
    if (window.confirm(`Are you sure you want to delete "${item.name}" (${item.sku}) from inventory?`)) {
      onDeleteItem(item.id);
    }
  };

  // WhatsApp Share for specific row (PDF via WhatsAppModal)
  const handleRowWhatsApp = (item) => {
    setWhatsAppTarget({ type: 'inventory', data: { item, transactions } });
  };

  return (
    <div className="space-y-5">
      {/* Print-Only Auspicious Header for Inventory Sheet */}
      <div className="hidden print:block text-center mb-5 pb-3 border-b-2 border-slate-900">
        <p className="text-sm font-black text-red-600 tracking-widest font-serif mb-1">
          ॥ श्री गणेशाय नमः ॥
        </p>
        <h1 className="text-2xl font-black text-slate-900 uppercase tracking-wide">
          {firm?.name || (isAshapura ? 'SHASHWAT ASHAPURA WOODS' : 'SHASHWAT WOODS')}
        </h1>
        <p className="text-xs font-bold text-slate-700 uppercase tracking-wider mt-0.5">
          Warehouse Inventory &amp; Stock Register ({categoryFilter === 'ALL' ? 'All Wood Types' : categoryFilter})
        </p>
        <p className="text-[11px] font-mono text-slate-600 mt-1">
          Total Items: {filteredInventory.length} &bull; Printed: {new Date().toLocaleDateString('en-IN')}
        </p>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 no-print">
        <div>
          <div className="flex items-center space-x-2">
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Inventory Management (Stock In &amp; Out)</h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time warehouse balance tracking, Stock In (Input) receipts, and Stock Out (Output) delivery dispatches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Print Table directly */}
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
            title="Print Inventory Stock Register"
          >
            <Printer className="w-4 h-4 text-[#BD5338]" />
            <span>Print Table</span>
          </button>

          {/* Master Warehouse Stock Sheet Button */}
          <button
            onClick={() => {
              setStockSheetItem(null);
              setAutoPrintStockSheet(false);
              setIsStockSheetOpen(true);
            }}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-bold transition shadow-sm cursor-pointer"
            title="Generate and view master stock in & out sheet"
          >
            <FileSpreadsheet className="w-4 h-4 text-amber-300" />
            <span>Stock Sheet (PDF &amp; Print)</span>
          </button>

          <button
            type="button"
            onClick={() => excelExporter.exportInventoryToExcel(filteredInventory, firm)}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition shadow-sm cursor-pointer"
            title="Download Master Inventory as Excel Spreadsheet (.xlsx)"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-200" />
            <span>Export Inventory (Excel)</span>
          </button>

          <button
            onClick={() => onOpenMovement('STOCK_IN')}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition shadow-sm cursor-pointer"
          >
            <ArrowDownRight className="w-4 h-4" />
            <span>Stock In (Input)</span>
          </button>
          
          <button
            onClick={() => onOpenMovement('STOCK_OUT')}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition shadow-sm cursor-pointer"
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>Stock Out (Output)</span>
          </button>

          {/* USER REQUEST: Order Confirmation System */}
          <button
            type="button"
            onClick={() => onOpenOrderConfirmation && onOpenOrderConfirmation({
              firmName: firm?.name || 'Shashwat Woods',
              customerName: 'Shashwat Woods',
              state: 'Gujarat',
              deliveryDays: '7 days',
              paymentTerms: '45 days from the date of dispatch',
              items: filteredInventory.slice(0, 3).map(p => ({
                species: p.name || 'Nz/pine',
                width: p.width ? `${p.width}"` : '4.0"',
                thickness: p.thickness ? `${p.thickness}${p.thickness_unit || 'mm'}` : '1.0mm',
                length: p.length ? `${p.length}'` : "16.0'",
                pcs: Number(p.peace || p.pcs || p.current_stock || 100),
                cft: Number(p.cft || 50),
                rate: Number(p.rate ?? p.selling_price ?? p.unit_price ?? p.sheet_price ?? 700)
              }))
            })}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-[#BD5338] hover:bg-[#A74229] text-white rounded-lg text-xs font-black transition shadow-sm cursor-pointer"
            title="Create Official Order Confirmation (OC) from Inventory"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#F7D6CB]" />
            <span>+ Order Confirmation (OC)</span>
          </button>

          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Item</span>
          </button>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3 no-print">
        <div className="relative w-full lg:w-72 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search by SKU, item name or wood type..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-xs pl-9 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0 flex-1 justify-end">
          <div className="overflow-x-auto overflow-y-hidden no-scrollbar py-2 px-1 max-w-full">
            <LiquidNavbar
              tone="light"
              sound={false}
              active={Math.max(0, categories.findIndex(c => c.toLowerCase() === categoryFilter.toLowerCase()))}
              onChange={(idx) => {
                if (categories[idx]) setCategoryFilter(categories[idx]);
              }}
              items={categories.map((cat, i) => ({
                label: cat === 'ALL' ? 'All Items' : cat,
                fx: i % 2 === 0 ? 'drop' : 'pop'
              }))}
            />
          </div>

          <button
            type="button"
            onClick={() => setShowWoodManager(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF6F3] hover:bg-[#F5ECE4] border border-[#E5D2CB] text-[#8A341E] text-xs font-bold transition shadow-2xs shrink-0 cursor-pointer"
            title="Add, Keep or Remove Wood Types across Inventory & Products"
          >
            <Settings2 className="w-3.5 h-3.5 text-[#BD5338]" />
            <span>Wood Types</span>
          </button>
        </div>
      </div>

      {/* Items Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto max-h-[56vh] min-h-[260px] overflow-y-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px] shadow-2xs">
              <tr>
                <th className="py-3 px-3">SKU Code</th>
                <th className="py-3 px-3">Product / Material</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3 text-center text-emerald-700 bg-emerald-50/50">Stock In (+)</th>
                <th className="py-3 px-3 text-center text-rose-700 bg-rose-50/50">Stock Out (-)</th>
                <th className="py-3 px-3 text-center">Available Stock</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-3 text-center no-print">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredInventory.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-8 text-center text-slate-400">
                    No inventory items found. Click "Add Item" to add products to the warehouse.
                  </td>
                </tr>
              ) : (
                filteredInventory.map((item) => {
                  const isLow = Number(item.current_stock) <= Number(item.min_reorder_level);
                  const { totalIn, totalOut } = getItemMovements(item);

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition">
                      {/* SKU */}
                      <td className="py-3 px-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                        {item.sku}
                      </td>

                      {/* Product Name */}
                      <td className="py-3 px-3 font-semibold text-slate-900">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span>{item.name}</span>
                          <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 border border-slate-200 font-mono">
                            💾 {(item.drive_id || 'drive_a').replace('_', ' ').toUpperCase()}
                          </span>
                          {item.tally_sections?.length > 0 && (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-blue-100 text-blue-900 border border-blue-300 font-mono">
                              📐 {item.tally_sections.length} Tally Sections ({item.cft || ''} CFT)
                            </span>
                          )}
                          {(item.length || item.width || item.thickness || item.sqft) && (
                            <span className="text-[9px] font-mono font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200">
                              📏 {item.length ? `${item.length}ft` : ''} {item.width ? `× ${item.width}"` : ''} {item.thickness ? `× ${item.thickness}${item.thickness_unit || 'mm'}` : ''} {item.peace ? `• ${item.peace} Peace` : ''} {item.sqft ? `• ${item.sqft} sqft` : ''}
                            </span>
                          )}
                        </div>
                        <span className="block text-[10px] text-slate-400 font-normal">
                          Type: {item.item_type?.replace('_', ' ')} {item.specifics ? `• ${item.specifics}` : ''}
                        </span>
                      </td>

                      {/* Category */}
                      <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
                        {item.category}
                      </td>

                      {/* Stock In (+) */}
                      <td className="py-3 px-3 text-center bg-emerald-50/30 whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold text-emerald-700 bg-emerald-100 border border-emerald-200">
                          +{totalIn} <span className="ml-1 text-[10px] font-normal">{item.unit || 'pcs'}</span>
                        </span>
                      </td>

                      {/* Stock Out (-) */}
                      <td className="py-3 px-3 text-center bg-rose-50/30 whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold text-rose-700 bg-rose-100 border border-rose-200">
                          -{totalOut} <span className="ml-1 text-[10px] font-normal">{item.unit || 'pcs'}</span>
                        </span>
                      </td>

                      {/* Available Balance Stock */}
                      <td className="py-3 px-3 text-center font-bold text-sm whitespace-nowrap">
                        <span className={isLow ? 'text-amber-700 font-black' : 'text-slate-900'}>
                          {item.current_stock}
                        </span>{' '}
                        <span className="text-[11px] font-normal text-slate-500">{item.unit}</span>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        {isLow ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                            <AlertTriangle className="w-3 h-3 text-amber-600" />
                            Low Stock
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Healthy
                          </span>
                        )}
                      </td>

                      {/* Actions: Preview, PDF, Print, WhatsApp, Edit, Delete */}
                      <td className="py-3 px-3 text-center whitespace-nowrap no-print">
                        <div className="flex items-center justify-center gap-1">
                          {/* 1. Preview Full Product Specs (Eye Button) */}
                          <button
                            onClick={() => setPreviewProductItem(item)}
                            className="p-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg transition border border-blue-200 shadow-2xs cursor-pointer"
                            title="Preview Product Specifications (Length, Width, Peace, Sq.Ft, Specifics, Drive)"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {/* 2. PDF Download */}
                          <button
                            onClick={() => {
                              setStockSheetItem(item);
                              setAutoPrintStockSheet(false);
                              setIsStockSheetOpen(true);
                            }}
                            className="p-1.5 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg transition border border-indigo-200 shadow-2xs cursor-pointer"
                            title="Stock Sheet PDF"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>

                          {/* 3. Print */}
                          <button
                            onClick={() => {
                              setStockSheetItem(item);
                              setAutoPrintStockSheet(true);
                              setIsStockSheetOpen(true);
                            }}
                            className="p-1.5 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg transition border border-slate-200 shadow-2xs cursor-pointer"
                            title="Print Stock Sheet"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>

                          {/* 4. WhatsApp (PDF Sheet) */}
                          <button
                            onClick={() => setWhatsAppTarget({ type: 'inventory', data: { item, transactions } })}
                            className="p-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg transition border border-emerald-200 shadow-2xs cursor-pointer"
                            title="Send Stock Sheet PDF to WhatsApp"
                          >
                            <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                              <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86s.275.072.376-.044c.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.043.073.043.419-.101.824z"/>
                            </svg>
                          </button>

                          {/* 5. Edit */}
                          <button
                            onClick={() => openEditModal(item)}
                            className="p-1.5 bg-amber-50 text-amber-700 hover:bg-amber-100 rounded-lg transition border border-amber-200 shadow-2xs cursor-pointer"
                            title="Edit Item Details"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          {/* 6. Delete */}
                          <button
                            onClick={() => handleDeleteItemClick(item)}
                            className="p-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded-lg transition border border-rose-200 shadow-2xs cursor-pointer"
                            title="Delete Item"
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

      {/* ------------------------------------------------------------- */}
      {/* 1. STOCK SHEET / LEDGER MODAL (Single Item or Master Warehouse) */}
      {/* ------------------------------------------------------------- */}
      <StockSheetModal
        isOpen={isStockSheetOpen}
        onClose={() => {
          setIsStockSheetOpen(false);
          setAutoPrintStockSheet(false);
        }}
        autoPrint={autoPrintStockSheet}
        item={stockSheetItem}
        inventory={firmInventory}
        transactions={firmTransactions}
        firm={firm}
        onOpenWhatsAppModal={(payload) => setWhatsAppTarget(payload)}
      />

      {/* WHATSAPP PDF MODAL */}
      {whatsAppTarget && (
        <WhatsAppModal
          isOpen={Boolean(whatsAppTarget)}
          onClose={() => setWhatsAppTarget(null)}
          type={whatsAppTarget.type}
          data={whatsAppTarget.data}
          firm={firm}
        />
      )}

      {/* ------------------------------------------------------------- */}
      {/* 2. EDIT ITEM MODAL                                            */}
      {/* ------------------------------------------------------------- */}
      {editingItem && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingItem(null);
          }}
        >
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Edit2 className="w-5 h-5 text-amber-600" /> Edit Inventory Item
              </h3>
              {/* HIGH-VISIBILITY RED CLOSE BUTTON */}
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="flex items-center gap-1.5 px-3 py-1 bg-red-600 hover:bg-red-500 text-white font-bold text-xs rounded-xl shadow transition cursor-pointer ring-1 ring-red-400"
                title="Close Edit Modal"
              >
                <X className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Close</span>
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">SKU Code *</label>
                  <input
                    type="text"
                    required
                    value={editSku}
                    onChange={(e) => setEditSku(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">Wood Type / Category</label>
                    <button
                      type="button"
                      onClick={() => setEditCustomCategoryMode(!editCustomCategoryMode)}
                      className="text-[10px] font-bold text-[#BD5338] hover:underline cursor-pointer"
                    >
                      {editCustomCategoryMode ? 'Saved List' : '+ Custom Wood'}
                    </button>
                  </div>
                  {editCustomCategoryMode ? (
                    <input
                      type="text"
                      placeholder="Enter wood type name..."
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-[#BD5338] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#BD5338]"
                    />
                  ) : (
                    <select
                      value={editCategory}
                      onChange={(e) => {
                        if (e.target.value === '__CUSTOM__') {
                          setEditCustomCategoryMode(true);
                          setEditCategory('');
                        } else {
                          setEditCategory(e.target.value);
                        }
                      }}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                    >
                      {!selectableWoodCategories.includes(editCategory) && editCategory && (
                        <option value={editCategory}>{editCategory}</option>
                      )}
                      {selectableWoodCategories.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                      <option value="__CUSTOM__">+ Add New Custom Wood Type...</option>
                    </select>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Item / Product Name *</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Item Type</label>
                  <select
                    value={editItemType}
                    onChange={(e) => setEditItemType(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="raw_material">Raw Material</option>
                    <option value="finished_good">Finished Good</option>
                    <option value="consumable">Consumable</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Measurement Unit</label>
                  <select
                    value={editUnit}
                    onChange={(e) => setEditUnit(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Peace">Peace</option>
                    <option value="Sheet">Sheet</option>
                    <option value="pcs">Pieces (pcs)</option>
                    <option value="CFT">Cubic Feet (CFT)</option>
                    <option value="sq.ft">Square Feet (sq.ft)</option>
                    <option value="kg">Kilograms (kg)</option>
                    <option value="meter">Meters (meter)</option>
                    <option value="box">Boxes (box)</option>
                    <option value="liter">Liters (liter)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Available In-Stock</label>
                  <input
                    type="number"
                    step="any"
                    value={editStock}
                    onChange={(e) => setEditStock(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Low Reorder Alert Level</label>
                  <input
                    type="number"
                    step="any"
                    value={editMinReorder}
                    onChange={(e) => setEditMinReorder(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
                  />
                </div>
              </div>

              {/* Dimensions, Peace & Sq.Ft */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">Dimensions &amp; Peace Specs</span>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Length (ft)</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="e.g. 8"
                      value={editLength}
                      onChange={(e) => setEditLength(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Width (in/ft)</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="e.g. 4"
                      value={editWidth}
                      onChange={(e) => setEditWidth(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Thickness ({editThicknessUnit})</label>
                    <div className="flex gap-1">
                      <input
                        type="number"
                        step="any"
                        placeholder="e.g. 18"
                        value={editThickness}
                        onChange={(e) => setEditThickness(e.target.value)}
                        className="w-full min-w-0 text-xs px-2 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                      />
                      <select
                        value={editThicknessUnit}
                        onChange={(e) => setEditThicknessUnit(e.target.value)}
                        aria-label="Edit thickness unit"
                        className="text-xs px-1.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold text-slate-700"
                      >
                        <option value="mm">mm</option>
                        <option value="in">in</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Peace (Quantity Count)</label>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      placeholder="1"
                      value={editPeace}
                      onChange={(e) => setEditPeace(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Area (Sq.Ft)</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="32"
                      value={editSqft}
                      onChange={(e) => setEditSqft(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold text-blue-700"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Specifics / Technical Attributes</label>
                  <input
                    type="text"
                    placeholder="e.g. Grade A, Kiln Seasoned, Gurjan Core, Calibrated"
                    value={editSpecifics}
                    onChange={(e) => setEditSpecifics(e.target.value)}
                    className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-medium"
                  />
                </div>
              </div>

              {/* Size, Pcs & CFT Tally Sheet */}
              <SizePcsCftTallyTable
                sections={editTallySections}
                onChange={(secs) => setEditTallySections(secs)}
                defaultWidth={editWidth || '3.875'}
                defaultThickness={editThickness || '2.75'}
            defaultThicknessUnit={editThicknessUnit}
                defaultLength={editLength || '8'}
              />

              {/* 1-Click Drive Selection */}
              <DriveSelector
                value={editItemDriveId}
                onChange={setEditItemDriveId}
                label="Assigned Cloud Storage Drive"
                helpText="Change the drive where this item stock record and vouchers are synced."
              />

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-sm cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 3. ADD NEW ITEM MODAL                                         */}
      {/* ------------------------------------------------------------- */}
      {showAddModal && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAddModal(false);
          }}
        >
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Package className="w-5 h-5 text-brand-600" /> Add New Inventory Item
              </h3>
              {/* HIGH-VISIBILITY RED CLOSE BUTTON */}
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="flex items-center gap-1.5 px-3 py-1 bg-red-600 hover:bg-red-500 text-white font-bold text-xs rounded-xl shadow transition ring-1 ring-red-400 cursor-pointer"
                title="Close"
              >
                <X className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Close</span>
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">SKU Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. FG-PANEL-02"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">Wood Type / Category</label>
                    <button
                      type="button"
                      onClick={() => {
                        if (!customCategoryMode) setCategory('');
                        else setCategory(selectableWoodCategories[0] || 'General');
                        setCustomCategoryMode(!customCategoryMode);
                      }}
                      className="text-[10px] font-bold text-[#BD5338] hover:underline cursor-pointer"
                    >
                      {customCategoryMode ? 'Saved List' : '+ New Wood Type'}
                    </button>
                  </div>
                  {customCategoryMode ? (
                    <input
                      type="text"
                      required
                      placeholder="e.g. Enter wood name..."
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-[#BD5338] rounded-lg bg-amber-50/40 focus:outline-none focus:ring-2 focus:ring-[#BD5338]"
                    />
                  ) : (
                    <select
                      value={category}
                      onChange={(e) => {
                        if (e.target.value === '__CUSTOM__') {
                          setCustomCategoryMode(true);
                          setCategory('');
                        } else {
                          setCategory(e.target.value);
                        }
                      }}
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none"
                    >
                      {selectableWoodCategories.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                      <option value="__CUSTOM__">+ Add New Custom Wood Type...</option>
                    </select>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Item / Product Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Industrial Control Switchgear 400V"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Item Type</label>
                  <select
                    value={itemType}
                    onChange={(e) => setItemType(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="raw_material">Raw Material</option>
                    <option value="finished_good">Finished Good</option>
                    <option value="consumable">Consumable</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Measurement Unit</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Peace">Peace</option>
                    <option value="Sheet">Sheet</option>
                    <option value="pcs">Pieces (pcs)</option>
                    <option value="CFT">Cubic Feet (CFT)</option>
                    <option value="sq.ft">Square Feet (sq.ft)</option>
                    <option value="kg">Kilograms (kg)</option>
                    <option value="meter">Meters (meter)</option>
                    <option value="box">Boxes (box)</option>
                    <option value="liter">Liters (liter)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Stock</label>
                  <input
                    type="number"
                    step="any"
                    value={initialStock}
                    onChange={(e) => setInitialStock(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Low Reorder Alert Level</label>
                  <input
                    type="number"
                    step="any"
                    value={minReorderLevel}
                    onChange={(e) => setMinReorderLevel(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none"
                  />
                </div>
              </div>

              {/* Dimensions & Peace Input Section */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">Dimensions &amp; Peace Specs</span>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Length (ft)</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="e.g. 8"
                      value={length}
                      onChange={(e) => setLength(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Width (in/ft)</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="e.g. 4"
                      value={width}
                      onChange={(e) => setWidth(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Thickness ({thicknessUnit})</label>
                    <div className="flex gap-1">
                      <input
                        type="number"
                        step="any"
                        placeholder="e.g. 18"
                        value={thickness}
                        onChange={(e) => setThickness(e.target.value)}
                        className="w-full min-w-0 text-xs px-2 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                      />
                      <select
                        value={thicknessUnit}
                        onChange={(e) => setThicknessUnit(e.target.value)}
                        aria-label="Thickness unit"
                        className="text-xs px-1.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold text-slate-700"
                      >
                        <option value="mm">mm</option>
                        <option value="in">in</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Peace (Quantity Count)</label>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      placeholder="1"
                      value={peace}
                      onChange={(e) => setPeace(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Area (Sq.Ft)</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="32"
                      value={sqft}
                      onChange={(e) => setSqft(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold text-blue-700"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Specifics / Technical Attributes</label>
                  <input
                    type="text"
                    placeholder="e.g. Grade A, Kiln Seasoned, Gurjan Core, Calibrated"
                    value={specifics}
                    onChange={(e) => setSpecifics(e.target.value)}
                    className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-medium"
                  />
                </div>

                {/* Multi-Line Batch Entry (+ Add Line / Remove) */}
                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">Additional Batch Lines ({extraLines.length})</span>
                    <button
                      type="button"
                      onClick={handleAddInvLine}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-bold cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add Line
                    </button>
                  </div>
                  {extraLines.map((line, idx) => (
                    <div key={line.id} className="p-2 bg-white border border-slate-200 rounded-lg space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          placeholder={`SKU #${idx + 2} (auto if blank)`}
                          value={line.sku}
                          onChange={(e) => handleChangeInvLine(idx, 'sku', e.target.value)}
                          className="w-1/3 text-[11px] px-2 py-1 border border-slate-300 rounded font-mono"
                        />
                        <input
                          type="text"
                          placeholder="Item Name"
                          value={line.name}
                          onChange={(e) => handleChangeInvLine(idx, 'name', e.target.value)}
                          className="flex-1 text-[11px] px-2 py-1 border border-slate-300 rounded"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveInvLine(idx)}
                          className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                          title="Remove Line"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        <input type="number" step="any" placeholder="L (ft)" value={line.length} onChange={(e) => handleChangeInvLine(idx, 'length', e.target.value)} className="text-[11px] px-1.5 py-1 border border-slate-300 rounded font-mono" />
                        <input type="number" step="any" placeholder="W (in)" value={line.width} onChange={(e) => handleChangeInvLine(idx, 'width', e.target.value)} className="text-[11px] px-1.5 py-1 border border-slate-300 rounded font-mono" />
                        <div className="flex gap-0.5">
                          <input type="number" step="any" placeholder="T" value={line.thickness} onChange={(e) => handleChangeInvLine(idx, 'thickness', e.target.value)} className="w-full min-w-0 text-[11px] px-1 py-1 border border-slate-300 rounded font-mono" />
                          <select value={line.thicknessUnit} onChange={(e) => handleChangeInvLine(idx, 'thicknessUnit', e.target.value)} className="text-[10px] px-1 border border-slate-300 rounded bg-white font-bold">
                            <option value="mm">mm</option>
                            <option value="in">in</option>
                          </select>
                        </div>
                        <input type="number" min="1" placeholder="Pcs" value={line.peace} onChange={(e) => handleChangeInvLine(idx, 'peace', e.target.value)} className="text-[11px] px-1.5 py-1 border border-slate-300 rounded font-mono" />
                        <input type="number" min="0" placeholder="Stock" value={line.initialStock} onChange={(e) => handleChangeInvLine(idx, 'initialStock', e.target.value)} className="text-[11px] px-1.5 py-1 border border-slate-300 rounded font-mono font-bold text-emerald-700" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Size, Pcs & CFT Tally Sheet */}
              <SizePcsCftTallyTable
                sections={tallySections}
                onChange={(secs) => setTallySections(secs)}
                defaultWidth={width || '3.875'}
                defaultThickness={thickness || '2.75'}
            defaultThicknessUnit={thicknessUnit}
                defaultLength={length || '8'}
              />

              {/* 1-Click Drive Selection */}
              <DriveSelector
                value={itemDriveId}
                onChange={setItemDriveId}
                label="Choose Storage Drive for Item"
                helpText="Item master specs, stock ledger, and vouchers will be saved to this 25 GB pool drive."
              />

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-lg shadow-sm cursor-pointer"
                >
                  Save Item to Catalog
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Eye Button Preview Modal for Full Product Details */}
      {previewProductItem && (
        <ProductPreviewModal
          isOpen={Boolean(previewProductItem)}
          onClose={() => setPreviewProductItem(null)}
          product={previewProductItem}
          firm={firm}
          onEdit={(it) => {
            setPreviewProductItem(null);
            openEditModal(it);
          }}
          onOpenWhatsApp={(it) => {
            setPreviewProductItem(null);
            setWhatsAppTarget({ type: 'inventory', data: { item: it, transactions } });
          }}
        />
      )}

      {/* Shared Wood Types Manager Modal (Add / Keep / Remove across Inventory & Products) */}
      <WoodCategoryManagerModal
        isOpen={showWoodManager}
        onClose={() => setShowWoodManager(false)}
        isAshapura={isAshapura}
        inventory={inventory}
        onSelectCategory={(catName) => setCategoryFilter(catName)}
      />
    </div>
  );
}

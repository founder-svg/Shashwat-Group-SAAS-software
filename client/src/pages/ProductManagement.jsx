import React, { useState, useEffect } from 'react';
import { 
  Package, 
  Plus, 
  Search, 
  Calculator, 
  Ruler, 
  Layers, 
  Tag, 
  TrendingUp, 
  CheckCircle2, 
  AlertCircle,
  BarChart3,
  Filter,
  Trees,
  Pencil,
  Trash2,
  X,
  FileSpreadsheet,
  Grid3X3,
  Sparkles,
  HardDrive,
  Eye,
  Printer,
  Settings2
} from 'lucide-react';
import { 
  calculateCft, 
  calculatePlywoodSqFt, 
  calculatePlywoodSheetPrice, 
  formatDimensions, 
  formatPlywoodDimensions,
  isPlywoodItem 
} from '../utils/woodCalculator';
import { moduleWhatsApp } from '../utils/moduleWhatsAppSharer';
import WhatsAppModal from '../components/WhatsAppModal';
import LiquidNavbar from '../components/ui/liquid-glass-navbar';
import { driveService } from '../services/driveService';
import DriveSelector from '../components/DriveSelector';
import ProductPreviewModal from '../components/ProductPreviewModal';
import SizePcsCftTallyTable from '../components/SizePcsCftTallyTable';
import { computeGrandTotals } from '../data/tallyDemoData';
import { excelExporter } from '../utils/excelExport';
import { woodCategoryService } from '../services/woodCategoryService';
import WoodCategoryManagerModal from '../components/WoodCategoryManagerModal';

export default function ProductManagement({ firm, inventory = [], onAddItem, onUpdateItem, onDeleteItem, onOpenOrderConfirmation }) {
  // Determine if active firm is Shashwat Ashapura Woods (deals in Woods + Plywoods) or Shashwat Woods (strictly Woods)
  const isAshapura = firm?.id === 'shashwat_ashapura_woods' || firm?.name?.toLowerCase().includes('ashapura');
  const firmName = isAshapura ? 'Shashwat Ashapura Woods' : 'Shashwat Woods';

  const [searchTerm, setSearchTerm] = useState('');
  const [filterTab, setFilterTab] = useState('ALL');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [whatsAppProduct, setWhatsAppProduct] = useState(null);
  const [previewProduct, setPreviewProduct] = useState(null);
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

  // --------------------------------------------------------------------------
  // ADD FORM STATE
  // --------------------------------------------------------------------------
  const [productNature, setProductNature] = useState(isAshapura ? 'plywood' : 'wood');
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [specifics, setSpecifics] = useState('');
  const [category, setCategory] = useState(isAshapura ? 'Marine Plywood (BWP - 710)' : 'Teak Wood');
  const [itemType, setItemType] = useState('finished_good');
  const [unit, setUnit] = useState(isAshapura ? 'Sheet' : 'Peace');

  // Wood & Dimension inputs
  const [length, setLength] = useState('');
  const [width, setWidth] = useState('');
  const [thickness, setThickness] = useState('');
  const [peace, setPeace] = useState('1'); // Peace / Pieces count
  const [sqft, setSqft] = useState(''); // Calculated / Custom Sq.Ft
  const [cft, setCft] = useState('');
  const [isManualCft, setIsManualCft] = useState(false);

  // Plywood dimensions (Length in ft, Width in ft, Thickness in mm)
  const [plywoodPreset, setPlywoodPreset] = useState('8x4');
  const [plyLength, setPlyLength] = useState('8');
  const [plyWidth, setPlyWidth] = useState('4');
  const [plyThickness, setPlyThickness] = useState('18');
  const [plySqFt, setPlySqFt] = useState('32');
  const [ratePerSqFt, setRatePerSqFt] = useState('');
  const [coreType, setCoreType] = useState('Gurjan Core');

  const [costPrice, setCostPrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [minReorderLevel, setMinReorderLevel] = useState('10');
  const [productDriveId, setProductDriveId] = useState(() => driveService.getDefaultTargetDrive());
  const [tallySections, setTallySections] = useState([]);

  // --------------------------------------------------------------------------
  // EDIT FORM STATE
  // --------------------------------------------------------------------------
  const [editProductNature, setEditProductNature] = useState('wood');
  const [editSku, setEditSku] = useState('');
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editSpecifics, setEditSpecifics] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editItemType, setEditItemType] = useState('finished_good');
  const [editUnit, setEditUnit] = useState('Peace');
  const [editTallySections, setEditTallySections] = useState([]);

  const [editLength, setEditLength] = useState('');
  const [editWidth, setEditWidth] = useState('');
  const [editThickness, setEditThickness] = useState('');
  const [editPeace, setEditPeace] = useState('1');
  const [editSqft, setEditSqft] = useState('');
  const [editCft, setEditCft] = useState('');

  const [editPlyLength, setEditPlyLength] = useState('8');
  const [editPlyWidth, setEditPlyWidth] = useState('4');
  const [editPlyThickness, setEditPlyThickness] = useState('18');
  const [editPlySqFt, setEditPlySqFt] = useState('32');
  const [editRatePerSqFt, setEditRatePerSqFt] = useState('');
  const [editCoreType, setEditCoreType] = useState('');

  const [editCostPrice, setEditCostPrice] = useState('');
  const [editSellingPrice, setEditSellingPrice] = useState('');
  const [editMinReorderLevel, setEditMinReorderLevel] = useState('10');
  const [editProductDriveId, setEditProductDriveId] = useState('drive_a');

  // Keep default product nature synced with firm selection
  useEffect(() => {
    if (!isAshapura) {
      setProductNature('wood');
      setCategory('Teak Wood');
      setUnit('Peace');
    } else {
      setProductNature('plywood');
      setCategory('Marine Plywood (BWP - 710)');
      setUnit('Sheet');
    }
  }, [isAshapura]);

  // When editingItem is selected, populate edit state
  useEffect(() => {
    if (editingItem) {
      const isPly = isPlywoodItem(editingItem);
      setEditProductNature(isPly ? 'plywood' : 'wood');
      setEditSku(editingItem.sku || '');
      setEditName(editingItem.name || '');
      setEditDescription(editingItem.description || '');
      setEditSpecifics(editingItem.specifics || editingItem.specs || '');
      setEditCategory(editingItem.category || (isPly ? 'Marine Plywood (BWP - 710)' : 'Teak Wood'));
      setEditItemType(editingItem.item_type || 'finished_good');
      setEditUnit(editingItem.unit || (isPly ? 'Sheet' : 'Peace'));
      setEditProductDriveId(editingItem.drive_id || 'drive_a');
      setEditPeace(editingItem.peace !== undefined ? editingItem.peace.toString() : (editingItem.pieces ? editingItem.pieces.toString() : '1'));

      if (isPly) {
        setEditPlyLength(editingItem.length !== undefined ? editingItem.length.toString() : '8');
        setEditPlyWidth(editingItem.width !== undefined ? editingItem.width.toString() : '4');
        setEditPlyThickness(editingItem.thickness !== undefined ? editingItem.thickness.toString() : '18');
        const sqft = calculatePlywoodSqFt(editingItem.length || 8, editingItem.width || 4);
        setEditPlySqFt(sqft.toString());
        setEditSqft(editingItem.sqft !== undefined ? editingItem.sqft.toString() : sqft.toString());
      } else {
        setEditLength(editingItem.length !== undefined ? editingItem.length.toString() : '');
        setEditWidth(editingItem.width !== undefined ? editingItem.width.toString() : '');
        setEditThickness(editingItem.thickness !== undefined ? editingItem.thickness.toString() : '');
        setEditCft(editingItem.cft !== undefined ? editingItem.cft.toString() : '');
        setEditSqft(editingItem.sqft !== undefined ? editingItem.sqft.toString() : '');
      }

      setEditCostPrice(editingItem.cost_price !== undefined ? editingItem.cost_price.toString() : '');
      const resolvedEditSell = editingItem.selling_price ?? editingItem.unit_price ?? editingItem.sheet_price ?? '';
      setEditSellingPrice(resolvedEditSell !== '' ? resolvedEditSell.toString() : '');
      setEditRatePerSqFt('');
      setEditCustomCategoryMode(false);
      setEditMinReorderLevel(editingItem.min_reorder_level !== undefined ? editingItem.min_reorder_level.toString() : '10');
      setEditTallySections(editingItem.tally_sections || []);
    }
  }, [editingItem]);

  // Helper to recalculate edit specs ONLY on explicit dimension input change (never clobbering saved tally totals on open)
  const recalcEditWoodSpecs = (nextL, nextW, nextT, nextP) => {
    const pCount = parseFloat(nextP) || 1;
    if (nextL && nextW && nextT) {
      const computed = calculateCft(nextL, nextW, nextT) * pCount;
      setEditCft(computed > 0 ? computed.toFixed(3) : '');
    }
    if (nextL && nextW) {
      const computedSq = (parseFloat(nextL) * (parseFloat(nextW) / 12) * pCount);
      setEditSqft(computedSq > 0 ? computedSq.toFixed(2) : '');
    }
  };

  // --------------------------------------------------------------------------
  // DYNAMIC CALCULATIONS: WOOD CFT & SQ.FT
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (productNature === 'wood') {
      const pCount = parseFloat(peace) || 1;
      if (length && width && thickness) {
        const computed = calculateCft(length, width, thickness) * pCount;
        if (!isManualCft) {
          setCft(computed > 0 ? (computed).toFixed(3) : '');
        }
      } else if (!isManualCft) {
        setCft('');
      }

      if (length && width) {
        const computedSq = (parseFloat(length) * (parseFloat(width) / 12) * pCount);
        setSqft(computedSq > 0 ? computedSq.toFixed(2) : '');
      }
    }
  }, [length, width, thickness, peace, isManualCft, productNature]);

  // Recalculate Edit wood metrics only when editingItem lacks saved tally_sections
  useEffect(() => {
    if (editingItem && editProductNature === 'wood' && (!editingItem.tally_sections || editingItem.tally_sections.length === 0)) {
      recalcEditWoodSpecs(editLength, editWidth, editThickness, editPeace);
    }
  }, [editLength, editWidth, editThickness, editPeace, editProductNature]);

  // --------------------------------------------------------------------------
  // DYNAMIC CALCULATIONS: PLYWOOD SQFT & SHEET PRICE
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (productNature === 'plywood') {
      const pCount = parseFloat(peace) || 1;
      const singleSqft = calculatePlywoodSqFt(plyLength, plyWidth);
      const totalSqFt = singleSqft * pCount;
      setPlySqFt(singleSqft > 0 ? singleSqft.toString() : '');
      setSqft(totalSqFt > 0 ? totalSqFt.toString() : '');
      if (ratePerSqFt && singleSqft > 0) {
        const sheetPrice = calculatePlywoodSheetPrice(ratePerSqFt, singleSqft);
        setSellingPrice(sheetPrice.toString());
      }
    }
  }, [plyLength, plyWidth, peace, ratePerSqFt, productNature]);

  useEffect(() => {
    if (editingItem && editProductNature === 'plywood' && (!editingItem.tally_sections || editingItem.tally_sections.length === 0)) {
      const pCount = parseFloat(editPeace) || 1;
      const singleSqft = calculatePlywoodSqFt(editPlyLength, editPlyWidth);
      const totalSqFt = singleSqft * pCount;
      setEditPlySqFt(singleSqft > 0 ? singleSqft.toString() : '');
      setEditSqft(totalSqFt > 0 ? totalSqFt.toString() : '');
      if (editRatePerSqFt && singleSqft > 0) {
        const sheetPrice = calculatePlywoodSheetPrice(editRatePerSqFt, singleSqft);
        setEditSellingPrice(sheetPrice.toString());
      }
    }
  }, [editPlyLength, editPlyWidth, editPeace, editRatePerSqFt, editProductNature]);

  // Plywood Preset Selection Handler
  const handlePlywoodPresetSelect = (preset) => {
    setPlywoodPreset(preset);
    if (preset === '8x4') {
      setPlyLength('8');
      setPlyWidth('4');
    } else if (preset === '7x4') {
      setPlyLength('7');
      setPlyWidth('4');
    } else if (preset === '6x4') {
      setPlyLength('6');
      setPlyWidth('4');
    } else if (preset === '7x3') {
      setPlyLength('7');
      setPlyWidth('3');
    } else if (preset === '6x3') {
      setPlyLength('6');
      setPlyWidth('3');
    }
  };

  // --------------------------------------------------------------------------
  // FILTERING LOGIC
  // --------------------------------------------------------------------------
  const firmInventory = inventory.filter((item) => {
    if (firm?.id && item.firm_id && item.firm_id !== firm.id) return false;
    if (!isAshapura && isPlywoodItem(item)) return false;
    return true;
  });

  const filteredProducts = firmInventory.filter((item) => {
    const isPly = isPlywoodItem(item);

    const matchesSearch = 
      item.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.sku?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.category?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.description?.toLowerCase().includes(searchTerm.toLowerCase());

    if (!matchesSearch) return false;

    if (filterTab === 'ALL') return true;
    if (filterTab === 'PLYWOOD') return isPly;
    if (filterTab === 'WOOD') return !isPly;
    if (filterTab === 'TEAK') return item.category?.toLowerCase().includes('teak');
    if (filterTab === 'PINE') return item.category?.toLowerCase().includes('pine');
    if (filterTab === 'BWP') return item.category?.toLowerCase().includes('bwp') || item.category?.toLowerCase().includes('marine');
    if (filterTab === 'MR') return item.category?.toLowerCase().includes('mr') || item.category?.toLowerCase().includes('commercial');
    if (filterTab === 'DOOR') return item.category?.toLowerCase().includes('door') || item.category?.toLowerCase().includes('blockboard');

    return (item.category || '').toLowerCase() === filterTab.toLowerCase();
  });

  // --------------------------------------------------------------------------
  // SUBMIT HANDLERS
  // --------------------------------------------------------------------------
  const handleCreateSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      alert('Product / Item Name is required');
      return;
    }

    const finalSku = sku.trim() || `${isAshapura && productNature === 'plywood' ? 'SAW-PLY' : isAshapura ? 'SAW-WD' : 'SW-WD'}-${Math.floor(1000 + Math.random() * 9000)}`;

    let finalLength = 0;
    let finalWidth = 0;
    let finalThickness = 0;
    let finalCft = 0;
    let finalUnit = unit;
    let finalCategory = category;
    let peaceCount = parseFloat(peace) || 1;

    if (productNature === 'plywood') {
      finalLength = parseFloat(plyLength) || 8;
      finalWidth = parseFloat(plyWidth) || 4;
      finalThickness = parseFloat(plyThickness) || 18;
      finalCft = parseFloat(plySqFt) || calculatePlywoodSqFt(finalLength, finalWidth); // Stores sq.ft in volume field
      finalUnit = unit || 'Sheet';
      finalCategory = category || 'Marine Plywood (BWP - 710)';
    } else {
      finalLength = parseFloat(length) || 0;
      finalWidth = parseFloat(width) || 0;
      finalThickness = parseFloat(thickness) || 0;
      finalCft = parseFloat(cft) || (calculateCft(finalLength, finalWidth, finalThickness) * peaceCount);
      finalUnit = unit || 'Peace';
      finalCategory = category || 'Teak Wood (Sagwan)';
    }

    let finalSqFt = parseFloat(sqft) || (productNature === 'plywood' ? (finalLength * finalWidth * peaceCount) : ((finalLength * (finalWidth / 12)) * peaceCount));
    const finalSpecifics = (specifics || (productNature === 'plywood' ? coreType : 'Grade A Kiln Seasoned')).trim();

    // Compute multi-size tally sheet breakdown FIRST so specs & totals match
    let finalTallySections = tallySections;
    if (tallySections && tallySections.length > 0) {
      const grand = computeGrandTotals(tallySections);
      if (grand.grandPcs > 0) peaceCount = grand.grandPcs;
      if (grand.grandCft > 0) finalCft = grand.grandCft;
    }

    // Assemble rich specification note after final totals resolve
    let extraSpecs = '';
    if (productNature === 'plywood' && coreType) {
      extraSpecs = `[Plywood: ${coreType} | ${finalLength}ft × ${finalWidth}ft × ${finalThickness}mm | ${finalSqFt} Sq.Ft | ${peaceCount} Peace] `;
    } else if (finalLength && finalWidth && finalThickness) {
      extraSpecs = `[Specs: ${finalLength}ft × ${finalWidth}" × ${finalThickness}" | ${finalSqFt} Sq.Ft | ${finalCft} CFT | ${peaceCount} Peace] `;
    }

    // Ensure wood type/category is saved to shared Wood Types registry (synced with Inventory)
    woodCategoryService.ensureCategoryExists(finalCategory, productNature === 'plywood' ? 'plywood' : 'wood');

    onAddItem({
      sku: finalSku,
      name: name.trim(),
      firm_id: firm?.id || 'shashwat_woods',
      description: (extraSpecs + description).trim(),
      specifics: finalSpecifics,
      length: finalLength,
      width: finalWidth,
      thickness: finalThickness,
      peace: peaceCount,
      pieces: peaceCount,
      sqft: Number(finalSqFt).toFixed(2),
      cft: Number(finalCft).toFixed(3),
      category: finalCategory,
      item_type: itemType,
      unit: finalUnit,
      cost_price: parseFloat(costPrice) || 0,
      selling_price: parseFloat(sellingPrice) || 0,
      current_stock: peaceCount || 0,
      initial_stock: peaceCount || 0,
      min_reorder_level: parseFloat(minReorderLevel) || 10,
      drive_id: productDriveId || driveService.getDefaultTargetDrive(),
      tally_sections: finalTallySections,
      tally_date: '21/11/2026'
    });

    setCustomCategoryMode(false);
    setIsManualCft(false);

    // Reset Form
    setShowAddModal(false);
    setSku('');
    setName('');
    setDescription('');
    setSpecifics('');
    setLength('');
    setWidth('');
    setThickness('');
    setPeace('1');
    setSqft('');
    setCft('');
    setCostPrice('');
    setSellingPrice('');
    setRatePerSqFt('');
    setTallySections([]);
  };

  const handleEditSubmit = (e) => {
    e.preventDefault();
    if (!editName.trim()) {
      alert('Product / Item Name is required');
      return;
    }

    let finalLength = 0;
    let finalWidth = 0;
    let finalThickness = 0;
    let finalCft = 0;

    if (editProductNature === 'plywood') {
      finalLength = parseFloat(editPlyLength) || 8;
      finalWidth = parseFloat(editPlyWidth) || 4;
      finalThickness = parseFloat(editPlyThickness) || 18;
      finalCft = parseFloat(editPlySqFt) || calculatePlywoodSqFt(finalLength, finalWidth);
    } else {
      finalLength = parseFloat(editLength) || 0;
      finalWidth = parseFloat(editWidth) || 0;
      finalThickness = parseFloat(editThickness) || 0;
      finalCft = parseFloat(editCft) || calculateCft(finalLength, finalWidth, finalThickness);
    }

    let editPeaceCount = parseFloat(editPeace) || 1;
    const finalEditSqFt = parseFloat(editSqft) || (editProductNature === 'plywood' ? (finalLength * finalWidth * editPeaceCount) : ((finalLength * (finalWidth / 12)) * editPeaceCount));

    // If multi-size tally sheet breakdown is entered, compute grand totals
    let finalEditTally = editTallySections;
    if (editTallySections && editTallySections.length > 0) {
      const grand = computeGrandTotals(editTallySections);
      if (grand.grandPcs > 0) editPeaceCount = grand.grandPcs;
      if (grand.grandCft > 0) finalCft = grand.grandCft;
    }

    if (onUpdateItem) {
      woodCategoryService.ensureCategoryExists(editCategory, editProductNature === 'plywood' ? 'plywood' : 'wood');
      onUpdateItem(editingItem.id, {
        sku: editSku.trim() || editingItem.sku,
        name: editName.trim(),
        description: editDescription.trim(),
        specifics: editSpecifics.trim(),
        length: finalLength,
        width: finalWidth,
        thickness: finalThickness,
        peace: editPeaceCount,
        pieces: editPeaceCount,
        sqft: Number(finalEditSqFt).toFixed(2),
        cft: Number(finalCft).toFixed(3),
        category: editCategory,
        item_type: editItemType,
        unit: editUnit,
        cost_price: parseFloat(editCostPrice) || 0,
        selling_price: parseFloat(editSellingPrice) || 0,
        min_reorder_level: parseFloat(editMinReorderLevel) || 10,
        drive_id: editProductDriveId || 'drive_a',
        tally_sections: finalEditTally,
        tally_date: editingItem.tally_date || '21/11/2026'
      });
    }

    setEditCustomCategoryMode(false);
    setEditingItem(null);
  };

  const handleDeleteClick = (item) => {
    if (confirm(`Are you sure you want to delete "${item.name}" (SKU: ${item.sku})? This action cannot be undone.`)) {
      if (onDeleteItem) {
        onDeleteItem(item.id);
      }
    }
  };

  // --------------------------------------------------------------------------
  // DYNAMIC CATEGORIES LIST (Synced with WoodCategoryService & Inventory)
  // --------------------------------------------------------------------------
  const woodCategories = woodCategoryService.getSelectOptions({ isAshapura, nature: 'wood' }).map(c => c.name);
  const plywoodCategories = woodCategoryService.getSelectOptions({ isAshapura: true, nature: 'plywood' }).map(c => c.name);
  const keptFilterCategories = woodCategoryService.getFilterTabs({ isAshapura });

  return (
    <div className="space-y-5">
      {/* Print-Only Auspicious Header for Catalog Sheet */}
      <div className="hidden print:block text-center mb-5 pb-3 border-b-2 border-slate-900">
        <p className="text-sm font-black text-red-600 tracking-widest font-serif mb-1">
          ॥ श्री गणेशाय नमः ॥
        </p>
        <h1 className="text-2xl font-black text-slate-900 uppercase tracking-wide">
          {firmName}
        </h1>
        <p className="text-xs font-bold text-slate-700 uppercase tracking-wider mt-0.5">
          Wood &amp; Product Catalog Register ({filterTab === 'ALL' ? 'All Varieties' : filterTab})
        </p>
        <p className="text-[11px] font-mono text-slate-600 mt-1">
          Total Items: {filteredProducts.length} &bull; Printed: {new Date().toLocaleDateString('en-IN')}
        </p>
      </div>

      {/* Module Banner with Active Firm Details */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 no-print">
        <div>
          <div className="flex items-center space-x-2">
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
              isAshapura ? 'bg-amber-800 text-amber-100' : 'bg-emerald-700 text-white'
            }`}>
              {firmName}
            </span>
            <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-1.5">
              {isAshapura ? <Layers className="w-5 h-5 text-amber-600" /> : <Trees className="w-5 h-5 text-emerald-600" />}
              <span>{isAshapura ? 'Wood & Plywood Products' : 'Wood & Timber Management'}</span>
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {isAshapura 
              ? 'Catalog both Specialized Timber / Sawn Woods (CFT) and Engineered Plywoods & Sheets (Sq.Ft) with Edit/Delete controls.'
              : 'Exclusive Timber & Sawn Wood catalog with Length (ft), Width (in), Thickness (in) and automatic CFT volume calculations.'
            }
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => moduleWhatsApp.shareFullProductCatalog(firm, filteredProducts)}
            className="flex items-center space-x-1.5 px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
            title="Share Full Catalog via WhatsApp"
          >
            <svg className="w-4 h-4 fill-white shrink-0" viewBox="0 0 24 24">
              <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86s.275.072.376-.044c.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.043.073.043.419-.101.824z"/>
            </svg>
            <span>WhatsApp Catalog</span>
          </button>

          {/* USER REQUEST: Order Confirmation System */}
          <button
            type="button"
            onClick={() => onOpenOrderConfirmation && onOpenOrderConfirmation({
              firmName,
              customerName: firmName,
              state: 'Gujarat',
              deliveryDays: '7 days',
              paymentTerms: '45 days from the date of dispatch',
              items: filteredProducts.slice(0, 3).map(p => ({
                species: p.name || 'Nz/pine',
                width: p.width ? `${p.width}"` : '4.0"',
                thickness: p.thickness ? `${p.thickness}"` : '1.0"',
                length: p.length ? `${p.length}'` : "16.0'",
                pcs: Number(p.peace ?? p.pieces ?? p.pcs ?? 500),
                cft: Number(p.cft || 100),
                rate: Number(p.selling_price ?? p.unit_price ?? p.sheet_price ?? 700)
              }))
            })}
            className="flex items-center space-x-1.5 px-3.5 py-2.5 bg-[#BD5338] hover:bg-[#A74229] text-white rounded-xl text-xs font-black transition shadow-sm cursor-pointer"
            title="Create Official Order Confirmation (OC) from Catalog"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#F7D6CB]" />
            <span>+ Order Confirmation (OC)</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center space-x-1.5 px-3.5 py-2.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            title="Print Product Catalog Sheet"
          >
            <Printer className="w-4 h-4 text-[#BD5338]" />
            <span>Print Catalog</span>
          </button>

          <button
            type="button"
            onClick={() => excelExporter.exportProductsToExcel(filteredProducts, firm)}
            className="flex items-center space-x-1.5 px-3.5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
            title="Download Full Catalog as Excel Spreadsheet (.xlsx)"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-200" />
            <span>Export Excel</span>
          </button>

          <button
            onClick={() => {
              setProductNature(isAshapura ? 'plywood' : 'wood');
              setShowAddModal(true);
            }}
            className="flex items-center space-x-1.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4 text-amber-400" />
            <span>{isAshapura ? '+ Add Wood or Plywood Product' : '+ Add New Wood Product'}</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Products</span>
          <p className="text-lg font-black text-slate-900 mt-0.5">{filteredProducts.length}</p>
        </div>
        
        {isAshapura ? (
          <>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider">🪵 Plywoods &amp; Sheets</span>
              <p className="text-lg font-black text-slate-900 mt-0.5">
                {firmInventory.filter(i => isPlywoodItem(i)).length}
              </p>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">🌲 Sawn Timber &amp; Woods</span>
              <p className="text-lg font-black text-slate-900 mt-0.5">
                {firmInventory.filter(i => !isPlywoodItem(i)).length}
              </p>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] font-bold text-blue-700 uppercase tracking-wider">🚪 Doors &amp; Blockboards</span>
              <p className="text-lg font-black text-slate-900 mt-0.5">
                {firmInventory.filter(i => i.category?.toLowerCase().includes('door') || i.category?.toLowerCase().includes('blockboard')).length}
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Sawn Finished Timber</span>
              <p className="text-lg font-black text-slate-900 mt-0.5">
                {firmInventory.filter(i => i.item_type === 'finished_good' || (i.name || '').toLowerCase().includes('sawn')).length}
              </p>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">Raw Timber &amp; Logs</span>
              <p className="text-lg font-black text-slate-900 mt-0.5">
                {firmInventory.filter(i => i.item_type === 'raw_material' || (i.name || '').toLowerCase().includes('log') || (i.name || '').toLowerCase().includes('beam')).length}
              </p>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider">Wood Planks &amp; Battens</span>
              <p className="text-lg font-black text-slate-900 mt-0.5">
                {firmInventory.filter(i => !isPlywoodItem(i) && (i.name?.toLowerCase().includes('plank') || i.name?.toLowerCase().includes('batten'))).length}
              </p>
            </div>
          </>
        )}
      </div>

      {/* Search & Dynamic Filter Tabs */}
      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 no-print">
        <div className="relative w-full lg:w-72 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder={isAshapura ? "Search wood, plywood, sheets, SKU..." : "Search teak, pine, logs, planks, SKU..."}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-xs pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0 flex-1 justify-end">
          {/* Dynamic Liquid Glass Filter Tabs synced with WoodCategoryService (No Ugly Scrollbars) */}
          <div className="overflow-x-auto overflow-y-hidden no-scrollbar py-2 px-1 max-w-full">
            {(() => {
              const baseTabs = isAshapura ? [
                { id: 'ALL', label: 'All Items', fx: 'glow' },
                { id: 'PLYWOOD', label: '🪵 Plywoods & Sheets', fx: 'drop' },
                { id: 'WOOD', label: '🌲 Wood & Timber', fx: 'pop' },
              ] : [
                { id: 'ALL', label: 'All Timber', fx: 'glow' },
              ];
              const dynamicTabs = keptFilterCategories.map((cat, idx) => ({
                id: cat.name,
                label: cat.name,
                fx: idx % 2 === 0 ? 'drop' : 'pop'
              }));
              const tabs = [...baseTabs, ...dynamicTabs];
              const activeIdx = Math.max(0, tabs.findIndex(t => t.id.toLowerCase() === filterTab.toLowerCase()));
              return (
                <LiquidNavbar
                  tone="light"
                  sound={false}
                  active={activeIdx}
                  onChange={(idx) => {
                    if (tabs[idx]) setFilterTab(tabs[idx].id);
                  }}
                  items={tabs}
                />
              );
            })()}
          </div>

          <button
            type="button"
            onClick={() => setShowWoodManager(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF6F3] hover:bg-[#F5ECE4] border border-[#E5D2CB] text-[#8A341E] text-xs font-bold transition shadow-2xs shrink-0 cursor-pointer"
            title="Add, Keep or Remove Wood Types across Products & Inventory"
          >
            <Settings2 className="w-3.5 h-3.5 text-[#BD5338]" />
            <span>Wood Types</span>
          </button>
        </div>
      </div>

      {/* Product Catalog Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto max-h-[56vh] min-h-[260px] overflow-y-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px] shadow-2xs">
              <tr>
                <th className="py-3 px-4">SKU / Code</th>
                <th className="py-3 px-4">Item Name &amp; Description</th>
                {isAshapura && <th className="py-3 px-4 text-center">Type</th>}
                <th className="py-3 px-4 text-center">Dimensions</th>
                <th className="py-3 px-4 text-center">CFT / Sq.Ft</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">Cost Price (₹)</th>
                <th className="py-3 px-4 text-right">Selling Price (₹)</th>
                <th className="py-3 px-4 text-center">Unit</th>
                <th className="py-3 px-4 text-center no-print">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={isAshapura ? 10 : 9} className="py-10 text-center text-slate-400">
                    No products found matching criteria. Click &quot;+ Add&quot; to register new catalog items.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const isPly = isPlywoodItem(p);
                  const cost = Number(p.cost_price || 0);
                  const selling = Number(p.selling_price ?? p.unit_price ?? p.sheet_price ?? 0);
                  const itemVolume = p.cft || (isPly ? calculatePlywoodSqFt(p.length, p.width) : calculateCft(p.length, p.width, p.thickness));

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition group">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900 whitespace-nowrap">
                        {p.sku}
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="font-bold text-slate-900 text-xs flex items-center gap-1.5 flex-wrap">
                          <span>{p.name}</span>
                          <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 border border-slate-200 font-mono">
                            💾 {(p.drive_id || 'drive_a').replace('_', ' ').toUpperCase()}
                          </span>
                          {p.tally_sections?.length > 0 && (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-blue-100 text-blue-900 border border-blue-300 font-mono">
                              📐 {p.tally_sections.length} Tally Sections
                            </span>
                          )}
                        </p>
                        {p.description && (
                          <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                            {p.description}
                          </p>
                        )}
                      </td>

                      {isAshapura && (
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          {isPly ? (
                            <span className="inline-flex items-center gap-1 font-bold text-[10px] text-amber-900 bg-amber-100 px-2 py-0.5 rounded border border-amber-300">
                              🪵 Plywood
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-bold text-[10px] text-emerald-900 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                              🌲 Wood
                            </span>
                          )}
                        </td>
                      )}

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {isPly ? (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-blue-900 bg-blue-50 px-2.5 py-0.5 rounded border border-blue-200">
                            <Ruler className="w-3 h-3 text-blue-500" />
                            {p.length || 8}ft × {p.width || 4}ft × {p.thickness || 18}mm
                          </span>
                        ) : (
                          p.length || p.width || p.thickness ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                              <Ruler className="w-3 h-3 text-slate-400" />
                              {p.length || 0}ft × {p.width || 0}&quot; × {p.thickness || 0}&quot;
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">-</span>
                          )
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {itemVolume > 0 ? (
                          isPly ? (
                            <span className="inline-flex items-center gap-1 font-mono font-bold text-[11px] text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
                              <Layers className="w-3 h-3 text-blue-500" />
                              {Number(itemVolume).toFixed(0)} Sq.Ft
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-mono font-bold text-[11px] text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                              <Calculator className="w-3 h-3 text-emerald-500" />
                              {Number(itemVolume).toFixed(3)} CFT
                            </span>
                          )
                        ) : (
                          <span className="text-slate-400 text-[11px]">-</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="inline-block px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 font-medium text-[10px]">
                          {p.category || 'Timber'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right font-medium text-slate-600 whitespace-nowrap">
                        ₹{cost.toFixed(2)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-black text-slate-900 whitespace-nowrap">
                        ₹{selling.toFixed(2)}
                      </td>
                      <td className="py-3.5 px-4 text-center font-bold text-slate-600 uppercase text-[10px]">
                        {p.unit || (isPly ? 'Sheet' : 'CFT')}
                      </td>

                      {/* Prominent Action Pills: Preview & WhatsApp in Col 1, Edit & Delete (placed below Edit) in Col 2 */}
                      <td className="py-2.5 px-3 text-center whitespace-nowrap no-print">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* Column 1: Preview (Top) & WhatsApp (Bottom) */}
                          <div className="flex flex-col gap-1 w-[88px]">
                            <button
                              type="button"
                              onClick={() => setPreviewProduct(p)}
                              className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 shadow-2xs transition cursor-pointer w-full"
                              title="Preview Full Product Details (Length, Width, Peace, Sq.Ft, Specifics, Drive)"
                            >
                              <Eye className="w-3.5 h-3.5 shrink-0" />
                              <span>Preview</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setWhatsAppProduct(p)}
                              className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 shadow-2xs transition cursor-pointer w-full"
                              title="Send Product Spec PDF to WhatsApp"
                            >
                              <svg className="w-3.5 h-3.5 fill-current shrink-0" viewBox="0 0 24 24">
                                <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86s.275.072.376-.044c.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.043.073.043.419-.101.824z"/>
                              </svg>
                              <span>WhatsApp</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => onOpenOrderConfirmation && onOpenOrderConfirmation({
                                firmName,
                                customerName: firmName,
                                state: 'Gujarat',
                                deliveryDays: '7 days',
                                paymentTerms: '45 days from the date of dispatch',
                                items: [{
                                  species: p.name || 'Nz/pine',
                                  width: p.width ? `${p.width}"` : '4.0"',
                                  thickness: p.thickness ? `${p.thickness}"` : '1.0"',
                                  length: p.length ? `${p.length}'` : "16.0'",
                                  pcs: Number(p.peace ?? p.pieces ?? p.pcs ?? 500),
                                  cft: Number(p.cft || 100),
                                  rate: Number(p.selling_price ?? p.unit_price ?? p.sheet_price ?? 700)
                                }]
                              })}
                              className="inline-flex items-center justify-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-black text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 shadow-2xs transition cursor-pointer w-full"
                              title="Generate Order Confirmation (OC) PDF & Excel for this product"
                            >
                              <FileSpreadsheet className="w-3 h-3 text-amber-600 shrink-0" />
                              <span>OC Doc</span>
                            </button>
                          </div>

                          {/* Column 2: Edit (Top) & Delete (placed below the Edit button) */}
                          <div className="flex flex-col gap-1 w-[80px]">
                            <button
                              type="button"
                              onClick={() => setEditingItem(p)}
                              className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 shadow-2xs transition cursor-pointer w-full"
                              title="Edit Product"
                            >
                              <Pencil className="w-3.5 h-3.5 shrink-0" />
                              <span>Edit</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteClick(p)}
                              className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 shadow-2xs transition cursor-pointer w-full"
                              title="Delete Product"
                            >
                              <Trash2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Delete</span>
                            </button>
                          </div>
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

      {/* ==================================================================== */}
      {/* ADD PRODUCT MODAL: DYNAMIC FOR SHASHWAT WOODS & SHASHWAT ASHAPURA WOODS */}
      {/* ==================================================================== */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-700">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 tracking-tight">
                    Add Product ({firmName})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {isAshapura 
                      ? 'Add Wood / Timber items or Plywood / Sheet materials' 
                      : 'Exclusive Wood & Timber specifications with auto CFT calculation'
                    }
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="flex items-center gap-1 px-3 py-1 bg-red-600 hover:bg-red-500 text-white font-bold text-xs rounded-xl shadow transition ring-1 ring-red-400 cursor-pointer"
                title="Close"
              >
                <X className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Close</span>
              </button>
            </div>

            {/* In Shashwat Ashapura Woods: Toggle between Plywood and Wood */}
            {isAshapura && (
              <div className="bg-amber-50/80 p-2 rounded-xl border border-amber-200 flex items-center justify-center space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    setProductNature('plywood');
                    setCategory('Marine Plywood (BWP - 710)');
                    setUnit('Sheet');
                  }}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    productNature === 'plywood'
                      ? 'bg-amber-800 text-amber-100 shadow-xs'
                      : 'text-amber-900 hover:bg-amber-100/70'
                  }`}
                >
                  <Layers className="w-4 h-4" />
                  <span>🪵 Plywood &amp; Architectural Sheets</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProductNature('wood');
                    setCategory('Teak Wood');
                    setUnit('CFT');
                  }}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                    productNature === 'wood'
                      ? 'bg-emerald-800 text-emerald-100 shadow-xs'
                      : 'text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  <Trees className="w-4 h-4" />
                  <span>🌲 Wood &amp; Sawn Timber</span>
                </button>
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              {/* Product Name */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">Item Name *</label>
                <input
                  type="text"
                  required
                  placeholder={
                    productNature === 'plywood'
                      ? "e.g. 18mm BWP Marine Plywood 8x4 / Pine Core Flush Door"
                      : "e.g. Teak Wood Sawn Planks / Pine Battens / Sal Log"
                  }
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full text-xs px-3 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                />
              </div>

              {/* SKU & Category */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">SKU / Code</label>
                  <input
                    type="text"
                    placeholder={productNature === 'plywood' ? "e.g. SAW-PLY-8418" : "e.g. SW-TEAK-1001"}
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">Wood Type / Category</label>
                    <button
                      type="button"
                      onClick={() => {
                        if (!customCategoryMode) setCategory('');
                        else setCategory(productNature === 'plywood' ? (plywoodCategories[0] || 'Marine Plywood (BWP - 710)') : (woodCategories[0] || 'Teak Wood (Sagwan)'));
                        setCustomCategoryMode(!customCategoryMode);
                      }}
                      className="text-[10px] font-bold text-[#BD5338] hover:underline cursor-pointer"
                    >
                      {customCategoryMode ? 'Choose Saved List' : '+ New Wood Type'}
                    </button>
                  </div>
                  {customCategoryMode ? (
                    <input
                      type="text"
                      required
                      placeholder="Enter new wood type (e.g. Burma Teak, Deodar)..."
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-[#BD5338] rounded-xl bg-amber-50/40 focus:outline-none focus:ring-2 focus:ring-[#BD5338]"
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
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      {(productNature === 'plywood' ? plywoodCategories : woodCategories).map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                      <option value="__CUSTOM__">+ Add New Custom Wood Type...</option>
                    </select>
                  )}
                </div>
              </div>

              {/* ========================================================== */}
              {/* PLYWOOD SPECIFIC INPUTS (When Plywood is selected) */}
              {/* ========================================================== */}
              {productNature === 'plywood' && (
                <div className="bg-amber-50/60 p-3.5 rounded-xl border border-amber-200/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                      <Grid3X3 className="w-4 h-4 text-amber-700" />
                      Plywood Sheet Dimensions &amp; Area
                    </span>
                    <span className="text-[11px] font-mono font-bold text-amber-800">
                      Area: {plySqFt || 32} Sq.Ft / Sheet
                    </span>
                  </div>

                  {/* Quick Preset Buttons */}
                  <div>
                    <label className="block text-[10px] font-bold text-amber-900 uppercase tracking-wider mb-1">
                      Standard Sheet Size Presets:
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { id: '8x4', label: '8 × 4 ft (32 sqft)' },
                        { id: '7x4', label: '7 × 4 ft (28 sqft)' },
                        { id: '6x4', label: '6 × 4 ft (24 sqft)' },
                        { id: '7x3', label: '7 × 3 ft (21 sqft)' },
                        { id: '6x3', label: '6 × 3 ft (18 sqft)' }
                      ].map(p => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handlePlywoodPresetSelect(p.id)}
                          className={`px-2 py-1 rounded text-[11px] font-bold transition border ${
                            plywoodPreset === p.id 
                              ? 'bg-amber-800 text-white border-amber-800' 
                              : 'bg-white text-slate-700 border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Length, Width, Thickness mm, Peace & Sq.Ft */}
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Length (ft)</label>
                      <input
                        type="number"
                        step="any"
                        value={plyLength}
                        onChange={(e) => {
                          setPlywoodPreset('custom');
                          setPlyLength(e.target.value);
                        }}
                        className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Width (ft)</label>
                      <input
                        type="number"
                        step="any"
                        value={plyWidth}
                        onChange={(e) => {
                          setPlywoodPreset('custom');
                          setPlyWidth(e.target.value);
                        }}
                        className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Thickness (mm)</label>
                      <select
                        value={plyThickness}
                        onChange={(e) => setPlyThickness(e.target.value)}
                        className="w-full text-xs px-2 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
                      >
                        <option value="4">4 mm</option>
                        <option value="6">6 mm</option>
                        <option value="9">9 mm</option>
                        <option value="12">12 mm</option>
                        <option value="16">16 mm</option>
                        <option value="18">18 mm</option>
                        <option value="19">19 mm</option>
                        <option value="25">25 mm</option>
                        <option value="30">30 mm (Door)</option>
                        <option value="32">32 mm (Door)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Peace (Quantity Count)</label>
                      <input
                        type="number"
                        step="1"
                        min="1"
                        value={peace}
                        onChange={(e) => setPeace(e.target.value)}
                        placeholder="1"
                        className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Calculated Sq.Ft</label>
                      <input
                        type="number"
                        step="any"
                        value={sqft}
                        onChange={(e) => setSqft(e.target.value)}
                        placeholder="32"
                        className="w-full text-xs px-2.5 py-1.5 bg-amber-50 border border-amber-300 rounded-lg font-mono font-bold text-amber-900"
                      />
                    </div>
                  </div>

                  {/* Core Composition */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Core Composition</label>
                      <select
                        value={coreType}
                        onChange={(e) => setCoreType(e.target.value)}
                        className="w-full text-xs px-2 py-1.5 bg-white border border-slate-300 rounded-lg"
                      >
                        <option value="Gurjan Core">100% Gurjan Core</option>
                        <option value="Alternate Core">Alternate Core (Hardwood/Poplar)</option>
                        <option value="Poplar Core">Poplar Core</option>
                        <option value="Eucalyptus Core">Eucalyptus Core</option>
                        <option value="Neem Core">Neem Wood Core</option>
                        <option value="Pine Wood Core">Solid Pine Core (Door)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Rate / Sq.Ft (₹)</label>
                      <input
                        type="number"
                        step="any"
                        placeholder="e.g. 65"
                        value={ratePerSqFt}
                        onChange={(e) => setRatePerSqFt(e.target.value)}
                        className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* ========================================================== */}
              {/* WOOD / TIMBER SPECIFIC INPUTS (CFT CALCULATOR) */}
              {/* ========================================================== */}
              {productNature === 'wood' && (
                <div className="bg-emerald-50/60 p-3.5 rounded-xl border border-emerald-200/80 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                      <Ruler className="w-4 h-4 text-emerald-700" />
                      Timber Sizing &amp; CFT Auto-Calculator
                    </span>
                    <span className="text-[10px] text-emerald-800 font-mono">Formula: (L × W × T) / 144</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Length (ft)</label>
                      <input
                        type="number"
                        step="any"
                        placeholder="e.g. 10"
                        value={length}
                        onChange={(e) => setLength(e.target.value)}
                        className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Width (inches)</label>
                      <input
                        type="number"
                        step="any"
                        placeholder="e.g. 4"
                        value={width}
                        onChange={(e) => setWidth(e.target.value)}
                        className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Thickness (inches)</label>
                      <input
                        type="number"
                        step="any"
                        placeholder="e.g. 3"
                        value={thickness}
                        onChange={(e) => setThickness(e.target.value)}
                        className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Peace (Count)</label>
                      <input
                        type="number"
                        step="1"
                        min="1"
                        value={peace}
                        onChange={(e) => setPeace(e.target.value)}
                        placeholder="1"
                        className="w-full text-xs px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-emerald-900 mb-0.5">Sq.Ft (Area)</label>
                      <input
                        type="number"
                        step="any"
                        value={sqft}
                        onChange={(e) => setSqft(e.target.value)}
                        placeholder="0.00"
                        className="w-full text-xs px-2 py-1 bg-emerald-50 border border-emerald-300 rounded-lg font-mono font-bold text-emerald-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-emerald-900 mb-0.5">Volume (CFT)</label>
                      <input
                        type="number"
                        step="any"
                        placeholder="0.000"
                        value={cft}
                        onChange={(e) => {
                          setIsManualCft(true);
                          setCft(e.target.value);
                        }}
                        className="w-full text-xs px-2 py-1 bg-white border border-emerald-300 rounded-lg font-mono font-bold text-emerald-900"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* ========================================================== */}
              {/* SIZE, PCS & CFT TALLY SHEET (Strictly matching PDF)        */}
              {/* ========================================================== */}
              <SizePcsCftTallyTable
                sections={tallySections}
                onChange={(secs) => setTallySections(secs)}
                defaultWidth={width || '3.875'}
                defaultThickness={thickness || '2.75'}
                defaultLength={length || '8'}
              />

              {/* Unit & Pricing */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Unit</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl bg-white"
                  >
                    {productNature === 'plywood' ? (
                      <>
                        <option value="Sheet">Sheet (Full)</option>
                        <option value="Peace">Peace / Pieces</option>
                        <option value="Sq.Ft">Sq.Ft (Square Feet)</option>
                      </>
                    ) : (
                      <>
                        <option value="Peace">Peace / Pieces</option>
                        <option value="CFT">CFT (Cubic Feet)</option>
                        <option value="Sq.Ft">Sq.Ft (Square Feet)</option>
                        <option value="cu.m">Cu.M (Cubic Meter)</option>
                        <option value="meter">Running Meters</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Cost Price (₹)</label>
                  <input
                    type="number"
                    step="any"
                    placeholder="0.00"
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Selling Price (₹) *
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="0.00"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl font-bold text-slate-900"
                  />
                </div>
              </div>

              {/* Specifics & Technical Attributes */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  <span>Product Specifics &amp; Technical Attributes</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Grade A, Kiln Seasoned (Moisture < 12%), Calibrated Sanded, Termite & Borer Proof"
                  value={specifics}
                  onChange={(e) => setSpecifics(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                />
              </div>

              {/* Description & Technical Specifications */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Item Description &amp; Technical Notes
                </label>
                <textarea
                  rows="2"
                  placeholder="Architectural applications, grain finish, batch notes, sawmill yard location..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {/* Cloud Storage Target Drive Selection (Prominent Interactive Buttons) */}
              <DriveSelector
                value={productDriveId}
                onChange={setProductDriveId}
                label="Choose Cloud Storage Drive"
                helpText="Product specifications, technical manifests and pricing will be saved to this 25 GB pool drive."
              />

              {/* Form Buttons */}
              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition shadow-sm"
                >
                  Add Product to Catalog
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* EDIT PRODUCT MODAL (Supports Wood & Plywood) */}
      {/* ==================================================================== */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-700">
                  <Pencil className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 tracking-tight">
                    Edit Product: {editingItem.sku}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Update item names, wood/plywood specifications, and rates
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="flex items-center gap-1 px-3 py-1 bg-red-600 hover:bg-red-500 text-white font-bold text-xs rounded-xl shadow transition ring-1 ring-red-400 cursor-pointer"
                title="Close"
              >
                <X className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Close</span>
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">Item Name *</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full text-xs px-3 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">SKU / Code</label>
                  <input
                    type="text"
                    value={editSku}
                    onChange={(e) => setEditSku(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl font-mono"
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
                      {editCustomCategoryMode ? 'Choose Saved List' : '+ Custom Type'}
                    </button>
                  </div>
                  {editCustomCategoryMode ? (
                    <input
                      type="text"
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      placeholder="Enter wood type name..."
                      className="w-full text-xs px-3 py-2 border border-[#BD5338] rounded-xl"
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
                      className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl bg-white"
                    >
                      {!((editProductNature === 'plywood' ? plywoodCategories : woodCategories).includes(editCategory)) && editCategory && (
                        <option value={editCategory}>{editCategory}</option>
                      )}
                      {(editProductNature === 'plywood' ? plywoodCategories : woodCategories).map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                      <option value="__CUSTOM__">+ Add New Custom Wood Type...</option>
                    </select>
                  )}
                </div>
              </div>

              {/* Dimensions Section for Edit */}
              {editProductNature === 'plywood' ? (
                <div className="bg-amber-50/60 p-3 rounded-xl border border-amber-200 space-y-2">
                  <span className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                    <Grid3X3 className="w-3.5 h-3.5 text-amber-700" />
                    Plywood Sheet Dimensions &amp; Peace
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Length (ft)</label>
                      <input
                        type="number"
                        step="any"
                        value={editPlyLength}
                        onChange={(e) => setEditPlyLength(e.target.value)}
                        className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Width (ft)</label>
                      <input
                        type="number"
                        step="any"
                        value={editPlyWidth}
                        onChange={(e) => setEditPlyWidth(e.target.value)}
                        className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Thickness (mm)</label>
                      <input
                        type="number"
                        step="any"
                        value={editPlyThickness}
                        onChange={(e) => setEditPlyThickness(e.target.value)}
                        className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Peace (Count)</label>
                      <input
                        type="number"
                        step="1"
                        min="1"
                        value={editPeace}
                        onChange={(e) => setEditPeace(e.target.value)}
                        className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Sq.Ft (Area)</label>
                      <input
                        type="number"
                        step="any"
                        value={editSqft}
                        onChange={(e) => setEditSqft(e.target.value)}
                        className="w-full text-xs px-2.5 py-1.5 bg-amber-50 border border-amber-300 rounded-lg font-mono font-bold text-amber-900"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-emerald-50/60 p-3 rounded-xl border border-emerald-200 space-y-2">
                  <span className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                    <Ruler className="w-3.5 h-3.5 text-emerald-700" />
                    Timber Dimensions, Peace &amp; CFT
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Length (ft)</label>
                      <input
                        type="number"
                        step="any"
                        value={editLength}
                        onChange={(e) => setEditLength(e.target.value)}
                        className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Width (in)</label>
                      <input
                        type="number"
                        step="any"
                        value={editWidth}
                        onChange={(e) => setEditWidth(e.target.value)}
                        className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Thickness (in)</label>
                      <input
                        type="number"
                        step="any"
                        value={editThickness}
                        onChange={(e) => setEditThickness(e.target.value)}
                        className="w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-0.5">Peace (Count)</label>
                      <input
                        type="number"
                        step="1"
                        min="1"
                        value={editPeace}
                        onChange={(e) => setEditPeace(e.target.value)}
                        className="w-full text-xs px-2 py-1 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-emerald-900 mb-0.5">Sq.Ft (Area)</label>
                      <input
                        type="number"
                        step="any"
                        value={editSqft}
                        onChange={(e) => setEditSqft(e.target.value)}
                        className="w-full text-xs px-2 py-1 bg-emerald-50 border border-emerald-300 rounded-lg font-mono font-bold text-emerald-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-emerald-900 mb-0.5">CFT</label>
                      <input
                        type="number"
                        step="any"
                        value={editCft}
                        onChange={(e) => setEditCft(e.target.value)}
                        className="w-full text-xs px-2 py-1 bg-white border border-emerald-300 rounded-lg font-mono font-bold text-emerald-900"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* ========================================================== */}
              {/* SIZE, PCS & CFT TALLY SHEET (Strictly matching PDF)        */}
              {/* ========================================================== */}
              <SizePcsCftTallyTable
                sections={editTallySections}
                onChange={(secs) => setEditTallySections(secs)}
                defaultWidth={editWidth || '3.875'}
                defaultThickness={editThickness || '2.75'}
                defaultLength={editLength || '8'}
              />

              {/* Prices & Unit */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Unit</label>
                  <input
                    type="text"
                    value={editUnit}
                    onChange={(e) => setEditUnit(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Cost Price (₹)</label>
                  <input
                    type="number"
                    step="any"
                    value={editCostPrice}
                    onChange={(e) => setEditCostPrice(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Selling Price (₹)</label>
                  <input
                    type="number"
                    step="any"
                    value={editSellingPrice}
                    onChange={(e) => setEditSellingPrice(e.target.value)}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Specifics &amp; Technical Attributes</label>
                <input
                  type="text"
                  placeholder="e.g. Grade A, Kiln Seasoned, Calibrated, Gurjan Core"
                  value={editSpecifics}
                  onChange={(e) => setEditSpecifics(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows="2"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>

              {/* Cloud Storage Target Drive Selection */}
              <DriveSelector
                value={editProductDriveId}
                onChange={setEditProductDriveId}
                label="Assigned Cloud Storage Drive"
                helpText="Change the storage drive where this product document will be synced."
              />

              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition shadow-sm"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* WhatsApp Modal for Product Spec PDF */}
      {whatsAppProduct && (
        <WhatsAppModal
          isOpen={Boolean(whatsAppProduct)}
          onClose={() => setWhatsAppProduct(null)}
          type="product"
          data={whatsAppProduct}
          firm={firm}
        />
      )}

      {/* Eye Button Preview Modal for Full Product Details */}
      {previewProduct && (
        <ProductPreviewModal
          isOpen={Boolean(previewProduct)}
          onClose={() => setPreviewProduct(null)}
          product={previewProduct}
          firm={firm}
          onEdit={(p) => {
            setPreviewProduct(null);
            setEditingItem(p);
          }}
          onOpenWhatsApp={(p) => {
            setPreviewProduct(null);
            setWhatsAppProduct(p);
          }}
        />
      )}

      {/* Shared Wood Types Manager Modal (Add / Keep / Remove across Products & Inventory) */}
      <WoodCategoryManagerModal
        isOpen={showWoodManager}
        onClose={() => setShowWoodManager(false)}
        isAshapura={isAshapura}
        inventory={inventory}
        onSelectCategory={(catName) => setFilterTab(catName)}
      />
    </div>
  );
}

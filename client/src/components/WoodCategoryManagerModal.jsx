import React, { useState, useEffect } from 'react';
import {
  X, Plus, Trees, Layers, Trash2, CheckCircle2, EyeOff, RotateCcw, Sparkles
} from 'lucide-react';
import { woodCategoryService } from '../services/woodCategoryService';

export default function WoodCategoryManagerModal({
  isOpen,
  onClose,
  isAshapura = false,
  inventory = [],
  onSelectCategory = null
}) {
  const [categories, setCategories] = useState([]);
  const [newName, setNewName] = useState('');
  const [newNature, setNewNature] = useState('wood');
  const [filterScope, setFilterScope] = useState('ALL'); // 'ALL' | 'wood' | 'plywood'

  const refresh = () => {
    setCategories(woodCategoryService.getAllCategories());
  };

  useEffect(() => {
    if (isOpen) {
      refresh();
      setNewName('');
      setNewNature('wood');
    }
  }, [isOpen]);

  useEffect(() => {
    const handleUpdate = () => refresh();
    window.addEventListener('shashwat-wood-categories-updated', handleUpdate);
    return () => window.removeEventListener('shashwat-wood-categories-updated', handleUpdate);
  }, []);

  if (!isOpen) return null;

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    woodCategoryService.addCategory(newName.trim(), newNature);
    setNewName('');
    refresh();
  };

  const handleToggleKeep = (id) => {
    woodCategoryService.toggleKeepCategory(id);
    refresh();
  };

  const handleRemove = (cat) => {
    if (window.confirm(`Remove "${cat.name}" from your active Wood Types list? (Existing products/stock records keep their data safely.)`)) {
      woodCategoryService.removeCategory(cat.id);
      refresh();
    }
  };

  const handleReset = () => {
    if (window.confirm('Restore default Shashwat Woods & Timber categories?')) {
      woodCategoryService.resetDefaults();
      refresh();
    }
  };

  // Compute stock stats per category name
  const getStatsForCategory = (catName) => {
    const lower = catName.toLowerCase();
    const matched = inventory.filter(i => (i.category || '').toLowerCase() === lower);
    const totalStock = matched.reduce((acc, i) => acc + (Number(i.current_stock) || 0), 0);
    return { count: matched.length, totalStock };
  };

  const visibleList = categories.filter(c => {
    if (!isAshapura && c.nature === 'plywood') return false;
    if (filterScope !== 'ALL' && c.nature !== filterScope) return false;
    return true;
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-4 overflow-y-auto no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border-2 border-[#E5D2CB] w-full max-w-2xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#2E0F07] via-[#5C2314] to-[#BD5338] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center text-[#F7D6CB]">
              <Trees className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black tracking-tight">
                Manage Wood Types &amp; Stock Categories
              </h3>
              <p className="text-[11px] text-[#F7D6CB]">
                Synced automatically between Product Management &amp; Inventory Stock Entry
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 px-3 py-1.5 bg-black/30 hover:bg-black/50 text-white font-bold text-xs rounded-xl border border-white/20 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>

        {/* Add New Wood Type Form */}
        <form onSubmit={handleAdd} className="p-4 sm:p-5 bg-[#FAF6F3] border-b border-[#E5D2CB] space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#BD5338]" />
              <span>Add New Wood / Timber Variety to Stock Catalog</span>
            </label>
            <button
              type="button"
              onClick={handleReset}
              className="text-[11px] font-bold text-slate-500 hover:text-[#BD5338] inline-flex items-center gap-1 cursor-pointer"
              title="Restore default wood types"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restore Defaults</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Burma Teak, African Mahogany, Deodar, Gurjan, Spruce Pine..."
              className="flex-1 text-xs px-3 py-2.5 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#BD5338] font-medium"
            />
            {isAshapura && (
              <select
                value={newNature}
                onChange={(e) => setNewNature(e.target.value)}
                className="text-xs px-3 py-2.5 bg-white border border-slate-300 rounded-xl font-bold text-slate-800"
              >
                <option value="wood">🌲 Wood / Timber</option>
                <option value="plywood">🪵 Plywood / Board</option>
              </select>
            )}
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#BD5338] hover:bg-[#A74229] text-white text-xs font-black rounded-xl shadow-xs transition cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add &amp; Keep</span>
            </button>
          </div>
        </form>

        {/* Scope Filter (when Ashapura) */}
        {isAshapura && (
          <div className="px-5 pt-3 flex items-center gap-2">
            {[
              { id: 'ALL', label: 'All Categories' },
              { id: 'wood', label: '🌲 Wood & Timber' },
              { id: 'plywood', label: '🪵 Plywoods & Doors' }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterScope(tab.id)}
                className={`px-3 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  filterScope === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Categories List with Keep / Remove Controls */}
        <div className="p-4 sm:p-5 max-h-[52vh] overflow-y-auto divide-y divide-slate-100">
          {visibleList.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No wood types in this view. Add a new wood type above!
            </div>
          ) : (
            visibleList.map((cat) => {
              const stats = getStatsForCategory(cat.name);
              const isPly = cat.nature === 'plywood';

              return (
                <div key={cat.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs ${
                      isPly ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                    }`}>
                      {isPly ? <Layers className="w-3.5 h-3.5" /> : <Trees className="w-3.5 h-3.5" />}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-slate-900">{cat.name}</span>
                        {cat.isCustom && (
                          <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                            CUSTOM
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-500 font-medium">
                        {stats.count} product(s) &bull; {stats.totalStock} stock units
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {onSelectCategory && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCategory(cat.name);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition cursor-pointer"
                        title="Filter items by this wood type"
                      >
                        Filter
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleToggleKeep(cat.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                        cat.kept
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                          : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                      }`}
                      title={cat.kept ? 'Shown in filter tabs (Click to hide)' : 'Hidden from tabs (Click to keep in tabs)'}
                    >
                      {cat.kept ? <CheckCircle2 className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      <span>{cat.kept ? 'Keep in Tabs' : 'Keep'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRemove(cat)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition cursor-pointer"
                      title="Remove wood type"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

// Shared Wood Types & Categories Registry across Product Management, Inventory, Billing & Pending Orders
import { supabase, isConfigured } from '../config/supabaseClient';

const STORAGE_KEY = 'shashwat_wood_categories_v1';
const REMOVED_KEY = 'shashwat_wood_categories_removed_v1';

function pushCategoriesToCloud(list) {
  if (!isConfigured || !supabase || !Array.isArray(list)) return;
  const rows = list.map((c) => ({
    id: String(c.id),
    name: String(c.name || ''),
    nature: String(c.nature || 'wood'),
    kept: Boolean(c.kept),
    is_custom: Boolean(c.isCustom),
    updated_at: new Date().toISOString()
  }));
  supabase
    .from('wood_categories')
    .upsert(rows, { onConflict: 'id' })
    .then(() => {})
    .catch(() => {});
}

const DEFAULT_CATEGORIES = [
  // Wood / Timber Varieties
  { id: 'cat-teak', name: 'Teak Wood (Sagwan)', nature: 'wood', kept: true, isCustom: false },
  { id: 'cat-pine', name: 'Pine Wood (Imported)', nature: 'wood', kept: true, isCustom: false },
  { id: 'cat-nz-pine', name: 'NZ Pine', nature: 'wood', kept: true, isCustom: false },
  { id: 'cat-sal', name: 'Sal Wood', nature: 'wood', kept: true, isCustom: false },
  { id: 'cat-sheesham', name: 'Sheesham (Rosewood)', nature: 'wood', kept: false, isCustom: false },
  { id: 'cat-babool', name: 'Babool (Acacia)', nature: 'wood', kept: false, isCustom: false },
  { id: 'cat-meranti', name: 'Meranti Hardwood', nature: 'wood', kept: false, isCustom: false },
  { id: 'cat-planks', name: 'Hardwood Sawn Planks', nature: 'wood', kept: false, isCustom: false },
  { id: 'cat-battens', name: 'Softwood Timber Battens', nature: 'wood', kept: false, isCustom: false },
  { id: 'cat-logs', name: 'Round Timber Logs', nature: 'wood', kept: false, isCustom: false },
  { id: 'cat-beams', name: 'Wooden Beams & Scantlings', nature: 'wood', kept: false, isCustom: false },
  { id: 'cat-general', name: 'General Timber', nature: 'wood', kept: false, isCustom: false },

  // Plywood / Engineered Panel Varieties (for Ashapura Division)
  { id: 'cat-bwp', name: 'Marine Plywood (BWP - 710)', nature: 'plywood', kept: true, isCustom: false },
  { id: 'cat-mr', name: 'Commercial Plywood (MR - 303)', nature: 'plywood', kept: true, isCustom: false },
  { id: 'cat-doors', name: 'Flush Doors (Pine/Hardwood Core)', nature: 'plywood', kept: true, isCustom: false },
  { id: 'cat-bwr', name: 'Boiling Water Resistant (BWR - 303)', nature: 'plywood', kept: false, isCustom: false },
  { id: 'cat-calibrated', name: 'Calibrated Plywood', nature: 'plywood', kept: false, isCustom: false },
  { id: 'cat-blockboard', name: 'Blockboards (Pine/Hardwood)', nature: 'plywood', kept: false, isCustom: false },
  { id: 'cat-shuttering', name: 'Shuttering Film-Faced Plywood', nature: 'plywood', kept: false, isCustom: false },
  { id: 'cat-mdf', name: 'MDF / HDF Engineered Boards', nature: 'plywood', kept: false, isCustom: false },
  { id: 'cat-veneers', name: 'Architectural Laminates & Veneers', nature: 'plywood', kept: false, isCustom: false },
];

function notifyChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('shashwat-wood-categories-updated'));
  }
}

function getRemovedNames() {
  try {
    const raw = localStorage.getItem(REMOVED_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function setRemovedNames(list) {
  try {
    localStorage.setItem(REMOVED_KEY, JSON.stringify(list));
  } catch (e) {}
}

export const woodCategoryService = {
  getAllCategories() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_CATEGORIES));
    } catch (e) {}
    return [...DEFAULT_CATEGORIES];
  },

  saveAllCategories(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {}
    pushCategoriesToCloud(list);
    notifyChange();
  },

  async syncFromCloud() {
    const local = this.getAllCategories();
    if (!isConfigured || !supabase) return local;
    try {
      const { data, error } = await supabase
        .from('wood_categories')
        .select('*');
      if (!error && Array.isArray(data) && data.length > 0) {
        const map = new Map();
        local.forEach(c => map.set(c.name.toLowerCase(), c));
        data.forEach(row => {
          const name = String(row.name || '').trim();
          if (!name) return;
          map.set(name.toLowerCase(), {
            id: row.id,
            name,
            nature: row.nature || 'wood',
            kept: row.kept !== false,
            isCustom: Boolean(row.is_custom)
          });
        });
        const merged = Array.from(map.values());
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        } catch (e) {}
        notifyChange();
        return merged;
      }
    } catch (e) {}
    return local;
  },

  /**
   * Merge any wood types present on inventory items into shared registry (unless explicitly removed)
   */
  syncFromInventory(inventory = []) {
    const list = this.getAllCategories();
    const removed = new Set(getRemovedNames().map(n => n.toLowerCase()));
    let changed = false;

    inventory.forEach((item) => {
      const cat = (item?.category || '').trim();
      if (!cat) return;
      const lower = cat.toLowerCase();
      if (removed.has(lower)) return;
      const exists = list.some(c => c.name.toLowerCase() === lower);
      if (!exists) {
        const isPly = lower.includes('ply') || lower.includes('door') || lower.includes('board') || lower.includes('mdf') || lower.includes('veneer');
        list.push({
          id: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: cat,
          nature: isPly ? 'plywood' : 'wood',
          kept: true,
          isCustom: true
        });
        changed = true;
      }
    });

    if (changed) {
      this.saveAllCategories(list);
    }
    return list;
  },

  /**
   * Called whenever a user saves/creates a product or inventory stock item with a specific wood type
   */
  ensureCategoryExists(name, nature = 'wood') {
    const clean = (name || '').trim();
    if (!clean) return null;
    const lower = clean.toLowerCase();

    // Remove from explicitly-removed list if user is intentionally adding data with this type
    const removed = getRemovedNames().filter(r => r.toLowerCase() !== lower);
    setRemovedNames(removed);

    const list = this.getAllCategories();
    const existing = list.find(c => c.name.toLowerCase() === lower);
    if (existing) {
      if (!existing.kept) {
        existing.kept = true;
        this.saveAllCategories(list);
      }
      return existing;
    }

    const newCat = {
      id: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: clean,
      nature: nature || 'wood',
      kept: true,
      isCustom: true
    };
    list.unshift(newCat);
    this.saveAllCategories(list);
    return newCat;
  },

  addCategory(name, nature = 'wood') {
    return this.ensureCategoryExists(name, nature);
  },

  toggleKeepCategory(idOrName) {
    const list = this.getAllCategories();
    const updated = list.map(c => {
      if (c.id === idOrName || c.name.toLowerCase() === String(idOrName).toLowerCase()) {
        return { ...c, kept: !c.kept };
      }
      return c;
    });
    this.saveAllCategories(updated);
    return updated;
  },

  removeCategory(idOrName) {
    const list = this.getAllCategories();
    const target = list.find(c => c.id === idOrName || c.name.toLowerCase() === String(idOrName).toLowerCase());
    if (target) {
      const removed = getRemovedNames();
      if (!removed.some(r => r.toLowerCase() === target.name.toLowerCase())) {
        removed.push(target.name);
        setRemovedNames(removed);
      }
      if (isConfigured && supabase && target.id) {
        supabase.from('wood_categories').delete().eq('id', String(target.id)).then(() => {}).catch(() => {});
      }
    }
    const updated = list.filter(c => c.id !== idOrName && c.name.toLowerCase() !== String(idOrName).toLowerCase());
    this.saveAllCategories(updated);
    return updated;
  },

  resetDefaults() {
    setRemovedNames([]);
    this.saveAllCategories([...DEFAULT_CATEGORIES]);
    return [...DEFAULT_CATEGORIES];
  },

  getSelectOptions({ isAshapura = false, nature = null } = {}) {
    const list = this.getAllCategories();
    return list.filter(c => {
      if (nature && c.nature !== nature) return false;
      if (!isAshapura && c.nature === 'plywood') return false;
      return true;
    }).sort((a, b) => Number(b.kept) - Number(a.kept));
  },

  getFilterTabs({ isAshapura = false } = {}) {
    const list = this.getAllCategories();
    return list.filter(c => {
      if (!c.kept) return false;
      if (!isAshapura && c.nature === 'plywood') return false;
      return true;
    });
  }
};

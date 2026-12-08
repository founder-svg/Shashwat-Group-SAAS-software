// Shared Wood Types & Categories Registry across Product Management, Inventory, Billing & Pending Orders
import { supabase, isConfigured } from '../config/supabaseClient';
import { cloudDeleteWithRetry } from '../utils/cacheHelpers';

const STORAGE_KEY = 'shashwat_wood_categories_v2';
const REMOVED_KEY = 'shashwat_wood_categories_removed_v2';
const CLOUD_IDS_KEY = 'shashwat_wood_categories_cloud_ids_v2';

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

const DEFAULT_CATEGORIES = []; // No pre-loaded wood types - customer adds their own via the Wood Types button.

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
        // Cross-device delete guard: a category id seen in the cloud before
        // but absent now was removed on another device - drop it locally
        // instead of resurrecting (union merge + re-push would undo deletes).
        let prevCloudIds = new Set();
        try {
          const rawIds = localStorage.getItem(CLOUD_IDS_KEY);
          prevCloudIds = new Set(rawIds ? JSON.parse(rawIds) : []);
        } catch (e) { prevCloudIds = new Set(); }
        const nowCloudIds = new Set(data.map((r) => String(r.id)));
        const localFiltered = local.filter((c) => !(prevCloudIds.has(String(c.id)) && !nowCloudIds.has(String(c.id))));
        try {
          localStorage.setItem(CLOUD_IDS_KEY, JSON.stringify(Array.from(nowCloudIds)));
        } catch (e) {}
        const map = new Map();
        localFiltered.forEach(c => map.set(c.name.toLowerCase(), c));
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
        // Verified + retried (fire-and-forget keeps the sync modal API);
        // the cloud-ids guard in syncFromCloud prevents local resurrection.
        cloudDeleteWithRetry(supabase, 'wood_categories', 'id', String(target.id)).then((res) => {
          if (res.error) console.warn('Wood category cloud delete failed:', res.error?.message);
        });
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

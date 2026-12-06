import { supabase, isConfigured } from '../config/supabaseClient';
import { getDemoInventory, getDemoTransactions } from '../data/demoData';
import { driveService } from './driveService';
import { getActiveUserActor } from './workActivityService';
import { readCachedList, isUuid, trackDeletedSyncId, getDeletedSyncIds } from '../utils/cacheHelpers';
import { parseSpecsFromDescription, isPlywoodItem } from '../utils/woodCalculator';

// Local storage cache for offline demo mode
const LOCAL_STORAGE_KEY = 'shashwat_inventory_cache';
const LOCAL_TRANS_KEY = 'shashwat_transactions_cache';
const DELETED_ITEMS_KEY = 'shashwat_deleted_inventory_ids';
const DELETED_TRANS_KEY = 'shashwat_deleted_transaction_ids';

export function getCachedItems() {
  return readCachedList({
    key: LOCAL_STORAGE_KEY,
    seedFn: getDemoInventory,
    legacyFilter: (i) => i && !['e1', 'e2', 'e3'].includes(i.id)
  });
}

export function saveCachedItems(items) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items));
  } catch (e) {}
}

export function getCachedTransactions() {
  return readCachedList({
    key: LOCAL_TRANS_KEY,
    seedFn: getDemoTransactions,
    legacyFilter: (t) => t && !['t-1', 't-2'].includes(t.id)
  });
}

export function saveCachedTransactions(list) {
  try {
    localStorage.setItem(LOCAL_TRANS_KEY, JSON.stringify(list));
  } catch (e) {}
}

function enrichItemWithWoodSpecs(item) {
  if (!item) return item;
  let len = item.length;
  let wid = item.width;
  let thk = item.thickness;
  let cftVal = item.cft;
  const rawPeace = item.peace ?? item.pieces;
  const peaceVal = rawPeace !== undefined && rawPeace !== null && rawPeace !== '' ? Number(rawPeace) : 1;
  let sqftVal = item.sqft || item.sq_ft;

  if (!len || !cftVal) {
    const parsed = parseSpecsFromDescription(item.description);
    if (parsed) {
      len = len || parsed.length;
      wid = wid || parsed.width;
      thk = thk || parsed.thickness;
      cftVal = cftVal || parsed.cft;
    }
  }

  if (!sqftVal && len && wid) {
    if (isPlywoodItem(item)) {
      sqftVal = (Number(len) * Number(wid) * Number(peaceVal)).toFixed(2);
    } else {
      sqftVal = ((Number(len) * (Number(wid) / 12)) * Number(peaceVal)).toFixed(2);
    }
  }

  return {
    ...item,
    length: len,
    width: wid,
    thickness: thk,
    cft: cftVal,
    peace: peaceVal,
    pieces: peaceVal,
    sqft: sqftVal || item.sqft_per_sheet || '0',
    specifics: item.specifics || item.specs || ''
  };
}

// Only real inventory_items columns may be sent to Supabase. Form objects
// carry UI-only keys (drive_id, initial_stock, specifics, tally_sections...)
// whose presence made every cloud insert fail silently (local-only products).
const INVENTORY_CLOUD_COLUMNS = ['sku', 'name', 'description', 'length', 'width', 'thickness', 'cft', 'category', 'item_type', 'unit', 'cost_price', 'selling_price', 'current_stock', 'min_reorder_level', 'firm_id', 'peace', 'sqft'];
function toCloudInventoryPayload(source) {
  const out = {};
  for (const k of INVENTORY_CLOUD_COLUMNS) {
    if (source && source[k] !== undefined) out[k] = source[k];
  }
  return out;
}

export const inventoryService = {
  async getItems() {
    const cached = getCachedItems().map(enrichItemWithWoodSpecs);
    if (!isConfigured || !supabase) {
      return { data: cached, error: null };
    }
    try {
      const { data, error } = await supabase
        .from('inventory_items')
        .select('*')
        .order('name', { ascending: true });

      if (error) {
        return { data: cached, error: null };
      }

      const deletedIds = getDeletedSyncIds(DELETED_ITEMS_KEY);
      const itemMap = new Map();
      cached.forEach(i => itemMap.set(i.id || i.sku, i));
      const cloudIds = new Set();
      (data || []).forEach(i => {
        cloudIds.add(String(i.id));
        if (!deletedIds.has(String(i.id))) {
          itemMap.set(i.id || i.sku, enrichItemWithWoodSpecs(i));
        }
      });

      // Cross-device delete handling: a UUID item that exists in this device's
      // cache but is absent from the cloud was deleted on another device -
      // drop it here instead of resurrecting it. Local/demo (non-UUID) items
      // are kept (they intentionally live only in local test mode).
      const merged = Array.from(itemMap.values()).filter(
        (i) => !(isUuid(i.id) && !cloudIds.has(String(i.id)))
      );
      return { data: merged, error: null };
    } catch (e) {
      return { data: cached, error: null };
    }
  },

  async addItem(item) {
    let formattedDesc = item.description || '';
    if (item.length && item.width && item.thickness) {
      const specTag = `[Specs: ${item.length}L × ${item.width}W × ${item.thickness}T | ${item.cft || 0} CFT]`;
      if (!formattedDesc.includes('[Specs:')) {
        formattedDesc = formattedDesc ? `${formattedDesc} ${specTag}` : specTag;
      }
    }

    const payload = {
      ...item,
      description: formattedDesc,
      current_stock: Number(item.initial_stock || item.current_stock) || 0,
      cost_price: Number(item.cost_price) || 0,
      selling_price: Number(item.selling_price) || 0,
      min_reorder_level: Number(item.min_reorder_level) || 10
    };

    // Always save to local cache first (guarantees immediate visibility)
    const actor = getActiveUserActor();
    const items = getCachedItems();
    const targetDrive = item.drive_id || driveService.getDefaultTargetDrive();
    const newItem = {
      ...payload,
      drive_id: targetDrive,
      created_by_email: actor.user_email,
      created_by_name: actor.user_name,
      created_by_role: actor.user_role,
      id: `local-${Date.now()}`
    };
    items.push(newItem);
    saveCachedItems(items);

    // Automatically sync cloud document record to the chosen drive
    try {
      driveService.syncCrmRecord({
        fileName: `Product_${(newItem.sku || newItem.name || 'item').replace(/[^a-zA-Z0-9_-]/g, '_')}_Specs.pdf`,
        folderCategory: 'Operations',
        fileSizeKB: 4.8,
        driveId: targetDrive,
        title: `Product Specifications & Price Sheet: ${newItem.name} (${newItem.category || 'General'})`
      });
    } catch (e) {}

    if (isConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('inventory_items')
          .insert([toCloudInventoryPayload(payload)])
          .select()
          .single();

        if (!error && data) {
          newItem.id = data.id;
          saveCachedItems(items);
        }
      } catch (e) {
        console.warn('Supabase product sync notice (saved locally):', e);
      }
    }

    return { data: enrichItemWithWoodSpecs(newItem), error: null };
  },

  async stockIn({ itemId, quantity, unitCost, referenceNumber, partyName, notes, driveId }) {
    const qty = parseFloat(quantity);
    if (isNaN(qty) || qty <= 0) {
      return { error: { message: 'Please enter a valid positive quantity for Stock In.' } };
    }
    const targetDrive = driveId || driveService.getDefaultTargetDrive() || 'drive_a';

    // Always update local cache first so demo, local, and cloud items stay in sync
    const items = getCachedItems();
    const item = items.find(i => i.id === itemId);
    let newStock = 0;
    let effectiveName = 'Inventory Item';
    let effectiveUnit = 'pcs';
    let effectiveSku = '';
    let effectiveFirmId = 'shashwat_woods';

    if (item) {
      newStock = Number(item.current_stock || 0) + qty;
      item.current_stock = newStock;
      effectiveName = item.name;
      effectiveUnit = item.unit || 'pcs';
      effectiveSku = item.sku || '';
      effectiveFirmId = item.firm_id || 'shashwat_woods';
      saveCachedItems(items);
    } else if (!isConfigured || !supabase || !isUuid(itemId)) {
      return { error: { message: 'Item not found' } };
    }

    const actor = getActiveUserActor();
    const transList = getCachedTransactions();
    const newTrans = {
      id: `t-${Date.now()}`,
      firm_id: effectiveFirmId,
      transaction_type: 'STOCK_IN',
      item_id: itemId,
      item_name: effectiveName,
      sku: effectiveSku,
      quantity: qty,
      unit: effectiveUnit,
      balance_after: newStock,
      reference_number: referenceNumber || `IN-${Date.now().toString().slice(-4)}`,
      party_name: partyName || 'Supplier',
      notes: notes || '',
      drive_id: targetDrive,
      created_by_email: actor.user_email,
      created_by_name: actor.user_name,
      created_by_role: actor.user_role,
      created_at: new Date().toISOString().replace('T', ' ').slice(0, 16),
      voucher_size_kb: 3.6
    };
    transList.unshift(newTrans);
    saveCachedTransactions(transList);

    try {
      driveService.syncCrmRecord({
        fileName: `Stock_In_${newTrans.reference_number}.pdf`,
        folderCategory: 'Operations',
        fileSizeKB: 3.6,
        driveId: targetDrive,
        title: `Stock Inward Receipt: ${newTrans.item_name} (+${qty} ${effectiveUnit}) from ${newTrans.party_name}`
      });
    } catch (e) {}

    if (isConfigured && supabase && isUuid(itemId)) {
      try {
        const { data: itemData } = await supabase
          .from('inventory_items')
          .select('*')
          .eq('id', itemId)
          .single();

        if (itemData) {
          const remoteNewStock = Number(itemData.current_stock || 0) + qty;
          await supabase
            .from('inventory_items')
            .update({ current_stock: remoteNewStock, updated_at: new Date() })
            .eq('id', itemId);

          const { data: transData } = await supabase
            .from('stock_transactions')
            .insert([{
              item_id: itemId,
              transaction_type: 'STOCK_IN',
              quantity: qty,
              unit_cost: unitCost || itemData.cost_price,
              total_cost: qty * (unitCost || itemData.cost_price || 0),
              balance_after: remoteNewStock,
              reference_number: newTrans.reference_number,
              party_name: partyName,
              notes
            }])
            .select()
            .single();

          if (transData) {
            newTrans.id = transData.id;
            saveCachedTransactions(transList);
          }
        }
      } catch (e) {
        console.warn('Supabase stockIn sync notice (saved locally):', e);
      }
    }

    return { data: { item: item || { id: itemId, current_stock: newStock }, transaction: newTrans }, error: null };
  },

  async stockOut({ itemId, itemName, quantity, pieces, unit, vehicleNo, referenceNumber, partyName, notes, allowNegative = false, driveId, cft, avg, size, timber }) {
    const qty = parseFloat(quantity);
    if (isNaN(qty) || qty <= 0) {
      return { error: { message: 'Please enter a valid positive quantity for Stock Out.' } };
    }
    const targetDrive = driveId || driveService.getDefaultTargetDrive() || 'drive_a';

    // 1. ALWAYS UPDATE LOCAL CACHE FIRST
    const items = getCachedItems();
    let item = items.find(i => i.id === itemId);
    if (!item && itemName) {
      item = items.find(i => 
        (i.name && i.name.toLowerCase() === itemName.toLowerCase()) || 
        (i.sku && i.sku.toLowerCase() === itemName.toLowerCase())
      );
    }

    let newStock = 0;
    let effectiveItemName = itemName || 'Stock Material';
    let effectiveUnit = unit || 'pcs';

    if (item) {
      effectiveItemName = item.name;
      effectiveUnit = item.unit || effectiveUnit;
      const currentVal = Number(item.current_stock || 0);
      newStock = allowNegative ? (currentVal - qty) : Math.max(0, currentVal - qty);
      item.current_stock = newStock;
      saveCachedItems(items);
    }

    const actor = getActiveUserActor();
    const transList = getCachedTransactions();
    const measureParts = [
      size ? `Size: ${size}` : '',
      timber ? `Timber: ${timber}` : '',
      cft ? `CFT: ${Number(cft).toFixed(3)}` : '',
      avg ? `AVG: ₹${Number(avg).toFixed(2)}/CFT` : ''
    ].filter(Boolean);
    const baseNotes = notes || `Dispatched via ${referenceNumber || 'Bill'} to ${partyName || 'Customer'}${vehicleNo ? ` (Vehicle: ${vehicleNo})` : ''}`;
    const newTrans = {
      id: `t-out-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      transaction_type: 'STOCK_OUT',
      item_id: item ? item.id : null,
      item_name: effectiveItemName,
      quantity: qty,
      pieces: pieces !== undefined ? pieces : qty,
      cft: cft !== undefined && cft !== null && cft !== '' ? Number(cft) : undefined,
      avg_rate: avg !== undefined && avg !== null && avg !== '' ? Number(avg) : undefined,
      size: size || undefined,
      timber_type: timber || undefined,
      unit: effectiveUnit,
      balance_after: newStock,
      reference_number: referenceNumber || `OUT-${Date.now().toString().slice(-4)}`,
      party_name: partyName || 'Customer Dispatch',
      vehicle_no: vehicleNo || '',
      notes: measureParts.length ? `${baseNotes} | ${measureParts.join(' | ')}` : baseNotes,
      drive_id: targetDrive,
      created_by_email: actor.user_email,
      created_by_name: actor.user_name,
      created_by_role: actor.user_role,
      created_at: new Date().toISOString().replace('T', ' ').slice(0, 16),
      voucher_size_kb: 4.2
    };
    transList.unshift(newTrans);
    saveCachedTransactions(transList);

    // Automatically sync cloud document record to the chosen drive
    try {
      driveService.syncCrmRecord({
        fileName: `Stock_Out_${newTrans.reference_number}.pdf`,
        folderCategory: 'Operations',
        fileSizeKB: 4.2,
        driveId: targetDrive,
        title: `Stock Dispatch Voucher: ${newTrans.item_name} (-${qty} ${effectiveUnit}) to ${newTrans.party_name}`
      });
    } catch (e) {}

    // 2. SYNC TO SUPABASE IF CONFIGURED
    if (isConfigured && supabase && item && isUuid(item.id)) {
      try {
        await supabase
          .from('inventory_items')
          .update({ current_stock: newStock, updated_at: new Date() })
          .eq('id', item.id);

        const { data: transData } = await supabase
          .from('stock_transactions')
          .insert([{
            item_id: item.id,
            transaction_type: 'STOCK_OUT',
            quantity: qty,
            unit_cost: item.selling_price || item.cost_price || 0,
            total_cost: qty * (item.selling_price || item.cost_price || 0),
            balance_after: newStock,
            reference_number: referenceNumber,
            party_name: partyName,
            notes: newTrans.notes
          }])
          .select()
          .single();

        if (transData) {
          newTrans.id = transData.id;
          saveCachedTransactions(transList);
        }
      } catch (sbErr) {
        console.warn('Supabase stockOut sync notice (saved locally):', sbErr);
      }
    }

    return { data: { item, transaction: newTrans }, error: null };
  },

  async updateItem(id, updates) {
    let formattedDesc = updates.description || '';
    if (updates.length && updates.width && updates.thickness) {
      const specTag = `[Specs: ${updates.length}L × ${updates.width}W × ${updates.thickness}T | ${updates.cft || 0} CFT]`;
      if (!formattedDesc.includes('[Specs:')) {
        formattedDesc = formattedDesc ? `${formattedDesc} ${specTag}` : specTag;
      }
    }

    const payload = {
      ...updates,
      description: formattedDesc,
      cost_price: Number(updates.cost_price) || 0,
      selling_price: Number(updates.selling_price) || 0,
      min_reorder_level: Number(updates.min_reorder_level) || 10,
      updated_at: new Date()
    };

    const items = getCachedItems();
    const idx = items.findIndex(i => i.id === id);
    let updatedLocal = null;
    if (idx !== -1) {
      items[idx] = { ...items[idx], ...payload };
      saveCachedItems(items);
      updatedLocal = items[idx];
    }

    if (!isConfigured || !supabase || !isUuid(id)) {
      return updatedLocal ? { data: enrichItemWithWoodSpecs(updatedLocal), error: null } : { error: { message: 'Item not found in cache' } };
    }

    // Try updating Supabase cleanly when item ID is a real cloud UUID
    try {
      let { data, error } = await supabase
        .from('inventory_items')
        .update({ ...toCloudInventoryPayload(payload), updated_at: new Date() })
        .eq('id', id)
        .select()
        .single();

      if (error && (error.message?.includes('column') || error.code === '42703')) {
        const cleanPayload = {
          sku: payload.sku,
          name: payload.name,
          description: payload.description,
          category: payload.category || 'General',
          item_type: payload.item_type || 'finished_good',
          unit: payload.unit || 'CFT',
          cost_price: payload.cost_price,
          selling_price: payload.selling_price,
          current_stock: payload.current_stock,
          min_reorder_level: payload.min_reorder_level,
          updated_at: new Date()
        };

        const fallbackRes = await supabase
          .from('inventory_items')
          .update(cleanPayload)
          .eq('id', id)
          .select()
          .single();

        if (fallbackRes.data) {
          return { data: enrichItemWithWoodSpecs({ ...updatedLocal, ...fallbackRes.data }), error: null };
        }
      }
      if (!error && data) {
        return { data: enrichItemWithWoodSpecs({ ...updatedLocal, ...data }), error: null };
      }
    } catch (e) {
      console.warn('Supabase updateItem sync notice (saved locally):', e);
    }

    return { data: enrichItemWithWoodSpecs(updatedLocal || payload), error: null };
  },

  async deleteItem(id) {
    let items = getCachedItems();
    items = items.filter(i => i.id !== id);
    saveCachedItems(items);
    trackDeletedSyncId(DELETED_ITEMS_KEY, id);

    if (isConfigured && supabase && isUuid(id)) {
      try {
        await supabase.from('inventory_items').delete().eq('id', id);
      } catch (e) {}
    }
    return { data: { success: true }, error: null };
  },

  async deleteTransaction(id) {
    let list = getCachedTransactions();
    list = list.filter(t => t.id !== id);
    saveCachedTransactions(list);
    trackDeletedSyncId(DELETED_TRANS_KEY, id);

    if (isConfigured && supabase && isUuid(id)) {
      try {
        await supabase.from('stock_transactions').delete().eq('id', id);
      } catch (e) {}
    }
    return { data: { success: true }, error: null };
  },

  async getTransactions() {
    const cached = getCachedTransactions();
    if (!isConfigured || !supabase) {
      return { data: cached, error: null };
    }
    try {
      const { data, error } = await supabase
        .from('stock_transactions')
        .select('*, inventory_items(name, sku, unit)')
        .order('transaction_date', { ascending: false });

      if (error || !Array.isArray(data)) {
        return { data: cached, error: null };
      }
      const deletedIds = getDeletedSyncIds(DELETED_TRANS_KEY);
      const map = new Map();
      cached.forEach(t => map.set(t.id, t));
      data.forEach(t => {
        if (!deletedIds.has(String(t.id))) {
          map.set(t.id, {
            ...t,
            item_name: t.item_name || t.inventory_items?.name || 'Stock Item',
            sku: t.sku || t.inventory_items?.sku || '',
            unit: t.unit || t.inventory_items?.unit || 'pcs'
          });
        }
      });
      return { data: Array.from(map.values()), error: null };
    } catch (e) {
      return { data: cached, error: null };
    }
  },

  getCachedItems,
  saveCachedItems,
  getCachedTransactions,
  saveCachedTransactions
};

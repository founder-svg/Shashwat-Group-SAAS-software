import { supabase, isConfigured } from '../config/supabaseClient';
import { getDemoInventory, getDemoTransactions } from '../data/demoData';
import { driveService } from './driveService';
import { getActiveUserActor } from './workActivityService';
import { readCachedList, isUuid, trackDeletedSyncId, getDeletedSyncIds, cloudDeleteWithRetry } from '../utils/cacheHelpers';
import { parseSpecsFromDescription, isPlywoodItem } from '../utils/woodCalculator';
import { getActiveFirmId } from '../utils/firmScope';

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
  let thkUnit = item.thickness_unit;
  let cftVal = item.cft;
  const rawPeace = item.peace ?? item.pieces;
  const peaceVal = rawPeace !== undefined && rawPeace !== null && rawPeace !== '' ? Number(rawPeace) : 1;
  let sqftVal = item.sqft || item.sq_ft;

  const parsed = parseSpecsFromDescription(item.description);
  if (parsed) {
    len = len || parsed.length;
    wid = wid || parsed.width;
    thk = thk || parsed.thickness;
    thkUnit = thkUnit || parsed.thickness_unit;
    cftVal = cftVal || parsed.cft;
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
    thickness_unit: thkUnit || 'mm',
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
function transactionCompositeKey(t) {
  return `${t?.reference_number || ''}|${t?.item_id || ''}|${t?.transaction_type || ''}|${Number(t?.quantity) || 0}`;
}

// Push device-local stock transactions (temporary ids) to Supabase so the
// History Vault is shared across devices, mirroring backfillLocalItemsToCloud.
async function backfillLocalTransactionsToCloud(list, cloudKeys) {
  if (!isConfigured || !supabase || !Array.isArray(list)) return list;
  for (const t of list) {
    if (!t || isUuid(t.id) || !isUuid(t.item_id)) continue;
    if (cloudKeys && cloudKeys.has(transactionCompositeKey(t))) continue;
    try {
      const { data, error } = await supabase
        .from('stock_transactions')
        .insert([{
          item_id: t.item_id,
          transaction_type: t.transaction_type === 'STOCK_OUT' ? 'STOCK_OUT' : 'STOCK_IN',
          quantity: Number(t.quantity) || 0,
          unit_cost: Number(t.unit_cost) || 0,
          total_cost: Number(t.total_cost) || 0,
          balance_after: Number(t.balance_after) || 0,
          reference_number: t.reference_number || null,
          party_name: t.party_name || null,
          notes: t.notes || null
        }])
        .select()
        .single();
      if (!error && data) t.id = data.id;
    } catch (e) { /* retried on next load */ }
  }
  return list;
}

function toCloudInventoryPayload(source) {
  const out = {};
  for (const k of INVENTORY_CLOUD_COLUMNS) {
    if (source && source[k] !== undefined) out[k] = source[k];
  }
  return out;
}

// Push device-local items (temporary `local-...` ids from a failed/offline
// first save) to Supabase so they exist on every device. Runs during load;
// failures are retried on the next load instead of being lost forever.
async function backfillLocalItemsToCloud(items) {
  if (!isConfigured || !supabase || !Array.isArray(items)) return items;
  for (const item of items) {
    if (!item || isUuid(item.id)) continue;
    const payload = toCloudInventoryPayload({
      ...item,
      current_stock: Number(item.current_stock) || 0,
      cost_price: Number(item.cost_price) || 0,
      selling_price: Number(item.selling_price) || 0,
      min_reorder_level: Number(item.min_reorder_level) || 10
    });
    if (!payload.sku || !payload.name) continue;
    try {
      const { data, error } = await supabase
        .from('inventory_items')
        .insert([payload])
        .select()
        .single();
      if (!error && data) {
        item.id = data.id;
        continue;
      }
      // Same SKU already exists in cloud (created on another device): adopt
      // the cloud id so the local duplicate merges instead of multiplying.
      if (error && (error.code === '23505' || /duplicate|unique/i.test(error.message || ''))) {
        const { data: bySku } = await supabase
          .from('inventory_items')
          .select('id')
          .eq('sku', payload.sku)
          .limit(1);
        if (bySku && bySku[0]) item.id = bySku[0].id;
      }
    } catch (e) { /* retried on next load */ }
  }
  return items;
}

function formatSpecsTag(source) {
  if (!source?.length && !source?.width && !source?.thickness) return '';
  const unit = source.thickness_unit || 'mm';
  return `[Specs: ${source.length || 0}L × ${source.width || 0}W × ${source.thickness || 0}${unit} | ${source.cft || 0} CFT]`;
}

async function recordStockDeltaTransaction({ item, type, qty, balanceAfter, referenceNumber, partyName, notes }) {
  if (!item || !(qty > 0)) return null;
  const actor = getActiveUserActor();
  const targetDrive = item.drive_id || driveService.getDefaultTargetDrive() || 'drive_a';
  const transList = getCachedTransactions();
  const itemCft = Number(item.cft) || 0;
  const itemPcs = Number(item.peace ?? item.pieces ?? qty) || qty;
  const exactDimCft = (() => {
    const l = Number(item.length) || 0;
    const w = Number(item.width) || 0;
    const rawT = Number(item.thickness) || 0;
    if (l > 0 && w > 0 && rawT > 0 && !isPlywoodItem(item)) {
      const tIn = (item.thickness_unit || 'mm') === 'mm' ? rawT / 25.4 : rawT;
      return (l * w * tIn * qty) / 144;
    }
    return 0;
  })();
  const txCft = !isPlywoodItem(item)
    ? (exactDimCft > 0 ? Number(exactDimCft.toFixed(3)) : (itemCft > 0 ? Number(((itemCft / itemPcs) * qty).toFixed(3)) : undefined))
    : undefined;
  const txSqft = isPlywoodItem(item)
    ? (Number(item.sqft) || itemCft || undefined)
    : undefined;
  const specTag = formatSpecsTag({
    length: item.length,
    width: item.width,
    thickness: item.thickness,
    thickness_unit: item.thickness_unit || 'mm',
    cft: txCft !== undefined ? txCft : (txSqft || 0)
  });
  const finalNotes = specTag ? (notes ? `${notes} ${specTag}` : specTag) : (notes || '');
  const newTrans = {
    id: `t-${type === 'STOCK_OUT' ? 'out' : 'in'}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    firm_id: item.firm_id || getActiveFirmId(),
    transaction_type: type,
    item_id: item.id,
    item_name: item.name || 'Inventory Item',
    sku: item.sku || '',
    category: item.category || '',
    length: item.length,
    width: item.width,
    thickness: item.thickness,
    thickness_unit: item.thickness_unit || 'mm',
    cft: txCft,
    sqft: txSqft,
    quantity: qty,
    unit: item.unit || 'pcs',
    balance_after: balanceAfter,
    reference_number: referenceNumber,
    party_name: partyName,
    notes: finalNotes,
    drive_id: targetDrive,
    created_by_email: actor.user_email,
    created_by_name: actor.user_name,
    created_by_role: actor.user_role,
    created_at: new Date().toISOString().replace('T', ' ').slice(0, 16),
    voucher_size_kb: 3.4
  };
  transList.unshift(newTrans);
  saveCachedTransactions(transList);

  if (isConfigured && supabase && isUuid(item.id)) {
    try {
      const { data: transData } = await supabase
        .from('stock_transactions')
        .insert([{
          item_id: item.id,
          transaction_type: type,
          quantity: qty,
          unit_cost: Number(item.cost_price) || 0,
          total_cost: qty * (Number(item.cost_price) || 0),
          balance_after: balanceAfter,
          reference_number: newTrans.reference_number,
          party_name: newTrans.party_name,
          notes: newTrans.notes
        }])
        .select()
        .single();
      if (transData) {
        newTrans.id = transData.id;
        saveCachedTransactions(transList);
      }
    } catch (e) {
      console.warn('Supabase stock delta sync notice (saved locally):', e);
    }
  }
  return newTrans;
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
      // drop it here instead of resurrecting it. Local-only (non-UUID) items
      // are kept and pushed to the cloud below (self-healing backfill for
      // records whose first cloud save failed while offline).
      const merged = Array.from(itemMap.values()).filter(
        (i) => !(isUuid(i.id) && !cloudIds.has(String(i.id)))
      );
      const synced = await backfillLocalItemsToCloud(merged);
      saveCachedItems(synced);
      return { data: synced, error: null };
    } catch (e) {
      return { data: cached, error: null };
    }
  },

  async addItem(item) {
    let formattedDesc = (item.description || '').replace(/\[Specs:[^\]]+\]/gi, '').trim();
    const specTag = formatSpecsTag(item);
    if (specTag) {
      formattedDesc = formattedDesc ? `${formattedDesc} ${specTag}` : specTag;
    }

    const payload = {
      ...item,
      firm_id: item.firm_id || getActiveFirmId(),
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
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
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
        title: `Product Specifications & Price Sheet: ${newItem.name} (${newItem.category || 'General'})`,
        firmId: newItem.firm_id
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

    let initialTransaction = null;
    if (Number(newItem.current_stock) > 0) {
      initialTransaction = await recordStockDeltaTransaction({
        item: newItem,
        type: 'STOCK_IN',
        qty: Number(newItem.current_stock),
        balanceAfter: Number(newItem.current_stock),
        referenceNumber: `OPEN-${Date.now().toString().slice(-4)}`,
        partyName: 'Opening / Stock Entry',
        notes: `Initial stock entry for ${newItem.sku || newItem.name}`
      });
    }

    return { data: enrichItemWithWoodSpecs(newItem), transaction: initialTransaction, error: null };
  },

  async stockIn({ itemId, quantity, unitCost, referenceNumber, partyName, notes, driveId, cft }) {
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
    let effectiveFirmId = getActiveFirmId();

    if (item) {
      newStock = Number(item.current_stock || 0) + qty;
      item.current_stock = newStock;
      effectiveName = item.name;
      effectiveUnit = item.unit || 'pcs';
      effectiveSku = item.sku || '';
      effectiveFirmId = item.firm_id || getActiveFirmId();
      saveCachedItems(items);
    } else if (!isConfigured || !supabase || !isUuid(itemId)) {
      return { error: { message: 'Item not found' } };
    }

    const actor = getActiveUserActor();
    const transList = getCachedTransactions();
    const computedCft = cft !== undefined && cft !== null && cft !== '' ? Number(cft) : (() => {
      if (!item || isPlywoodItem(item)) return undefined;
      const l = Number(item.length) || 0;
      const w = Number(item.width) || 0;
      const rawT = Number(item.thickness) || 0;
      if (l > 0 && w > 0 && rawT > 0) {
        const tIn = (item.thickness_unit || 'mm') === 'mm' ? rawT / 25.4 : rawT;
        return Number(((l * w * tIn * qty) / 144).toFixed(3));
      }
      return undefined;
    })();
    const specTag = item ? formatSpecsTag({
      length: item.length,
      width: item.width,
      thickness: item.thickness,
      thickness_unit: item.thickness_unit || 'mm',
      cft: computedCft || 0
    }) : '';
    const finalNotes = specTag ? (notes ? `${notes} ${specTag}` : specTag) : (notes || '');
    const newTrans = {
      id: `t-${Date.now()}`,
      firm_id: effectiveFirmId,
      transaction_type: 'STOCK_IN',
      item_id: itemId,
      item_name: effectiveName,
      sku: effectiveSku,
      category: item?.category || '',
      length: item?.length,
      width: item?.width,
      thickness: item?.thickness,
      thickness_unit: item?.thickness_unit || 'mm',
      cft: computedCft,
      quantity: qty,
      unit: effectiveUnit,
      balance_after: newStock,
      reference_number: referenceNumber || `IN-${Date.now().toString().slice(-4)}`,
      party_name: partyName || 'Supplier',
      notes: finalNotes,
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
        title: `Stock Inward Receipt: ${newTrans.item_name} (+${qty} ${effectiveUnit}) from ${newTrans.party_name}`,
        firmId: effectiveFirmId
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
      firm_id: item?.firm_id || getActiveFirmId(),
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
        title: `Stock Dispatch Voucher: ${newTrans.item_name} (-${qty} ${effectiveUnit}) to ${newTrans.party_name}`,
        firmId: newTrans.firm_id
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
    let formattedDesc = (updates.description || '').replace(/\[Specs:[^\]]+\]/gi, '').trim();
    const specTag = formatSpecsTag(updates);
    if (specTag) {
      formattedDesc = formattedDesc ? `${formattedDesc} ${specTag}` : specTag;
    }

    const payload = {
      ...updates,
      description: formattedDesc,
      min_reorder_level: Number(updates.min_reorder_level) || 10,
      updated_at: new Date()
    };

    const items = getCachedItems();
    const idx = items.findIndex(i => i.id === id);
    const prevStock = idx !== -1 ? Number(items[idx]?.current_stock || 0) : 0;
    const nextStock = updates.current_stock !== undefined ? Number(updates.current_stock) || 0 : prevStock;
    const stockDelta = nextStock - prevStock;
    let updatedLocal = null;
    if (idx !== -1) {
      items[idx] = { ...items[idx], ...payload };
      saveCachedItems(items);
      updatedLocal = items[idx];
    }

    let adjTransaction = null;
    if (idx !== -1 && stockDelta !== 0) {
      adjTransaction = await recordStockDeltaTransaction({
        item: updatedLocal,
        type: stockDelta > 0 ? 'STOCK_IN' : 'STOCK_OUT',
        qty: Math.abs(stockDelta),
        balanceAfter: nextStock,
        referenceNumber: `ADJ-${Date.now().toString().slice(-4)}`,
        partyName: stockDelta > 0 ? 'Stock In Adjustment' : 'Stock Out Adjustment',
        notes: `Available In-Stock updated from ${prevStock} to ${nextStock}`
      });
    }

    if (!isConfigured || !supabase || !isUuid(id)) {
      return updatedLocal ? { data: enrichItemWithWoodSpecs(updatedLocal), transaction: adjTransaction, error: null } : { error: { message: 'Item not found in cache' } };
    }

    // Try updating Supabase cleanly when item ID is a real cloud UUID
    let cloudError = null;
    try {
      let { data, error } = await supabase
        .from('inventory_items')
        .update({ ...toCloudInventoryPayload(payload), updated_at: new Date() })
        .eq('id', id)
        .select()
        .single();

      if (error) cloudError = error;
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
          return { data: enrichItemWithWoodSpecs({ ...updatedLocal, ...fallbackRes.data }), transaction: adjTransaction, error: null };
        }
        if (fallbackRes.error) cloudError = fallbackRes.error;
      }
      if (!error && data) {
        return { data: enrichItemWithWoodSpecs({ ...updatedLocal, ...data }), transaction: adjTransaction, error: null };
      }
    } catch (e) {
      cloudError = e;
      console.warn('Supabase updateItem sync notice (saved locally):', e);
    }

    // Saved locally; tell the caller the cloud copy may be stale instead of
    // pretending sync succeeded (App warns the user).
    return {
      data: enrichItemWithWoodSpecs(updatedLocal || payload),
      transaction: adjTransaction,
      error: cloudError ? { message: cloudError.message || 'Cloud update failed (saved on this device only)' } : null
    };
  },

  async deleteItem(id) {
    let items = getCachedItems();
    items = items.filter(i => i.id !== id);
    saveCachedItems(items);
    trackDeletedSyncId(DELETED_ITEMS_KEY, id);

    if (isConfigured && supabase && isUuid(id)) {
      // Verified delete (error-checked + one retry). Dependents first so
      // schemas without FK cascade also succeed. On failure the local
      // tombstone keeps it hidden here, but the caller is told it failed
      // instead of the old silent "success" that let it resurrect elsewhere.
      const transRes = await cloudDeleteWithRetry(supabase, 'stock_transactions', 'item_id', id);
      const itemRes = await cloudDeleteWithRetry(supabase, 'inventory_items', 'id', id);
      const err = itemRes.error || transRes.error;
      if (err) {
        return { error: { message: err.message || 'Server delete failed. Please check connection and try again.' } };
      }
    }
    return { data: { success: true }, error: null };
  },

  async deleteTransaction(id) {
    let list = getCachedTransactions();
    list = list.filter(t => t.id !== id);
    saveCachedTransactions(list);
    trackDeletedSyncId(DELETED_TRANS_KEY, id);

    if (isConfigured && supabase && isUuid(id)) {
      const res = await cloudDeleteWithRetry(supabase, 'stock_transactions', 'id', id);
      if (res.error) {
        return { error: { message: res.error.message || 'Server delete failed. Please check connection and try again.' } };
      }
    }
    return { data: { success: true }, error: null };
  },

  async getTransactions() {
    const cached = getCachedTransactions();
    if (!isConfigured || !supabase) {
      return { data: cached, error: null };
    }
    try {
      let { data, error } = await supabase
        .from('stock_transactions')
        .select('*, inventory_items(name, sku, unit, firm_id, category, description, length, width, thickness, cft, peace, sqft)')
        .order('transaction_date', { ascending: false });

      if (error || !Array.isArray(data)) {
        const fallbackRes = await supabase
          .from('stock_transactions')
          .select('*, inventory_items(name, sku, unit, firm_id)')
          .order('transaction_date', { ascending: false });
        data = fallbackRes.data;
        error = fallbackRes.error;
      }

      if (error || !Array.isArray(data)) {
        return { data: cached, error: null };
      }
      const deletedIds = getDeletedSyncIds(DELETED_TRANS_KEY);
      const cloudIds = new Set(data.map(t => String(t.id)));
      const compositeKey = (t) =>
        `${t.reference_number || ''}|${t.item_id || ''}|${t.transaction_type || ''}|${Number(t.quantity) || 0}`;
      const cloudKeys = new Set(data.map(compositeKey));
      const map = new Map();
      cached.forEach(t => {
        if (deletedIds.has(String(t.id))) return;
        // Deleted on another device: drop cached cloud rows now absent upstream.
        if (isUuid(t.id) && !cloudIds.has(String(t.id))) return;
        map.set(t.id, t);
      });
      data.forEach(t => {
        if (!deletedIds.has(String(t.id))) {
          const parsedNotes = parseSpecsFromDescription(t.notes);
          const parsedItemDesc = parseSpecsFromDescription(t.inventory_items?.description);
          map.set(t.id, {
            ...t,
            firm_id: t.firm_id || t.inventory_items?.firm_id || 'shashwat_woods',
            item_name: t.item_name || t.inventory_items?.name || 'Stock Item',
            sku: t.sku || t.inventory_items?.sku || '',
            unit: t.unit || t.inventory_items?.unit || 'pcs',
            category: t.category || t.inventory_items?.category || '',
            length: t.length ?? t.inventory_items?.length ?? parsedNotes?.length ?? parsedItemDesc?.length,
            width: t.width ?? t.inventory_items?.width ?? parsedNotes?.width ?? parsedItemDesc?.width,
            thickness: t.thickness ?? t.inventory_items?.thickness ?? parsedNotes?.thickness ?? parsedItemDesc?.thickness,
            thickness_unit: t.thickness_unit || parsedNotes?.thickness_unit || parsedItemDesc?.thickness_unit || 'mm',
            cft: t.cft ?? parsedNotes?.cft
          });
        }
      });
      // Drop local rows that duplicate a cloud row (same business key but a
      // temporary local id), push remaining local-only rows to the cloud,
      // persist the merge, and return newest-first.
      let merged = Array.from(map.values()).filter(
        (t) => isUuid(t.id) || !cloudKeys.has(compositeKey(t))
      );
      merged = await backfillLocalTransactionsToCloud(merged, cloudKeys);
      merged.sort((a, b) => {
        const ta = Date.parse(String(a.created_at || a.transaction_date || '').replace(' ', 'T')) || 0;
        const tb = Date.parse(String(b.created_at || b.transaction_date || '').replace(' ', 'T')) || 0;
        return tb - ta;
      });
      saveCachedTransactions(merged);
      return { data: merged, error: null };
    } catch (e) {
      return { data: cached, error: null };
    }
  },

  getCachedItems,
  saveCachedItems,
  getCachedTransactions,
  saveCachedTransactions
};

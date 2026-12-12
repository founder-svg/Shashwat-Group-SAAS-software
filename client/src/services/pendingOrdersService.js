import { driveService } from './driveService';
import { supabase, isConfigured } from '../config/supabaseClient';
import { DEMO_SIZE_PCS_CFT_SECTIONS, DEMO_TALLY_DATE } from '../data/tallyDemoData';
import { getActiveUserActor, workActivityService } from './workActivityService';
import { readCachedList, trackDeletedSyncId, getDeletedSyncIds } from '../utils/cacheHelpers';
import { getActiveFirmId } from '../utils/firmScope';

const LOCAL_CHALLANS_KEY = 'shashwat_pending_challans_cache';
const LOCAL_VENDOR_ORDERS_KEY = 'shashwat_pending_vendor_orders_cache';
const LOCAL_AVG_ENTRIES_KEY = 'shashwat_pending_avg_entries_cache';
const DELETED_PENDING_IDS_KEY = 'shashwat_deleted_pending_ids';

function pushPendingSyncCloud(recordType, record) {
  if (!isConfigured || !supabase || !record?.id) return Promise.resolve({ error: null });
  const row = {
    id: String(record.id),
    record_type: recordType,
    firm_id: record.firm_id || getActiveFirmId(),
    payload: record,
    created_by_email: record.created_by_email || null,
    updated_at: new Date().toISOString()
  };
  // One retry: a single transient failure previously stranded the record
  // on this device only (syncFromCloud now also backfills local records).
  const attempt = () => supabase.from('pending_orders_sync').upsert([row], { onConflict: 'id' });
  return attempt()
    .then(({ error }) => {
      if (!error) return { error: null };
      return new Promise((resolve) => setTimeout(resolve, 600)).then(() => attempt());
    })
    .then((res) => ({ error: res?.error || null }))
    .catch((e) => ({ error: e }));
}

// Verified delete: awaited by callers, error-checked (Supabase returns
// `{ error }` instead of throwing) and retried once. Fire-and-forget
// deletes were lost whenever the user navigated/closed the tab quickly.
async function deletePendingSyncCloud(id) {
  if (!isConfigured || !supabase || !id) return { error: null };
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const { error } = await supabase.from('pending_orders_sync').delete().eq('id', String(id));
      if (!error) return { error: null };
      lastError = error;
    } catch (e) {
      lastError = e;
    }
    if (attempt === 0) await new Promise((r) => setTimeout(r, 600));
  }
  return { error: lastError };
}

export function getTodayYMD(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() - offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getInitialDemoChallans() {
  // Factory-reset delivery: no demo records are seeded.
  return [];
}

export function getInitialDemoVendorOrders() {
  // Factory-reset delivery: no demo records are seeded.
  return [];
}

export function getInitialDemoAvgEntries() {
  // Factory-reset delivery: no demo records are seeded.
  return [];
}

export const pendingOrdersService = {
  async syncFromCloud() {
    if (!isConfigured || !supabase) {
      return {
        challans: this.getChallans(),
        vendorOrders: this.getVendorOrders(),
        avgEntries: this.getAvgEntries()
      };
    }
    try {
      const { data, error } = await supabase
        .from('pending_orders_sync')
        .select('*')
        .order('updated_at', { ascending: false });

      if (!error && Array.isArray(data) && data.length > 0) {
        const deletedIds = getDeletedSyncIds(DELETED_PENDING_IDS_KEY);
        const mergeById = (localList, cloudRows, type) => {
          const map = new Map();
          localList.forEach(item => {
            if (!deletedIds.has(String(item.id))) map.set(String(item.id), item);
          });
          const tsOf = (v) => {
            const t = Date.parse(String(v || '').replace(' ', 'T'));
            return Number.isNaN(t) ? 0 : t;
          };
          cloudRows
            .filter(r => r.record_type === type && r.payload && !deletedIds.has(String(r.id)))
            .forEach(r => {
              const localItem = map.get(String(r.id));
              if (localItem) {
                // Race guard: cloud pushes are fire-and-forget, so a refetch
                // can momentarily return the pre-edit cloud copy. Keep the
                // newer side (local updated_at vs cloud row updated_at).
                const localTs = tsOf(localItem.updated_at || localItem.created_at);
                const cloudTs = tsOf(r.updated_at || r.payload?.updated_at || r.payload?.created_at);
                if (localTs > cloudTs) return;
              }
              map.set(String(r.id), r.payload);
            });
          return Array.from(map.values());
        };

        const mergedChallans = mergeById(this.getChallans(), data, 'challan');
        const mergedOrders = mergeById(this.getVendorOrders(), data, 'vendor_order');
        const mergedAvg = mergeById(this.getAvgEntries(), data, 'avg_entry');

        this.saveChallans(mergedChallans);
        this.saveVendorOrders(mergedOrders);
        this.saveAvgEntries(mergedAvg);

        // Self-healing backfill: records that only exist on this device
        // (first cloud push failed) are re-pushed so all devices converge.
        const cloudIds = new Set(data.map((r) => String(r.id)));
        const backfill = (list, type) => list.forEach((rec) => {
          if (rec?.id && !cloudIds.has(String(rec.id))) pushPendingSyncCloud(type, rec);
        });
        backfill(mergedChallans, 'challan');
        backfill(mergedOrders, 'vendor_order');
        backfill(mergedAvg, 'avg_entry');

        return { challans: mergedChallans, vendorOrders: mergedOrders, avgEntries: mergedAvg };
      }
    } catch (e) {
      console.warn('Supabase pending orders sync notice:', e);
    }
    return {
      challans: this.getChallans(),
      vendorOrders: this.getVendorOrders(),
      avgEntries: this.getAvgEntries()
    };
  },

  // --------------------------------------------------------------------------
  // STOCK IN / OUT
  // --------------------------------------------------------------------------
  getChallans() {
    return readCachedList({
      key: LOCAL_CHALLANS_KEY,
      seedFn: getInitialDemoChallans
    });
  },

  saveChallans(list) {
    if (typeof window !== 'undefined') {
      localStorage.setItem(LOCAL_CHALLANS_KEY, JSON.stringify(list));
    }
  },

  addChallan(challan) {
    const actor = getActiveUserActor();
    const list = this.getChallans();
    const targetDrive = driveService.getActiveTargetDriveForSave(challan.drive_id) || 'drive_a';
    const newRecord = {
      ...challan,
      id: challan.id || `ch-${Date.now()}`,
      challan_number: challan.challan_number || `CH-${Date.now().toString().slice(-6)}`,
      challan_date: challan.challan_date || getTodayYMD(0),
      drive_id: targetDrive,
      created_by_email: actor.user_email,
      created_by_name: actor.user_name,
      created_by_role: actor.user_role,
      created_at: new Date().toISOString().replace('T', ' ').slice(0, 16)
    };
    list.unshift(newRecord);
    this.saveChallans(list);
    pushPendingSyncCloud('challan', newRecord);

    // 1. Sync file record into Drive Storage
    driveService.addFileRecord({
      fileName: `Challan_${newRecord.challan_number}.pdf`,
      folderCategory: 'Challans & Stock Movements',
      fileSizeKB: 24.5,
      driveId: targetDrive,
      webViewLink: 'https://drive.google.com'
    });

    // 2. Reflect in History Vault Transactions Cache
    this.syncChallanToHistory(newRecord);

    // 3. Log Worker Activity
    workActivityService.logActivity({
      module: 'Pending Orders',
      action: newRecord.movement_type === 'STOCK_OUTPUT' ? 'CREATED_OUTWARD_CHALLAN' : 'CREATED_INWARD_CHALLAN',
      itemTitle: `${newRecord.challan_number} (${newRecord.party_name || newRecord.item_name})`,
      details: `${newRecord.cft || 0} CFT / ${newRecord.pieces || newRecord.peace || 0} pcs`,
      firmId: newRecord.firm_id
    });

    return newRecord;
  },

  updateChallan(id, updates) {
    const list = this.getChallans();
    const idx = list.findIndex(c => c.id === id);
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...updates, updated_at: new Date().toISOString().replace('T', ' ').slice(0, 16) };
      this.saveChallans(list);
      pushPendingSyncCloud('challan', list[idx]);
      workActivityService.logActivity({
        module: 'Pending Orders',
        action: 'UPDATED_CHALLAN',
        itemTitle: list[idx].challan_number || id,
        firmId: list[idx].firm_id
      });
      return list[idx];
    }
    return null;
  },

  async deleteChallan(id) {
    let list = this.getChallans();
    const existing = list.find(c => c.id === id);
    list = list.filter(c => c.id !== id);
    this.saveChallans(list);
    trackDeletedSyncId(DELETED_PENDING_IDS_KEY, id);
    const res = await deletePendingSyncCloud(id);
    if (existing) {
      workActivityService.logActivity({
        module: 'Pending Orders',
        action: 'DELETED_CHALLAN',
        itemTitle: existing.challan_number || id,
        firmId: existing.firm_id
      });
    }
    if (res.error) {
      return { success: false, error: { message: res.error.message || 'Server delete failed. Please check connection and try again.' } };
    }
    return { success: true };
  },

  syncChallanToHistory(challan) {
    try {
      const LOCAL_TRANS_KEY = 'shashwat_transactions_cache';
      const cached = localStorage.getItem(LOCAL_TRANS_KEY);
      let transactions = cached ? JSON.parse(cached) : [];
      const historyItem = {
        id: `trans-ch-${challan.id || Date.now()}`,
        firm_id: challan.firm_id || getActiveFirmId(),
        transaction_type: challan.movement_type === 'STOCK_OUTPUT' ? 'STOCK_OUT' : 'STOCK_IN',
        item_name: challan.item_name || 'Timber Material',
        sku: challan.sku || 'CH-ITEM',
        quantity: challan.peace || challan.pieces || 1,
        unit: challan.unit || 'Peace',
        reference_number: challan.challan_number,
        party_name: challan.party_name || 'Challan Party',
        vehicle_no: challan.vehicle_no || 'GJ-12-AZ-4821',
        drive_id: challan.drive_id || 'drive_a',
        notes: `[Pending Orders - Stock In/Out] Length: ${challan.length || '-'}ft, Width: ${challan.width || '-'}in, Thick: ${challan.thickness || '-'}in, CFT: ${challan.cft || '-'}`,
        transaction_date: challan.challan_date || getTodayYMD(0),
        created_at: challan.created_at || new Date().toISOString()
      };
      transactions.unshift(historyItem);
      localStorage.setItem(LOCAL_TRANS_KEY, JSON.stringify(transactions));
    } catch (e) {
      console.warn('Could not sync challan to history cache:', e);
    }
  },

  // --------------------------------------------------------------------------
  // PART 2: VENDOR PENDING ORDERS
  // --------------------------------------------------------------------------
  getVendorOrders() {
    return readCachedList({
      key: LOCAL_VENDOR_ORDERS_KEY,
      seedFn: getInitialDemoVendorOrders
    });
  },

  saveVendorOrders(list) {
    if (typeof window !== 'undefined') {
      localStorage.setItem(LOCAL_VENDOR_ORDERS_KEY, JSON.stringify(list));
    }
  },

  addVendorOrder(order) {
    const actor = getActiveUserActor();
    const list = this.getVendorOrders();
    const targetDrive = driveService.getActiveTargetDriveForSave(order.drive_id) || 'drive_a';
    const newRecord = {
      ...order,
      id: order.id || `vo-${Date.now()}`,
      po_number: order.po_number || `PO-${Date.now().toString().slice(-6)}`,
      order_date: order.order_date || getTodayYMD(0),
      drive_id: targetDrive,
      status: order.status || 'PENDING',
      created_by_email: actor.user_email,
      created_by_name: actor.user_name,
      created_by_role: actor.user_role,
      created_at: new Date().toISOString().replace('T', ' ').slice(0, 16)
    };
    list.unshift(newRecord);
    this.saveVendorOrders(list);
    pushPendingSyncCloud('vendor_order', newRecord);

    // 1. Sync file record into Drive Storage
    driveService.addFileRecord({
      fileName: `Vendor_Order_${newRecord.po_number}.pdf`,
      folderCategory: 'Vendor Procurement Orders',
      fileSizeKB: 26.0,
      driveId: targetDrive,
      webViewLink: 'https://drive.google.com'
    });

    // 2. Reflect in History Vault Transactions Cache
    this.syncVendorOrderToHistory(newRecord);

    // 3. Log Worker Activity
    workActivityService.logActivity({
      module: 'Pending Orders',
      action: 'CREATED_VENDOR_ORDER',
      itemTitle: `${newRecord.po_number} (${newRecord.vendor_name || newRecord.item_name})`,
      details: `Amount ₹${Number(newRecord.total_amount || 0).toLocaleString('en-IN')}`,
      firmId: newRecord.firm_id
    });

    return newRecord;
  },

  updateVendorOrder(id, updates) {
    const list = this.getVendorOrders();
    const idx = list.findIndex(o => o.id === id);
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...updates, updated_at: new Date().toISOString().replace('T', ' ').slice(0, 16) };
      this.saveVendorOrders(list);
      pushPendingSyncCloud('vendor_order', list[idx]);
      workActivityService.logActivity({
        module: 'Pending Orders',
        action: 'UPDATED_VENDOR_ORDER',
        itemTitle: list[idx].po_number || id,
        firmId: list[idx].firm_id
      });
      return list[idx];
    }
    return null;
  },

  async deleteVendorOrder(id) {
    let list = this.getVendorOrders();
    const existing = list.find(o => o.id === id);
    list = list.filter(o => o.id !== id);
    this.saveVendorOrders(list);
    trackDeletedSyncId(DELETED_PENDING_IDS_KEY, id);
    const res = await deletePendingSyncCloud(id);
    if (existing) {
      workActivityService.logActivity({
        module: 'Pending Orders',
        action: 'DELETED_VENDOR_ORDER',
        itemTitle: existing.po_number || id,
        firmId: existing.firm_id
      });
    }
    if (res.error) {
      return { success: false, error: { message: res.error.message || 'Server delete failed. Please check connection and try again.' } };
    }
    return { success: true };
  },

  syncVendorOrderToHistory(order) {
    try {
      const LOCAL_TRANS_KEY = 'shashwat_transactions_cache';
      const cached = localStorage.getItem(LOCAL_TRANS_KEY);
      let transactions = cached ? JSON.parse(cached) : [];
      const historyItem = {
        id: `trans-vo-${order.id || Date.now()}`,
        firm_id: order.firm_id || getActiveFirmId(),
        transaction_type: 'ORDER_PO_LOG',
        item_name: order.item_name || 'Vendor Procurement Order',
        sku: order.sku || 'PO-ITEM',
        quantity: order.peace || order.pieces || 1,
        unit: order.unit || 'Peace',
        reference_number: order.po_number,
        party_name: `[VENDOR] ${order.vendor_name || 'Vendor Supplier'}`,
        vehicle_no: 'Pending Transit',
        drive_id: order.drive_id || 'drive_a',
        notes: `[Pending Orders - Vendor PO] Expected: ${order.expected_delivery_date || '-'}, Amount: ₹${Number(order.total_amount || 0).toLocaleString('en-IN')}, Balance Due: ₹${Number(order.balance_due || 0).toLocaleString('en-IN')}`,
        transaction_date: order.order_date || getTodayYMD(0),
        created_at: order.created_at || new Date().toISOString()
      };
      transactions.unshift(historyItem);
      localStorage.setItem(LOCAL_TRANS_KEY, JSON.stringify(transactions));
    } catch (e) {
      console.warn('Could not sync vendor order to history cache:', e);
    }
  },

  // --------------------------------------------------------------------------
  // AVG (AVERAGE) MODULE: Formula AVG = weighted / cft
  // --------------------------------------------------------------------------
  calculateAvg(weighted, cft) {
    const w = parseFloat(weighted) || 0;
    const c = parseFloat(cft) || 0;
    if (c === 0) return 0;
    return Number((w / c).toFixed(2));
  },

  getAvgEntries() {
    return readCachedList({
      key: LOCAL_AVG_ENTRIES_KEY,
      seedFn: getInitialDemoAvgEntries
    });
  },

  saveAvgEntries(list) {
    if (typeof window !== 'undefined') {
      localStorage.setItem(LOCAL_AVG_ENTRIES_KEY, JSON.stringify(list));
    }
  },

  addAvgEntry(entry) {
    const actor = getActiveUserActor();
    const list = this.getAvgEntries();
    const targetDrive = driveService.getActiveTargetDriveForSave(entry.drive_id) || 'drive_a';
    const computedAvg = this.calculateAvg(entry.weighted_value, entry.cft);
    const newRecord = {
      ...entry,
      id: entry.id || `avg-${Date.now()}`,
      batch_ref: entry.batch_ref || `AVG-${Date.now().toString().slice(-4)}`,
      date: entry.date || getTodayYMD(0),
      weighted_value: Number(entry.weighted_value) || 0,
      cft: Number(entry.cft) || 0,
      avg: computedAvg,
      formula: 'AVG = weighted / cft',
      unit: entry.unit || 'CFT',
      drive_id: targetDrive,
      created_by_email: actor.user_email,
      created_by_name: actor.user_name,
      created_by_role: actor.user_role,
      created_at: new Date().toISOString().replace('T', ' ').slice(0, 16)
    };
    list.unshift(newRecord);
    this.saveAvgEntries(list);
    pushPendingSyncCloud('avg_entry', newRecord);

    // Sync file record into Drive Storage
    driveService.addFileRecord({
      fileName: `Average_Analysis_${newRecord.batch_ref}.pdf`,
      folderCategory: 'Average (AVG) Analyses',
      fileSizeKB: 18.5,
      driveId: targetDrive,
      webViewLink: 'https://drive.google.com'
    });

    // Reflect in History Vault
    this.syncAvgToHistory(newRecord);

    // Log Worker Activity
    workActivityService.logActivity({
      module: 'Pending Orders',
      action: 'ADDED_AVG_ANALYSIS',
      itemTitle: `${newRecord.batch_ref} (AVG: ${newRecord.avg})`,
      firmId: newRecord.firm_id
    });

    return newRecord;
  },

  updateAvgEntry(id, updates) {
    const list = this.getAvgEntries();
    const idx = list.findIndex(a => a.id === id);
    if (idx === -1) return null;
    const computedAvg = this.calculateAvg(updates.weighted_value, updates.cft);
    const updated = {
      ...list[idx],
      ...updates,
      weighted_value: Number(updates.weighted_value) || 0,
      cft: Number(updates.cft) || 0,
      avg: computedAvg,
      formula: 'AVG = weighted / cft',
      unit: updates.unit || list[idx].unit || '₹ / CFT',
      updated_at: new Date().toISOString().replace('T', ' ').slice(0, 16)
    };
    list[idx] = updated;
    this.saveAvgEntries(list);
    pushPendingSyncCloud('avg_entry', updated);
    workActivityService.logActivity({
      module: 'Pending Orders',
      action: 'UPDATED_AVG_ANALYSIS',
      itemTitle: `${updated.batch_ref} (AVG: ${updated.avg})`,
      firmId: updated.firm_id
    });
    return updated;
  },

  async deleteAvgEntry(id) {
    let list = this.getAvgEntries();
    const existing = list.find(a => a.id === id);
    list = list.filter(a => a.id !== id);
    this.saveAvgEntries(list);
    trackDeletedSyncId(DELETED_PENDING_IDS_KEY, id);
    const res = await deletePendingSyncCloud(id);
    if (existing) {
      workActivityService.logActivity({
        module: 'Pending Orders',
        action: 'DELETED_AVG_ANALYSIS',
        itemTitle: existing.batch_ref || id,
        firmId: existing.firm_id
      });
    }
    if (res.error) {
      return { success: false, error: { message: res.error.message || 'Server delete failed. Please check connection and try again.' } };
    }
    return { success: true };
  },

  syncAvgToHistory(entry) {
    try {
      const LOCAL_TRANS_KEY = 'shashwat_transactions_cache';
      const cached = localStorage.getItem(LOCAL_TRANS_KEY);
      let transactions = cached ? JSON.parse(cached) : [];
      const historyItem = {
        id: `trans-avg-${entry.id || Date.now()}`,
        firm_id: entry.firm_id || getActiveFirmId(),
        transaction_type: 'AVG_ANALYSIS_LOG',
        item_name: `AVG Analysis: ${entry.batch_ref || entry.item_name} (AVG: ${entry.avg} ${entry.unit || ''})`,
        sku: 'AVG-METRIC',
        quantity: Math.round(Number(entry.cft) || 1),
        unit: 'CFT',
        reference_number: entry.batch_ref,
        party_name: `[AVERAGE] Formula: AVG = weighted / cft`,
        vehicle_no: 'Analysis Metric',
        drive_id: entry.drive_id || 'drive_a',
        notes: `[AVG Analysis] Weighted: ${Number(entry.weighted_value).toLocaleString('en-IN')} / CFT: ${entry.cft} = AVG: ${entry.avg} ${entry.unit || ''}`,
        transaction_date: entry.date || getTodayYMD(0),
        created_at: entry.created_at || new Date().toISOString()
      };
      transactions.unshift(historyItem);
      localStorage.setItem(LOCAL_TRANS_KEY, JSON.stringify(transactions));
    } catch (e) {
      console.warn('Could not sync avg entry to history cache:', e);
    }
  }
};

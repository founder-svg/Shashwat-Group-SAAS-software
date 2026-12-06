import { driveService } from './driveService';
import { supabase, isConfigured } from '../config/supabaseClient';
import { DEMO_SIZE_PCS_CFT_SECTIONS, DEMO_TALLY_DATE } from '../data/tallyDemoData';
import { getActiveUserActor, workActivityService } from './workActivityService';
import { readCachedList, trackDeletedSyncId, getDeletedSyncIds } from '../utils/cacheHelpers';

const LOCAL_CHALLANS_KEY = 'shashwat_pending_challans_cache';
const LOCAL_VENDOR_ORDERS_KEY = 'shashwat_pending_vendor_orders_cache';
const LOCAL_AVG_ENTRIES_KEY = 'shashwat_pending_avg_entries_cache';
const DELETED_PENDING_IDS_KEY = 'shashwat_deleted_pending_ids';

function pushPendingSyncCloud(recordType, record) {
  if (!isConfigured || !supabase || !record?.id) return;
  supabase
    .from('pending_orders_sync')
    .upsert([{
      id: String(record.id),
      record_type: recordType,
      firm_id: record.firm_id || 'shashwat_woods',
      payload: record,
      created_by_email: record.created_by_email || null,
      updated_at: new Date().toISOString()
    }], { onConflict: 'id' })
    .then(() => {})
    .catch(() => {});
}

function deletePendingSyncCloud(id) {
  if (!isConfigured || !supabase || !id) return;
  supabase
    .from('pending_orders_sync')
    .delete()
    .eq('id', String(id))
    .then(() => {})
    .catch(() => {});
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
  return [
    {
      id: 'ch-01',
      challan_number: 'CH-2026-IN-101',
      challan_date: '2026-11-21',
      movement_type: 'STOCK_INPUT', // Inward Challan
      firm_id: 'shashwat_woods',
      party_name: 'Gujarat State Forest Development Corp (GSFDC Depot)',
      party_phone: '+91 98251 44102',
      party_address: 'Timber Depot, Gandhidham Yard A, Gujarat',
      vehicle_no: 'GJ-12-AZ-4821',
      driver_name: 'Ramesh Bhai Rabari',
      driver_phone: '+91 98251 44102',
      item_name: 'Teak Sawn Timber Planks (Grade A Lot)',
      sku: 'SW-TK-001',
      category: 'Teak Wood',
      length: '8',
      width: '3.875',
      thickness: '2.75',
      peace: 24390,
      pieces: 24390,
      sqft: 195120,
      cft: '8850.46',
      unit: 'Peace',
      specifics: 'Kiln Dried 12% Moisture, Termite Resistant, Architectural Grade',
      description: 'Full multi-size sawn timber consignment as per tally sheet reference 21/11/2026.',
      drive_id: 'drive_a',
      tally_date: '21/11/2026',
      tally_sections: DEMO_SIZE_PCS_CFT_SECTIONS,
      status: 'VERIFIED',
      created_at: '2026-11-21 11:30'
    },
    {
      id: 'ch-02',
      challan_number: 'CH-2026-OUT-204',
      challan_date: getTodayYMD(1),
      movement_type: 'STOCK_OUTPUT', // Outward Challan
      firm_id: 'shashwat_woods',
      party_name: 'Kutch Modern Furniture Manufacturers & Joiners',
      party_phone: '+91 99982 77154',
      party_address: 'GIDC Industrial Estate, Gandhidham, Gujarat',
      vehicle_no: 'GJ-18-BW-7236',
      driver_name: 'Vikram Singh Jadeja',
      driver_phone: '+91 99982 77154',
      item_name: 'Imported Pine Wood Sawn Planks',
      sku: 'SW-PN-002',
      category: 'Pine Wood',
      length: '10',
      width: '12',
      thickness: '1',
      peace: 450,
      pieces: 450,
      sqft: 4500,
      cft: '374.85',
      unit: 'Peace',
      specifics: 'Lightweight Seasoned European Pine, Sawn Finish',
      description: 'Factory dispatch delivery for furniture framing.',
      drive_id: 'drive_b',
      status: 'DISPATCHED',
      created_at: getTodayYMD(1) + ' 14:15'
    },
    {
      id: 'ch-03',
      challan_number: 'CH-2026-IN-103',
      challan_date: getTodayYMD(3),
      movement_type: 'STOCK_INPUT',
      firm_id: 'shashwat_ashapura_woods',
      party_name: 'National Plywood Mills Private Limited',
      party_phone: '+91 94281 33201',
      party_address: 'Survey No. 45, NH-8A, Morbi Highway, Gujarat',
      vehicle_no: 'GJ-18-AZ-6540',
      driver_name: 'Dilip Singh Rathore',
      driver_phone: '+91 98790 55412',
      item_name: 'BWP 710 Marine Grade Plywood (18mm)',
      sku: 'SAW-PLY-18M',
      category: 'Marine Plywood (BWP - 710)',
      length: '8',
      width: '4',
      thickness: '18mm',
      peace: 600,
      pieces: 600,
      sqft: 19200,
      cft: '1600.00',
      unit: 'Sheet',
      specifics: '100% Calibrated Gurjan Core, IS:710 Marine Certified',
      description: 'Direct mill receipt of heavy 18mm marine plywood boards.',
      drive_id: 'drive_c',
      status: 'VERIFIED',
      created_at: getTodayYMD(3) + ' 09:40'
    }
  ];
}

export function getInitialDemoVendorOrders() {
  return [
    {
      id: 'vo-01',
      po_number: 'PO-VND-2026-088',
      order_date: getTodayYMD(4),
      expected_delivery_date: getTodayYMD(-5), // Due in 5 days
      firm_id: 'shashwat_woods',
      vendor_name: 'Malaysian Hardwood & Timber Importers Corp',
      contact_person: 'Mr. Arvind Bhai Shah',
      vendor_phone: '+91 98242 88190',
      vendor_address: 'Port Trust Area, Kandla SEZ, Gandhidham, Kutch-370201',
      vendor_gstin: '24AAACM1290K1Z5',
      item_name: 'Malaysian Sal Wood Heavy Beams',
      sku: 'SW-SL-003',
      category: 'Hardwood',
      length: '12',
      width: '5',
      thickness: '3',
      peace: 850,
      pieces: 850,
      sqft: 4250,
      cft: '1062.50',
      unit: 'Peace',
      rate: 1250,
      total_amount: 1062500,
      advance_paid: 300000,
      balance_due: 762500,
      priority: 'HIGH',
      status: 'PENDING',
      specifics: 'Grade A Termite Proof Construction Hardwood',
      notes: 'Customs port clearance pending; expected arrival at Gandhidham yard next week.',
      drive_id: 'drive_a',
      created_at: getTodayYMD(4) + ' 10:00'
    },
    {
      id: 'vo-02',
      po_number: 'PO-VND-2026-092',
      order_date: getTodayYMD(2),
      expected_delivery_date: getTodayYMD(-2), // Due in 2 days
      firm_id: 'shashwat_ashapura_woods',
      vendor_name: 'Heritage Veneers & Exotic Woods Import House',
      contact_person: 'Sanjay Rawal',
      vendor_phone: '+91 97123 99201',
      vendor_address: 'Reay Road Timber Market, Mumbai, Maharashtra-400010',
      vendor_gstin: '27AAACH8901L1Z8',
      item_name: 'Natural Burma Teak Architectural Decorative Veneer',
      sku: 'SAW-VEN-04TK',
      category: 'Decorative Veneer',
      length: '8',
      width: '4',
      thickness: '4mm',
      peace: 400,
      pieces: 400,
      sqft: 12800,
      cft: '142.20',
      unit: 'Sheet',
      rate: 165,
      total_amount: 2112000,
      advance_paid: 1000000,
      balance_due: 1112000,
      priority: 'URGENT',
      status: 'PARTIALLY_RECEIVED',
      specifics: 'Quarter Sawn Crown Grain Natural Teak Flitch',
      notes: '150 sheets received yesterday; remaining 250 sheets in transit from Mumbai.',
      drive_id: 'drive_b',
      created_at: getTodayYMD(2) + ' 15:30'
    },
    {
      id: 'vo-03',
      po_number: 'PO-VND-2026-095',
      order_date: getTodayYMD(0),
      expected_delivery_date: getTodayYMD(-10),
      firm_id: 'shashwat_woods',
      vendor_name: 'Central African Forest Log Exporting Consortium',
      contact_person: 'K. S. Rathore',
      vendor_phone: '+91 98790 66123',
      vendor_address: 'Deendayal Port Trust Berth 7, Kandla, Gujarat',
      vendor_gstin: '24BBACF4412M1Z2',
      item_name: 'Red Meranti Heavy Joinery Planks',
      sku: 'SW-MR-004',
      category: 'Hardwood',
      length: '10',
      width: '4',
      thickness: '2',
      peace: 600,
      pieces: 600,
      sqft: 2000,
      cft: '333.33',
      unit: 'Peace',
      rate: 920,
      total_amount: 552000,
      advance_paid: 150000,
      balance_due: 402000,
      priority: 'NORMAL',
      status: 'PENDING',
      specifics: 'Straight Grain Uniform Density Sawn Rafters',
      notes: 'Order placed for monsoon construction stock.',
      drive_id: 'drive_d',
      created_at: getTodayYMD(0) + ' 12:00'
    }
  ];
}

export function getInitialDemoAvgEntries() {
  return [
    {
      id: 'avg-01',
      firm_id: 'shashwat_woods',
      date: '2026-11-21',
      batch_ref: 'BATCH-TK-2026-01',
      item_name: 'Teak Sawn Timber Planks (Grade A Lot)',
      weighted_value: 4425230,
      cft: 8850.46,
      avg: 500.00,
      formula: 'AVG = weighted / cft',
      unit: '₹ / CFT',
      notes: 'Adobe Tally Sheet Consignment 21/11/2026 - Weighted Average Rate',
      drive_id: 'drive_a',
      created_at: '2026-11-21 12:00'
    },
    {
      id: 'avg-02',
      firm_id: 'shashwat_woods',
      date: getTodayYMD(1),
      batch_ref: 'BATCH-PN-2026-08',
      item_name: 'Imported Pine Wood Sawn Planks',
      weighted_value: 224910,
      cft: 374.85,
      avg: 600.00,
      formula: 'AVG = weighted / cft',
      unit: '₹ / CFT',
      notes: 'European Pine Furniture Framing Consignment Average',
      drive_id: 'drive_b',
      created_at: getTodayYMD(1) + ' 15:30'
    },
    {
      id: 'avg-03',
      firm_id: 'shashwat_woods',
      date: getTodayYMD(2),
      batch_ref: 'BATCH-SAL-2026-12',
      item_name: 'Malaysian Sal Wood Beams',
      weighted_value: 700000,
      cft: 700.00,
      avg: 1000.00,
      formula: 'AVG = weighted / cft',
      unit: '₹ / CFT',
      notes: 'Heavy Structural Sal Wood Average Valuation',
      drive_id: 'drive_c',
      created_at: getTodayYMD(2) + ' 10:15'
    }
  ];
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
          cloudRows
            .filter(r => r.record_type === type && r.payload && !deletedIds.has(String(r.id)))
            .forEach(r => map.set(String(r.id), r.payload));
          return Array.from(map.values());
        };

        const mergedChallans = mergeById(this.getChallans(), data, 'challan');
        const mergedOrders = mergeById(this.getVendorOrders(), data, 'vendor_order');
        const mergedAvg = mergeById(this.getAvgEntries(), data, 'avg_entry');

        this.saveChallans(mergedChallans);
        this.saveVendorOrders(mergedOrders);
        this.saveAvgEntries(mergedAvg);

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
      list[idx] = { ...list[idx], ...updates };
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

  deleteChallan(id) {
    let list = this.getChallans();
    const existing = list.find(c => c.id === id);
    list = list.filter(c => c.id !== id);
    this.saveChallans(list);
    trackDeletedSyncId(DELETED_PENDING_IDS_KEY, id);
    deletePendingSyncCloud(id);
    if (existing) {
      workActivityService.logActivity({
        module: 'Pending Orders',
        action: 'DELETED_CHALLAN',
        itemTitle: existing.challan_number || id,
        firmId: existing.firm_id
      });
    }
    return true;
  },

  syncChallanToHistory(challan) {
    try {
      const LOCAL_TRANS_KEY = 'shashwat_transactions_cache';
      const cached = localStorage.getItem(LOCAL_TRANS_KEY);
      let transactions = cached ? JSON.parse(cached) : [];
      const historyItem = {
        id: `trans-ch-${challan.id || Date.now()}`,
        firm_id: challan.firm_id || 'shashwat_woods',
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
      list[idx] = { ...list[idx], ...updates };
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

  deleteVendorOrder(id) {
    let list = this.getVendorOrders();
    const existing = list.find(o => o.id === id);
    list = list.filter(o => o.id !== id);
    this.saveVendorOrders(list);
    trackDeletedSyncId(DELETED_PENDING_IDS_KEY, id);
    deletePendingSyncCloud(id);
    if (existing) {
      workActivityService.logActivity({
        module: 'Pending Orders',
        action: 'DELETED_VENDOR_ORDER',
        itemTitle: existing.po_number || id,
        firmId: existing.firm_id
      });
    }
    return true;
  },

  syncVendorOrderToHistory(order) {
    try {
      const LOCAL_TRANS_KEY = 'shashwat_transactions_cache';
      const cached = localStorage.getItem(LOCAL_TRANS_KEY);
      let transactions = cached ? JSON.parse(cached) : [];
      const historyItem = {
        id: `trans-vo-${order.id || Date.now()}`,
        firm_id: order.firm_id || 'shashwat_woods',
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
      unit: entry.unit || '₹ / CFT',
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

  deleteAvgEntry(id) {
    let list = this.getAvgEntries();
    const existing = list.find(a => a.id === id);
    list = list.filter(a => a.id !== id);
    this.saveAvgEntries(list);
    trackDeletedSyncId(DELETED_PENDING_IDS_KEY, id);
    deletePendingSyncCloud(id);
    if (existing) {
      workActivityService.logActivity({
        module: 'Pending Orders',
        action: 'DELETED_AVG_ANALYSIS',
        itemTitle: existing.batch_ref || id,
        firmId: existing.firm_id
      });
    }
    return true;
  },

  syncAvgToHistory(entry) {
    try {
      const LOCAL_TRANS_KEY = 'shashwat_transactions_cache';
      const cached = localStorage.getItem(LOCAL_TRANS_KEY);
      let transactions = cached ? JSON.parse(cached) : [];
      const historyItem = {
        id: `trans-avg-${entry.id || Date.now()}`,
        firm_id: entry.firm_id || 'shashwat_woods',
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

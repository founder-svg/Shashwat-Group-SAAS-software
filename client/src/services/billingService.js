import { supabase, isConfigured } from '../config/supabaseClient';
import { inventoryService } from './inventoryService';
import { vehicleService } from './vehicleService';
import { getDemoInvoices } from '../data/demoData';
import { getActiveUserActor } from './workActivityService';
import { readCachedList, isUuid, trackDeletedSyncId, getDeletedSyncIds, cloudDeleteWithRetry, cloudUpdateWithRetry } from '../utils/cacheHelpers';
import { getActiveFirmId } from '../utils/firmScope';

const LOCAL_INVOICE_KEY = 'shashwat_invoices_cache';
const DELETED_INVOICE_KEY = 'shashwat_deleted_invoice_ids';

function getCachedInvoices() {
  return readCachedList({
    key: LOCAL_INVOICE_KEY,
    seedFn: getDemoInvoices,
    legacyFilter: (i) =>
      i &&
      i.customer_name !== 'Patel Enterprises' &&
      i.customer_name !== 'Patel Timber Mart' &&
      i.invoice_number !== 'INV-2026-001' &&
      !['inv-1', 'inv-demo', '10000000-0000-0000-0000-000000000001'].includes(i.id)
  });
}

function saveCachedInvoices(invoices) {
  try {
    localStorage.setItem(LOCAL_INVOICE_KEY, JSON.stringify(invoices));
  } catch (e) {}
}

function buildCloudInvoicePayload(inv) {
  const itemsTag = Array.isArray(inv.items) && inv.items.length > 0 && !(inv.notes || '').includes('<!--ITEMS:')
    ? `<!--ITEMS:${JSON.stringify(inv.items.map((it) => ({
        itemName: it.itemName || it.item_name,
        itemDescription: it.itemDescription || it.item_description || it.specific || '',
        vehicleNo: it.vehicleNo || it.vehicle_no || inv.vehicle_no || '',
        length: Number(it.length) || 0,
        width: Number(it.width) || 0,
        thickness: Number(it.thickness) || 0,
        unitPrice: Number(it.unitPrice ?? it.unit_price) || 0,
        totalPrice: Number(it.totalPrice ?? it.total_price) || 0,
        pieces: Number(it.pieces ?? it.quantity) || 1,
        totalCft: Number(it.totalCft || it.total_cft) || 0
      })))}-->`
    : '';
  const firmId = inv.firm_id || getActiveFirmId();
  const firmTag = `<!--FIRM:${firmId}-->`;
  const cleanNotes = String(inv.notes || '').replace(/<!--FIRM:[^>]+-->/g, '').trim();
  return {
    invoice_number: inv.invoice_number,
    customer_name: inv.customer_name,
    customer_email: inv.customer_email || null,
    customer_phone: inv.customer_phone || inv.whatsapp_no || null,
    customer_address: inv.customer_address || null,
    vehicle_no: inv.vehicle_no || null,
    transport: inv.transport || null,
    whatsapp_no: inv.whatsapp_no || inv.customer_phone || null,
    invoice_date: inv.invoice_date && String(inv.invoice_date).trim() ? String(inv.invoice_date).trim() : new Date().toISOString().split('T')[0],
    due_date: inv.due_date && String(inv.due_date).trim() ? String(inv.due_date).trim() : null,
    subtotal: Number(inv.subtotal) || 0,
    tax_rate: Number(inv.tax_rate) || 0,
    tax_amount: Number(inv.tax_amount) || 0,
    discount_amount: Number(inv.discount_amount) || 0,
    total_amount: Number(inv.total_amount) || 0,
    amount_paid: Number(inv.amount_paid) || 0,
    balance_due: Number(inv.balance_due) || 0,
    status: inv.status || 'ISSUED',
    payment_method: inv.payment_method || 'Bank Transfer',
    notes: `${cleanNotes}${itemsTag ? (cleanNotes ? '\n' : '') + itemsTag : ''}${firmTag}`
  };
}

// Push device-local invoices to Supabase (self-healing, idempotent by
// invoice_number adoption on unique conflicts). Retried on every load.
async function backfillLocalInvoicesToCloud(invoices) {
  if (!isConfigured || !supabase || !Array.isArray(invoices)) return invoices;
  for (const inv of invoices) {
    if (!inv || isUuid(inv.id) || !inv.invoice_number) continue;
    try {
      const payload = buildCloudInvoicePayload(inv);
      const { data, error } = await supabase.from('invoices').insert([payload]).select().single();
      if (!error && data) {
        inv.id = data.id;
        const rows = (inv.items || []).map((it) => ({
          invoice_id: data.id,
          item_id: isUuid(it.itemId || it.item_id) ? (it.itemId || it.item_id) : null,
          item_name: it.itemDescription || it.item_description ? `${it.itemName || it.item_name} (${it.itemDescription || it.item_description})` : (it.itemName || it.item_name || 'Item'),
          quantity: Number(it.quantity ?? it.pieces) || 1,
          unit_price: Number(it.unitPrice ?? it.unit_price) || 0,
          total_price: Number(it.totalPrice ?? it.total_price) || 0
        }));
        if (rows.length) await supabase.from('invoice_items').insert(rows);
        continue;
      }
      if (error && (error.code === '23505' || /duplicate|unique/i.test(error.message || ''))) {
        const { data: byNum } = await supabase.from('invoices').select('id').eq('invoice_number', inv.invoice_number).limit(1);
        if (byNum && byNum[0]) inv.id = byNum[0].id;
      }
    } catch (e) { /* retried on next load */ }
  }
  return invoices;
}

export const billingService = {
  async getInvoices() {
    const cached = getCachedInvoices();

    if (!isConfigured || !supabase) {
      return { data: cached, error: null };
    }

    try {
      const { data, error } = await supabase
        .from('invoices')
        .select('*, invoice_items(*)')
        .order('invoice_date', { ascending: false });

      if (error) {
        console.warn('Supabase fetch notice, falling back to local storage:', error);
        return { data: cached, error: null };
      }

      // Map invoice_items to items for consistent frontend usage
      const cleanList = (data || []).filter(i => 
        i && 
        i.customer_name !== 'Patel Enterprises' && 
        i.customer_name !== 'Patel Timber Mart' && 
        i.invoice_number !== 'INV-2026-001' &&
        !['inv-1', 'inv-demo', '10000000-0000-0000-0000-000000000001'].includes(i.id)
      );

      cleanList.forEach(inv => {
        // 1. Try mapping from invoice_items table
        if (inv.invoice_items && inv.invoice_items.length > 0 && (!inv.items || inv.items.length === 0)) {
          inv.items = inv.invoice_items.map(it => ({
            ...it,
            itemName: it.item_name,
            itemDescription: it.item_description || '',
            vehicleNo: it.vehicle_no || inv.vehicle_no || '',
            length: it.length || 0,
            width: it.width || 0,
            thickness: it.thickness || 0,
            unitPrice: Number(it.unit_price) || 0,
            totalPrice: Number(it.total_price) || 0,
            pieces: it.pieces || it.quantity || 1,
            totalCft: it.total_cft || 0
          }));
        }

        // 2. Try parsing rich items and firm_id from embedded notes metadata
        if (inv.notes && inv.notes.includes('<!--FIRM:')) {
          const fm = inv.notes.match(/<!--FIRM:([^>]+)-->/);
          if (fm) inv.firm_id = fm[1].trim();
        }
        if ((!inv.items || inv.items.length === 0) && inv.notes && inv.notes.includes('<!--ITEMS:')) {
          try {
            const match = inv.notes.match(/<!--ITEMS:(.*?)-->/);
            if (match) {
              inv.items = JSON.parse(match[1]);
            }
          } catch (e) {}
        }
      });

      // Merge cached and remote items (deduplicated by invoice_number)
      const invoiceMap = new Map();
      cached.forEach(i => invoiceMap.set(i.invoice_number || i.id, i));
      
      const deletedIds = getDeletedSyncIds(DELETED_INVOICE_KEY);
      cleanList.forEach(remoteInv => {
        if (deletedIds.has(String(remoteInv.id)) || deletedIds.has(String(remoteInv.invoice_number))) return;
        const key = remoteInv.invoice_number || remoteInv.id;
        const cachedInv = invoiceMap.get(key);

        // NEVER let a remote record with 0 items overwrite rich cached items!
        if (cachedInv && cachedInv.items && cachedInv.items.length > 0 && (!remoteInv.items || remoteInv.items.length === 0)) {
          remoteInv.items = cachedInv.items;
        }

        invoiceMap.set(key, remoteInv);
      });

      // Cross-device delete handling: drop cached cloud-originated invoices
      // (UUID ids) that no longer exist in the cloud (deleted on another
      // device). Demo/local invoices use non-UUID ids and are kept.
      const cloudInvoiceIds = new Set(cleanList.map(i => String(i.id)));
      const merged = Array.from(invoiceMap.values())
        .filter(i => !(isUuid(i.id) && !cloudInvoiceIds.has(String(i.id))))
        .sort((a, b) => {
          return new Date(b.invoice_date || 0) - new Date(a.invoice_date || 0);
        });

      // Push device-local invoices (temporary ids from a failed/offline
      // first save) to the cloud so billing is shared across devices, then
      // persist ids. Previously a failed first save left the invoice only
      // in this browser forever - and its cloud delete was skipped entirely.
      const synced = await backfillLocalInvoicesToCloud(merged);
      saveCachedInvoices(synced);

      return { data: synced, error: null };
    } catch (err) {
      console.warn('Network error, showing local invoices:', err);
      return { data: cached, error: null };
    }
  },

  async createInvoice(invoiceInput) {
    const {
      customerName,
      customerEmail,
      customerPhone,
      whatsappNo,
      customerAddress,
      vehicleNo = '',
      transport = 'ARRANGE',
      invoiceDate,
      dueDate,
      items = [],
      taxRate = 0,
      discountAmount = 0,
      paymentMethod = 'Bank Transfer',
      notes,
      autoDeductStock = true
    } = invoiceInput;

    // Sanitize dates to prevent Postgres empty string syntax error: invalid input syntax for type date: ""
    const cleanDueDate = dueDate && String(dueDate).trim() !== '' ? String(dueDate).trim() : null;
    const cleanInvoiceDate = invoiceDate && String(invoiceDate).trim() !== '' 
      ? String(invoiceDate).trim() 
      : new Date().toISOString().split('T')[0];

    // Calculate totals & round numeric values to 2 decimals to prevent Postgres numeric field overflow
    let subtotal = 0;
    const computedItems = items.map((it, idx) => {
      const pcs = parseFloat(it.pieces) || 1;
      const totCft = parseFloat(it.totalCft || it.sqft) || 0;
      const price = parseFloat(it.unitPrice) || 0;
      const rowTotal = it.totalPrice !== undefined 
        ? parseFloat(it.totalPrice) 
        : (totCft > 0 ? totCft * price : pcs * price);

      subtotal += rowTotal;

      return {
        id: `item-${Date.now()}-${idx}`,
        item_id: it.itemId || null,
        item_name: it.itemName,
        item_description: it.itemDescription || it.specific || '',
        specific: it.specific || it.itemDescription || '',
        vehicle_no: it.vehicleNo || vehicleNo || '',
        length: Number((parseFloat(it.length) || 0).toFixed(2)),
        width: Number((parseFloat(it.width) || 0).toFixed(2)),
        thickness: Number((parseFloat(it.thickness) || 0).toFixed(2)),
        cft: Number((parseFloat(it.cft) || 0).toFixed(3)),
        sqft: Number((totCft || 0).toFixed(3)),
        pieces: pcs,
        total_cft: Number((totCft || 0).toFixed(3)),
        quantity: Number((totCft > 0 ? totCft : pcs).toFixed(2)),
        unit_price: Number(price.toFixed(2)),
        total_price: Number(rowTotal.toFixed(2))
      };
    });

    const activeTaxRate = Number((parseFloat(taxRate) || 0).toFixed(2));
    const taxAmount = Number(((subtotal * activeTaxRate) / 100).toFixed(2));
    const cleanDiscount = Number((parseFloat(discountAmount) || 0).toFixed(2));
    const totalAmount = Number((subtotal + taxAmount - cleanDiscount).toFixed(2));
    // Time-based suffix: unique across devices/users (a 4-digit random alone
    // collided easily when the whole team bills from different phones).
    const invoiceNumber = `INV-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`;

    // Build complete invoice object
    const actor = getActiveUserActor();
    const newInvoice = {
      id: `inv-${Date.now()}`,
      firm_id: invoiceInput.firm_id || getActiveFirmId(),
      invoice_number: invoiceNumber,
      customer_name: customerName,
      customer_email: customerEmail || '',
      customer_phone: customerPhone || '',
      whatsapp_no: whatsappNo || customerPhone || '',
      customer_address: customerAddress || '',
      vehicle_no: vehicleNo || '',
      transport: transport || 'ARRANGE',
      invoice_date: cleanInvoiceDate,
      due_date: cleanDueDate || '',
      subtotal: Number(subtotal.toFixed(2)),
      tax_rate: activeTaxRate,
      tax_amount: taxAmount,
      discount_amount: cleanDiscount,
      total_amount: totalAmount,
      amount_paid: 0.00,
      balance_due: totalAmount,
      status: 'ISSUED',
      payment_method: paymentMethod || 'Bank Transfer',
      notes: notes || '',
      file_size_kb: 5.4,
      created_by_email: actor.user_email,
      created_by_name: actor.user_name,
      created_by_role: actor.user_role,
      items: computedItems
    };

    // 1. ALWAYS SAVE TO LOCAL STORAGE FIRST (Guarantees invoice is immediately displayed)
    const cachedInvoices = getCachedInvoices();
    cachedInvoices.unshift(newInvoice);
    saveCachedInvoices(cachedInvoices);

    // Auto deduct stock and register STOCK_OUT for every billed and dispatched material
    if (autoDeductStock) {
      for (const it of computedItems) {
        const itemPieces = parseFloat(it.pieces) || 1;
        const itemSqFt = parseFloat(it.sqft || it.total_cft) || 0;
        
        // Find if this item matches any inventory item
        const allCachedItems = inventoryService.getCachedItems ? inventoryService.getCachedItems() : [];
        const matchedItem = allCachedItems.find(inv => 
          (it.item_id && inv.id === it.item_id) ||
          (inv.name && inv.name.toLowerCase() === (it.item_name || '').toLowerCase()) ||
          (inv.sku && inv.sku.toLowerCase() === (it.item_name || '').toLowerCase())
        );

        let deductQty = itemPieces;
        if (matchedItem) {
          const u = (matchedItem.unit || '').toLowerCase();
          if (['sqft', 'sq.ft', 'cft'].includes(u) && itemSqFt > 0) {
            deductQty = itemSqFt;
          } else {
            deductQty = itemPieces;
          }
        }

        inventoryService.stockOut({
          itemId: matchedItem ? matchedItem.id : it.item_id,
          itemName: it.item_name,
          quantity: deductQty,
          pieces: itemPieces,
          unit: matchedItem ? matchedItem.unit : 'pcs',
          vehicleNo: it.vehicle_no || vehicleNo || '',
          referenceNumber: invoiceNumber,
          partyName: customerName,
          notes: `Billed & Dispatched via Invoice #${invoiceNumber} to ${customerName} (Vehicle: ${it.vehicle_no || vehicleNo || 'N/A'}, Peace: ${itemPieces}${itemSqFt > 0 ? `, ${itemSqFt} sq.ft` : ''})`
        }).catch(() => {});
      }
    }

    // Connect & Update Vehicle Dispatch Status
    if (vehicleNo && vehicleNo.trim()) {
      const vClean = vehicleNo.trim().toUpperCase();
      try {
        const vCached = vehicleService.getCachedVehicles ? vehicleService.getCachedVehicles() : [];
        const vMatch = vCached.find(v => v.vehicle_number?.toUpperCase() === vClean);
        if (vMatch) {
          vMatch.status = 'on_delivery';
          vMatch.current_destination = `${customerName} (${invoiceNumber})`;
          if (vehicleService.saveCachedVehicles) {
            vehicleService.saveCachedVehicles(vCached);
          }
          if (isConfigured && supabase && vMatch.id && !String(vMatch.id).startsWith('v-')) {
            supabase.from('vehicles').update({
              status: 'on_delivery',
              current_destination: `${customerName} (${invoiceNumber})`,
              updated_at: new Date()
            }).eq('id', vMatch.id).catch(() => {});
          }
        }
      } catch (ve) {}
    }

    // 2. SYNC TO SUPABASE IF CONFIGURED (With resilient fallback)
    if (isConfigured && supabase) {
      try {
        const insertPayload = {
          invoice_number: invoiceNumber,
          customer_name: customerName,
          customer_email: customerEmail || null,
          customer_phone: customerPhone || null,
          customer_address: customerAddress || null,
          invoice_date: cleanInvoiceDate,
          due_date: cleanDueDate,
          subtotal: Number(subtotal.toFixed(2)),
          tax_rate: activeTaxRate,
          tax_amount: taxAmount,
          discount_amount: cleanDiscount,
          total_amount: totalAmount,
          amount_paid: 0.00,
          balance_due: totalAmount,
          status: 'ISSUED',
          payment_method: paymentMethod || 'Bank Transfer',
          notes: (notes ? `${notes}\n` : '') + `<!--ITEMS:${JSON.stringify(computedItems)}-->`
        };

        const { data: invData, error: invErr } = await supabase
          .from('invoices')
          .insert([insertPayload])
          .select()
          .single();

        if (!invErr && invData) {
          newInvoice.id = invData.id;
          // Persist the cloud UUID into the cache NOW. Mutating the object
          // alone left the stored copy with the temporary `inv-...` id, so a
          // delete in the same session skipped the cloud delete (UUID guard)
          // and the invoice resurrected on next load.
          const current = getCachedInvoices();
          const cIdx = current.findIndex((i) => i.invoice_number === invoiceNumber);
          if (cIdx !== -1) {
            current[cIdx] = { ...current[cIdx], id: invData.id };
            saveCachedInvoices(current);
          }

          // Insert line items
          const lineItemRows = computedItems.map(it => ({
            invoice_id: invData.id,
            // item_id column is UUID: local/demo ids would fail the whole batch
            item_id: isUuid(it.item_id) ? it.item_id : null,
            item_name: it.item_description ? `${it.item_name} (${it.item_description})` : it.item_name,
            quantity: Number((it.quantity || 1).toFixed(2)),
            unit_price: Number((it.unit_price || 0).toFixed(2)),
            total_price: Number((it.total_price || 0).toFixed(2))
          }));

          await supabase.from('invoice_items').insert(lineItemRows);
        } else if (invErr) {
          console.warn('Supabase insert notice (stored locally):', invErr.message);
        }
      } catch (sbErr) {
        console.warn('Supabase network notice (stored locally):', sbErr);
      }
    }

    // Always return successful creation
    return { data: newInvoice, error: null };
  },

  async recordPayment(invoiceId, amount, paymentMethod = 'Bank Transfer') {
    const payVal = parseFloat(amount) || 0;
    if (payVal <= 0) return { error: { message: 'Invalid payment amount' } };

    // Update locally first
    const invoices = getCachedInvoices();
    const idx = invoices.findIndex(i => i.id === invoiceId || i.invoice_number === invoiceId);
    let updatedInv = null;
    if (idx !== -1) {
      const inv = invoices[idx];
      const newAmountPaid = Number(inv.amount_paid || 0) + payVal;
      const newBalanceDue = Math.max(0, Number(inv.total_amount) - newAmountPaid);
      const newStatus = newBalanceDue === 0 ? 'PAID' : (newAmountPaid > 0 ? 'PARTIALLY_PAID' : inv.status);

      invoices[idx] = {
        ...inv,
        amount_paid: newAmountPaid,
        balance_due: newBalanceDue,
        status: newStatus,
        payment_method: paymentMethod,
        updated_at: new Date().toISOString()
      };
      saveCachedInvoices(invoices);
      updatedInv = invoices[idx];
    }

    if (isConfigured && supabase && isUuid(invoiceId)) {
      const res = await cloudUpdateWithRetry(supabase, 'invoices', 'id', invoiceId, {
        amount_paid: updatedInv ? updatedInv.amount_paid : payVal,
        balance_due: updatedInv ? updatedInv.balance_due : 0,
        status: updatedInv ? updatedInv.status : 'PAID',
        payment_method: paymentMethod,
        updated_at: new Date()
      });
      if (res.error) {
        return { data: updatedInv, error: { message: res.error.message || 'Cloud payment sync failed (saved on this device)' } };
      }
    }

    return { data: updatedInv, error: null };
  },

  async updateInvoice(invoiceId, updates) {
    const invoices = getCachedInvoices();
    const idx = invoices.findIndex(i => i.id === invoiceId || i.invoice_number === invoiceId);
    let updatedInv = null;
    if (idx !== -1) {
      invoices[idx] = { ...invoices[idx], ...updates, updated_at: new Date().toISOString() };
      saveCachedInvoices(invoices);
      updatedInv = invoices[idx];
    }

    if (isConfigured && supabase && isUuid(invoiceId)) {
      try {
        // Only real invoices columns may be sent (updates carry UI-only keys
        // like `items` that previously made every cloud update fail silently).
        const INVOICE_CLOUD_COLUMNS = ['invoice_number', 'customer_name', 'customer_email', 'customer_phone', 'customer_address', 'invoice_date', 'due_date', 'subtotal', 'tax_rate', 'tax_amount', 'discount_amount', 'total_amount', 'amount_paid', 'balance_due', 'status', 'payment_method', 'notes', 'vehicle_no', 'transport', 'whatsapp_no', 'firm_id'];
        const cloudUpdates = { updated_at: new Date() };
        for (const k of INVOICE_CLOUD_COLUMNS) {
          if (updates[k] !== undefined) cloudUpdates[k] = updates[k];
        }
        const { error } = await supabase
          .from('invoices')
          .update(cloudUpdates)
          .eq('id', invoiceId);
        if (error) {
          return { data: updatedInv, error: { message: error.message || 'Cloud update failed (saved on this device only)' } };
        }
        if (!error && Array.isArray(updates.items)) {
          // Replace line items so edits sync fully to other devices
          await supabase.from('invoice_items').delete().eq('invoice_id', invoiceId);
          const rows = updates.items.map(it => ({
            invoice_id: invoiceId,
            item_id: isUuid(it.itemId || it.item_id) ? (it.itemId || it.item_id) : null,
            item_name: it.itemName || it.item_name || 'Item',
            item_description: it.itemDescription || it.item_description || it.specific || '',
            quantity: Number(it.quantity || it.pieces || 1),
            unit_price: Number(it.unitPrice ?? it.unit_price ?? it.rate ?? 0),
            total_price: Number(it.totalPrice ?? it.total_price ?? it.total ?? 0)
          }));
          if (rows.length) await supabase.from('invoice_items').insert(rows);
        }
      } catch (e) {}
    }

    return { data: updatedInv || updates, error: null };
  },

  async deleteInvoice(invoiceId) {
    let invoices = getCachedInvoices();
    const removed = invoices.find(i => i.id === invoiceId || i.invoice_number === invoiceId);
    invoices = invoices.filter(i => i.id !== invoiceId && i.invoice_number !== invoiceId);
    saveCachedInvoices(invoices);
    trackDeletedSyncId(DELETED_INVOICE_KEY, invoiceId);
    if (removed?.invoice_number) trackDeletedSyncId(DELETED_INVOICE_KEY, removed.invoice_number);

    if (isConfigured && supabase) {
      // Resolve the cloud row even when called with a temporary local id
      // (invoice_number is unique per firm in practice) - previously the
      // UUID guard skipped the cloud delete and the invoice came back.
      let cloudId = isUuid(invoiceId) ? invoiceId : null;
      if (!cloudId && removed?.invoice_number) {
        try {
          const { data } = await supabase.from('invoices').select('id').eq('invoice_number', removed.invoice_number).limit(1);
          if (data && data[0]) cloudId = data[0].id;
        } catch (e) { /* fall through: tombstone still hides it locally */ }
      }
      if (cloudId) {
        const itemsRes = await cloudDeleteWithRetry(supabase, 'invoice_items', 'invoice_id', cloudId);
        const invRes = await cloudDeleteWithRetry(supabase, 'invoices', 'id', cloudId);
        const err = invRes.error || itemsRes.error;
        if (err) {
          return { error: { message: err.message || 'Server delete failed. Please check connection and try again.' } };
        }
      }
    }

    return { data: { success: true }, error: null };
  }
};

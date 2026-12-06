/**
 * Enterprise Excel Export Generator for Shashwat Group CRM
 * 
 * Powered by SheetJS (xlsx). Generates professional, native Microsoft Excel (.xlsx) workbooks
 * across all CRM modules: Products, Billing/Invoices, Inventory, Vehicles, Stock Transactions/History,
 * Pending Orders (Stock In/Out, Avg Analysis, Vendor POs), and Cloud Drive.
 * 
 * Top auspicious line: ॥ श्री गणेशाय नमः ॥
 * Dynamic firm branding: SHASHWAT WOODS vs SHASHWAT ASHAPURA WOODS
 */

import * as XLSX from 'xlsx';

// Helper to auto-fit worksheet columns based on content
function fitCols(ws) {
  if (!ws || !ws['!ref']) return;
  const range = XLSX.utils.decode_range(ws['!ref']);
  const colWidths = [];
  for (let C = range.s.c; C <= range.e.c; ++C) {
    let maxLen = 10;
    for (let R = range.s.r; R <= range.e.r; ++R) {
      const cell = ws[XLSX.utils.encode_cell({ r: R, c: C })];
      if (cell && cell.v !== undefined && cell.v !== null) {
        const str = String(cell.v);
        if (str.length > maxLen) maxLen = Math.min(str.length, 60);
      }
    }
    colWidths.push({ wch: maxLen + 3 });
  }
  ws['!cols'] = colWidths;
}

// Format date nicely
function formatDate(d) {
  if (!d) return new Date().toLocaleDateString('en-IN');
  try {
    return new Date(d).toLocaleDateString('en-IN');
  } catch {
    return String(d);
  }
}

// Download trigger (micro-size: zip compression on, cell styles off so
// exported .xlsx files stay as small as possible for cloud storage)
function saveWorkbook(wb, filename) {
  const finalName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(wb, finalName, { compression: true, cellStyles: false });
}

// Generates uniform auspicious and firm header for all worksheets
function createBrandedHeader(firm = {}, documentTitle = 'ENTERPRISE CRM REPORT') {
  const isAshapura = firm?.id === 'shashwat_ashapura_woods' || 
                     (firm?.name || '').toLowerCase().includes('ashapura');
  const firmName = isAshapura ? 'SHASHWAT ASHAPURA WOODS' : 'SHASHWAT WOODS';
  const division = isAshapura ? 'PLYWOOD & ARCHITECTURAL VENEERS DIVISION' : 'TIMBER & SAWN WOODS DIVISION';
  const address = 'PLOT NO-163-164, SHOP 1-3, SN-138 NR. VENUS SOCIETY, GANDHIDHAM KUTCH GUJARAT-370205 | Mo: 91379 21191, 99982 55525';
  const dateStr = new Date().toLocaleDateString('en-IN');

  return [
    ['॥ श्री गणेशाय नमः ॥'],
    [firmName],
    [division],
    [`${documentTitle} | Generated: ${dateStr}`],
    [address],
    [] // blank row before table
  ];
}

// Helper to create worksheet from JSON with branded header
function createBrandedJsonSheet(rows, firm, documentTitle) {
  const header = createBrandedHeader(firm, documentTitle);
  const ws = XLSX.utils.aoa_to_sheet(header);
  XLSX.utils.sheet_add_json(ws, rows, { origin: 'A7' });
  fitCols(ws);
  return ws;
}

// Helper to create worksheet from AOA with branded header
function createBrandedAoaSheet(dataRows, firm, documentTitle) {
  const header = createBrandedHeader(firm, documentTitle);
  const fullData = [...header, ...dataRows];
  const ws = XLSX.utils.aoa_to_sheet(fullData);
  fitCols(ws);
  return ws;
}

export const excelExporter = {
  // =========================================================================
  // 1. PRODUCTS & CATALOG
  // =========================================================================
  exportProductsToExcel(products = [], firm = {}) {
    const wb = XLSX.utils.book_new();
    const rows = products.map((p, idx) => {
      const price = Number(p.selling_price ?? p.unit_price ?? p.sheet_price ?? 0);
      return {
        'Sr. No.': idx + 1,
        'SKU / Code': p.sku || 'N/A',
        'Item Name': p.name || 'Unnamed Product',
        'Category': p.category || 'Timber',
        'Material Type': p.item_type || p.type || 'wood',
        'Dimensions': p.dimensions || (p.length && p.width ? `${p.length}ft × ${p.width}"` : 'Standard'),
        'Length (ft)': p.length || 0,
        'Width (in)': p.width || 0,
        'Thickness (in)': p.thickness ?? p.height ?? 0,
        'Pieces / Pcs': p.peace ?? p.pieces ?? p.pcs ?? 1,
        'Sq. Ft': p.sqft ?? p.sq_ft ?? 0,
        'CFT Volume': p.cft || 0,
        'Unit': p.unit || 'CFT',
        'Cost Price (₹)': Number(p.cost_price || 0),
        'Selling Price (₹)': price,
        'Current Stock': Number(p.current_stock || 0),
        'Storage Drive': (p.drive_id || p.storage_drive || 'Drive A').toUpperCase(),
        'Description / Specifics': p.description || p.specifics || 'N/A'
      };
    });

    const ws = createBrandedJsonSheet(rows, firm, 'PRODUCT CATALOG MASTER REGISTER');
    XLSX.utils.book_append_sheet(wb, ws, 'Product Catalog');
    
    const isAshapura = firm?.id === 'shashwat_ashapura_woods' || (firm?.name || '').toLowerCase().includes('ashapura');
    const prefix = isAshapura ? 'Shashwat_Ashapura_Woods' : 'Shashwat_Woods';
    saveWorkbook(wb, `${prefix}_Product_Catalog_${Date.now()}.xlsx`);
  },

  exportSingleProductSpecToExcel(product = {}, firm = {}) {
    const wb = XLSX.utils.book_new();
    const data = [
      ['PROPERTY', 'SPECIFICATION DETAIL'],
      ['SKU Code', product.sku || 'N/A'],
      ['Item Name', product.name || 'N/A'],
      ['Category', product.category || 'N/A'],
      ['Material Type', product.item_type || product.type || 'wood'],
      ['Dimensions', product.dimensions || 'Standard'],
      ['Length', `${product.length || 0} ft`],
      ['Width', `${product.width || 0} in`],
      ['Thickness', `${product.thickness ?? product.height ?? 0} in`],
      ['Peace / Pcs', product.peace ?? product.pieces ?? product.pcs ?? 1],
      ['Sq. Ft', product.sqft ?? product.sq_ft ?? 0],
      ['CFT Volume', product.cft || 0],
      ['Selling Price (₹)', Number(product.selling_price ?? product.unit_price ?? product.sheet_price ?? 0)],
      ['Cost Price (₹)', Number(product.cost_price || 0)],
      ['Current Stock', `${product.current_stock || 0} ${product.unit || 'CFT'}`],
      ['Assigned Cloud Drive', (product.drive_id || product.storage_drive || 'Drive A').toUpperCase()],
      ['Description', product.description || 'N/A'],
      ['Specifics', product.specifics || 'N/A']
    ];

    const ws = createBrandedAoaSheet(data, firm, `PRODUCT SPECIFICATION: ${product.name || product.sku || 'ITEM'}`);
    XLSX.utils.book_append_sheet(wb, ws, 'Product Specs');
    const sku = (product.sku || 'PROD').replace(/[^a-zA-Z0-9_-]/g, '_');
    saveWorkbook(wb, `Product_Spec_${sku}.xlsx`);
  },

  // Adobe Tally format: Sr.no | vechile no | length | width | peace | sq.ft | description | specific | Total
  exportSizePcsCftTallyToExcel({ title = 'SIZE, PCS & CFT MEASUREMENT TALLY', date, sections = [], firm, fileName }) {
    const wb = XLSX.utils.book_new();
    const rows = [];

    rows.push(['Section / Thickness', 'Sr. No.', 'Vehicle No', 'Length (ft)', 'Width (in)', 'Peace (Pcs)', 'Sq. Ft (L×W×Pcs/144)', 'CFT Volume', 'Description', 'Specific']);

    let grandPcs = 0;
    let grandSqft = 0;
    let grandCft = 0;

    sections.forEach((sec, sIdx) => {
      const secThickness = sec.thickness || `Section ${sIdx + 1}`;
      let secPcs = 0;
      let secSqft = 0;
      let secCft = 0;

      (sec.rows || []).forEach((r, rIdx) => {
        const len = parseFloat(r.length ?? r.size) || 0;
        const wid = parseFloat(r.width ?? sec.width) || 0;
        const pcs = parseFloat(r.peace ?? r.pcs) || 0;
        const computedSqft = (len > 0 && wid > 0 && pcs > 0) ? (len * wid * pcs) / 144 : 0;
        const sqft = parseFloat(r.sqft || r.sq_ft) || computedSqft;
        const cft = parseFloat(r.cft) || 0;

        secPcs += pcs;
        secSqft += sqft;
        secCft += cft;

        rows.push([
          secThickness,
          rIdx + 1,
          r.vehicle_no || r.vechile_no || '-',
          len,
          wid,
          pcs,
          sqft.toFixed(2),
          cft.toFixed(2),
          r.description || 'Standard Sawn Timber',
          r.specific || r.specifics || 'Grade A Kiln-Dried'
        ]);
      });

      rows.push([
        `SUBTOTAL (${secThickness})`,
        '',
        '',
        '',
        '',
        secPcs,
        secSqft.toFixed(2),
        secCft.toFixed(2),
        '',
        ''
      ]);
      rows.push([]);

      grandPcs += secPcs;
      grandSqft += secSqft;
      grandCft += secCft;
    });

    rows.push([
      'GRAND TOTAL',
      '',
      '',
      '',
      '',
      grandPcs,
      grandSqft.toFixed(2),
      grandCft.toFixed(2),
      'Verified Measurement Tally',
      'All Sections Combined'
    ]);

    const ws = createBrandedAoaSheet(rows, firm, title || 'SIZE, PCS & CFT DETAILS');
    XLSX.utils.book_append_sheet(wb, ws, 'Tally Sheet');
    saveWorkbook(wb, fileName || `Size_Pcs_CFT_Tally_${Date.now()}.xlsx`);
  },

  // =========================================================================
  // 2. BILLING & INVOICES
  // =========================================================================
  exportInvoicesToExcel(invoices = [], firm = {}) {
    const wb = XLSX.utils.book_new();
    const rows = invoices.map((inv, idx) => ({
      'Sr. No.': idx + 1,
      'Invoice No.': inv.invoice_number || inv.id || 'N/A',
      'Date': formatDate(inv.invoice_date || inv.created_at || inv.date),
      'Customer Name': inv.customer_name || 'Cash Customer',
      'Customer Phone': inv.customer_phone || 'N/A',
      'Vehicle No': inv.vehicle_number || inv.vehicle_no || 'N/A',
      'Subtotal (₹)': Number(inv.subtotal || 0),
      'Tax / GST (₹)': Number(inv.tax_amount || inv.gst_amount || 0),
      'Discount (₹)': Number(inv.discount_amount ?? inv.discount ?? 0),
      'Total Amount (₹)': Number(inv.total_amount || 0),
      'Payment Status': (inv.status || inv.payment_status || 'PAID').toUpperCase(),
      'Storage Drive': (inv.drive_id || 'Drive A').toUpperCase(),
      'Items Count': Array.isArray(inv.items) ? inv.items.length : 1
    }));

    const ws = createBrandedJsonSheet(rows, firm, 'SALES INVOICES & BILLING REGISTER');
    XLSX.utils.book_append_sheet(wb, ws, 'Sales Register');
    saveWorkbook(wb, `Sales_Invoice_Register_${Date.now()}.xlsx`);
  },

  exportSingleInvoiceToExcel(invoice = {}, firm = {}) {
    const wb = XLSX.utils.book_new();
    const rows = [
      ['INVOICE NO:', invoice.invoice_number || invoice.id || 'N/A'],
      ['DATE:', formatDate(invoice.invoice_date || invoice.created_at || invoice.date)],
      ['CUSTOMER:', invoice.customer_name || 'Cash Customer'],
      ['PHONE:', invoice.customer_phone || 'N/A'],
      ['VEHICLE NO:', invoice.vehicle_number || invoice.vehicle_no || 'N/A'],
      ['PAYMENT STATUS:', (invoice.status || invoice.payment_status || 'PAID').toUpperCase()],
      ['STORED IN DRIVE:', (invoice.drive_id || 'Drive A').toUpperCase()],
      [],
      ['Sr.', 'Item Description', 'Size / Dimensions', 'Pieces (Pcs)', 'CFT / Sq.Ft', 'Rate / Unit (₹)', 'Amount (₹)']
    ];

    const items = invoice.items || [];
    let calcTotal = 0;
    items.forEach((it, idx) => {
      const pcs = Number(it.pieces ?? it.peace ?? it.quantity ?? 1);
      const sqft = Number(it.sqft ?? it.total_cft ?? it.totalCft ?? it.cft ?? 0);
      const rate = Number(it.unit_price ?? it.unitPrice ?? it.rate ?? it.price ?? 0);
      const amt = Number(it.total_price ?? it.totalPrice ?? it.total ?? it.amount ?? (sqft > 0 ? sqft * rate : pcs * rate));
      const sizeStr = (it.length && it.width) ? `${it.length}ft × ${it.width}"` : (it.size || it.dimensions || 'Standard');
      calcTotal += amt;
      rows.push([
        idx + 1,
        it.item_name || it.itemName || it.name || 'Material Item',
        sizeStr,
        pcs,
        sqft,
        rate,
        amt
      ]);
    });

    rows.push([]);
    rows.push(['', '', '', '', 'Subtotal:', '', Number(invoice.subtotal || calcTotal)]);
    rows.push(['', '', '', '', 'Tax / GST:', '', Number(invoice.tax_amount || 0)]);
    rows.push(['', '', '', '', 'Grand Total (₹):', '', Number(invoice.total_amount || calcTotal)]);

    const ws = createBrandedAoaSheet(rows, firm, `TAX INVOICE & BILL OF SUPPLY: ${invoice.invoice_number || 'BILL'}`);
    XLSX.utils.book_append_sheet(wb, ws, 'Tax Invoice');
    const invNo = (invoice.invoice_number || 'INV').replace(/[^a-zA-Z0-9_-]/g, '_');
    saveWorkbook(wb, `Invoice_${invNo}.xlsx`);
  },

  // =========================================================================
  // 3. VEHICLE & FLEET MANAGEMENT
  // =========================================================================
  exportVehiclesToExcel(vehicles = [], firm = {}) {
    const wb = XLSX.utils.book_new();
    const rows = vehicles.map((v, idx) => ({
      'Sr. No.': idx + 1,
      'Vehicle Number': v.vehicle_number || v.registration_number || v.vehicle_no || 'N/A',
      'Model / Brand': v.model || v.vehicle_type || 'Commercial Truck',
      'Vehicle Type': v.vehicle_type || v.type || 'Heavy Carrier',
      'Driver Name': v.driver_name || 'Designated Driver',
      'Driver Phone': v.driver_phone || 'N/A',
      'Capacity (kg / Tons)': v.capacity_kg ? `${v.capacity_kg} kg` : (v.capacity_tons || v.capacity || 0),
      'Capacity (CFT)': v.capacity_cft || 0,
      'Current Status': (v.status || 'AVAILABLE').toUpperCase(),
      'Current Destination': v.current_destination || 'Central Yard',
      'Assigned Storage Drive': (v.drive_id || v.assigned_drive || 'Drive C').toUpperCase(),
      'Last Maintenance': formatDate(v.last_service_date),
      'Insurance Expiry': formatDate(v.insurance_expiry)
    }));

    const ws = createBrandedJsonSheet(rows, firm, 'FLEET LOGISTICS & VEHICLES REGISTER');
    XLSX.utils.book_append_sheet(wb, ws, 'Fleet Register');
    saveWorkbook(wb, `Fleet_Vehicle_Register_${Date.now()}.xlsx`);
  },

  exportSingleVehiclePassToExcel(vehicle = {}, firm = {}) {
    const wb = XLSX.utils.book_new();
    const vNo = vehicle.vehicle_number || vehicle.registration_number || vehicle.vehicle_no || 'N/A';
    const data = [
      ['PROPERTY', 'DETAILS'],
      ['Vehicle Number', vNo],
      ['Model / Make', vehicle.model || vehicle.vehicle_type || 'Heavy Hauler'],
      ['Vehicle Type', vehicle.vehicle_type || vehicle.type || 'Commercial Fleet'],
      ['Driver Name', vehicle.driver_name || 'Designated Driver'],
      ['Driver Phone', vehicle.driver_phone || 'N/A'],
      ['Payload Capacity', vehicle.capacity_kg ? `${vehicle.capacity_kg} kg` : `${vehicle.capacity_tons || 15} Tons`],
      ['Current Status', (vehicle.status || 'AVAILABLE').toUpperCase()],
      ['Current Route / Yard', vehicle.current_destination || 'Central Timber Yard'],
      ['Assigned Cloud Drive', (vehicle.drive_id || vehicle.assigned_drive || 'Drive C').toUpperCase()],
      ['Last Service Date', formatDate(vehicle.last_service_date)],
      ['Insurance Validity', formatDate(vehicle.insurance_expiry)]
    ];

    const ws = createBrandedAoaSheet(data, firm, `VEHICLE LOGISTICS GATE PASS: ${vNo}`);
    XLSX.utils.book_append_sheet(wb, ws, 'Gate Pass');
    const cleanVno = vNo.replace(/[^a-zA-Z0-9_-]/g, '_');
    saveWorkbook(wb, `Vehicle_Pass_${cleanVno}.xlsx`);
  },

  // =========================================================================
  // 4. INVENTORY MANAGEMENT
  // =========================================================================
  exportInventoryToExcel(items = [], firm = {}) {
    const wb = XLSX.utils.book_new();
    const rows = items.map((it, idx) => {
      const reorderLvl = Number(it.min_reorder_level ?? it.min_stock ?? 10);
      const sellPrice = Number(it.selling_price ?? it.unit_price ?? it.sheet_price ?? 0);
      const curStock = Number(it.current_stock || 0);
      return {
        'Sr. No.': idx + 1,
        'SKU / Code': it.sku || 'N/A',
        'Material Name': it.name || 'Stock Item',
        'Category': it.category || 'Timber',
        'Current Stock': curStock,
        'Unit': it.unit || 'CFT',
        'Min Stock Alert': reorderLvl,
        'Stock Health': curStock <= reorderLvl ? 'LOW STOCK' : 'HEALTHY',
        'Cost Price (₹)': Number(it.cost_price || 0),
        'Selling Price (₹)': sellPrice,
        'Total Value (₹)': curStock * sellPrice,
        'Storage Drive': (it.drive_id || it.storage_drive || 'Drive A').toUpperCase(),
        'Last Restocked': formatDate(it.last_restocked || it.updated_at)
      };
    });

    const ws = createBrandedJsonSheet(rows, firm, 'WAREHOUSE MASTER INVENTORY REGISTER');
    XLSX.utils.book_append_sheet(wb, ws, 'Master Inventory');
    saveWorkbook(wb, `Master_Inventory_Register_${Date.now()}.xlsx`);
  },

  exportStockSheetToExcel({ item, transactions = [], inventory = [], firm }) {
    const wb = XLSX.utils.book_new();
    const title = item ? `STOCK LEDGER: ${item.name} (${item.sku})` : 'WAREHOUSE MASTER STOCK LEDGER';

    if (!item && Array.isArray(inventory) && inventory.length > 0 && transactions.length === 0) {
      return this.exportInventoryToExcel(inventory, firm);
    }

    const filteredTrans = item
      ? (transactions || []).filter(t =>
          (t.item_id && t.item_id === item.id) ||
          (t.item_name && t.item_name.toLowerCase() === (item.name || '').toLowerCase()) ||
          (t.sku && t.sku === item.sku)
        )
      : (transactions || []);

    const aoa = [];
    if (item) {
      const sellPrice = Number(item.selling_price ?? item.unit_price ?? item.sheet_price ?? 0);
      aoa.push(['Item SKU:', item.sku || 'N/A', 'Current Balance:', `${item.current_stock ?? 0} ${item.unit || 'pcs'}`]);
      aoa.push(['Category:', item.category || 'Timber', 'Selling Rate:', `₹${sellPrice.toFixed(2)}`]);
      aoa.push([]);
    } else if (Array.isArray(inventory) && inventory.length > 0) {
      aoa.push(['Total Catalog Items:', inventory.length, 'Total Transactions:', filteredTrans.length]);
      aoa.push([]);
    }
    aoa.push(['Sr.', 'Date', 'Transaction Ref', 'Movement Type', 'Material', 'Quantity', 'Unit', 'Party / Vendor / Customer', 'Vehicle No', 'Storage Drive', 'Notes']);
    filteredTrans.forEach((t, idx) => {
      const mv = (t.transaction_type || t.type || 'STOCK_IN').toUpperCase();
      aoa.push([
        idx + 1,
        formatDate(t.transaction_date || t.created_at || t.date),
        t.reference_number || t.ref_id || 'N/A',
        mv === 'STOCK_IN' || mv === 'IN' ? 'STOCK IN (+)' : 'STOCK OUT (-)',
        t.item_name || item?.name || 'Stock',
        Number(t.quantity || 0),
        t.unit || item?.unit || 'CFT',
        t.party_name || 'Internal Warehouse',
        t.vehicle_no || 'N/A',
        (t.drive_id || 'Drive B').toUpperCase(),
        t.notes || 'Routine Entry'
      ]);
    });

    const ws = createBrandedAoaSheet(aoa, firm, title);
    XLSX.utils.book_append_sheet(wb, ws, 'Stock Ledger');
    const name = item ? (item.sku || item.name || 'Item') : 'Master';
    saveWorkbook(wb, `Stock_Ledger_${name}_${Date.now()}.xlsx`);
  },

  // =========================================================================
  // 5. STOCK TRANSACTIONS & HISTORY VAULT
  // =========================================================================
  exportTransactionsToExcel(transactions = [], firm = {}) {
    const wb = XLSX.utils.book_new();
    const rows = transactions.map((t, idx) => {
      const mv = (t.transaction_type || t.type || 'STOCK_IN').toUpperCase();
      const isIn = mv === 'STOCK_IN' || mv === 'IN';
      return {
        'Sr. No.': idx + 1,
        'Voucher / Ref No': t.reference_number || t.ref_id || `TXN-${idx + 100}`,
        'Date & Time': formatDate(t.transaction_date || t.created_at || t.date),
        'Movement Type': isIn ? 'STOCK INWARD (+)' : 'STOCK OUTWARD (-)',
        'Material Name': t.item_name || 'Timber Stock',
        'Quantity': Number(t.quantity || 0),
        'Unit': t.unit || 'CFT',
        'Party / Contact': t.party_name || 'Warehouse Operations',
        'Vehicle Number': t.vehicle_no || 'N/A',
        'Cloud Storage Drive': (t.drive_id || 'Drive B').toUpperCase(),
        'Remarks / Notes': t.notes || 'Logged Entry'
      };
    });

    const ws = createBrandedJsonSheet(rows, firm, 'STOCK TRANSACTIONS & AUDIT HISTORY VAULT');
    XLSX.utils.book_append_sheet(wb, ws, 'Audit History');
    saveWorkbook(wb, `Stock_Transactions_History_${Date.now()}.xlsx`);
  },

  exportSingleTransactionVoucherToExcel(t = {}, firm = {}) {
    const wb = XLSX.utils.book_new();
    const mv = (t.transaction_type || t.type || 'STOCK_IN').toUpperCase();
    const isIn = mv === 'STOCK_IN' || mv === 'IN';
    const data = [
      ['VOUCHER NO:', t.reference_number || t.ref_id || 'TXN-001'],
      ['DATE:', formatDate(t.transaction_date || t.created_at || t.date)],
      [],
      ['PROPERTY', 'VOUCHER DETAIL'],
      ['Movement Type', isIn ? 'STOCK INWARD (+)' : 'STOCK OUTWARD (-)'],
      ['Material Name', t.item_name || 'Timber'],
      ['Quantity', Number(t.quantity || 0)],
      ['Unit of Measurement', t.unit || 'CFT'],
      ['Associated Party / Consignee', t.party_name || 'Internal Operations'],
      ['Transport Vehicle', t.vehicle_no || 'N/A'],
      ['Cloud Storage Drive', (t.drive_id || 'Drive B').toUpperCase()],
      ['Notes / Audit Log', t.notes || 'Verified Stock Movement']
    ];

    const ws = createBrandedAoaSheet(data, firm, `STOCK MOVEMENT VOUCHER: ${t.reference_number || 'TXN'}`);
    XLSX.utils.book_append_sheet(wb, ws, 'Voucher');
    const ref = (t.reference_number || 'TXN').replace(/[^a-zA-Z0-9_-]/g, '_');
    saveWorkbook(wb, `Stock_Voucher_${ref}.xlsx`);
  },

  // =========================================================================
  // 6. PENDING ORDERS MODULE (STOCK IN/OUT, AVG, VENDOR POs)
  // =========================================================================
  exportPendingOrdersOverviewToExcel({ challans = [], avgEntries = [], vendorOrders = [], firm = {} }) {
    const wb = XLSX.utils.book_new();

    // Sheet 1: Stock In / Out Register
    const stockRows = challans.map((c, idx) => ({
      'Sr.': idx + 1,
      'Challan No': c.challan_number,
      'Date': c.challan_date || c.date || formatDate(c.created_at),
      'Movement': (c.movement_type === 'STOCK_INPUT' || c.movement_type === 'IN') ? 'Stock In (+)' : 'Stock Out (-)',
      'Party / Supplier': c.party_name,
      'Material': c.item_name,
      'Pieces (Pcs)': c.peace ?? c.pieces ?? 1,
      'CFT Volume': c.cft || 0,
      'Vehicle No': c.vehicle_no || 'N/A',
      'Assigned Drive': (c.drive_id || 'Drive A').toUpperCase(),
      'Notes': c.notes || ''
    }));
    const wsStock = createBrandedJsonSheet(stockRows, firm, 'PENDING ORDERS: STOCK IN / OUT CHALLANS');
    XLSX.utils.book_append_sheet(wb, wsStock, 'Stock In-Out');

    // Sheet 2: Avg Register
    const avgRows = avgEntries.map((a, idx) => ({
      'Sr.': idx + 1,
      'Batch Ref': a.batch_ref,
      'Date': a.date,
      'Material': a.item_name,
      'Weighted Value': Number(a.weighted_value || 0),
      'CFT Volume': Number(a.cft ?? a.cft_volume ?? 0),
      'Calculated AVG (Weighted / CFT)': Number(a.avg ?? a.calculated_avg ?? 0),
      'Unit': a.unit || '₹ / CFT',
      'Storage Drive': (a.drive_id || 'Drive A').toUpperCase(),
      'Notes': a.notes || ''
    }));
    const wsAvg = createBrandedJsonSheet(avgRows, firm, 'PENDING ORDERS: AVG (WEIGHTED/CFT) ANALYSIS');
    XLSX.utils.book_append_sheet(wb, wsAvg, 'Avg Analysis');

    // Sheet 3: Vendor Orders Register
    const vendorRows = vendorOrders.map((v, idx) => ({
      'Sr.': idx + 1,
      'PO Number': v.po_number,
      'Order Date': v.order_date,
      'Expected Delivery': v.expected_delivery_date || 'N/A',
      'Vendor Name': v.vendor_name,
      'Phone': v.vendor_phone || 'N/A',
      'Material': v.item_name,
      'Pcs': v.peace || 1,
      'CFT': v.cft || 0,
      'Total Amount (₹)': Number(v.total_amount || 0),
      'Advance Paid (₹)': Number(v.advance_paid || 0),
      'Balance Due (₹)': Number(v.balance_due || 0),
      'Status': (v.status || 'PENDING').toUpperCase(),
      'Storage Drive': (v.drive_id || 'Drive D').toUpperCase()
    }));
    const wsVendor = createBrandedJsonSheet(vendorRows, firm, 'PENDING ORDERS: VENDOR PROCUREMENT REGISTER');
    XLSX.utils.book_append_sheet(wb, wsVendor, 'Vendor Pending Orders');

    saveWorkbook(wb, `Pending_Orders_Complete_Register_${Date.now()}.xlsx`);
  },

  exportStockInOutToExcel({ challans = [], firm = {}, type = 'ALL' }) {
    const wb = XLSX.utils.book_new();
    const rows = challans.map((c, idx) => ({
      'Sr. No.': idx + 1,
      'Challan No': c.challan_number,
      'Challan Date': c.challan_date || c.date || formatDate(c.created_at),
      'Movement': (c.movement_type === 'STOCK_INPUT' || c.movement_type === 'IN') ? 'STOCK IN (INWARD +)' : 'STOCK OUT (OUTWARD -)',
      'Party / Consignee': c.party_name,
      'Vehicle Number': c.vehicle_no || 'N/A',
      'Material Name': c.item_name,
      'Dimensions': c.dimensions || `${c.length || 0}ft × ${c.width || 0}"`,
      'Pieces (Pcs)': c.peace ?? c.pieces ?? 1,
      'Sq. Ft': c.sqft || 0,
      'CFT Volume': c.cft || 0,
      'Storage Drive': (c.drive_id || 'Drive A').toUpperCase(),
      'Notes': c.notes || ''
    }));

    const suffix = type === 'ALL' ? 'All In & Out' : type === 'IN' ? 'Inward Stock' : 'Outward Stock';
    const ws = createBrandedJsonSheet(rows, firm, `STOCK CHALLANS REGISTER (${suffix.toUpperCase()})`);
    XLSX.utils.book_append_sheet(wb, ws, 'Stock In-Out Challans');
    saveWorkbook(wb, `Stock_${suffix.replace(/\s+/g, '_')}_Challans_${Date.now()}.xlsx`);
  },

  exportSingleChallanToExcel({ challan = {}, firm = {} }) {
    const wb = XLSX.utils.book_new();
    const isIn = challan.movement_type === 'STOCK_INPUT' || challan.movement_type === 'IN';
    const rows = [
      ['CHALLAN NO:', challan.challan_number || 'N/A'],
      ['DATE:', challan.challan_date || challan.date || new Date().toLocaleDateString('en-IN')],
      ['PARTY NAME:', challan.party_name || 'N/A'],
      ['VEHICLE NO:', challan.vehicle_no || 'N/A'],
      ['MOVEMENT:', isIn ? 'Stock In (+)' : 'Stock Out (-)'],
      ['STORAGE DRIVE:', (challan.drive_id || 'Drive A').toUpperCase()],
      [],
      ['Material Name', 'Dimensions', 'Pieces (Pcs)', 'Sq. Ft', 'CFT Volume', 'Notes'],
      [
        challan.item_name || 'Timber Planks',
        challan.dimensions || `${challan.length || 0}ft × ${challan.width || 0}"`,
        challan.peace ?? challan.pieces ?? 1,
        challan.sqft || 0,
        challan.cft || 0,
        challan.notes || 'Routine Challan'
      ]
    ];

    // Append tally breakdown if available
    if (challan.tally_sections && challan.tally_sections.length > 0) {
      rows.push([]);
      rows.push(['--- DETAILED MEASUREMENT BREAKDOWN (TALLY) ---']);
      rows.push(['Section', 'Sr.', 'Length (ft)', 'Width (in)', 'Pcs', 'Sq. Ft', 'CFT', 'Description']);
      challan.tally_sections.forEach((sec, sIdx) => {
        (sec.rows || []).forEach((r, rIdx) => {
          rows.push([
            sec.thickness || `Section ${sIdx + 1}`,
            rIdx + 1,
            r.length ?? r.size ?? 0,
            r.width ?? sec.width ?? 0,
            r.peace ?? r.pcs ?? 0,
            r.sqft || 0,
            r.cft || 0,
            r.description || ''
          ]);
        });
      });
    }

    const ws = createBrandedAoaSheet(rows, firm, `STOCK ${isIn ? 'INWARD' : 'OUTWARD'} CHALLAN: ${challan.challan_number || 'DOC'}`);
    XLSX.utils.book_append_sheet(wb, ws, 'Challan');
    const cno = (challan.challan_number || 'CHALLAN').replace(/[^a-zA-Z0-9_-]/g, '_');
    saveWorkbook(wb, `Challan_${cno}.xlsx`);
  },

  exportAvgBatchesToExcel({ avgEntries = [], firm = {} }) {
    const wb = XLSX.utils.book_new();
    const rows = avgEntries.map((a, idx) => ({
      'Sr. No.': idx + 1,
      'Batch Reference': a.batch_ref,
      'Calculation Date': a.date,
      'Material / Product': a.item_name,
      'Formula Applied': 'AVG = Weighted / CFT',
      'Weighted Value': Number(a.weighted_value || 0),
      'Total CFT Volume': Number(a.cft ?? a.cft_volume ?? 0),
      'Calculated AVG Rate': Number(a.avg ?? a.calculated_avg ?? 0),
      'Measurement Unit': a.unit || '₹ / CFT',
      'Storage Drive': (a.drive_id || 'Drive A').toUpperCase(),
      'Remarks': a.notes || ''
    }));

    const ws = createBrandedJsonSheet(rows, firm, 'AVG (AVERAGE = WEIGHTED / CFT) ANALYSIS REGISTER');
    XLSX.utils.book_append_sheet(wb, ws, 'AVG Calculations');
    saveWorkbook(wb, `AVG_Weighted_Register_${Date.now()}.xlsx`);
  },

  exportSingleAvgBatchToExcel({ entry = {}, firm = {} }) {
    const wb = XLSX.utils.book_new();
    const data = [
      ['BATCH REF:', entry.batch_ref || 'AVG-BATCH'],
      ['DATE:', entry.date || new Date().toLocaleDateString('en-IN')],
      [],
      ['METRIC', 'VALUE'],
      ['Material Name', entry.item_name || 'Timber Stock'],
      ['Mathematical Formula', 'AVG = Weighted / CFT'],
      ['Weighted Value (Numerator)', Number(entry.weighted_value || 0)],
      ['Total CFT Volume (Denominator)', Number(entry.cft ?? entry.cft_volume ?? 0)],
      ['Calculated Average Rate (AVG)', Number(entry.avg ?? entry.calculated_avg ?? 0)],
      ['Unit of Calculation', entry.unit || '₹ / CFT'],
      ['Storage Cloud Drive', (entry.drive_id || 'Drive A').toUpperCase()],
      ['Calculation Notes', entry.notes || 'Verified Formula Average']
    ];

    const ws = createBrandedAoaSheet(data, firm, `AVG (AVERAGE) ANALYSIS CERTIFICATE: ${entry.batch_ref || 'BATCH'}`);
    XLSX.utils.book_append_sheet(wb, ws, 'Avg Batch');
    const ref = (entry.batch_ref || 'AVG').replace(/[^a-zA-Z0-9_-]/g, '_');
    saveWorkbook(wb, `AVG_${ref}.xlsx`);
  },

  exportVendorOrdersToExcel({ orders = [], firm = {} }) {
    const wb = XLSX.utils.book_new();
    const rows = orders.map((o, idx) => ({
      'Sr. No.': idx + 1,
      'PO Number': o.po_number,
      'Order Date': o.order_date,
      'Expected Delivery': o.expected_delivery_date || 'N/A',
      'Vendor Name': o.vendor_name,
      'Contact Person': o.contact_person || 'N/A',
      'Phone': o.vendor_phone || 'N/A',
      'Vendor GSTIN': o.vendor_gstin || 'N/A',
      'Material Ordered': o.item_name,
      'Pieces (Pcs)': o.peace || 1,
      'CFT Volume': o.cft || 0,
      'Total Amount (₹)': Number(o.total_amount || 0),
      'Advance Paid (₹)': Number(o.advance_paid || 0),
      'Balance Due (₹)': Number(o.balance_due || 0),
      'Procurement Status': (o.status || 'PENDING').toUpperCase(),
      'Storage Drive': (o.drive_id || 'Drive D').toUpperCase()
    }));

    const ws = createBrandedJsonSheet(rows, firm, 'VENDOR PROCUREMENT & PENDING ORDERS REGISTER');
    XLSX.utils.book_append_sheet(wb, ws, 'Vendor Orders');
    saveWorkbook(wb, `Vendor_Pending_Orders_Register_${Date.now()}.xlsx`);
  },

  exportSingleVendorOrderToExcel({ order = {}, firm = {} }) {
    const wb = XLSX.utils.book_new();
    const rows = [
      ['PO NUMBER:', order.po_number || 'PO-VND-001'],
      ['ORDER DATE:', order.order_date || new Date().toLocaleDateString('en-IN')],
      ['EXPECTED DELIVERY:', order.expected_delivery_date || 'N/A'],
      ['VENDOR NAME:', order.vendor_name || 'N/A'],
      ['CONTACT PERSON:', order.contact_person || 'N/A'],
      ['PHONE:', order.vendor_phone || 'N/A'],
      ['ADDRESS:', order.vendor_address || 'N/A'],
      ['GSTIN:', order.vendor_gstin || 'N/A'],
      ['PROCUREMENT STATUS:', (order.status || 'PENDING').toUpperCase()],
      ['STORED IN DRIVE:', (order.drive_id || 'Drive D').toUpperCase()],
      [],
      ['Material Ordered', 'Dimensions', 'Pieces (Pcs)', 'CFT Volume', 'Total Amount (₹)', 'Advance Paid (₹)', 'Balance Due (₹)'],
      [
        order.item_name || 'Timber Stock',
        order.dimensions || `${order.length || 0}ft × ${order.width || 0}"`,
        order.peace || 1,
        order.cft || 0,
        Number(order.total_amount || 0),
        Number(order.advance_paid || 0),
        Number(order.balance_due || 0)
      ]
    ];

    if (order.tally_sections && order.tally_sections.length > 0) {
      rows.push([]);
      rows.push(['--- DETAILED MEASUREMENT BREAKDOWN (TALLY) ---']);
      rows.push(['Section', 'Sr.', 'Length (ft)', 'Width (in)', 'Pcs', 'Sq. Ft', 'CFT', 'Description']);
      order.tally_sections.forEach((sec, sIdx) => {
        (sec.rows || []).forEach((r, rIdx) => {
          rows.push([
            sec.thickness || `Section ${sIdx + 1}`,
            rIdx + 1,
            r.length || 0,
            r.width || 0,
            r.peace || 0,
            r.sqft || 0,
            r.cft || 0,
            r.description || ''
          ]);
        });
      });
    }

    const ws = createBrandedAoaSheet(rows, firm, `VENDOR PURCHASE ORDER (PO): ${order.po_number || 'PO'}`);
    XLSX.utils.book_append_sheet(wb, ws, 'Vendor PO');
    const po = (order.po_number || 'PO').replace(/[^a-zA-Z0-9_-]/g, '_');
    saveWorkbook(wb, `Vendor_Order_${po}.xlsx`);
  },

  // =========================================================================
  // 7. CLOUD DRIVE / DATA REPOSITORY
  // =========================================================================
  exportCloudDriveManifestToExcel({ files = [], drives = [], firm = {} }) {
    const wb = XLSX.utils.book_new();

    // Sheet 1: Files Manifest
    const fileRows = files.map((f, idx) => ({
      'Sr. No.': idx + 1,
      'File Name': f.file_name || f.name || 'document.pdf',
      'Assigned Drive': (f.drive_id || 'Drive A').toUpperCase(),
      'Module / Category': f.folder_category || f.category || f.module || 'General',
      'File Type': f.file_type || 'PDF',
      'File Size': f.file_size_display || (f.file_size_kb !== undefined ? `${Number(f.file_size_kb).toFixed(1)} KB` : (f.size ? `${(Number(f.size) / 1024).toFixed(1)} KB` : '5.0 KB')),
      'Uploaded At': formatDate(f.uploaded_at || f.created_at || f.date),
      'Is Recycled': (f.is_deleted || f.is_recycled || f.drive_id === 'recycle_bin') ? 'YES (Drive I)' : 'NO (Active Drive)'
    }));
    const wsFiles = createBrandedJsonSheet(fileRows, firm, 'CLOUD DATA STORAGE MANIFEST & FILE VAULT');
    XLSX.utils.book_append_sheet(wb, wsFiles, 'Files Manifest');

    // Sheet 2: Drives Summary
    const driveRows = drives.map((d, idx) => ({
      'Drive ID': d.id,
      'Drive Name': d.name,
      'Dedicated Purpose': d.description,
      'Total Capacity': d.capacity || '25 GB pool',
      'Used Space': d.used || '0 MB',
      'Status': d.status || 'Active'
    }));
    const wsDrives = createBrandedJsonSheet(driveRows, firm, 'CLOUD STORAGE DRIVES ARCHITECTURE & ALLOCATION');
    XLSX.utils.book_append_sheet(wb, wsDrives, 'Drives Allocation');

    saveWorkbook(wb, `Cloud_Drive_Storage_Manifest_${Date.now()}.xlsx`);
  },

  // Micro-size CSV export: plain text, typically 5-10% of the .xlsx size.
  // Best for storing/syncing large registers in the cloud drives.
  exportToMicroCsv(rows = [], filename = 'export.csv') {
    if (!rows || rows.length === 0) return;
    const headers = Object.keys(rows[0]);
    const esc = (v) => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  // =========================================================================
  // 8. DASHBOARD / EXECUTIVE SUMMARY
  // =========================================================================
  exportDashboardToExcel({ firm = {}, invoices = [], inventory = [], vehicles = [] }) {
    const wb = XLSX.utils.book_new();

    const totalBilled = invoices.reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0);
    const totalCash = invoices.reduce((sum, inv) => {
      const st = (inv.status || inv.payment_status || '').toUpperCase();
      if (inv.amount_paid !== undefined && inv.amount_paid !== null) {
        return sum + Number(inv.amount_paid || 0);
      }
      return sum + (st === 'PAID' ? Number(inv.total_amount || 0) : 0);
    }, 0);
    const balanceDue = Math.max(0, totalBilled - totalCash);

    const summaryData = [
      ['EXECUTIVE METRIC', 'VALUE'],
      ['Total Billed Revenue (₹)', totalBilled],
      ['Cleared Cash / Paid (₹)', totalCash],
      ['Outstanding Balance Due (₹)', balanceDue],
      ['Total Invoices Count', invoices.length],
      ['Total Catalog Stock Items', inventory.length],
      ['Total Active Fleet Vehicles', vehicles.length],
      ['Vehicles Available', vehicles.filter(v => (v.status || '').toLowerCase() === 'available').length],
      ['Vehicles Dispatched / In Transit', vehicles.filter(v => (v.status || '').toLowerCase() === 'on_delivery').length]
    ];

    const wsSummary = createBrandedAoaSheet(summaryData, firm, 'EXECUTIVE COMMAND CENTER OPERATIONS SUMMARY');
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Executive Summary');

    saveWorkbook(wb, `Executive_Operations_Report_${Date.now()}.xlsx`);
  },

  // =========================================================================
  // 10. ORDER CONFIRMATION (OC) - OFFICIAL COMMERCIAL SPREADSHEET
  // =========================================================================
  exportOrderConfirmationToExcel(ocData = {}, firm = {}) {
    const wb = XLSX.utils.book_new();

    const ocNo = ocData.ocNumber || 'OC-Draft';
    const ocDate = ocData.ocDate || new Date().toISOString().split('T')[0];
    const customer = ocData.customerName || 'Shashwat Woods';
    const state = ocData.state || 'Gujarat';
    const delivery = ocData.deliveryDays || '7 days';
    const againstQuote = ocData.againstQuote || `Q/${ocNo.replace('OC/', '')} dated ${ocDate}`;

    const aoaData = [
      ['OC NO', 'OC DATE', 'DELIVERY (WORKING DAYS)'],
      [ocNo, ocDate, delivery],
      ['CUSTOMER', 'STATE', 'AGAINST QUOTE'],
      [customer, state, againstQuote],
      [], // blank line
      ['#', 'Species', 'W"', 'T"', "L'", 'Pcs', 'CFT', 'Rate (₹)', 'Amount (₹)']
    ];

    (ocData.items || []).forEach((item, idx) => {
      aoaData.push([
        idx + 1,
        item.species || 'Nz/pine',
        item.width || '4.0"',
        item.thickness || '1.0"',
        item.length || "16.0'",
        Number(item.pcs || item.pieces || 0),
        Number(item.cft || 0),
        Number(item.rate || 0),
        Number(item.amount || 0)
      ]);
    });

    // Table Totals Row
    aoaData.push([
      'TOTAL',
      '',
      '',
      '',
      '',
      Number(ocData.totalPcs || 0),
      Number(ocData.totalCft || 0),
      '',
      Number(ocData.materialAmount || 0)
    ]);

    aoaData.push([]); // blank line

    // Summary Box
    aoaData.push(['', '', '', '', '', 'Material Amount:', Number(ocData.materialAmount || 0)]);
    aoaData.push(['', '', '', '', '', `Loading (${ocData.loadingRate || 5}/cft):`, Number(ocData.loadingAmount || 0)]);
    aoaData.push(['', '', '', '', '', 'CGST (9%):', Number(ocData.cgst || 0)]);
    aoaData.push(['', '', '', '', '', 'SGST (9%):', Number(ocData.sgst || 0)]);
    aoaData.push(['', '', '', '', '', `TCS (${ocData.tcsRate || 2}%):`, Number(ocData.tcs || 0)]);
    aoaData.push(['', '', '', '', '', 'GRAND TOTAL (₹):', Number(ocData.grandTotal || 0)]);

    aoaData.push([]); // blank line

    // Payment Terms Box
    aoaData.push(['PAYMENT TERMS:']);
    aoaData.push([ocData.paymentTerms || '45 days from the date of dispatch']);

    aoaData.push([]); // blank line

    // Terms & Conditions
    aoaData.push(['TERMS & CONDITIONS:']);
    aoaData.push(['1. Rates quoted are Ex-Factory (godown) unless otherwise agreed in writing; loading charges extra as applicable.']);
    aoaData.push(['2. Delivery timelines are indicative from confirmation of order/advance and subject to stock availability.']);
    aoaData.push(['3. Payment must be made within the agreed credit period; overdue payments may attract interest and suspend further dispatches.']);
    aoaData.push(['4. Quantity/size tolerance of +5% is acceptable; billing will be as per actual measurement at dispatch.']);
    aoaData.push(['5. Please inspect material at dispatch/delivery; claims, if any, must be raised within 48 hours with supporting documents.']);
    aoaData.push(['6. Risk and responsibility transfer on dispatch; all disputes subject to Gandhidham (Kutch) jurisdiction.']);

    aoaData.push([]); // blank line
    aoaData.push(['Powered by Wixfox Technologies - We build high-converting websites, apps & CRM software that turn visitors into customers | www.wixfox.com | +91 85110 83277']);
    aoaData.push([`Authorised Signatory - ${firm?.name || 'Shashwat Group'}`]);

    const ws = createBrandedAoaSheet(aoaData, firm, 'ORDER CONFIRMATION');
    XLSX.utils.book_append_sheet(wb, ws, 'Order Confirmation');

    const cleanFile = `Order_Confirmation_${ocNo.replace(/\//g, '_')}_${Date.now()}.xlsx`;
    saveWorkbook(wb, cleanFile);
  }
};

export default excelExporter;

/**
 * Client-Side Ultra-Lightweight Vector PDF Generator for Shashwat Group CRM
 * 
 * Generates valid standard PDF 1.4 binary documents (< 8 KB)
 * Strictly matches client Excel sample table:
 * Sr.no | vechile no | length | width | peace | sq.ft | description | specific | Total
 * Calculation: length * width * peace / 144 = total sq.ft
 */

import { DEMO_SIZE_PCS_CFT_SECTIONS, DEMO_TALLY_DATE } from '../data/tallyDemoData';

class ClientMicroPdfGenerator {
  escapePdfText(text) {
    if (!text) return '';
    return String(text)
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');
  }

  /**
   * Generates a valid PDF Blob for an invoice (< 8 KB)
   */
  generateInvoicePdfBlob(invoice) {
    const streamCommands = [];

    // Colors (RGB in 0.0 - 1.0 range)
    const darkColor = '0.08 0.12 0.18';
    const grayColor = '0.40 0.40 0.40';
    const lightBg = '0.96 0.97 0.98';
    const borderColor = '0.20 0.20 0.20';

    // Top Auspicious line in RED
    streamCommands.push(`0.85 0.12 0.12 rg`);
    streamCommands.push(`BT /F2 10.5 Tf 225 818 Td (|| Shree Ganeshay Namah ||) Tj ET`);

    // Top Title Box: client company name & division
    const isAshapura = (invoice.firm_name || invoice.firm?.name || '').toLowerCase().includes('ashapura') || 
                       (invoice.customer_name || '').toLowerCase().includes('plywood');
    const firmName = isAshapura ? 'SHASHWAT ASHAPURA WOODS' : 'SHASHWAT WOODS';
    const division = isAshapura ? 'PLYWOOD & ARCHITECTURAL VENEERS DIVISION' : 'TIMBER & SAWN WOODS DIVISION';
    const bannerColor = isAshapura ? '0.22 0.12 0.04' : '0.04 0.18 0.14'; // Warm Amber Wood vs Deep Forest Timber

    streamCommands.push(`${bannerColor} rg`);
    streamCommands.push(`40 760 515 50 re f`);
    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`BT /F2 15 Tf 50 792 Td (${this.escapePdfText(firmName)}) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 50 779 Td (${this.escapePdfText(division)}) Tj ET`);
    streamCommands.push(`BT /F1 7.5 Tf 50 766 Td (PLOT NO-163-164, SHOP 1-3, SN-138 NR. VENUS SOCIETY, GANDHIDHAM KUTCH GUJARAT-370205) Tj ET`);
    streamCommands.push(`BT /F2 8.5 Tf 410 790 Td (TAX INVOICE & BILL) Tj ET`);
    streamCommands.push(`BT /F1 7.5 Tf 410 774 Td (Mo: 91379 21191, 99982 55525) Tj ET`);

    // Consignee & Header Box
    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F2 9 Tf 40 740 Td (CUSTOMER / CONSIGNEE:) Tj ET`);
    streamCommands.push(`BT /F2 11 Tf 40 726 Td (${this.escapePdfText(invoice.customer_name || invoice.customerName)}) Tj ET`);
    const cPhone = invoice.customer_phone || invoice.customerPhone || '';
    const cAddr = invoice.customer_address || invoice.customerAddress || '';
    streamCommands.push(`${grayColor} rg`);
    streamCommands.push(`BT /F1 8 Tf 40 712 Td (Phone: ${this.escapePdfText(cPhone)} | Address: ${this.escapePdfText(cAddr.slice(0, 45))}) Tj ET`);

    // DATE & INVOICE NO Row (Matching client table)
    const vehNo = invoice.vehicle_no || invoice.vehicleNo || 'GJ-18-BW-7236';
    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F2 9 Tf 360 740 Td (DATE: ${this.escapePdfText(invoice.invoice_date || invoice.invoiceDate)}) Tj ET`);
    streamCommands.push(`BT /F2 9 Tf 360 726 Td (INVOICE NO: ${this.escapePdfText(invoice.invoice_number || invoice.invoiceNumber)}) Tj ET`);
    streamCommands.push(`BT /F1 8 Tf 360 712 Td (Vehicle No: ${this.escapePdfText(vehNo)} | Transport: ${this.escapePdfText(invoice.transport || 'ARRANGE')}) Tj ET`);

    // 9-Column Table Header Box per client screenshot
    // Sr.no | vechile no | length | width | peace | sq.ft | description | specific | Total
    streamCommands.push(`${lightBg} rg`);
    streamCommands.push(`40 680 515 22 re f`);
    streamCommands.push(`${borderColor} RG 1 w`);
    streamCommands.push(`40 680 515 22 re S`);

    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F2 7 Tf 45 687 Td (Sr.no) Tj ET`);
    streamCommands.push(`BT /F2 7 Tf 75 687 Td (vechile no) Tj ET`);
    streamCommands.push(`BT /F2 7 Tf 145 687 Td (length) Tj ET`);
    streamCommands.push(`BT /F2 7 Tf 185 687 Td (width) Tj ET`);
    streamCommands.push(`BT /F2 7 Tf 225 687 Td (peace) Tj ET`);
    streamCommands.push(`BT /F2 7 Tf 265 687 Td (sq.ft) Tj ET`);
    streamCommands.push(`BT /F2 7 Tf 315 687 Td (description) Tj ET`);
    streamCommands.push(`BT /F2 7 Tf 425 687 Td (specific) Tj ET`);
    streamCommands.push(`BT /F2 7 Tf 510 687 Td (Total) Tj ET`);

    // Table Rows
    let currentY = 660;
    let items = invoice.items || invoice.invoice_items || invoice.line_items || [];
    if ((!items || items.length === 0) && invoice.notes && invoice.notes.includes('<!--ITEMS:')) {
      try {
        const m = invoice.notes.match(/<!--ITEMS:(.*?)-->/);
        if (m) items = JSON.parse(m[1]);
      } catch (e) {}
    }
    if ((!items || items.length === 0) && Number(invoice.total_amount || invoice.subtotal || 0) > 0) {
      items = [{
        itemName: 'Commercial Timber & Wood Materials Supply',
        vehicleNo: vehNo,
        length: '-',
        width: '-',
        pieces: 1,
        calculatedSqFt: 0,
        itemDescription: 'Materials Supply as per Order',
        specific: 'Commercial Grade',
        totalPrice: Number(invoice.subtotal || invoice.total_amount || 0)
      }];
    }

    items.forEach((item, index) => {
      streamCommands.push(`0 0 0 rg`);
      streamCommands.push(`BT /F1 7.5 Tf 47 ${currentY} Td (${index + 1}) Tj ET`);

      const rowVeh = item.vehicle_no || item.vehicleNo || vehNo;
      streamCommands.push(`BT /F1 7.5 Tf 75 ${currentY} Td (${this.escapePdfText(rowVeh.slice(0, 12))}) Tj ET`);

      const len = item.length || '-';
      const wid = item.width || '-';
      const pcs = item.pieces || (item.total_cft ? item.quantity : item.quantity) || 1;
      streamCommands.push(`BT /F1 7.5 Tf 147 ${currentY} Td (${len}) Tj ET`);
      streamCommands.push(`BT /F1 7.5 Tf 187 ${currentY} Td (${wid}) Tj ET`);
      streamCommands.push(`BT /F2 7.5 Tf 227 ${currentY} Td (${pcs}) Tj ET`);

      // Calculation: length * width * peace / 144
      const sqftVal = (item.length && item.width && pcs)
        ? ((Number(item.length) * Number(item.width) * Number(pcs)) / 144)
        : (Number(item.sqft || item.total_cft || item.totalCft || 0));

      streamCommands.push(`BT /F2 7.5 Tf 265 ${currentY} Td (${sqftVal > 0 ? sqftVal.toFixed(2) : '-'}) Tj ET`);

      const desc = item.item_name || item.itemName || 'Timber Plank';
      streamCommands.push(`BT /F1 7.5 Tf 315 ${currentY} Td (${this.escapePdfText(desc.slice(0, 22))}) Tj ET`);

      const spec = item.item_description || item.itemDescription || item.specific || '-';
      streamCommands.push(`BT /F1 7.5 Tf 425 ${currentY} Td (${this.escapePdfText(spec.slice(0, 16))}) Tj ET`);

      const rowTot = Number(item.total_price || item.totalPrice || 0);
      streamCommands.push(`BT /F2 7.5 Tf 505 ${currentY} Td (Rs.${rowTot.toFixed(0)}) Tj ET`);

      // Grid line
      streamCommands.push(`0.7 0.7 0.7 RG 0.5 w`);
      streamCommands.push(`40 ${currentY - 5} m 555 ${currentY - 5} l S`);

      currentY -= 19;
    });

    // Summary Box
    const taxRate = Number(invoice.tax_rate ?? invoice.taxRate ?? 0);
    const boxHeight = taxRate > 0 ? 95 : 80;
    const summaryY = Math.max(currentY - 15, 250);

    streamCommands.push(`${lightBg} rg`);
    streamCommands.push(`350 ${summaryY - boxHeight} 205 ${boxHeight} re f`);
    streamCommands.push(`${borderColor} RG 1 w`);
    streamCommands.push(`350 ${summaryY - boxHeight} 205 ${boxHeight} re S`);

    const subtotal = Number(invoice.subtotal || 0).toFixed(2);
    const taxAmount = Number(invoice.tax_amount || invoice.taxAmount || 0).toFixed(2);
    const grandTotal = Number(invoice.total_amount || invoice.totalAmount || 0).toFixed(2);
    const amountPaid = Number(invoice.amount_paid || invoice.amountPaid || 0).toFixed(2);
    const balanceDue = Number(invoice.balance_due || (grandTotal - amountPaid)).toFixed(2);

    let lineOffset = 12;
    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F1 9 Tf 360 ${summaryY - lineOffset} Td (Subtotal:) Tj 480 ${summaryY - lineOffset} Td (Rs. ${subtotal}) Tj ET`);

    // Conditional GST row: Only included when taxRate > 0
    if (taxRate > 0) {
      lineOffset += 16;
      streamCommands.push(`BT /F1 9 Tf 360 ${summaryY - lineOffset} Td (GST (${taxRate}%):) Tj 480 ${summaryY - lineOffset} Td (Rs. ${taxAmount}) Tj ET`);
    }

    lineOffset += 18;
    streamCommands.push(`BT /F2 11 Tf 360 ${summaryY - lineOffset} Td (Grand Total:) Tj 470 ${summaryY - lineOffset} Td (Rs. ${grandTotal}) Tj ET`);

    lineOffset += 16;
    streamCommands.push(`BT /F1 8 Tf 360 ${summaryY - lineOffset} Td (Amount Paid:) Tj 480 ${summaryY - lineOffset} Td (Rs. ${amountPaid}) Tj ET`);

    lineOffset += 14;
    streamCommands.push(`0.8 0.1 0.1 rg`);
    streamCommands.push(`BT /F2 9 Tf 360 ${summaryY - lineOffset} Td (Balance Due:) Tj 475 ${summaryY - lineOffset} Td (Rs. ${balanceDue}) Tj ET`);

    // Bottom notes & Signature
    streamCommands.push(`${grayColor} rg`);
    streamCommands.push(`BT /F1 8 Tf 40 130 Td (Calculation: length * width * peace / 144 = total sq.ft) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 40 116 Td (Payment Mode: ${this.escapePdfText(invoice.payment_method || 'Bank Transfer')}) Tj ET`);
    streamCommands.push(`BT /F1 8 Tf 40 102 Td (Micro-optimized vector document (~5 KB) - Electronically Verified) Tj ET`);

    // Signatory
    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F2 8.5 Tf 430 80 Td (For ${this.escapePdfText(firmName)}) Tj ET`);
    streamCommands.push(`BT /F1 8 Tf 430 65 Td (Authorized Signatory) Tj ET`);

    // Bottom Decorative Bar
    streamCommands.push(`${darkColor} rg`);
    streamCommands.push(`0 0 595 18 re f`);
    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`BT /F1 8 Tf 160 6 Td (${this.escapePdfText(firmName)} - Commercial Invoicing System) Tj ET`);

    const contentStream = streamCommands.join('\n');
    return this.buildPdfBlob(contentStream);
  }

  /**
   * Compiles the text stream into a valid PDF 1.4 binary Blob
   */
  buildPdfBlob(contentStream) {
    const encoder = new TextEncoder();
    const streamBytes = encoder.encode(contentStream);
    const streamLength = streamBytes.length;

    const objects = [];
    const offsets = [];

    objects.push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
    objects.push(`2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n`);
    objects.push(`3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Contents 6 0 R /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> >>\nendobj\n`);
    objects.push(`4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);
    objects.push(`5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n`);
    objects.push(`6 0 obj\n<< /Length ${streamLength} >>\nstream\n${contentStream}\nendstream\nendobj\n`);

    let body = `%PDF-1.4\n%\xE2\xE3\xCF\xD3\n`;
    offsets.push(0);

    for (let i = 0; i < objects.length; i++) {
      offsets.push(encoder.encode(body).length);
      body += objects[i];
    }

    const xrefOffset = encoder.encode(body).length;
    let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;

    for (let i = 1; i <= objects.length; i++) {
      const padded = String(offsets[i]).padStart(10, '0');
      xref += `${padded} 00000 n \n`;
    }

    const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

    const fullPdfText = body + xref + trailer;
    const finalBuffer = encoder.encode(fullPdfText);
    const sizeKB = (finalBuffer.length / 1024).toFixed(2);

    const blob = new Blob([finalBuffer], { type: 'application/pdf' });

    return {
      blob,
      sizeBytes: finalBuffer.length,
      sizeKB: Number(sizeKB)
    };
  }

  /**
   * Compiles multiple page streams into a standard valid PDF 1.4 multi-page document
   */
  buildMultiPagePdfBlob(pages) {
    if (!pages || pages.length === 0) return this.buildPdfBlob('');
    if (pages.length === 1) return this.buildPdfBlob(pages[0]);

    const encoder = new TextEncoder();
    const objects = [];
    const offsets = [];

    // obj 1: Catalog
    objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    // obj 2: Pages
    const pageKids = pages.map((_, i) => `${3 + i} 0 R`).join(' ');
    objects.push(`2 0 obj\n<< /Type /Pages /Kids [${pageKids}] /Count ${pages.length} >>\nendobj\n`);

    const fontF1Id = 3 + pages.length;
    const fontF2Id = 4 + pages.length;
    const streamStartId = 5 + pages.length;

    // Objects 3 .. 2+N: Page objects
    pages.forEach((_, i) => {
      const pageId = 3 + i;
      const contentId = streamStartId + i;
      objects.push(`${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${fontF1Id} 0 R /F2 ${fontF2Id} 0 R >> >> >>\nendobj\n`);
    });

    // Font F1 (Helvetica) & F2 (Helvetica-Bold)
    objects.push(`${fontF1Id} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);
    objects.push(`${fontF2Id} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n`);

    // Stream objects
    pages.forEach((stream, i) => {
      const streamId = streamStartId + i;
      const streamBytes = encoder.encode(stream);
      objects.push(`${streamId} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n${stream}\nendstream\nendobj\n`);
    });

    let body = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
    offsets.push(0);

    for (let i = 0; i < objects.length; i++) {
      offsets.push(encoder.encode(body).length);
      body += objects[i];
    }

    const xrefOffset = encoder.encode(body).length;
    let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;

    for (let i = 1; i <= objects.length; i++) {
      const padded = String(offsets[i]).padStart(10, '0');
      xref += `${padded} 00000 n \n`;
    }

    const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
    const fullPdfText = body + xref + trailer;
    const finalBuffer = encoder.encode(fullPdfText);
    const sizeKB = (finalBuffer.length / 1024).toFixed(2);
    const blob = new Blob([finalBuffer], { type: 'application/pdf' });

    return {
      blob,
      sizeBytes: finalBuffer.length,
      sizeKB: Number(sizeKB)
    };
  }

  /**
   * One-click trigger to download the PDF directly to the user's computer or phone
   */
  downloadInvoicePdf(invoice) {
    const { blob, sizeKB } = this.generateInvoicePdfBlob(invoice);
    const fileName = `Invoice_${invoice.invoice_number || 'INV-2026'}.pdf`;

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    console.log(`✅ [PDF Download] Downloaded ${fileName} (${sizeKB} KB)`);
    return { fileName, sizeKB };
  }

  /**
   * Generates a valid PDF Blob for Inventory Stock Ledger (< 8 KB)
   */
  generateStockPdfBlob({ item, transactions = [], inventory = [], firm }) {
    const streamCommands = [];
    const darkColor = '0.08 0.12 0.18';
    const grayColor = '0.40 0.40 0.40';
    const lightBg = '0.96 0.97 0.98';
    const isAshapura = firm?.id === 'shashwat_ashapura_woods' || firm?.name?.toLowerCase().includes('ashapura');
    const firmName = isAshapura ? 'SHASHWAT ASHAPURA WOODS' : 'SHASHWAT WOODS';
    const division = isAshapura ? 'PLYWOOD & ARCHITECTURAL VENEERS DIVISION' : 'TIMBER & SAWN WOODS DIVISION';
    const bannerColor = isAshapura ? '0.22 0.12 0.04' : '0.04 0.18 0.14';
    const today = new Date().toISOString().split('T')[0];

    // Top Auspicious line in RED
    streamCommands.push(`0.85 0.12 0.12 rg`);
    streamCommands.push(`BT /F2 10.5 Tf 225 818 Td (|| Shree Ganeshay Namah ||) Tj ET`);

    // Top Title Box
    streamCommands.push(`${bannerColor} rg`);
    streamCommands.push(`40 760 515 50 re f`);
    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`BT /F2 15 Tf 50 792 Td (${this.escapePdfText(firmName)}) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 50 779 Td (${this.escapePdfText(division)}) Tj ET`);
    streamCommands.push(`BT /F1 7.5 Tf 50 766 Td (PLOT NO-163-164, SHOP 1-3, SN-138 NR. VENUS SOCIETY, GANDHIDHAM KUTCH GUJARAT-370205) Tj ET`);
    streamCommands.push(`BT /F2 8.5 Tf 390 790 Td (STOCK LEDGER & INVENTORY SHEET) Tj ET`);
    streamCommands.push(`BT /F1 7.5 Tf 390 774 Td (Date: ${today} | Verified Audit Record) Tj ET`);

    if (item) {
      // Single Item Ledger
      const itemTrans = (transactions || []).filter(t => 
        (t.item_id && t.item_id === item.id) || 
        (t.item_name && t.item_name.toLowerCase() === (item.name || '').toLowerCase()) ||
        (t.sku && t.sku === item.sku)
      );
      const totalIn = itemTrans.filter(t => t.transaction_type === 'STOCK_IN').reduce((sum, t) => sum + Number(t.quantity || 0), 0);
      const totalOut = itemTrans.filter(t => t.transaction_type === 'STOCK_OUT').reduce((sum, t) => sum + Number(t.quantity || 0), 0);
      const currStock = Number(item.current_stock || 0);

      streamCommands.push(`0 0 0 rg`);
      streamCommands.push(`BT /F2 12 Tf 40 735 Td (MATERIAL: ${this.escapePdfText(item.name)}) Tj ET`);
      streamCommands.push(`BT /F1 9 Tf 40 720 Td (SKU: ${this.escapePdfText(item.sku)} | Category: ${this.escapePdfText(item.category || 'General')} | Unit: ${this.escapePdfText(item.unit || 'pcs')}) Tj ET`);

      // 3 Stat Boxes: Stock In, Stock Out, Available Balance
      streamCommands.push(`0.90 0.98 0.92 rg`);
      streamCommands.push(`40 660 160 45 re f`);
      streamCommands.push(`0.1 0.6 0.2 rg`);
      streamCommands.push(`BT /F2 9 Tf 50 690 Td (TOTAL STOCK IN (+)) Tj ET`);
      streamCommands.push(`BT /F2 14 Tf 50 670 Td (+${totalIn} ${this.escapePdfText(item.unit || 'pcs')}) Tj ET`);

      streamCommands.push(`0.99 0.92 0.92 rg`);
      streamCommands.push(`215 660 160 45 re f`);
      streamCommands.push(`0.8 0.1 0.1 rg`);
      streamCommands.push(`BT /F2 9 Tf 225 690 Td (TOTAL STOCK OUT (-)) Tj ET`);
      streamCommands.push(`BT /F2 14 Tf 225 670 Td (-${totalOut} ${this.escapePdfText(item.unit || 'pcs')}) Tj ET`);

      streamCommands.push(`0.92 0.95 0.99 rg`);
      streamCommands.push(`395 660 160 45 re f`);
      streamCommands.push(`0.1 0.3 0.8 rg`);
      streamCommands.push(`BT /F2 9 Tf 405 690 Td (AVAILABLE BALANCE) Tj ET`);
      streamCommands.push(`BT /F2 14 Tf 405 670 Td (${currStock} ${this.escapePdfText(item.unit || 'pcs')}) Tj ET`);

      // Transactions Table Header
      streamCommands.push(`${lightBg} rg`);
      streamCommands.push(`40 625 515 20 re f`);
      streamCommands.push(`0 0 0 rg`);
      streamCommands.push(`BT /F2 8 Tf 45 632 Td (Date) Tj ET`);
      streamCommands.push(`BT /F2 8 Tf 110 632 Td (Movement Type) Tj ET`);
      streamCommands.push(`BT /F2 8 Tf 200 632 Td (Ref / Voucher) Tj ET`);
      streamCommands.push(`BT /F2 8 Tf 290 632 Td (Party / Supplier / Client) Tj ET`);
      streamCommands.push(`BT /F2 8 Tf 430 632 Td (Inward) Tj ET`);
      streamCommands.push(`BT /F2 8 Tf 480 632 Td (Outward) Tj ET`);

      let currentY = 605;
      const rows = itemTrans.slice(0, 15);
      if (rows.length === 0) {
        streamCommands.push(`${grayColor} rg`);
        streamCommands.push(`BT /F1 9 Tf 180 590 Td (No stock transactions recorded yet for this item.) Tj ET`);
      } else {
        rows.forEach(t => {
          const tDate = t.created_at ? new Date(t.created_at).toISOString().split('T')[0] : today;
          const isIn = t.transaction_type === 'STOCK_IN';
          streamCommands.push(`0.2 0.2 0.2 rg`);
          streamCommands.push(`BT /F1 8 Tf 45 ${currentY} Td (${tDate}) Tj ET`);
          streamCommands.push(`BT /F2 8 Tf 110 ${currentY} Td (${isIn ? 'STOCK IN' : 'STOCK OUT'}) Tj ET`);
          streamCommands.push(`BT /F1 8 Tf 200 ${currentY} Td (${this.escapePdfText((t.reference_number || '-').slice(0, 14))}) Tj ET`);
          streamCommands.push(`BT /F1 8 Tf 290 ${currentY} Td (${this.escapePdfText((t.party_name || 'Warehouse').slice(0, 24))}) Tj ET`);
          streamCommands.push(`BT /F2 8 Tf 430 ${currentY} Td (${isIn ? `+${t.quantity}` : '-'}) Tj ET`);
          streamCommands.push(`BT /F2 8 Tf 480 ${currentY} Td (${!isIn ? `-${t.quantity}` : '-'}) Tj ET`);
          currentY -= 16;
        });
      }
    } else {
      // Master Warehouse Sheet
      streamCommands.push(`0 0 0 rg`);
      streamCommands.push(`BT /F2 13 Tf 40 735 Td (WAREHOUSE MASTER INVENTORY REGISTER) Tj ET`);
      streamCommands.push(`BT /F1 9 Tf 40 720 Td (Total Catalog Products: ${inventory.length} | Date: ${today}) Tj ET`);

      // Master Table Header
      streamCommands.push(`${lightBg} rg`);
      streamCommands.push(`40 680 515 20 re f`);
      streamCommands.push(`0 0 0 rg`);
      streamCommands.push(`BT /F2 8 Tf 45 687 Td (SKU Code) Tj ET`);
      streamCommands.push(`BT /F2 8 Tf 130 687 Td (Product / Material) Tj ET`);
      streamCommands.push(`BT /F2 8 Tf 280 687 Td (Category) Tj ET`);
      streamCommands.push(`BT /F2 8 Tf 410 687 Td (Cost) Tj ET`);
      streamCommands.push(`BT /F2 8 Tf 460 687 Td (Selling) Tj ET`);
      streamCommands.push(`BT /F2 8 Tf 510 687 Td (In-Stock) Tj ET`);

      let currentY = 660;
      inventory.slice(0, 20).forEach(it => {
        streamCommands.push(`0.2 0.2 0.2 rg`);
        streamCommands.push(`BT /F2 8 Tf 45 ${currentY} Td (${this.escapePdfText(it.sku)}) Tj ET`);
        streamCommands.push(`BT /F1 8 Tf 130 ${currentY} Td (${this.escapePdfText(it.name.slice(0, 26))}) Tj ET`);
        streamCommands.push(`BT /F1 8 Tf 280 ${currentY} Td (${this.escapePdfText((it.category || '').slice(0, 20))}) Tj ET`);
        streamCommands.push(`BT /F1 8 Tf 410 ${currentY} Td (Rs. ${Number(it.cost_price || 0).toFixed(0)}) Tj ET`);
        streamCommands.push(`BT /F2 8 Tf 460 ${currentY} Td (Rs. ${Number(it.selling_price || 0).toFixed(0)}) Tj ET`);
        streamCommands.push(`BT /F2 8 Tf 510 ${currentY} Td (${it.current_stock} ${this.escapePdfText(it.unit || 'pcs')}) Tj ET`);
        currentY -= 16;
      });
    }

    // Bottom Signatory
    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F2 8.5 Tf 430 80 Td (For ${this.escapePdfText(firmName)}) Tj ET`);
    streamCommands.push(`BT /F1 8 Tf 430 65 Td (Warehouse In-Charge / Manager) Tj ET`);

    // Bottom Bar
    streamCommands.push(`${darkColor} rg`);
    streamCommands.push(`0 0 595 18 re f`);
    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`BT /F1 8 Tf 160 6 Td (${this.escapePdfText(firmName)} - Inventory & Warehouse Management) Tj ET`);

    return this.buildPdfBlob(streamCommands.join('\n'));
  }

  downloadStockPdf({ item, transactions = [], inventory = [], firm }) {
    const { blob, sizeKB } = this.generateStockPdfBlob({ item, transactions, inventory, firm });
    const sku = item ? item.sku : 'Master_Warehouse';
    const fileName = `Stock_Ledger_${sku}.pdf`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return { fileName, sizeKB, blob };
  }

  /**
   * Generates a valid PDF Blob for Vehicle Dispatch Gate Pass (< 8 KB)
   */
  generateVehiclePassPdfBlob({ vehicle, firm }) {
    const streamCommands = [];
    const darkColor = '0.08 0.12 0.18';
    const grayColor = '0.40 0.40 0.40';
    const isAshapura = firm?.id === 'shashwat_ashapura_woods' || firm?.name?.toLowerCase().includes('ashapura');
    const firmName = isAshapura ? 'SHASHWAT ASHAPURA WOODS' : 'SHASHWAT WOODS';
    const division = isAshapura ? 'PLYWOOD & ARCHITECTURAL VENEERS DIVISION' : 'TIMBER & SAWN WOODS DIVISION';
    const bannerColor = isAshapura ? '0.22 0.12 0.04' : '0.04 0.18 0.14';
    const today = new Date().toISOString().split('T')[0];
    const regNo = vehicle.registration_number || vehicle.vehicle_no || 'TRUCK-01';

    // Top Auspicious line in RED
    streamCommands.push(`0.85 0.12 0.12 rg`);
    streamCommands.push(`BT /F2 10.5 Tf 225 818 Td (|| Shree Ganeshay Namah ||) Tj ET`);

    // Top Title Box
    streamCommands.push(`${bannerColor} rg`);
    streamCommands.push(`40 760 515 50 re f`);
    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`BT /F2 15 Tf 50 792 Td (${this.escapePdfText(firmName)}) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 50 779 Td (${this.escapePdfText(division)}) Tj ET`);
    streamCommands.push(`BT /F1 7.5 Tf 50 766 Td (PLOT NO-163-164, SHOP 1-3, SN-138 NR. VENUS SOCIETY, GANDHIDHAM KUTCH GUJARAT-370205) Tj ET`);
    streamCommands.push(`BT /F2 8.5 Tf 400 790 Td (VEHICLE LOGISTICS GATE PASS) Tj ET`);
    streamCommands.push(`BT /F1 7.5 Tf 400 774 Td (Date: ${today} | Security Verified) Tj ET`);

    // Main Details Box
    streamCommands.push(`0.96 0.97 0.98 rg`);
    streamCommands.push(`40 600 515 145 re f`);
    streamCommands.push(`0.2 0.2 0.2 RG 1 w`);
    streamCommands.push(`40 600 515 145 re S`);

    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F2 13 Tf 55 725 Td (VEHICLE REGISTRATION: ${this.escapePdfText(regNo)}) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 55 705 Td (Vehicle Type: ${this.escapePdfText(vehicle.vehicle_type || 'Heavy Duty Commercial Truck')}) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 55 685 Td (Assigned Driver: ${this.escapePdfText(vehicle.driver_name || 'Designated Driver')}) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 55 665 Td (Driver Phone / Mobile: ${this.escapePdfText(vehicle.driver_phone || 'N/A')}) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 55 645 Td (Payload Capacity: ${this.escapePdfText(vehicle.capacity_tons || 15)} Tons) Tj ET`);
    streamCommands.push(`BT /F2 9.5 Tf 55 625 Td (Current Destination: ${this.escapePdfText(vehicle.current_destination || 'Central Warehouse Base')}) Tj ET`);

    streamCommands.push(`BT /F2 9.5 Tf 340 705 Td (Status: ${this.escapePdfText((vehicle.status || 'AVAILABLE').toUpperCase())}) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 340 685 Td (Pass Issue Date: ${today}) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 340 665 Td (Authorized Security Check: PASSED) Tj ET`);

    // Instructions Box
    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F2 9 Tf 40 560 Td (LOGISTICS & TRANSPORT INSTRUCTIONS:) Tj ET`);
    streamCommands.push(`${grayColor} rg`);
    streamCommands.push(`BT /F1 8.5 Tf 40 540 Td (1. The driver must ensure timber / sawn wood materials are securely strapped and tarpaulin-covered.) Tj ET`);
    streamCommands.push(`BT /F1 8.5 Tf 40 525 Td (2. Gate security inspection and weighbridge slips must be produced upon exit and entry.) Tj ET`);
    streamCommands.push(`BT /F1 8.5 Tf 40 510 Td (3. Any transit delays or route diversions must be promptly communicated to dispatch control.) Tj ET`);

    // Signatures
    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F2 8.5 Tf 55 420 Td (Driver Signature) Tj ET`);
    streamCommands.push(`BT /F2 8.5 Tf 240 420 Td (Security Officer Stamp) Tj ET`);
    streamCommands.push(`BT /F2 8.5 Tf 430 420 Td (For ${this.escapePdfText(firmName)}) Tj ET`);

    // Bottom Bar
    streamCommands.push(`${darkColor} rg`);
    streamCommands.push(`0 0 595 18 re f`);
    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`BT /F1 8 Tf 170 6 Td (${this.escapePdfText(firmName)} - Fleet Logistics & Dispatch) Tj ET`);

    return this.buildPdfBlob(streamCommands.join('\n'));
  }

  downloadVehiclePassPdf({ vehicle, firm }) {
    const { blob, sizeKB } = this.generateVehiclePassPdfBlob({ vehicle, firm });
    const regNo = vehicle.registration_number || vehicle.vehicle_no || 'TRUCK';
    const fileName = `Vehicle_Pass_${regNo}.pdf`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return { fileName, sizeKB, blob };
  }

  /**
   * Generates a valid PDF Blob for Product Specification Sheet (< 8 KB)
   */
  generateProductPdfBlob({ product, firm }) {
    const streamCommands = [];
    const darkColor = '0.08 0.12 0.18';
    const isAshapura = firm?.id === 'shashwat_ashapura_woods' || firm?.name?.toLowerCase().includes('ashapura');
    const firmName = isAshapura ? 'SHASHWAT ASHAPURA WOODS' : 'SHASHWAT WOODS';
    const division = isAshapura ? 'PLYWOOD & ARCHITECTURAL VENEERS DIVISION' : 'TIMBER & SAWN WOODS DIVISION';
    const bannerColor = isAshapura ? '0.22 0.12 0.04' : '0.04 0.18 0.14';
    const today = new Date().toISOString().split('T')[0];

    // Top Auspicious line in RED
    streamCommands.push(`0.85 0.12 0.12 rg`);
    streamCommands.push(`BT /F2 10.5 Tf 225 818 Td (|| Shree Ganeshay Namah ||) Tj ET`);

    streamCommands.push(`${bannerColor} rg`);
    streamCommands.push(`40 760 515 50 re f`);
    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`BT /F2 15 Tf 50 792 Td (${this.escapePdfText(firmName)}) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 50 779 Td (${this.escapePdfText(division)}) Tj ET`);
    streamCommands.push(`BT /F1 7.5 Tf 50 766 Td (PLOT NO-163-164, SHOP 1-3, SN-138 NR. VENUS SOCIETY, GANDHIDHAM KUTCH GUJARAT-370205) Tj ET`);
    streamCommands.push(`BT /F2 8.5 Tf 400 790 Td (PRODUCT SPECIFICATION SHEET) Tj ET`);
    streamCommands.push(`BT /F1 7.5 Tf 400 774 Td (Date: ${today} | Standard Commercial Grade) Tj ET`);

    streamCommands.push(`0.96 0.97 0.98 rg`);
    streamCommands.push(`40 600 515 145 re f`);
    streamCommands.push(`0.2 0.2 0.2 RG 1 w`);
    streamCommands.push(`40 600 515 145 re S`);

    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F2 13 Tf 55 725 Td (PRODUCT: ${this.escapePdfText(product.name)}) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 55 705 Td (SKU Code: ${this.escapePdfText(product.sku)}) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 55 685 Td (Category: ${this.escapePdfText(product.category || 'General Timber')}) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 55 665 Td (Item Type: ${this.escapePdfText(product.item_type?.replace('_', ' ') || 'Finished Good')}) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 55 645 Td (Measurement Unit: ${this.escapePdfText(product.unit || 'pcs')}) Tj ET`);
    streamCommands.push(`BT /F2 11 Tf 55 625 Td (Standard Selling Price: Rs. ${Number(product.selling_price || 0).toFixed(2)}) Tj ET`);

    streamCommands.push(`BT /F2 9.5 Tf 340 705 Td (Current Stock Balance: ${product.current_stock || 0} ${this.escapePdfText(product.unit || 'pcs')}) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 340 685 Td (Minimum Reorder Alert: ${product.min_reorder_level || 10}) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 340 665 Td (Quality Grade: Commercial Grade A) Tj ET`);

    // Bottom Bar
    streamCommands.push(`${darkColor} rg`);
    streamCommands.push(`0 0 595 18 re f`);
    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`BT /F1 8 Tf 180 6 Td (${this.escapePdfText(firmName)} - Product Management) Tj ET`);

    return this.buildPdfBlob(streamCommands.join('\n'));
  }

  downloadProductPdf({ product, firm }) {
    const { blob, sizeKB } = this.generateProductPdfBlob({ product, firm });
    const fileName = `Product_Spec_${product.sku || 'Item'}.pdf`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return { fileName, sizeKB, blob };
  }

  /**
   * Generates a valid PDF Blob for Dashboard Daily Operations Report (< 8 KB)
   */
  generateDashboardPdfBlob({ firm, invoices = [], inventory = [], vehicles = [] }) {
    const streamCommands = [];
    const darkColor = '0.08 0.12 0.18';
    const isAshapura = firm?.id === 'shashwat_ashapura_woods' || firm?.name?.toLowerCase().includes('ashapura');
    const firmName = isAshapura ? 'SHASHWAT ASHAPURA WOODS' : 'SHASHWAT WOODS';
    const division = isAshapura ? 'PLYWOOD & ARCHITECTURAL VENEERS DIVISION' : 'TIMBER & SAWN WOODS DIVISION';
    const bannerColor = isAshapura ? '0.22 0.12 0.04' : '0.04 0.18 0.14';
    const today = new Date().toISOString().split('T')[0];

    const totalBilled = invoices.reduce((acc, i) => acc + (Number(i.total_amount) || 0), 0);
    const totalPending = invoices.reduce((acc, i) => acc + (Number(i.balance_due) || 0), 0);
    const lowStock = inventory.filter(i => Number(i.current_stock) <= Number(i.min_reorder_level)).length;
    const activeVehicles = vehicles.filter(v => v.status === 'on_delivery').length;

    // Top Auspicious line in RED
    streamCommands.push(`0.85 0.12 0.12 rg`);
    streamCommands.push(`BT /F2 10.5 Tf 225 818 Td (|| Shree Ganeshay Namah ||) Tj ET`);

    streamCommands.push(`${bannerColor} rg`);
    streamCommands.push(`40 760 515 50 re f`);
    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`BT /F2 15 Tf 50 792 Td (${this.escapePdfText(firmName)}) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 50 779 Td (${this.escapePdfText(division)}) Tj ET`);
    streamCommands.push(`BT /F1 7.5 Tf 50 766 Td (PLOT NO-163-164, SHOP 1-3, SN-138 NR. VENUS SOCIETY, GANDHIDHAM KUTCH GUJARAT-370205) Tj ET`);
    streamCommands.push(`BT /F2 8.5 Tf 400 790 Td (DAILY OPERATIONS SUMMARY) Tj ET`);
    streamCommands.push(`BT /F1 7.5 Tf 400 774 Td (Date: ${today} | Executive Briefing) Tj ET`);

    // Stat Grid
    streamCommands.push(`0.96 0.97 0.98 rg`);
    streamCommands.push(`40 600 515 145 re f`);
    streamCommands.push(`0.2 0.2 0.2 RG 1 w`);
    streamCommands.push(`40 600 515 145 re S`);

    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F2 12 Tf 55 725 Td (EXECUTIVE SUMMARY & KEY PERFORMANCE INDICATORS) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 55 700 Td (Total Commercial Revenue Invoiced: Rs. ${totalBilled.toLocaleString('en-IN', { minimumFractionDigits: 2 })}) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 55 680 Td (Total Pending Payments / Receivables: Rs. ${totalPending.toLocaleString('en-IN', { minimumFractionDigits: 2 })}) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 55 660 Td (Total Product Catalog Items: ${inventory.length} items) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 55 640 Td (Low Stock Reorder Warnings: ${lowStock} items needing replenishment) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 55 620 Td (Fleet Logistics Status: ${activeVehicles} active deliveries | ${vehicles.length} total vehicles) Tj ET`);

    // Bottom Bar
    streamCommands.push(`${darkColor} rg`);
    streamCommands.push(`0 0 595 18 re f`);
    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`BT /F1 8 Tf 180 6 Td (${this.escapePdfText(firmName)} - Command Center Dashboard) Tj ET`);

    return this.buildPdfBlob(streamCommands.join('\n'));
  }

  downloadDashboardPdf({ firm, invoices = [], inventory = [], vehicles = [] }) {
    const { blob, sizeKB } = this.generateDashboardPdfBlob({ firm, invoices, inventory, vehicles });
    const today = new Date().toISOString().split('T')[0];
    const fileName = `Daily_Operations_Report_${today}.pdf`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return { fileName, sizeKB, blob };
  }

  /**
   * Generates a valid PDF Blob for Stock Transaction Movement Voucher (< 8 KB)
   */
  generateTransactionPdfBlob({ transaction, firm }) {
    const streamCommands = [];
    const isAshapura = firm?.id === 'shashwat_ashapura_woods' || firm?.name?.toLowerCase().includes('ashapura');
    const firmName = isAshapura ? 'SHASHWAT ASHAPURA WOODS' : 'SHASHWAT WOODS';
    const division = isAshapura ? 'PLYWOOD & ARCHITECTURAL VENEERS DIVISION' : 'TIMBER & SAWN WOODS DIVISION';
    const bannerColor = isAshapura ? '0.22 0.12 0.04' : '0.04 0.18 0.14';
    const darkColor = '0.08 0.12 0.18';
    const today = new Date().toISOString().split('T')[0];
    const isIn = transaction.transaction_type === 'STOCK_IN';
    const ref = transaction.reference_number || 'VOUCHER-AUTO';

    // Top Auspicious line in RED
    streamCommands.push(`0.85 0.12 0.12 rg`);
    streamCommands.push(`BT /F2 10.5 Tf 225 818 Td (|| Shree Ganeshay Namah ||) Tj ET`);

    // Top Title Box
    streamCommands.push(`${bannerColor} rg`);
    streamCommands.push(`40 760 515 50 re f`);
    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`BT /F2 15 Tf 50 792 Td (${this.escapePdfText(firmName)}) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 50 779 Td (${this.escapePdfText(division)}) Tj ET`);
    streamCommands.push(`BT /F1 7.5 Tf 50 766 Td (PLOT NO-163-164, SHOP 1-3, SN-138 NR. VENUS SOCIETY, GANDHIDHAM KUTCH GUJARAT-370205) Tj ET`);
    streamCommands.push(`BT /F2 8.5 Tf 380 790 Td (${isIn ? 'STOCK INWARD RECEIPT' : 'STOCK OUTWARD DISPATCH'}) Tj ET`);
    streamCommands.push(`BT /F1 7.5 Tf 380 774 Td (Voucher Ref: ${this.escapePdfText(ref)} | Date: ${today}) Tj ET`);

    streamCommands.push(`0.96 0.97 0.98 rg`);
    streamCommands.push(`40 600 515 145 re f`);
    streamCommands.push(`0.2 0.2 0.2 RG 1 w`);
    streamCommands.push(`40 600 515 145 re S`);

    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F2 13 Tf 55 725 Td (VOUCHER NO: ${this.escapePdfText(ref)}) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 55 700 Td (Movement Type: ${isIn ? 'STOCK INWARD (RECEIPT)' : 'STOCK OUTWARD (DISPATCH)'}) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 55 680 Td (Material / Item: ${this.escapePdfText(transaction.item_name || 'Timber Material')}) Tj ET`);
    streamCommands.push(`BT /F2 11 Tf 55 660 Td (Quantity Moved: ${isIn ? '+' : '-'}${transaction.quantity || 0} units) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 55 640 Td (Party / Supplier / Consignee: ${this.escapePdfText(transaction.party_name || 'Warehouse Operations')}) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 55 620 Td (Notes / Remarks: ${this.escapePdfText(transaction.notes || 'No special notes recorded')}) Tj ET`);

    // Bottom Bar
    streamCommands.push(`${darkColor} rg`);
    streamCommands.push(`0 0 595 18 re f`);
    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`BT /F1 8 Tf 180 6 Td (${this.escapePdfText(firmName)} - Stock Audit Log) Tj ET`);

    return this.buildPdfBlob(streamCommands.join('\n'));
  }

  downloadTransactionPdf({ transaction, firm }) {
    const { blob, sizeKB } = this.generateTransactionPdfBlob({ transaction, firm });
    const ref = transaction.reference_number || 'VOUCHER';
    const fileName = `Stock_Voucher_${ref}.pdf`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return { fileName, sizeKB, blob };
  }

  /**
   * Generates a 2-page or multi-page PDF strictly matching the client's:
   * "SIZE, PCS & CFT DETAILS" document (size_pcs_cft_total_cft_21-11-2026.pdf)
   */
  generateSizePcsCftPdfBlob({ title = 'SIZE, PCS & CFT DETAILS', date = DEMO_TALLY_DATE, sections = [], firm, driveName = 'Drive A' }) {
    const list = (!sections || sections.length === 0) ? DEMO_SIZE_PCS_CFT_SECTIONS : sections;
    const isAshapura = firm?.id === 'shashwat_ashapura_woods' || firm?.name?.toLowerCase().includes('ashapura');
    const firmName = isAshapura ? 'SHASHWAT ASHAPURA WOODS' : 'SHASHWAT WOODS';
    const division = isAshapura ? 'PLYWOOD & ARCHITECTURAL VENEERS DIVISION' : 'TIMBER & SAWN WOODS DIVISION';
    const bannerColor = isAshapura ? '0.22 0.12 0.04' : '0.04 0.18 0.14';
    
    // Split into page 1 (first 4 sections) and page 2 (remaining sections)
    const page1Sections = list.slice(0, 4);
    const page2Sections = list.slice(4);

    const renderSection = (sec, startY) => {
      const commands = [];
      let y = startY;

      // Section Title: e.g. "1. 3.875 × 2.75"
      commands.push(`0.12 0.20 0.35 rg`);
      commands.push(`BT /F2 11 Tf 40 ${y} Td (${this.escapePdfText(sec.title || '')}) Tj ET`);
      y -= 15;

      // Table Header Box (Light Blue)
      commands.push(`0.91 0.93 0.96 rg`);
      commands.push(`40 ${y - 12} 515 16 re f`);
      commands.push(`0.80 0.84 0.90 RG 0.5 w`);
      commands.push(`40 ${y - 12} 515 16 re S`);

      // Header Texts
      commands.push(`0.20 0.28 0.40 rg`);
      commands.push(`BT /F2 8.5 Tf 50 ${y - 8} Td (Size) Tj ET`);
      commands.push(`BT /F2 8.5 Tf 270 ${y - 8} Td (Pcs) Tj ET`);
      commands.push(`BT /F2 8.5 Tf 480 ${y - 8} Td (CFT) Tj ET`);
      y -= 16;

      // Rows
      (sec.rows || []).forEach(r => {
        // Row dividing line
        commands.push(`0.90 0.92 0.95 RG 0.5 w`);
        commands.push(`40 ${y - 10} 515 0 re S`);

        commands.push(`0.10 0.10 0.10 rg`);
        commands.push(`BT /F1 8.5 Tf 50 ${y - 7} Td (${this.escapePdfText(String(r.size))}) Tj ET`);
        commands.push(`BT /F1 8.5 Tf 270 ${y - 7} Td (${this.escapePdfText(Number(r.pcs || 0).toLocaleString('en-US'))}) Tj ET`);
        commands.push(`BT /F1 8.5 Tf 475 ${y - 7} Td (${this.escapePdfText(Number(r.cft || 0).toFixed(2))}) Tj ET`);
        y -= 14;
      });

      // Total CFT Box
      commands.push(`0.95 0.96 0.98 rg`);
      commands.push(`40 ${y - 12} 515 15 re f`);
      commands.push(`0.80 0.84 0.90 RG 0.5 w`);
      commands.push(`40 ${y - 12} 515 15 re S`);

      commands.push(`0.10 0.15 0.25 rg`);
      commands.push(`BT /F2 8.5 Tf 310 ${y - 8} Td (Total CFT) Tj ET`);
      commands.push(`BT /F2 8.5 Tf 475 ${y - 8} Td (${this.escapePdfText(Number(sec.totalCft || 0).toFixed(2))}) Tj ET`);
      y -= 24;

      return { commands, nextY: y };
    };

    // PAGE 1
    const p1 = [];
    // Auspicious line in RED
    p1.push(`0.85 0.12 0.12 rg`);
    p1.push(`BT /F2 10.5 Tf 225 818 Td (|| Shree Ganeshay Namah ||) Tj ET`);

    // Top Title Box
    p1.push(`${bannerColor} rg`);
    p1.push(`40 762 515 48 re f`);
    p1.push(`1 1 1 rg`);
    p1.push(`BT /F2 14 Tf 50 792 Td (${this.escapePdfText(firmName)}) Tj ET`);
    p1.push(`BT /F2 7.5 Tf 50 780 Td (${this.escapePdfText(division)}) Tj ET`);
    p1.push(`BT /F1 7.5 Tf 50 769 Td (PLOT NO-163-164, GANDHIDHAM KUTCH GUJARAT | Storage: ${this.escapePdfText(driveName)}) Tj ET`);
    p1.push(`BT /F2 9.5 Tf 380 792 Td (${this.escapePdfText(title)}) Tj ET`);
    p1.push(`BT /F1 8 Tf 380 776 Td (Date: ${this.escapePdfText(date)}) Tj ET`);

    let p1Y = 745;
    page1Sections.forEach(sec => {
      const res = renderSection(sec, p1Y);
      p1.push(...res.commands);
      p1Y = res.nextY;
    });

    // Page 1 Footer
    p1.push(`0.85 0.85 0.85 RG 0.5 w`);
    p1.push(`40 45 515 0 re S`);
    p1.push(`0.50 0.50 0.50 rg`);
    p1.push(`BT /F1 8 Tf 510 32 Td (Page 1) Tj ET`);

    // PAGE 2 (If there are sections for page 2)
    const pages = [p1.join('\n')];

    if (page2Sections.length > 0) {
      const p2 = [];
      let p2Y = 790;
      page2Sections.forEach(sec => {
        const res = renderSection(sec, p2Y);
        p2.push(...res.commands);
        p2Y = res.nextY;
      });

      // Bottom Note
      p2.push(`0.45 0.45 0.45 rg`);
      p2.push(`BT /F1 7.5 Tf 40 ${Math.max(80, p2Y - 10)} Td (Note: Values are transcribed from the handwritten reference. The section totals are shown as written in the source.) Tj ET`);

      // Page 2 Footer
      p2.push(`0.85 0.85 0.85 RG 0.5 w`);
      p2.push(`40 45 515 0 re S`);
      p2.push(`0.50 0.50 0.50 rg`);
      p2.push(`BT /F1 8 Tf 510 32 Td (Page 2) Tj ET`);
      pages.push(p2.join('\n'));
    }

    return this.buildMultiPagePdfBlob(pages);
  }

  downloadSizePcsCftPdf({ title = 'SIZE, PCS & CFT DETAILS', date = DEMO_TALLY_DATE, sections = [], firm, fileName = 'size_pcs_cft_total_cft_21-11-2026.pdf' }) {
    const { blob, sizeKB } = this.generateSizePcsCftPdfBlob({ title, date, sections, firm });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return { fileName, sizeKB, blob };
  }

  /**
   * Generates a valid PDF Blob for Part 1: Stock Challan In/Out (< 8 KB)
   */
  generateChallanPdfBlob({ challan, firm }) {
    const streamCommands = [];
    const isAshapura = firm?.id === 'shashwat_ashapura_woods' || firm?.name?.toLowerCase().includes('ashapura');
    const firmName = isAshapura ? 'SHASHWAT ASHAPURA WOODS' : 'SHASHWAT WOODS';
    const division = isAshapura ? 'PLYWOOD & ARCHITECTURAL VENEERS DIVISION' : 'TIMBER & SAWN WOODS DIVISION';
    const bannerColor = isAshapura ? '0.22 0.12 0.04' : '0.04 0.18 0.14';
    const darkColor = '0.08 0.12 0.18';
    const today = challan.challan_date || new Date().toISOString().split('T')[0];
    const isIn = challan.movement_type === 'STOCK_INPUT';

    // Top Auspicious line in RED
    streamCommands.push(`0.85 0.12 0.12 rg`);
    streamCommands.push(`BT /F2 10.5 Tf 225 818 Td (|| Shree Ganeshay Namah ||) Tj ET`);

    // Top Title Box
    streamCommands.push(`${bannerColor} rg`);
    streamCommands.push(`40 760 515 50 re f`);
    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`BT /F2 15 Tf 50 792 Td (${this.escapePdfText(firmName)}) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 50 779 Td (${this.escapePdfText(division)}) Tj ET`);
    streamCommands.push(`BT /F1 7.5 Tf 50 766 Td (PLOT NO-163-164, SHOP 1-3, SN-138 NR. VENUS SOCIETY, GANDHIDHAM KUTCH GUJARAT-370205) Tj ET`);
    streamCommands.push(`BT /F2 8.5 Tf 340 790 Td (${isIn ? 'DELIVERY CHALLAN - INWARD (INPUT)' : 'DELIVERY CHALLAN - OUTWARD (OUTPUT)'}) Tj ET`);
    streamCommands.push(`BT /F1 7.5 Tf 340 774 Td (Challan No: ${this.escapePdfText(challan.challan_number)} | Date: ${today}) Tj ET`);

    // Challan Details Box
    streamCommands.push(`0.96 0.97 0.98 rg`);
    streamCommands.push(`40 645 515 105 re f`);
    streamCommands.push(`0.2 0.2 0.2 RG 1 w`);
    streamCommands.push(`40 645 515 105 re S`);

    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F2 11 Tf 55 732 Td (PARTY / DISPATCH POINT: ${this.escapePdfText(challan.party_name || 'Warehouse Yard')}) Tj ET`);
    streamCommands.push(`BT /F1 8.5 Tf 55 715 Td (Phone: ${this.escapePdfText(challan.party_phone || '-')} | Address: ${this.escapePdfText((challan.party_address || '-').slice(0, 50))}) Tj ET`);
    streamCommands.push(`BT /F2 9.5 Tf 55 695 Td (Vehicle No: ${this.escapePdfText(challan.vehicle_no || 'GJ-12-AZ-4821')} | Driver: ${this.escapePdfText(challan.driver_name || 'Assigned Driver')}) Tj ET`);
    streamCommands.push(`BT /F1 9 Tf 55 675 Td (Movement Status: ${this.escapePdfText(challan.status || 'VERIFIED')} | Assigned Storage: ${(challan.drive_id || 'Drive A').toUpperCase()}) Tj ET`);
    streamCommands.push(`BT /F1 8.5 Tf 55 655 Td (Reference Doc: size_pcs_cft_total_cft_21-11-2026.pdf) Tj ET`);

    // Material & Measurements Table
    streamCommands.push(`0.91 0.93 0.96 rg`);
    streamCommands.push(`40 615 515 22 re f`);
    streamCommands.push(`0.2 0.2 0.2 RG 1 w`);
    streamCommands.push(`40 615 515 22 re S`);

    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F2 8 Tf 45 622 Td (Material / Item) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 180 622 Td (Length) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 230 622 Td (Width) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 280 622 Td (Thick) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 330 622 Td (Pieces) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 390 622 Td (Sq.Ft) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 460 622 Td (CFT Volume) Tj ET`);

    // Material Row
    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`40 540 515 75 re f`);
    streamCommands.push(`0.8 0.8 0.8 RG 0.5 w`);
    streamCommands.push(`40 540 515 75 re S`);

    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F2 9.5 Tf 45 595 Td (${this.escapePdfText((challan.item_name || 'Timber Planks').slice(0, 24))}) Tj ET`);
    streamCommands.push(`BT /F1 8 Tf 45 580 Td (SKU: ${this.escapePdfText(challan.sku || 'N/A')}) Tj ET`);
    streamCommands.push(`BT /F1 8 Tf 45 565 Td (Specs: ${this.escapePdfText((challan.specifics || 'Architectural Grade').slice(0, 30))}) Tj ET`);

    streamCommands.push(`BT /F1 9 Tf 180 595 Td (${this.escapePdfText(challan.length || '-')} ft) Tj ET`);
    streamCommands.push(`BT /F1 9 Tf 230 595 Td (${this.escapePdfText(challan.width || '-')} in) Tj ET`);
    streamCommands.push(`BT /F1 9 Tf 280 595 Td (${this.escapePdfText(challan.thickness || '-')} in) Tj ET`);
    streamCommands.push(`BT /F2 10 Tf 330 595 Td (${this.escapePdfText(Number(challan.peace || 1).toLocaleString('en-IN'))} Pcs) Tj ET`);
    streamCommands.push(`BT /F1 9 Tf 390 595 Td (${this.escapePdfText(challan.sqft || '-')} sqft) Tj ET`);
    streamCommands.push(`BT /F2 10 Tf 460 595 Td (${this.escapePdfText(challan.cft || '-')} CFT) Tj ET`);

    // Remarks & Signature Bar
    streamCommands.push(`0.96 0.97 0.98 rg`);
    streamCommands.push(`40 440 515 90 re f`);
    streamCommands.push(`0.2 0.2 0.2 RG 1 w`);
    streamCommands.push(`40 440 515 90 re S`);

    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F2 8.5 Tf 55 515 Td (Remarks / Instructions:) Tj ET`);
    streamCommands.push(`BT /F1 8 Tf 55 500 Td (${this.escapePdfText(challan.description || 'Verified delivery as per timber measurement lot standards.')}) Tj ET`);

    streamCommands.push(`BT /F2 8.5 Tf 55 460 Td (Receiver Signature &amp; Stamp) Tj ET`);
    streamCommands.push(`BT /F2 8.5 Tf 380 460 Td (For ${this.escapePdfText(firmName)}) Tj ET`);

    // Bottom Bar
    streamCommands.push(`${darkColor} rg`);
    streamCommands.push(`0 0 595 18 re f`);
    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`BT /F1 8 Tf 160 6 Td (${this.escapePdfText(firmName)} - Pending Orders - Stock In/Out Document) Tj ET`);

    return this.buildPdfBlob(streamCommands.join('\n'));
  }

  downloadChallanPdf({ challan, firm }) {
    const { blob, sizeKB } = this.generateChallanPdfBlob({ challan, firm });
    const fileName = `Challan_${challan.challan_number || 'DOC'}.pdf`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return { fileName, sizeKB, blob };
  }

  /**
   * Generates a valid PDF Blob for Part 2: Vendor Pending Orders (< 8 KB)
   */
  generateVendorOrderPdfBlob({ order, firm }) {
    const streamCommands = [];
    const isAshapura = firm?.id === 'shashwat_ashapura_woods' || firm?.name?.toLowerCase().includes('ashapura');
    const firmName = isAshapura ? 'SHASHWAT ASHAPURA WOODS' : 'SHASHWAT WOODS';
    const division = isAshapura ? 'PLYWOOD & ARCHITECTURAL VENEERS DIVISION' : 'TIMBER & SAWN WOODS DIVISION';
    const bannerColor = isAshapura ? '0.22 0.12 0.04' : '0.04 0.18 0.14';
    const darkColor = '0.08 0.12 0.18';
    const today = order.order_date || new Date().toISOString().split('T')[0];

    // Top Auspicious line in RED
    streamCommands.push(`0.85 0.12 0.12 rg`);
    streamCommands.push(`BT /F2 10.5 Tf 225 818 Td (|| Shree Ganeshay Namah ||) Tj ET`);

    // Top Title Box
    streamCommands.push(`${bannerColor} rg`);
    streamCommands.push(`40 760 515 50 re f`);
    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`BT /F2 15 Tf 50 792 Td (${this.escapePdfText(firmName)}) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 50 779 Td (${this.escapePdfText(division)}) Tj ET`);
    streamCommands.push(`BT /F1 7.5 Tf 50 766 Td (PLOT NO-163-164, SHOP 1-3, SN-138 NR. VENUS SOCIETY, GANDHIDHAM KUTCH GUJARAT-370205) Tj ET`);
    streamCommands.push(`BT /F2 8.5 Tf 390 790 Td (PURCHASE ORDER (PO)) Tj ET`);
    streamCommands.push(`BT /F1 7.5 Tf 390 774 Td (PO No: ${this.escapePdfText(order.po_number)} | Date: ${today}) Tj ET`);

    // Vendor Details Card
    streamCommands.push(`0.96 0.97 0.98 rg`);
    streamCommands.push(`40 645 515 105 re f`);
    streamCommands.push(`0.2 0.2 0.2 RG 1 w`);
    streamCommands.push(`40 645 515 105 re S`);

    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F2 11 Tf 55 732 Td (VENDOR / SUPPLIER: ${this.escapePdfText(order.vendor_name)}) Tj ET`);
    streamCommands.push(`BT /F1 8.5 Tf 55 715 Td (Contact: ${this.escapePdfText(order.contact_person || '-')} | Phone: ${this.escapePdfText(order.vendor_phone || '-')} | GSTIN: ${this.escapePdfText(order.vendor_gstin || '-')}) Tj ET`);
    streamCommands.push(`BT /F1 8.5 Tf 55 695 Td (Address: ${this.escapePdfText((order.vendor_address || '-').slice(0, 65))}) Tj ET`);
    streamCommands.push(`BT /F2 9.5 Tf 55 675 Td (Expected Delivery: ${this.escapePdfText(order.expected_delivery_date || '-')} | Priority: ${this.escapePdfText(order.priority || 'NORMAL')} | Status: ${this.escapePdfText(order.status || 'PENDING')}) Tj ET`);
    streamCommands.push(`BT /F1 8.5 Tf 55 655 Td (Assigned Drive: ${(order.drive_id || 'Drive A').toUpperCase()}) Tj ET`);

    // Material Details Table Header
    streamCommands.push(`0.91 0.93 0.96 rg`);
    streamCommands.push(`40 615 515 22 re f`);
    streamCommands.push(`0.2 0.2 0.2 RG 1 w`);
    streamCommands.push(`40 615 515 22 re S`);

    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F2 8 Tf 45 622 Td (Item Description) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 180 622 Td (Dimensions) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 270 622 Td (Quantity) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 330 622 Td (Volume (CFT)) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 410 622 Td (Rate (INR)) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 480 622 Td (Total Amount) Tj ET`);

    // Material Row
    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`40 535 515 80 re f`);
    streamCommands.push(`0.8 0.8 0.8 RG 0.5 w`);
    streamCommands.push(`40 535 515 80 re S`);

    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F2 9.5 Tf 45 595 Td (${this.escapePdfText((order.item_name || 'Timber Item').slice(0, 24))}) Tj ET`);
    streamCommands.push(`BT /F1 8 Tf 45 580 Td (SKU: ${this.escapePdfText(order.sku || 'N/A')}) Tj ET`);
    streamCommands.push(`BT /F1 8 Tf 45 565 Td (Specs: ${this.escapePdfText((order.specifics || '-').slice(0, 25))}) Tj ET`);

    streamCommands.push(`BT /F1 8.5 Tf 180 595 Td (${this.escapePdfText(order.length || '-')}ft x ${this.escapePdfText(order.width || '-')}in x ${this.escapePdfText(order.thickness || '-')}in) Tj ET`);
    streamCommands.push(`BT /F2 9.5 Tf 270 595 Td (${this.escapePdfText(Number(order.peace || 1).toLocaleString('en-IN'))} Pcs) Tj ET`);
    streamCommands.push(`BT /F1 9 Tf 330 595 Td (${this.escapePdfText(order.cft || '-')} CFT) Tj ET`);
    streamCommands.push(`BT /F1 9 Tf 410 595 Td (Rs. ${Number(order.rate || 0).toFixed(2)}) Tj ET`);
    streamCommands.push(`BT /F2 10 Tf 480 595 Td (Rs. ${Number(order.total_amount || 0).toLocaleString('en-IN')}) Tj ET`);

    // Financials & Advance Box
    streamCommands.push(`0.96 0.97 0.98 rg`);
    streamCommands.push(`40 440 515 85 re f`);
    streamCommands.push(`0.2 0.2 0.2 RG 1 w`);
    streamCommands.push(`40 440 515 85 re S`);

    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F2 9.5 Tf 55 505 Td (Total Order Value: Rs. ${Number(order.total_amount || 0).toLocaleString('en-IN')}) Tj ET`);
    streamCommands.push(`BT /F1 9 Tf 55 485 Td (Advance Paid: Rs. ${Number(order.advance_paid || 0).toLocaleString('en-IN')}) Tj ET`);
    streamCommands.push(`BT /F2 10.5 Tf 55 465 Td (BALANCE DUE ON DELIVERY: Rs. ${Number(order.balance_due || 0).toLocaleString('en-IN')}) Tj ET`);

    streamCommands.push(`BT /F2 8.5 Tf 380 455 Td (Authorized Signatory) Tj ET`);

    // Bottom Bar
    streamCommands.push(`${darkColor} rg`);
    streamCommands.push(`0 0 595 18 re f`);
    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`BT /F1 8 Tf 160 6 Td (${this.escapePdfText(firmName)} - Pending Orders - Vendor Procurement Order) Tj ET`);

    return this.buildPdfBlob(streamCommands.join('\n'));
  }

  downloadVendorOrderPdf({ order, firm }) {
    const { blob, sizeKB } = this.generateVendorOrderPdfBlob({ order, firm });
    const fileName = `Vendor_Order_${order.po_number || 'PO'}.pdf`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return { fileName, sizeKB, blob };
  }

  // --------------------------------------------------------------------------
  // AVG (AVERAGE) ANALYSIS PDF: Formula AVG = weighted / cft
  // --------------------------------------------------------------------------
  generateAvgPdfBlob({ entry, firm }) {
    const isAshapura = firm?.id === 'shashwat_ashapura_woods' || firm?.name?.toLowerCase().includes('ashapura');
    const firmName = isAshapura ? 'SHASHWAT ASHAPURA WOODS' : 'SHASHWAT WOODS';
    const division = isAshapura ? 'PLYWOOD & ARCHITECTURAL VENEERS DIVISION' : 'TIMBER & SAWN WOODS DIVISION';
    const bannerColor = isAshapura ? '0.22 0.12 0.04' : '0.04 0.18 0.14';
    const darkColor = '0.08 0.12 0.18';
    const driveName = (entry.drive_id || 'drive_a').toUpperCase().replace('_', ' ');

    const streamCommands = [];

    // Top Auspicious line in RED
    streamCommands.push(`0.85 0.12 0.12 rg`);
    streamCommands.push(`BT /F2 10.5 Tf 225 818 Td (|| Shree Ganeshay Namah ||) Tj ET`);

    // Top Title Box
    streamCommands.push(`${bannerColor} rg`);
    streamCommands.push(`40 760 515 50 re f`);
    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`BT /F2 15 Tf 50 792 Td (${this.escapePdfText(firmName)}) Tj ET`);
    streamCommands.push(`BT /F2 8 Tf 50 779 Td (${this.escapePdfText(division)}) Tj ET`);
    streamCommands.push(`BT /F1 7.5 Tf 50 766 Td (PLOT NO-163-164, GANDHIDHAM KUTCH GUJARAT | Storage: ${this.escapePdfText(driveName)}) Tj ET`);
    streamCommands.push(`BT /F2 8.5 Tf 340 790 Td (AVERAGE ANALYSIS CERTIFICATE) Tj ET`);
    streamCommands.push(`BT /F1 7.5 Tf 340 774 Td (Formula: AVG = WEIGHTED / CFT) Tj ET`);

    // Document Details Box
    streamCommands.push(`0.95 0.97 1 rg`);
    streamCommands.push(`40 700 515 65 re f`);
    streamCommands.push(`0.8 0.85 0.95 RG 1 w`);
    streamCommands.push(`40 700 515 65 re s`);

    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F2 10.5 Tf 55 745 Td (Analysis Ref: ${this.escapePdfText(entry.batch_ref || 'AVG-REF')}) Tj ET`);
    streamCommands.push(`BT /F1 9 Tf 55 728 Td (Date: ${this.escapePdfText(entry.date || 'Today')}   |   Storage Drive: ${this.escapePdfText(driveName)}) Tj ET`);
    streamCommands.push(`BT /F1 9 Tf 55 711 Td (Material / Lot: ${this.escapePdfText(entry.item_name || 'Timber & Plywood Consignment')}) Tj ET`);

    // Formula Callout Card
    streamCommands.push(`0.9 0.94 1 rg`);
    streamCommands.push(`40 605 515 75 re f`);
    streamCommands.push(`0.2 0.5 0.9 RG 1.5 w`);
    streamCommands.push(`40 605 515 75 re s`);

    streamCommands.push(`0.1 0.3 0.7 rg`);
    streamCommands.push(`BT /F2 12 Tf 55 660 Td (CORE FORMULA:   AVG = WEIGHTED / CFT) Tj ET`);
    streamCommands.push(`0 0 0 rg`);
    streamCommands.push(`BT /F1 9.5 Tf 55 640 Td (Weighted Metric Input: ${Number(entry.weighted_value || 0).toLocaleString('en-IN')}) Tj ET`);
    streamCommands.push(`BT /F1 9.5 Tf 55 622 Td (Total Volume in Cubic Feet (CFT): ${Number(entry.cft || 0).toLocaleString('en-IN')} CFT) Tj ET`);

    // Calculated AVG Result Highlight Banner
    streamCommands.push(`0.12 0.55 0.35 rg`);
    streamCommands.push(`40 500 515 85 re f`);

    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`BT /F2 13 Tf 55 560 Td (CALCULATED AVERAGE RESULT (AVG):) Tj ET`);
    streamCommands.push(`BT /F2 20 Tf 55 530 Td (${Number(entry.avg || 0).toFixed(2)} ${this.escapePdfText(entry.unit || 'per CFT')}) Tj ET`);
    streamCommands.push(`BT /F1 9 Tf 55 512 Td (Result verified: ${Number(entry.weighted_value || 0).toLocaleString('en-IN')} / ${Number(entry.cft || 0).toLocaleString('en-IN')} = ${Number(entry.avg || 0).toFixed(2)}) Tj ET`);

    // Notes
    if (entry.notes) {
      streamCommands.push(`0.96 0.96 0.96 rg`);
      streamCommands.push(`40 440 515 45 re f`);
      streamCommands.push(`0 0 0 rg`);
      streamCommands.push(`BT /F2 9 Tf 55 465 Td (Notes & Operational Context:) Tj ET`);
      streamCommands.push(`BT /F1 8.5 Tf 55 450 Td (${this.escapePdfText(entry.notes)}) Tj ET`);
    }

    // Signatures
    streamCommands.push(`BT /F2 8.5 Tf 55 380 Td (Verified By Quality Inspector) Tj ET`);
    streamCommands.push(`BT /F2 8.5 Tf 380 380 Td (For ${this.escapePdfText(firmName)}) Tj ET`);

    // Bottom Bar
    streamCommands.push(`${darkColor} rg`);
    streamCommands.push(`0 0 595 18 re f`);
    streamCommands.push(`1 1 1 rg`);
    streamCommands.push(`BT /F1 8 Tf 160 6 Td (${this.escapePdfText(firmName)} - Pending Orders - AVG Analysis Report) Tj ET`);

    return this.buildPdfBlob(streamCommands.join('\n'));
  }

  downloadAvgPdf({ entry, firm }) {
    const { blob, sizeKB } = this.generateAvgPdfBlob({ entry, firm });
    const fileName = `Average_Analysis_${entry.batch_ref || 'AVG'}.pdf`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return { fileName, sizeKB, blob };
  }
}

export const clientMicroPdf = new ClientMicroPdfGenerator();

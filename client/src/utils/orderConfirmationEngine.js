// ==============================================================================
// SHASHWAT GROUP SAAS CRM - ORDER CONFIRMATION (OC) ENGINE
// Generates official Order Confirmation documents matching sample specs:
// Dimensions (W" x T" x L'), Pcs, CFT, Rate, Loading, CGST, SGST, TCS & Payment Terms
// ==============================================================================

import { excelExporter } from './excelExport';
import { driveService } from '../services/driveService';

export const orderConfirmationEngine = {
  // Generate sequential OC Number: e.g. OC/26-27/0130
  generateOcNumber() {
    const yearCode = '26-27';
    let seq = 130;
    try {
      const stored = localStorage.getItem('shashwat_oc_seq');
      if (stored) {
        seq = parseInt(stored, 10) + 1;
      }
    } catch (e) {}
    localStorage.setItem('shashwat_oc_seq', String(seq));
    return `OC/${yearCode}/${String(seq).padStart(4, '0')}`;
  },

  // Generate Quote Reference: e.g. Q/26-27/0130
  generateQuoteReference(ocNumber, dateStr) {
    const numPart = (ocNumber || '').replace('OC/', 'Q/');
    const d = dateStr || new Date().toISOString().split('T')[0];
    return `Against Quote: ${numPart} dated ${d}`;
  },

  // Calculate full financial breakdown
  calculateTotals(items = [], loadingRate = 5, taxRate = 18, tcsRate = 2) {
    let totalPcs = 0;
    let totalCft = 0;
    let materialAmount = 0;

    const computedItems = items.map((item, idx) => {
      const pcs = Number(item.pieces || item.pcs || 0);
      let cft = Number(item.cft || 0);

      // If CFT not given, calculate from W" x T" x L'
      if (!cft && item.length && item.width) {
        const lFeet = parseFloat(item.length) || 0;
        const wInch = parseFloat(item.width) || 0;
        const tInch = parseFloat(item.thickness || 1) || 1;
        // Timber formula: Length(ft) * Width(in) * Thickness(in) / 144 * pieces
        cft = parseFloat(((lFeet * wInch * tInch * pcs) / 144).toFixed(2));
      }

      const rate = Number(item.rate || 0);
      const amount = Number(item.amount || (cft ? cft * rate : pcs * rate) || 0);

      totalPcs += pcs;
      totalCft += cft;
      materialAmount += amount;

      return {
        srNo: idx + 1,
        species: item.species || item.itemName || item.name || 'Nz/pine',
        width: item.width ? (String(item.width).includes('"') ? item.width : `${item.width}"`) : '4.0"',
        thickness: item.thickness ? (String(item.thickness).includes('"') ? item.thickness : `${item.thickness}"`) : '1.0"',
        length: item.length ? (String(item.length).includes("'") ? item.length : `${item.length}'`) : "16.0'",
        pcs,
        cft: parseFloat(cft.toFixed(2)),
        rate,
        amount: parseFloat(amount.toFixed(2))
      };
    });

    totalCft = parseFloat(totalCft.toFixed(2));
    materialAmount = Math.round(materialAmount);

    const loadingAmount = Math.round(totalCft * loadingRate);
    const taxableBase = materialAmount + loadingAmount;

    // GST: CGST (9%) + SGST (9%)
    const cgst = Math.round(taxableBase * (taxRate / 200));
    const sgst = Math.round(taxableBase * (taxRate / 200));

    // TCS (2% as per IT Rules for Timber on invoice total)
    const tcs = Math.round((taxableBase + cgst + sgst) * (tcsRate / 100));

    const grandTotal = taxableBase + cgst + sgst + tcs;

    return {
      items: computedItems,
      totalPcs,
      totalCft,
      materialAmount,
      loadingRate,
      loadingAmount,
      cgst,
      sgst,
      tcs,
      tcsRate,
      grandTotal
    };
  },

  // Save to active cloud drive
  async saveToCloudDrive(ocData, preferredDrive = 'drive_a') {
    try {
      const ocNo = ocData.ocNumber || 'OC-Draft';
      const fileName = `Order_Confirmation_${ocNo.replace(/\//g, '-')}.pdf`;
      
      const filePayload = {
        name: fileName,
        file_name: fileName,
        file_type: 'ORDER_CONFIRMATION_PDF',
        file_size_kb: 45,
        folder_category: 'Order Confirmations',
        reference_number: ocNo,
        notes: `Order Confirmation for ${ocData.customerName || 'Customer'} - Amount: ₹${ocData.grandTotal || 0}`
      };

      const result = await driveService.saveGeneratedDoc(filePayload, preferredDrive);
      return result;
    } catch (e) {
      console.warn('Error saving OC to cloud drive:', e);
      return null;
    }
  },

  // Format WhatsApp Share message
  formatWhatsAppText(ocData) {
    const firmName = ocData.firmName || 'Shashwat Woods';
    const lines = [
      `॥ श्री गणेशाय नमः ॥`,
      `*${firmName.toUpperCase()} - ORDER CONFIRMATION*`,
      `---------------------------------------`,
      `*OC Number:* ${ocData.ocNumber}`,
      `*OC Date:* ${ocData.ocDate}`,
      `*Delivery Term:* ${ocData.deliveryDays || '7 working days'}`,
      `*Customer:* ${ocData.customerName}`,
      `*State:* ${ocData.state || 'Gujarat'}`,
      `*Reference:* ${ocData.againstQuote || 'N/A'}`,
      `---------------------------------------`,
      `*ORDER SUMMARY:*`,
      `• Total Quantity: ${ocData.totalPcs} Pcs`,
      `• Total Volume: ${ocData.totalCft} CFT`,
      `• Material Amount: ₹${(ocData.materialAmount || 0).toLocaleString('en-IN')}`,
      `• Loading Charges: ₹${(ocData.loadingAmount || 0).toLocaleString('en-IN')}`,
      `• CGST (9%): ₹${(ocData.cgst || 0).toLocaleString('en-IN')}`,
      `• SGST (9%): ₹${(ocData.sgst || 0).toLocaleString('en-IN')}`,
      `• TCS (${ocData.tcsRate || 2}%): ₹${(ocData.tcs || 0).toLocaleString('en-IN')}`,
      `---------------------------------------`,
      `*GRAND TOTAL:* ₹${(ocData.grandTotal || 0).toLocaleString('en-IN')}`,
      `*Payment Terms:* ${ocData.paymentTerms || '45 days from date of dispatch'}`,
      `---------------------------------------`,
      `_Official digitally confirmed document by Shashwat Group._`
    ];

    return encodeURIComponent(lines.join('\n'));
  }
};

export default orderConfirmationEngine;

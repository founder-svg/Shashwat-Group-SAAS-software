/**
 * Universal Multi-Module WhatsApp PDF Dispatcher
 * Ensures EVERY WhatsApp share across all Shashwat Group CRM modules
 * generates and attaches/downloads an official vector .pdf document
 * instead of plain text messages.
 */
import { clientMicroPdf } from './microPdfGenerator';

const formatTargetPhone = (phone = '') => {
  const cleanPhone = String(phone || '').replace(/\D/g, '');
  if (!cleanPhone) return '';
  return cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
};

export const moduleWhatsApp = {
  /**
   * Core PDF-First WhatsApp Dispatcher:
   * 1. Attempts Web Share API with real File([blob], fileName, { type: 'application/pdf' })
   *    when sharing directly without a locked desktop chat target.
   * 2. Downloads the .pdf file cleanly and opens the WhatsApp chat with a short PDF attachment caption.
   */
  async dispatchPdf({ blob, fileName, caption = '', phone = '' }) {
    const safeName = fileName || 'Shashwat_Document.pdf';
    const target = formatTargetPhone(phone);
    const shortNote = caption
      ? `${caption}\n\n`
      : '';
    const attachText = `📎 *PDF Document Attached:* ${safeName}\n${shortNote}_Please check / attach the downloaded ${safeName} file in this chat._`;

    try {
      if (typeof File !== 'undefined' && typeof navigator !== 'undefined' && !target && navigator.canShare) {
        const pdfFile = new File([blob], safeName, { type: 'application/pdf' });
        if (navigator.canShare({ files: [pdfFile] })) {
          await navigator.share({
            title: safeName,
            text: attachText,
            files: [pdfFile]
          });
          return { mode: 'native_file_share', fileName: safeName };
        }
      }
    } catch (err) {
      if (err?.name === 'AbortError') {
        return { mode: 'cancelled', fileName: safeName };
      }
      console.warn('Web Share PDF fallback to download + WhatsApp chat:', err);
    }

    // Download the real PDF binary so user can drop/attach it directly into the opened WhatsApp chat
    if (blob) {
      clientMicroPdf.triggerBlobDownload(blob, safeName);
    }

    if (typeof window !== 'undefined' && window.open) {
      const encoded = encodeURIComponent(attachText);
      const url = target
        ? `https://api.whatsapp.com/send?phone=${target}&text=${encoded}`
        : `https://api.whatsapp.com/send?text=${encoded}`;
      window.open(url, '_blank');
    }

    return { mode: 'download_and_whatsapp', fileName: safeName };
  },

  /**
   * Order Confirmation (OC) PDF Dispatch
   */
  shareOrderConfirmation(ocData = {}, firm = null, phone = '') {
    const firmName = ocData.firmName || firm?.name || 'Shashwat Woods';
    const ocNo = ocData.ocNumber || 'OC-Draft';
    const safeNo = ocNo.replace(/[^\w.-]+/g, '-');
    const fileName = `Order_Confirmation_${safeNo}.pdf`;
    const { blob, sizeKB } = clientMicroPdf.generateOrderConfirmationPdfBlob({ ocData, firm });
    const caption = `🏢 *${firmName}*\n📋 *Order Confirmation:* ${ocNo}\n👤 *Customer:* ${ocData.customerName || 'Customer'}\n💰 *Grand Total:* ₹${Number(ocData.grandTotal || 0).toLocaleString('en-IN')}`;
    this.dispatchPdf({ blob, fileName, caption, phone: phone || ocData.customerPhone || '' });
    return { fileName, sizeKB, blob };
  },

  /**
   * Pending Order PDF Dispatch (Challan In/Out or Vendor PO)
   */
  sharePendingOrder({ type = 'challan', data = {}, firm = null }) {
    const firmName = firm?.name || 'Shashwat Group';
    if (type === 'challan') {
      const no = data.challan_number || 'DOC';
      const fileName = `Challan_${no}.pdf`;
      const { blob, sizeKB } = clientMicroPdf.generateChallanPdfBlob({ challan: data, firm });
      const caption = `🏢 *${firmName}*\n📄 *Delivery Challan:* ${no}\n👤 *Party:* ${data.party_name || '-'}\n🪵 *Item:* ${data.item_name || '-'}`;
      this.dispatchPdf({ blob, fileName, caption, phone: data.party_phone || data.contact_phone || '' });
      return { fileName, sizeKB, blob };
    }
    const poNo = data.po_number || data.order_number || 'PO';
    const fileName = `Vendor_Order_${poNo}.pdf`;
    const { blob, sizeKB } = clientMicroPdf.generateVendorOrderPdfBlob({ order: data, firm });
    const caption = `🏢 *${firmName}*\n📋 *Purchase Order:* ${poNo}\n🏭 *Vendor:* ${data.vendor_name || '-'}\n💰 *Total:* ₹${Number(data.total_amount || 0).toLocaleString('en-IN')}`;
    this.dispatchPdf({ blob, fileName, caption, phone: data.vendor_phone || '' });
    return { fileName, sizeKB, blob };
  },

  /**
   * Pending Orders AVG Analysis Report PDF Dispatch
   */
  shareAvgReport({ entry = {}, firm = null }) {
    const firmName = firm?.name || 'Shashwat Group';
    const ref = entry.batch_ref || 'AVG';
    const fileName = `Average_Analysis_${ref}.pdf`;
    const { blob, sizeKB } = clientMicroPdf.generateAvgPdfBlob({ entry, firm });
    const caption = `🏢 *${firmName}*\n📐 *AVG Analysis Report:* ${ref}\n🪵 *Material:* ${entry.item_name || '-'}\n📊 *AVG:* ${Number(entry.avg || 0).toFixed(2)} ${entry.unit || ''}`;
    this.dispatchPdf({ blob, fileName, caption });
    return { fileName, sizeKB, blob };
  },

  /**
   * Module 1: Dashboard Daily KPI & Operations Summary PDF
   */
  shareDashboardSummary(firm, invoices = [], inventory = [], vehicles = []) {
    const companyTitle = firm?.name || 'SHASHWAT GROUP';
    const today = new Date().toISOString().split('T')[0];
    const fileName = `Daily_Operations_Report_${today}.pdf`;
    const { blob, sizeKB } = clientMicroPdf.generateDashboardPdfBlob({ firm, invoices, inventory, vehicles });
    const caption = `🏢 *${companyTitle}*\n📊 *Executive Daily Operations Report* (${today})`;
    this.dispatchPdf({ blob, fileName, caption });
    return { fileName, sizeKB, blob };
  },

  /**
   * Module 2: Product Specification Sheet & Catalog PDF
   */
  shareProductItem(firm, product) {
    const companyTitle = firm?.name || 'SHASHWAT GROUP';
    const fileName = `Product_Spec_${product?.sku || 'Item'}.pdf`;
    const { blob, sizeKB } = clientMicroPdf.generateProductPdfBlob({ product, firm });
    const caption = `🏢 *${companyTitle}*\n🌲 *Product Spec:* ${product?.name || ''} (${product?.sku || ''})`;
    this.dispatchPdf({ blob, fileName, caption });
    return { fileName, sizeKB, blob };
  },

  shareSizePcsCftReport({ product = {}, firm = null }) {
    const companyTitle = firm?.name || 'SHASHWAT GROUP';
    const sku = (product.sku || product.name || 'Tally').replace(/[^\w.-]+/g, '_');
    const fileName = `Size_Pcs_Cft_${sku}.pdf`;
    const { blob, sizeKB } = clientMicroPdf.generateSizePcsCftPdfBlob({
      title: `${product.name || 'SIZE, PCS & CFT'}`,
      date: product.tally_date || new Date().toISOString().split('T')[0],
      sections: product.tally_sections || [],
      firm
    });
    const caption = `🏢 *${companyTitle}*\n📐 *Size, Pcs & CFT Measurement Tally:* ${product.name || ''} (${product.sku || 'N/A'})`;
    this.dispatchPdf({ blob, fileName, caption });
    return { fileName, sizeKB, blob };
  },

  shareFullProductCatalog(firm, products = []) {
    const companyTitle = firm?.name || 'SHASHWAT GROUP';
    const today = new Date().toISOString().split('T')[0];
    const fileName = `Product_Catalog_${today}.pdf`;
    const { blob, sizeKB } = clientMicroPdf.generateProductCatalogPdfBlob({ products, firm });
    const caption = `🏢 *${companyTitle}*\n📚 *Commercial Product Catalog* (${products.length} items)`;
    this.dispatchPdf({ blob, fileName, caption });
    return { fileName, sizeKB, blob };
  },

  /**
   * Module 3: Vehicle Gate Pass & Fleet Status PDF
   */
  shareVehiclePass(firm, vehicle = {}) {
    const companyTitle = firm?.name || 'SHASHWAT GROUP';
    const regNo = vehicle.registration_number || vehicle.vehicle_no || 'TRUCK-01';
    const fileName = `Vehicle_Pass_${regNo}.pdf`;
    const { blob, sizeKB } = clientMicroPdf.generateVehiclePassPdfBlob({ vehicle, firm });
    const caption = `🏢 *${companyTitle}*\n🚛 *Vehicle Gate Pass:* ${regNo}\n👤 *Driver:* ${vehicle.driver_name || 'Assigned Driver'}`;
    this.dispatchPdf({ blob, fileName, caption, phone: vehicle.driver_phone || '' });
    return { fileName, sizeKB, blob };
  },

  shareFleetSummary(firm, vehicles = []) {
    const companyTitle = firm?.name || 'SHASHWAT GROUP';
    const today = new Date().toISOString().split('T')[0];
    const fileName = `Fleet_Status_Report_${today}.pdf`;
    const { blob, sizeKB } = clientMicroPdf.generateFleetPdfBlob({ vehicles, firm });
    const caption = `🏢 *${companyTitle}*\n🚛 *Commercial Fleet Status Report* (${vehicles.length} vehicles)`;
    this.dispatchPdf({ blob, fileName, caption });
    return { fileName, sizeKB, blob };
  },

  /**
   * Module 5: Warehouse Stock Sheet PDF
   */
  shareStockSheet({ item = null, transactions = [], inventory = [], firm = null }) {
    const companyTitle = firm?.name || 'SHASHWAT GROUP';
    const sku = item ? item.sku : 'Master_Warehouse';
    const fileName = `Stock_Ledger_${sku}.pdf`;
    const { blob, sizeKB } = clientMicroPdf.generateStockPdfBlob({ item, transactions, inventory, firm });
    const caption = item
      ? `🏢 *${companyTitle}*\n📦 *Stock Movement Ledger:* ${item.name} (${item.sku})`
      : `🏢 *${companyTitle}*\n📊 *Warehouse Master Stock Sheet* (${inventory.length} products)`;
    this.dispatchPdf({ blob, fileName, caption });
    return { fileName, sizeKB, blob };
  },

  /**
   * Module 6: Cloud Drive Document Slip PDF
   */
  shareDriveFile(firm, file = {}) {
    const companyTitle = firm?.name || 'SHASHWAT GROUP';
    const rawName = (file.file_name || file.name || 'Archive_Document').replace(/\.pdf$/i, '').replace(/[^\w.-]+/g, '_');
    const fileName = `Drive_Slip_${rawName}.pdf`;
    const { blob, sizeKB } = clientMicroPdf.generateDriveFilePdfBlob({ file, firm });
    const caption = `🏢 *${companyTitle}*\n📁 *Cloud Drive Document Slip:* ${file.file_name || file.name || 'Document'}`;
    this.dispatchPdf({ blob, fileName, caption });
    return { fileName, sizeKB, blob };
  },

  /**
   * Module 7: History / Transaction Voucher PDF
   */
  shareTransactionVoucher(firm, trans = {}) {
    const companyTitle = firm?.name || 'SHASHWAT GROUP';
    const ref = trans.reference_number || 'VOUCHER-AUTO';
    const fileName = `Stock_Voucher_${ref}.pdf`;
    const { blob, sizeKB } = clientMicroPdf.generateTransactionPdfBlob({ transaction: trans, firm });
    const caption = `🏢 *${companyTitle}*\n🧾 *Stock Movement Voucher:* ${ref}`;
    this.dispatchPdf({ blob, fileName, caption });
    return { fileName, sizeKB, blob };
  }
};

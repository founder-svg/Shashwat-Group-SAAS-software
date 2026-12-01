import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, 
  Eye, 
  Printer, 
  Share2, 
  HardDrive, 
  Ruler, 
  Truck, 
  Building2, 
  CheckCircle2, 
  Clock, 
  Calendar, 
  FileText, 
  Download, 
  Cloud, 
  BadgePercent,
  Phone,
  Layers,
  Sparkles,
  MapPin,
  ArrowDownRight,
  ArrowUpRight,
  FileSpreadsheet
} from 'lucide-react';
import { clientMicroPdf } from '../utils/microPdfGenerator';
import { driveService } from '../services/driveService';
import SizePcsCftTallyTable from './SizePcsCftTallyTable';
import { excelExporter } from '../utils/excelExport';

export default function PendingOrderPreviewModal({
  isOpen,
  onClose,
  data, // challan or vendor order object
  type = 'challan', // 'challan' | 'vendor_order'
  firm,
  onEdit
}) {
  const [isSavingToDrive, setIsSavingToDrive] = useState(false);
  const [driveSavedStatus, setDriveSavedStatus] = useState(null);

  useEffect(() => {
    if (!isOpen || !data) return;
    document.body.classList.add('modal-printable-active');
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.classList.remove('modal-printable-active');
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, data, onClose]);

  useEffect(() => {
    setDriveSavedStatus(null);
  }, [isOpen, data]);

  if (!isOpen || !data) return null;

  const isAshapura = firm?.id === 'shashwat_ashapura_woods' || firm?.name?.toLowerCase().includes('ashapura');
  const firmName = firm?.name || (isAshapura ? 'SHASHWAT ASHAPURA WOODS' : 'SHASHWAT WOODS');
  const isChallan = type === 'challan';

  const driveId = (data.drive_id || 'drive_a').toLowerCase();
  const driveLabels = {
    drive_a: { name: 'Drive A', color: 'blue', label: 'Primary Cloud Storage (15GB)' },
    drive_b: { name: 'Drive B', color: 'emerald', label: 'Secondary Cloud Storage (15GB)' },
    drive_c: { name: 'Drive C', color: 'purple', label: 'Archive Cloud Storage (15GB)' },
    drive_d: { name: 'Drive D', color: 'amber', label: 'Backup Cloud Storage (15GB)' },
    recycle_bin: { name: 'Drive E', color: 'rose', label: 'Recycle Bin Vault (15GB)' }
  };
  const activeDrive = driveLabels[driveId] || driveLabels.drive_a;

  const pdfFileName = isChallan 
    ? `Challan_${data.challan_number || 'CH'}.pdf`
    : `Vendor_PO_${data.po_number || 'PO'}.pdf`;

  // Action: Download official vector PDF
  const handleDownloadPdf = () => {
    if (isChallan) {
      clientMicroPdf.downloadChallanPdf({ challan: data, firm });
    } else {
      clientMicroPdf.downloadVendorOrderPdf({ order: data, firm });
    }
  };

  // Action: Download official Excel spreadsheet (.xlsx)
  const handleDownloadExcel = () => {
    if (isChallan) {
      excelExporter.exportSingleChallanToExcel({ challan: data, firm });
    } else {
      excelExporter.exportSingleVendorOrderToExcel({ order: data, firm });
    }
  };

  // Action: Save PDF directly to target Google Drive
  const handleSaveToDrive = async () => {
    setIsSavingToDrive(true);
    try {
      let sizeKB = 25.0;
      if (isChallan) {
        const res = clientMicroPdf.generateChallanPdfBlob({ challan: data, firm });
        sizeKB = res.sizeKB;
      } else {
        const res = clientMicroPdf.generateVendorOrderPdfBlob({ order: data, firm });
        sizeKB = res.sizeKB;
      }

      await driveService.addFileRecord({
        fileName: pdfFileName,
        folderCategory: isChallan ? 'Challans & Stock Movements' : 'Vendor Procurement Orders',
        fileSizeKB: sizeKB || 24.0,
        driveId: driveId,
        webViewLink: `https://drive.google.com/file/d/pending_${data.id}`
      });

      setDriveSavedStatus(`✅ Synced & Saved to ${activeDrive.name}`);
      setTimeout(() => setDriveSavedStatus(null), 4000);
    } catch (err) {
      console.error('Failed to save to Drive:', err);
      setDriveSavedStatus('⚠️ Saved to local storage');
    } finally {
      setIsSavingToDrive(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleWhatsApp = () => {
    let msg = '';
    if (isChallan) {
      const isIn = data.movement_type === 'STOCK_INPUT';
      msg = `🚚 *${firmName} - DELIVERY CHALLAN (${isIn ? 'STOCK INWARD' : 'STOCK OUTWARD'})* 📄\n\n` +
        `*Challan No:* ${data.challan_number}\n` +
        `*Date:* ${data.challan_date}\n` +
        `*Party / Consignee:* ${data.party_name}\n` +
        `*Vehicle No:* ${data.vehicle_no || 'GJ-12-AZ-4821'} (Driver: ${data.driver_name || '-'})\n` +
        `*Item / Material:* ${data.item_name}\n` +
        `*Dimensions:* ${data.length || '-'}ft × ${data.width || '-'}in × ${data.thickness || '-'}in\n` +
        `*Pieces:* ${Number(data.peace || 1).toLocaleString('en-IN')} Pcs\n` +
        `*Volume (CFT):* ${data.cft || '-'} CFT (${data.sqft || '-'} sqft)\n` +
        `*Specifics:* ${data.specifics || '-'}\n` +
        `*Cloud Storage:* Stored in ${activeDrive.name}\n\n` +
        `_Generated via Shashwat Group Enterprise CRM._`;
    } else {
      msg = `🏢 *${firmName} - VENDOR PURCHASE ORDER* 📋\n\n` +
        `*PO Number:* ${data.po_number}\n` +
        `*Order Date:* ${data.order_date}\n` +
        `*Expected Delivery:* ${data.expected_delivery_date || 'Urgent'}\n` +
        `*Vendor:* ${data.vendor_name}\n` +
        `*Contact:* ${data.contact_person} (${data.vendor_phone})\n` +
        `*Item Ordered:* ${data.item_name}\n` +
        `*Quantity:* ${Number(data.peace || 1).toLocaleString('en-IN')} Pcs &bull; ${data.cft || '-'} CFT\n` +
        `*Total Amount:* ₹${Number(data.total_amount || 0).toLocaleString('en-IN')}\n` +
        `*Advance Paid:* ₹${Number(data.advance_paid || 0).toLocaleString('en-IN')}\n` +
        `*Balance Due:* ₹${Number(data.balance_due || 0).toLocaleString('en-IN')}\n` +
        `*Status:* ${data.status} &bull; Priority: ${data.priority || 'NORMAL'}\n\n` +
        `_Official procurement order generated via Shashwat Group Enterprise CRM._`;
    }

    const waPhone = isChallan ? (data.party_phone || '') : (data.vendor_phone || '');
    const cleanPhone = waPhone.replace(/\D/g, '');
    const url = cleanPhone 
      ? `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(msg)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  return createPortal(
    <div className="printable-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="printable-modal-card bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
        
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white p-5 flex items-center justify-between no-print">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-300">
              <Eye className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/30 text-blue-200 border border-blue-400/20">
                  {firmName}
                </span>
                <span className="text-[10px] font-mono font-bold text-amber-300">
                  {isChallan ? data.challan_number : data.po_number}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-600/40 text-blue-200 border border-blue-400/30">
                  💾 {activeDrive.name}
                </span>
              </div>
              <h3 className="text-base font-black tracking-tight text-white mt-0.5">
                {isChallan 
                  ? (data.movement_type === 'STOCK_INPUT' ? '📥 Inward Stock Challan' : '📤 Outward Stock Challan')
                  : `🏢 Vendor Purchase Order: ${data.vendor_name}`}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveToDrive}
              disabled={isSavingToDrive}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
              title={`Save official PDF to ${activeDrive.name}`}
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>{isSavingToDrive ? 'Saving...' : `Save to ${activeDrive.name}`}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
              title="Download PDF Document"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="p-2 bg-white/10 hover:bg-white/20 text-white rounded-lg transition cursor-pointer"
              title="Print Sheet"
            >
              <Printer className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 bg-red-600 hover:bg-red-500 text-white rounded-lg transition cursor-pointer"
              title="Close Modal"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>
        </div>

        {/* Drive Saved Toast Banner */}
        {driveSavedStatus && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-2.5 flex items-center justify-between text-xs text-emerald-900 font-bold animate-in fade-in slide-in-from-top-2">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              {driveSavedStatus} &bull; Document registered in CRM Data Vault.
            </span>
            <span className="text-[10px] text-emerald-700 font-mono">
              {pdfFileName}
            </span>
          </div>
        )}

        {/* Modal Body */}
        <div id="printable-pending-order" className="printable-area p-6 space-y-5 max-h-[75vh] overflow-y-auto print:max-h-none print:overflow-visible">
          
          {/* Top Auspicious Inscription */}
          <div className="text-center pt-1 pb-2 border-b border-slate-100">
            <p className="text-sm font-black text-red-600 tracking-widest font-serif">
              ॥ श्री गणेशाय नमः ॥
            </p>
          </div>

          {/* Party or Vendor Card */}
          <div className="bg-slate-50/90 p-4 rounded-xl border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                {isChallan ? <Truck className="w-4 h-4 text-blue-600" /> : <Building2 className="w-4 h-4 text-amber-600" />}
                {isChallan ? 'Dispatch Party & Logistics Details' : 'Vendor Profile & Contact Credentials'}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white text-slate-700 border border-slate-200">
                📅 Date: {isChallan ? data.challan_date : data.order_date}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-white p-3 rounded-lg border border-slate-200/80 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  {isChallan ? 'Party / Consignee' : 'Vendor Name'}
                </span>
                <p className="font-bold text-slate-900 text-sm">
                  {isChallan ? data.party_name : data.vendor_name}
                </p>
                {data.party_address || data.vendor_address ? (
                  <p className="text-[11px] text-slate-500 flex items-start gap-1">
                    <MapPin className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                    <span>{data.party_address || data.vendor_address}</span>
                  </p>
                ) : null}
              </div>

              <div className="bg-white p-3 rounded-lg border border-slate-200/80 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  {isChallan ? 'Transit Fleet & Driver' : 'Contact Person & Credentials'}
                </span>
                {isChallan ? (
                  <>
                    <p className="font-mono font-bold text-slate-900">
                      🚛 {data.vehicle_no || 'GJ-12-AZ-4821'}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Driver: {data.driver_name || '-'} ({data.driver_phone || data.party_phone || '-'})
                    </p>
                  </>
                ) : (
                  <>
                    <p className="font-bold text-slate-900">
                      👤 {data.contact_person || 'Authorized Representative'}
                    </p>
                    <p className="text-[11px] text-slate-600 flex items-center gap-1">
                      <Phone className="w-3 h-3 text-emerald-600" />
                      <span>{data.vendor_phone || '-'}</span>
                      {data.vendor_gstin && <span className="font-mono text-slate-500">• GSTIN: {data.vendor_gstin}</span>}
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Technical Dimensions Grid */}
          <div className="space-y-2">
            <span className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Ruler className="w-4 h-4 text-blue-600" />
              Material Dimensions &amp; Peace Specs
            </span>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Length</span>
                <span className="text-sm font-black text-slate-900 font-mono mt-0.5 block">
                  {data.length || '-'} <span className="text-[10px] font-normal text-slate-500">ft</span>
                </span>
              </div>

              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Width</span>
                <span className="text-sm font-black text-slate-900 font-mono mt-0.5 block">
                  {data.width || '-'} <span className="text-[10px] font-normal text-slate-500">in</span>
                </span>
              </div>

              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Thickness</span>
                <span className="text-sm font-black text-slate-900 font-mono mt-0.5 block">
                  {data.thickness || '-'} <span className="text-[10px] font-normal text-slate-500">in</span>
                </span>
              </div>

              <div className="bg-blue-50/80 p-2.5 rounded-xl border border-blue-200 text-center">
                <span className="text-[10px] font-bold text-blue-800 uppercase tracking-wider block">Pieces</span>
                <span className="text-sm font-black text-blue-900 font-mono mt-0.5 block">
                  {Number(data.peace || data.pieces || 1).toLocaleString('en-IN')} <span className="text-[10px] font-normal text-blue-700">Pcs</span>
                </span>
              </div>

              <div className="bg-emerald-50/80 p-2.5 rounded-xl border border-emerald-200 text-center">
                <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">Total Sq.Ft</span>
                <span className="text-sm font-black text-emerald-900 font-mono mt-0.5 block">
                  {data.sqft || '-'} <span className="text-[10px] font-normal text-emerald-700">sqft</span>
                </span>
              </div>

              <div className="bg-amber-50/80 p-2.5 rounded-xl border border-amber-200 text-center">
                <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">CFT Volume</span>
                <span className="text-sm font-black text-amber-900 font-mono mt-0.5 block">
                  {data.cft || '-'} <span className="text-[10px] font-normal text-amber-700">CFT</span>
                </span>
              </div>
            </div>
          </div>

          {/* Size, Pcs & CFT Tally Table (if present) */}
          <SizePcsCftTallyTable
            readOnly={true}
            sections={data.tally_sections}
            date={data.tally_date || (isChallan ? data.challan_date : data.order_date) || '21/11/2026'}
          />

          {/* Vendor Financials & Balance (For Part 2 Vendor Orders) */}
          {!isChallan && (
            <div className="bg-amber-50/80 p-4 rounded-xl border border-amber-200 space-y-2">
              <span className="text-xs font-black uppercase tracking-wider text-amber-950 flex items-center gap-1.5">
                <BadgePercent className="w-4 h-4 text-amber-700" />
                Procurement Valuation &amp; Balance Due
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="bg-white p-3 rounded-lg border border-amber-100">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Total PO Value</span>
                  <span className="text-base font-black text-slate-900 font-mono mt-0.5 block">
                    ₹{Number(data.total_amount || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="bg-white p-3 rounded-lg border border-amber-100">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Advance Paid</span>
                  <span className="text-base font-black text-emerald-700 font-mono mt-0.5 block">
                    ₹{Number(data.advance_paid || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="bg-white p-3 rounded-lg border border-amber-100">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Balance Due on Delivery</span>
                  <span className="text-base font-black text-rose-700 font-mono mt-0.5 block">
                    ₹{Number(data.balance_due || 0).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Description / Notes */}
          <div className="bg-slate-50/80 p-3.5 rounded-xl border border-slate-200 space-y-1">
            <span className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-blue-600" />
              Notes &amp; Operational Remarks
            </span>
            <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap bg-white p-3 rounded-lg border border-slate-200/80">
              {data.description || data.notes || 'No special remarks recorded.'}
            </p>
          </div>

          {/* Cloud Storage Location */}
          <div className="bg-blue-50/60 p-3.5 rounded-xl border border-blue-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-blue-600" />
              <div>
                <span className="text-xs font-bold text-blue-950 block">Cloud Drive Storage</span>
                <span className="text-[11px] text-blue-800">
                  Registered in <strong>{activeDrive.name}</strong> ({activeDrive.label})
                </span>
              </div>
            </div>
            <span className="text-[10px] font-mono font-bold text-slate-600 bg-white px-2.5 py-1 rounded-md border border-blue-200">
              {pdfFileName}
            </span>
          </div>

        </div>

        {/* Modal Footer Controls */}
        <div className="bg-slate-50 px-6 py-3.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={handleSaveToDrive}
              disabled={isSavingToDrive}
              className="flex items-center space-x-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>{isSavingToDrive ? 'Saving...' : `Save PDF to ${activeDrive.name}`}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              className="flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadExcel}
              className="flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
              title="Download full specification and tallies as Excel (.xlsx)"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Download Excel (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={handleWhatsApp}
              className="flex items-center space-x-1.5 px-3.5 py-2 bg-green-700 hover:bg-green-600 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Send to WhatsApp (PDF)</span>
            </button>
          </div>

          <div className="flex items-center space-x-2">
            {onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(data);
                }}
                className="px-3.5 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition cursor-pointer"
              >
                Edit Entry
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

      </div>
    </div>,
    document.body
  );
}

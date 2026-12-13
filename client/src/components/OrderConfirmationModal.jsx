import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Printer, Download, FileSpreadsheet, Share2, Send,
  Plus, Trash2, Edit3, Check, HardDrive, ShieldCheck,
  Building2, Phone, Calendar, Clock, DollarSign
} from 'lucide-react';
import { orderConfirmationEngine } from '../utils/orderConfirmationEngine';
import { excelExporter } from '../utils/excelExport';
import { moduleWhatsApp } from '../utils/moduleWhatsAppSharer';
import { SHASHWAT_GROUP_LOGO, SHASHWAT_WOODS_LOGO, SHASHWAT_ASHAPURA_WOODS_LOGO } from '../constants/firmLogos';
import wixfoxLogo from '../assets/wixfox-logo.png';
import DriveSelector from './DriveSelector';

export default function OrderConfirmationModal({
  isOpen,
  onClose,
  initialData = {},
  firm = {},
  onSaveToDrive = null
}) {
  const isAshapura = firm?.id === 'shashwat_ashapura_woods' || (firm?.name || '').toLowerCase().includes('ashapura');
  const firmName = firm?.name || (isAshapura ? 'Shashwat Ashapura Woods' : 'Shashwat Woods');
  const firmTagline = isAshapura ? 'Plywood \\ Architectural Panels \\ Veneers' : 'Softwood \\ Hardwood \\ Timber Logs';
  const firmLogo = firm?.logo || (isAshapura ? SHASHWAT_ASHAPURA_WOODS_LOGO : SHASHWAT_WOODS_LOGO);

  // Editable Form & Data States
  const [ocNumber, setOcNumber] = useState('');
  const [ocDate, setOcDate] = useState('');
  const [deliveryDays, setDeliveryDays] = useState('7 days');
  const [customerName, setCustomerName] = useState('Shashwat Woods');
  const [stateName, setStateName] = useState('Gujarat');
  const [againstQuote, setAgainstQuote] = useState('');
  const [customerPhone, setCustomerPhone] = useState('+91 9825363210');
  const [loadingRate, setLoadingRate] = useState(5);
  const [taxRate, setTaxRate] = useState(18);
  const [tcsRate, setTcsRate] = useState(2);
  const [paymentTerms, setPaymentTerms] = useState('45 days from the date of dispatch');
  const [selectedDrive, setSelectedDrive] = useState('drive_a');
  const [isEditing, setIsEditing] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  // Items list
  const [items, setItems] = useState([
    {
      species: 'Nz/pine',
      width: '3.75"',
      thickness: '0.875"',
      length: "16.0'",
      pcs: 3018,
      cft: 1100.31,
      rate: 711,
      amount: 782322
    },
    {
      species: 'Nz/pine',
      width: '4.0"',
      thickness: '2.75"',
      length: "16.0'",
      pcs: 1637,
      cft: 2000.78,
      rate: 691,
      amount: 1382537
    }
  ]);

  // Track open transition so parent re-renders NEVER wipe active edits or increment OC sequence
  const wasOpenRef = useRef(false);

  // Synchronize ONLY when modal transitions from closed -> open
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      (async () => {
      const generatedNo = initialData.ocNumber || await orderConfirmationEngine.generateOcNumber();
      const todayStr = initialData.ocDate || new Date().toISOString().split('T')[0];
      setOcNumber(generatedNo);
      setOcDate(todayStr);
      setDeliveryDays(initialData.deliveryDays || '7 days');
      setCustomerName(initialData.customerName || initialData.customer || initialData.vendorName || initialData.client || firmName);
      setStateName(initialData.state || 'Gujarat');
      setAgainstQuote(initialData.againstQuote || orderConfirmationEngine.generateQuoteReference(generatedNo, todayStr));
      setCustomerPhone(initialData.phone || initialData.customerPhone || initialData.vendorPhone || '+91 9825363210');
      setPaymentTerms(initialData.paymentTerms || '45 days from the date of dispatch');
      setSelectedDrive(initialData.driveId || initialData.storage_drive || 'drive_a');
      setSaveSuccessMsg('');
      setIsEditing(false);

      // If initialData contains item rows (from bill, pending order or inventory)
      if (initialData.items && Array.isArray(initialData.items) && initialData.items.length > 0) {
        setItems(initialData.items.map(it => ({
          species: it.species || it.itemName || it.item_name || it.name || 'Nz/pine',
          width: it.width ? String(it.width) : '4.0"',
          thickness: it.thickness ? String(it.thickness) : '1.0"',
          length: it.length ? String(it.length) : "16.0'",
          pcs: Number(it.pcs || it.pieces || it.quantity || 100),
          cft: Number(it.cft || 0),
          rate: Number(it.rate || it.selling_price || it.unitPrice || 700),
          amount: Number(it.amount || 0)
        })));
      }
      })();
    } else if (!isOpen) {
      wasOpenRef.current = false;
    }
  }, [isOpen, initialData, firmName]);

  // Mark body for print stylesheet + Escape key close ONLY when modal is actively open
  useEffect(() => {
    if (!isOpen) return;
    document.body.classList.add('modal-printable-active');
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.classList.remove('modal-printable-active');
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Compute calculated financial totals
  const totals = orderConfirmationEngine.calculateTotals(items, loadingRate, taxRate, tcsRate);

  const fullOcData = {
    ocNumber,
    ocDate,
    deliveryDays,
    customerName,
    state: stateName,
    againstQuote,
    customerPhone,
    firmName,
    firmTagline,
    loadingRate,
    taxRate,
    tcsRate,
    paymentTerms,
    driveId: selectedDrive,
    ...totals
  };

  // Row item modification handlers
  const handleItemChange = (index, field, value) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    setItems(updated);
  };

  const handleAddItem = () => {
    setItems([
      ...items,
      {
        species: 'Nz/pine',
        width: '4.0"',
        thickness: '1.0"',
        length: "16.0'",
        pcs: 500,
        cft: 222.22,
        rate: 700,
        amount: 155554
      }
    ]);
  };

  const handleRemoveItem = (index) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  // Print Action
  const handlePrint = () => {
    window.print();
  };

  // Excel Export Action
  const handleExportExcel = () => {
    excelExporter.exportOrderConfirmationToExcel(fullOcData, firm);
  };

  // WhatsApp PDF Share Action (Always generates & attaches/downloads .pdf file)
  const handleShareWhatsApp = () => {
    const res = moduleWhatsApp.shareOrderConfirmation(fullOcData, firm, customerPhone);
    setSaveSuccessMsg(`PDF ready (${res.fileName}) & WhatsApp opened — attach the downloaded PDF file in chat.`);
    setTimeout(() => setSaveSuccessMsg(''), 5000);
  };

  // Save to Cloud Drive Action
  const handleSaveDrive = async () => {
    const res = await orderConfirmationEngine.saveToCloudDrive(fullOcData, selectedDrive);
    if (res) {
      setSaveSuccessMsg(`Saved successfully to ${res.drive_id?.toUpperCase() || 'Drive A'}!`);
      if (onSaveToDrive) onSaveToDrive(res);
      setTimeout(() => setSaveSuccessMsg(''), 4000);
    }
  };

  return createPortal(
    <div
      className="printable-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/80 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="printable-modal-card relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border-2 border-[#E5D2CB] flex flex-col max-h-[96vh] overflow-hidden my-auto animate-in fade-in duration-200">

        {/* ================================================================= */}
        {/* TOP TOOLBAR (EXCLUDED FROM PRINT)                                 */}
        {/* ================================================================= */}
        <div className="p-4 border-b border-[#E5D2CB] bg-[#FAF6F3] flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center space-x-2">
            <span className="px-2.5 py-1 rounded-lg bg-[#BD5338] text-white text-[11px] font-black uppercase tracking-wider">
              ORDER CONFIRMATION (OC)
            </span>
            <span className="text-xs font-mono font-bold text-slate-700">
              {ocNumber}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Toggle Edit Details */}
            <button
              type="button"
              onClick={() => setIsEditing(!isEditing)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                isEditing
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-white border border-[#E5D2CB] text-slate-700 hover:bg-[#FDF7F5]'
              }`}
              title="Edit OC Details & Items"
            >
              {isEditing ? <Check className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5 text-[#BD5338]" />}
              <span>{isEditing ? 'Done Editing' : 'Edit Details'}</span>
            </button>

            {/* Print / Save as PDF */}
            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-1.5 rounded-xl bg-[#BD5338] hover:bg-[#A74229] text-white text-xs font-bold transition shadow-sm flex items-center gap-1.5 cursor-pointer"
              title="Print Order Confirmation or Save as High-Res PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>

            {/* Download Excel Sheet */}
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition shadow-xs flex items-center gap-1.5 cursor-pointer"
              title="Download as Excel Spreadsheet (.xlsx)"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-200" />
              <span>Excel (.xlsx)</span>
            </button>

            {/* Share via WhatsApp */}
            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs flex items-center gap-1.5 cursor-pointer"
              title="Send to WhatsApp"
            >
              <Send className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </button>

            {/* Save to Drive */}
            <button
              type="button"
              onClick={handleSaveDrive}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold transition shadow-xs flex items-center gap-1.5 cursor-pointer"
              title="Save to Active Cloud Drive"
            >
              <HardDrive className="w-3.5 h-3.5 text-blue-400" />
              <span>Save Drive</span>
            </button>

            {/* Close */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition cursor-pointer"
              title="Close (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Success banner if saved */}
        {saveSuccessMsg && (
          <div className="px-4 py-2 bg-emerald-50 border-b border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2 print:hidden">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>{saveSuccessMsg}</span>
          </div>
        )}

        {/* Drive Selector Pill Bar (Excluded from print) */}
        <div className="px-6 py-2 bg-[#FDF7F5] border-b border-[#E5D2CB] flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-slate-600">
              Save Target Drive:
            </span>
            <DriveSelector
              value={selectedDrive}
              onChange={setSelectedDrive}
            />
          </div>
          <span className="text-[10px] font-mono text-slate-500">
            Chain Failover Ready &bull; Sequential Archive (A &rarr; B &rarr; C &rarr; D)
          </span>
        </div>

        {/* ================================================================= */}
        {/* MAIN PRINTABLE ORDER CONFIRMATION DOCUMENT                        */}
        {/* Matches Sample 1:1 with Red Invocation & Shashwat Brand Identity  */}
        {/* ================================================================= */}
        <div id="printable-order-confirmation" className="printable-area p-6 sm:p-10 overflow-y-auto flex-1 font-sans text-slate-900 bg-white print:p-0 print:overflow-visible print:max-h-none">
          
          {/* Top Auspicious Invocation in Red */}
          <div className="text-center mb-2">
            <span className="text-xs sm:text-sm font-bold tracking-widest text-[#DC2626] uppercase font-serif">
              ॥ श्री गणेशाय नमः ॥
            </span>
          </div>

          {/* Company Brand Header with Round Glowing Logo */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 text-center mb-4">
            <div className="relative shrink-0">
              <div className="absolute -inset-1 bg-gradient-to-r from-[#BD5338] to-[#E87A50] rounded-full blur-xs opacity-70"></div>
              <div className="logo-glow-round relative w-14 h-14 rounded-full bg-white border-2 border-[#BD5338] p-1 flex items-center justify-center shrink-0 shadow-md shadow-[#BD5338]/30 ring-2 ring-[#BD5338]/25 overflow-hidden">
                <img
                  src={firmLogo}
                  alt={firmName}
                  onError={(e) => { e.currentTarget.src = SHASHWAT_GROUP_LOGO; }}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            </div>
            <div className="text-center sm:text-left">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#0D3B2E] uppercase">
                {firmName}
              </h1>
              <p className="text-xs sm:text-sm font-semibold text-slate-600 italic">
                {firmTagline}
              </p>
              <p className="text-xs font-bold text-slate-700 mt-0.5">
                Phone: +91-9137921191, +91-9998255525
              </p>
            </div>
          </div>

          {/* Prominent Terracotta / Orange Title Banner */}
          <div className="bg-[#D9651C] text-white text-center py-2 px-4 rounded-xs mb-6 shadow-xs">
            <h2 className="text-base sm:text-lg font-black tracking-wider uppercase">
              ORDER CONFIRMATION
            </h2>
          </div>

          {/* Metadata Grid Table (Clean borders matching sample) */}
          <div className="border border-slate-300 rounded-xs mb-6 overflow-hidden text-xs">
            {/* Row 1 */}
            <div className="grid grid-cols-1 sm:grid-cols-3 border-b border-slate-300 bg-slate-50/50">
              <div className="p-2.5 sm:border-r border-slate-300">
                <span className="block text-[10px] font-bold text-slate-500 uppercase">OC NO</span>
                {isEditing ? (
                  <input
                    type="text"
                    value={ocNumber}
                    onChange={(e) => setOcNumber(e.target.value)}
                    className="w-full font-bold text-slate-900 text-xs border border-slate-300 rounded px-1.5 py-0.5 bg-white"
                  />
                ) : (
                  <strong className="text-sm font-black text-[#D9651C]">{ocNumber}</strong>
                )}
              </div>

              <div className="p-2.5 sm:border-r border-slate-300">
                <span className="block text-[10px] font-bold text-slate-500 uppercase">OC DATE</span>
                {isEditing ? (
                  <input
                    type="date"
                    value={ocDate}
                    onChange={(e) => setOcDate(e.target.value)}
                    className="w-full font-bold text-slate-900 text-xs border border-slate-300 rounded px-1.5 py-0.5 bg-white"
                  />
                ) : (
                  <strong className="text-sm font-bold text-slate-900">{ocDate}</strong>
                )}
              </div>

              <div className="p-2.5">
                <span className="block text-[10px] font-bold text-slate-500 uppercase">DELIVERY (WORKING DAYS)</span>
                {isEditing ? (
                  <input
                    type="text"
                    value={deliveryDays}
                    onChange={(e) => setDeliveryDays(e.target.value)}
                    className="w-full font-bold text-slate-900 text-xs border border-slate-300 rounded px-1.5 py-0.5 bg-white"
                  />
                ) : (
                  <strong className="text-sm font-bold text-slate-900">{deliveryDays}</strong>
                )}
              </div>
            </div>

            {/* Row 2 */}
            <div className="grid grid-cols-1 sm:grid-cols-3">
              <div className="p-2.5 sm:col-span-2 sm:border-r border-slate-300">
                <span className="block text-[10px] font-bold text-slate-500 uppercase">CUSTOMER</span>
                {isEditing ? (
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full font-bold text-slate-900 text-xs border border-slate-300 rounded px-1.5 py-0.5 bg-white"
                  />
                ) : (
                  <span className="text-sm font-bold text-slate-900">{customerName}</span>
                )}
                <div className="text-[11px] text-slate-500 italic mt-0.5">
                  {againstQuote}
                </div>
              </div>

              <div className="p-2.5">
                <span className="block text-[10px] font-bold text-slate-500 uppercase">STATE</span>
                {isEditing ? (
                  <input
                    type="text"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full font-bold text-slate-900 text-xs border border-slate-300 rounded px-1.5 py-0.5 bg-white"
                  />
                ) : (
                  <strong className="text-sm font-bold text-slate-900">{stateName}</strong>
                )}
              </div>
            </div>
          </div>

          {/* =============================================================== */}
          {/* ITEMS MEASUREMENT TABLE (W" x T" x L' x Pcs x CFT x Rate)        */}
          {/* =============================================================== */}
          <div className="border border-slate-300 rounded-xs mb-6 overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-300">
                  <th className="py-2 px-1.5 text-center w-8">#</th>
                  <th className="py-2 px-2">Species</th>
                  <th className="py-2 px-1.5 text-center">W&quot;</th>
                  <th className="py-2 px-1.5 text-center">T (mm/in)</th>
                  <th className="py-2 px-1.5 text-center">L&apos;</th>
                  <th className="py-2 px-2 text-right">Pcs</th>
                  <th className="py-2 px-2 text-right">CFT</th>
                  <th className="py-2 px-2 text-right">Rate</th>
                  <th className="py-2 px-2 text-right">Amount</th>
                  {isEditing && <th className="py-2 px-2 text-center print:hidden w-20">Remove</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {totals.items.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50">
                    <td className="py-2 px-1.5 text-center font-bold text-slate-500">{idx + 1}</td>
                    
                    <td className="py-2 px-2 font-semibold text-slate-900">
                      {isEditing ? (
                        <input
                          type="text"
                          value={item.species}
                          onChange={(e) => handleItemChange(idx, 'species', e.target.value)}
                          className="w-full min-w-[64px] border border-slate-300 rounded px-1 py-0.5 text-xs bg-white"
                        />
                      ) : (
                        item.species
                      )}
                    </td>

                    <td className="py-2 px-1.5 text-center font-mono">
                      {isEditing ? (
                        <input
                          type="text"
                          value={item.width}
                          onChange={(e) => handleItemChange(idx, 'width', e.target.value)}
                          className="w-14 text-center border border-slate-300 rounded px-1 py-0.5 text-xs bg-white"
                        />
                      ) : (
                        item.width
                      )}
                    </td>

                    <td className="py-2 px-1.5 text-center font-mono">
                      {isEditing ? (
                        <input
                          type="text"
                          value={item.thickness}
                          onChange={(e) => handleItemChange(idx, 'thickness', e.target.value)}
                          className="w-14 text-center border border-slate-300 rounded px-1 py-0.5 text-xs bg-white"
                        />
                      ) : (
                        item.thickness
                      )}
                    </td>

                    <td className="py-2 px-1.5 text-center font-mono">
                      {isEditing ? (
                        <input
                          type="text"
                          value={item.length}
                          onChange={(e) => handleItemChange(idx, 'length', e.target.value)}
                          className="w-14 text-center border border-slate-300 rounded px-1 py-0.5 text-xs bg-white"
                        />
                      ) : (
                        item.length
                      )}
                    </td>

                    <td className="py-2 px-2 text-right font-mono font-bold">
                      {isEditing ? (
                        <input
                          type="number"
                          value={item.pcs}
                          onChange={(e) => handleItemChange(idx, 'pcs', e.target.value)}
                          className="w-16 text-right border border-slate-300 rounded px-1 py-0.5 text-xs bg-white"
                        />
                      ) : (
                        item.pcs.toLocaleString('en-IN')
                      )}
                    </td>

                    <td className="py-2 px-2 text-right font-mono font-bold text-slate-800">
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.01"
                          value={item.cft}
                          onChange={(e) => handleItemChange(idx, 'cft', e.target.value)}
                          className="w-20 text-right border border-slate-300 rounded px-1 py-0.5 text-xs bg-white"
                        />
                      ) : (
                        item.cft.toFixed(2)
                      )}
                    </td>

                    <td className="py-2 px-2 text-right font-mono font-semibold">
                      {isEditing ? (
                        <input
                          type="number"
                          value={item.rate}
                          onChange={(e) => handleItemChange(idx, 'rate', e.target.value)}
                          className="w-16 text-right border border-slate-300 rounded px-1 py-0.5 text-xs bg-white"
                        />
                      ) : (
                        item.rate.toLocaleString('en-IN')
                      )}
                    </td>

                    <td className="py-2 px-2 text-right font-mono font-black text-slate-900 whitespace-nowrap">
                      {item.amount.toLocaleString('en-IN')}
                    </td>

                    {isEditing && (
                      <td className="py-2 px-1.5 text-center print:hidden">
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          disabled={totals.items.length <= 1}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          title="Remove line item"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Remove</span>
                        </button>
                      </td>
                    )}
                  </tr>
                ))}

                {/* Table Totals Row */}
                <tr className="bg-slate-100 font-black text-slate-900 border-t-2 border-slate-300">
                  <td colSpan={5} className="py-2.5 px-3 uppercase tracking-wider font-extrabold">
                    TOTAL
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    {totals.totalPcs.toLocaleString('en-IN')}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-[#D9651C]">
                    {totals.totalCft.toFixed(2)}
                  </td>
                  <td></td>
                  <td className="py-2.5 px-3 text-right font-mono text-base">
                    {totals.materialAmount.toLocaleString('en-IN')}
                  </td>
                  {isEditing && <td></td>}
                </tr>
              </tbody>
            </table>

            {isEditing && (
              <div className="p-2 bg-slate-50 border-t border-slate-300 text-center print:hidden">
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="px-3 py-1 bg-white border border-slate-300 hover:border-slate-400 rounded-lg text-xs font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Add Line Item</span>
                </button>
              </div>
            )}
          </div>

          {/* =============================================================== */}
          {/* FINANCIAL SUMMARY BREAKDOWN (Matching Sample Exactly)            */}
          {/* =============================================================== */}
          <div className="flex justify-end mb-6">
            <div className="w-full sm:w-80 border border-slate-300 rounded-xs overflow-hidden text-xs">
              <div className="flex justify-between py-1.5 px-3 border-b border-slate-200">
                <span className="text-slate-600">Material Amount:</span>
                <span className="font-mono font-bold">{totals.materialAmount.toLocaleString('en-IN')}</span>
              </div>

              <div className="flex justify-between py-1.5 px-3 border-b border-slate-200">
                <span className="text-slate-600">Loading ({loadingRate}/cft):</span>
                <span className="font-mono font-bold">{totals.loadingAmount.toLocaleString('en-IN')}</span>
              </div>

              <div className="flex justify-between py-1.5 px-3 border-b border-slate-200">
                <span className="text-slate-600">CGST ({taxRate / 2}%):</span>
                <span className="font-mono font-bold">{totals.cgst.toLocaleString('en-IN')}</span>
              </div>

              <div className="flex justify-between py-1.5 px-3 border-b border-slate-200">
                <span className="text-slate-600">SGST ({taxRate / 2}%):</span>
                <span className="font-mono font-bold">{totals.sgst.toLocaleString('en-IN')}</span>
              </div>

              <div className="flex justify-between py-1.5 px-3 border-b border-slate-300">
                <span className="text-slate-600">TCS ({tcsRate}%):</span>
                <span className="font-mono font-bold">{totals.tcs.toLocaleString('en-IN')}</span>
              </div>

              {/* Grand Total */}
              <div className="flex justify-between py-2 px-3 bg-slate-100 text-slate-900 font-black text-sm">
                <span>GRAND TOTAL</span>
                <span className="font-mono text-base">{totals.grandTotal.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          {/* Payment Terms Highlight Box */}
          <div className="border border-[#F0CAAC] bg-[#FDF9F5] p-3 rounded-xs mb-6">
            <span className="block text-[11px] font-black text-[#D9651C] uppercase tracking-wider mb-0.5">
              PAYMENT TERMS
            </span>
            <div className="text-xs font-bold text-slate-900">
              {paymentTerms}
            </div>
          </div>

          {/* Terms & Conditions */}
          <div className="border-t border-slate-300 pt-4 mb-6 text-xs text-slate-700">
            <strong className="block font-black text-slate-900 mb-1.5 uppercase tracking-wider text-[11px]">
              TERMS &amp; CONDITIONS
            </strong>
            <ol className="list-decimal list-inside space-y-1 text-[11px] leading-relaxed">
              <li>Rates quoted are Ex-Factory (godown) unless otherwise agreed in writing; loading charges extra as applicable.</li>
              <li>Delivery timelines are indicative from confirmation of order/advance and subject to stock availability.</li>
              <li>Payment must be made within the agreed credit period; overdue payments may attract interest and suspend further dispatches.</li>
              <li>Quantity/size tolerance of &plusmn;5% is acceptable; billing will be as per actual measurement at dispatch.</li>
              <li>Please inspect material at dispatch/delivery; claims, if any, must be raised within 48 hours with supporting documents.</li>
              <li>Risk and responsibility transfer on dispatch; all disputes subject to Gandhidham (Kutch) jurisdiction.</li>
            </ol>
          </div>

          {/* Wixfox Branding & Signature Block */}
          <div className="pt-2 text-xs flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6">
            <div className="flex items-center gap-3">
              <img
                src={wixfoxLogo}
                alt="Wixfox Technologies"
                className="w-12 h-12 rounded-full ring-2 ring-orange-500/80 shadow-md object-contain bg-white p-1 shrink-0"
              />
              <div>
                <p className="font-black text-slate-900 text-[13px] uppercase tracking-wide leading-tight">
                  Powered by <span className="text-[#E85D1F]">Wixfox Technologies</span>
                </p>
                <p className="text-[11px] text-slate-600 leading-snug">
                  We build high-converting websites, apps &amp; CRM software that turn visitors into customers.
                </p>
                <p className="text-[12px] font-black text-[#E85D1F]">
                  www.wixfox.com <span className="text-slate-400 font-normal">|</span> +91 85110 83277
                </p>
              </div>
            </div>

            <div className="text-center sm:text-right border-t border-slate-400 pt-2 w-48 self-end">
              <span className="text-xs font-bold text-slate-700 block">
                Authorised Signatory
              </span>
              <span className="text-[10px] text-slate-400 uppercase font-mono">
                {firmName}
              </span>
            </div>
          </div>

        </div>
      </div>
    </div>,
    document.body
  );
}

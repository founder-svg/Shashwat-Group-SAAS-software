import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  HardDrive, 
  Folder, 
  FileText, 
  ExternalLink, 
  Download, 
  ShieldCheck, 
  Database,
  Cloud,
  Pencil,
  Trash2,
  X,
  RotateCcw,
  PlusCircle,
  ArrowRightLeft,
  CheckCircle2,
  AlertTriangle,
  FolderSync,
  Layers,
  Settings,
  Send,
  UploadCloud,
  FileCheck,
  FileSpreadsheet,
  ShieldAlert,
  Zap,
  Mail,
  FileArchive,
  Copy,
  Link,
  RefreshCw,
  ArrowRight,
  Lock,
  Unlock,
  Radio,
  Eye
} from 'lucide-react';
import { driveService, MULTI_DRIVES } from '../services/driveService';
import { moduleWhatsApp } from '../utils/moduleWhatsAppSharer';
import WhatsAppModal from '../components/WhatsAppModal';
import { clientMicroPdf } from '../utils/microPdfGenerator';
import { excelExporter } from '../utils/excelExport';
import { disasterRecovery } from '../utils/disasterRecovery';
import { pendingOrdersService } from '../services/pendingOrdersService';
import { workActivityService } from '../services/workActivityService';
import { inventoryService } from '../services/inventoryService';
import { billingService } from '../services/billingService';
import { vehicleService } from '../services/vehicleService';
import { belongsToFirm } from '../utils/firmScope';

export default function CloudDrive({ 
  firm, 
  user,
  inventory = [],
  invoices = [],
  vehicles = [],
  transactions = [],
  driveFiles = [], 
  onUpdateFile, 
  onDeleteFile, 
  onReloadData 
}) {
  // Navigation: 'all' | 'drive_a' | 'drive_b' | 'drive_c' | 'drive_d' | 'recycle_bin'
  const [selectedDrive, setSelectedDrive] = useState('all');
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [searchKeyword, setSearchKeyword] = useState('');

  // Modals
  const [editingFile, setEditingFile] = useState(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editDriveId, setEditDriveId] = useState('drive_a');

  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadCategory, setUploadCategory] = useState('Operations');
  const [defaultTargetDrive, setDefaultTargetDriveState] = useState(() => driveService.getDefaultTargetDrive());
  const [uploadDriveId, setUploadDriveId] = useState(() => driveService.getDefaultTargetDrive());
  const [uploadSizeKB, setUploadSizeKB] = useState(125);

  const [isDriveConfigOpen, setIsDriveConfigOpen] = useState(false);
  const [drivesConfig, setDrivesConfig] = useState(() => driveService.getDrivesConfig());
  const [whatsAppDriveFile, setWhatsAppDriveFile] = useState(null);
  const [previewFile, setPreviewFile] = useState(null);
  const filesTableRef = useRef(null);

  const selectDriveAndScroll = (driveId) => {
    setSelectedDrive(driveId);
    setTimeout(() => {
      filesTableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  // Load all files (active + recycle bin) directly from service for fresh state
  const [localFiles, setLocalFiles] = useState([]);
  const [stats, setStats] = useState(() => driveService.getMultiDriveStats(firm?.id));

  // --------------------------------------------------------------------------
  // DRIVE CHAIN CASCADE SYSTEM STATE
  // --------------------------------------------------------------------------
  const [chainHierarchy, setChainHierarchy] = useState(() => driveService.getChainHierarchy());
  const [chainStates, setChainStates] = useState(() => driveService.getChainStates());
  const [isDisasterRecoveryOpen, setIsDisasterRecoveryOpen] = useState(false);
  const [isStorageAlarmModalOpen, setIsStorageAlarmModalOpen] = useState(false);
  const [restoreStatus, setRestoreStatus] = useState(null);
  const [cloudLinkInfo, setCloudLinkInfo] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isGeneratingZip, setIsGeneratingZip] = useState(false);

  const refreshFiles = async () => {
    // Cloud-merged list (not cache-only) so deletes made before a failed
    // sync - or on other devices - are reflected correctly.
    const files = await driveService.syncFilesFromCloud();
    setLocalFiles(files || []);
    setStats(driveService.getMultiDriveStats(firm?.id));
  };

  useEffect(() => {
    refreshFiles();
  }, [driveFiles, firm?.id]);

  // Listen to chain updates & storage exhaustion alarms
  useEffect(() => {
    const handleChainUpdate = () => {
      const h = driveService.getChainHierarchy();
      setChainHierarchy(h);
      setChainStates(driveService.getChainStates());
      setDefaultTargetDriveState(driveService.getDefaultTargetDrive());
    };

    const handleAlarm = () => {
      const h = driveService.getChainHierarchy();
      setChainHierarchy(h);
      setIsStorageAlarmModalOpen(true);
    };

    window.addEventListener('shashwat_drive_chain_updated', handleChainUpdate);
    window.addEventListener('shashwat_storage_alarm', handleAlarm);

    return () => {
      window.removeEventListener('shashwat_drive_chain_updated', handleChainUpdate);
      window.removeEventListener('shashwat_storage_alarm', handleAlarm);
    };
  }, []);

  // Current active files vs Recycle Bin files (strictly scoped to active division)
  const firmFiles = useMemo(() => {
    return localFiles.filter(f => belongsToFirm(f, firm?.id));
  }, [localFiles, firm?.id]);

  const activeFiles = useMemo(() => {
    return firmFiles.filter(f => !f.is_deleted && f.drive_id !== 'recycle_bin');
  }, [firmFiles]);

  const recycleFiles = useMemo(() => {
    return firmFiles.filter(f => f.is_deleted === true || f.drive_id === 'recycle_bin');
  }, [firmFiles]);

  // Files to display based on drive and category filters
  const displayedFiles = useMemo(() => {
    let list = [];
    if (selectedDrive === 'recycle_bin') {
      list = recycleFiles;
    } else if (selectedDrive === 'all') {
      list = activeFiles;
    } else {
      list = activeFiles.filter(f => (f.drive_id || 'drive_a') === selectedDrive);
    }

    if (activeCategory !== 'ALL') {
      list = list.filter(f => (f.folder_category || f.category || '').toLowerCase() === activeCategory.toLowerCase());
    }

    if (searchKeyword.trim()) {
      const q = searchKeyword.toLowerCase();
      list = list.filter(f => 
        (f.file_name || '').toLowerCase().includes(q) ||
        (f.title || '').toLowerCase().includes(q) ||
        (f.folder_category || '').toLowerCase().includes(q)
      );
    }

    return list;
  }, [selectedDrive, activeCategory, searchKeyword, activeFiles, recycleFiles]);

  // Folders / Categories
  const categories = [
    { id: 'ALL', name: 'All Categories' },
    { id: 'Operations', name: 'Stock & Operations' },
    { id: 'Logistics', name: 'Logistics & Transit' },
    { id: 'Permits', name: 'Legal & Forest Permits' },
    { id: 'Certificates', name: 'Quality BIS Certificates' },
    { id: 'Accounts', name: 'Accounts & Vouchers' },
  ];

  // Chain actions
  const handleToggleDriveFull = (driveId) => {
    const currentIsFull = !!(chainStates[driveId]?.is_full || chainStates[driveId]?.simulated_full);
    const updatedHierarchy = driveService.setDriveFullState(driveId, !currentIsFull);
    if (updatedHierarchy?.allDrivesFull) {
      setIsStorageAlarmModalOpen(true);
    }
  };

  const handleResetChain = () => {
    driveService.resetDriveChain();
    setChainHierarchy(driveService.getChainHierarchy());
    setChainStates(driveService.getChainStates());
  };

  const handleSendGmailStorageAlarm = () => {
    driveService.sendGmailStorageAlarm({
      userEmail: user?.email || 'admin@shashwatgroup.com',
      userName: user?.name || `${user?.firstName || 'Admin'} ${user?.lastName || ''}`,
      firmName: firm?.name || 'Shashwat Group'
    });
  };

  // Compile full CRM database for disaster recovery
  const getCompiledMasterData = () => {
    const challans = pendingOrdersService.getChallans();
    const avgEntries = pendingOrdersService.getAvgEntries();
    const vendorOrders = pendingOrdersService.getVendorOrders();

    return disasterRecovery.compileMasterDatabase({
      firm,
      user,
      products: inventory,
      invoices,
      vehicles,
      inventory,
      transactions,
      driveFiles: localFiles,
      challans,
      avgEntries,
      vendorOrders
    });
  };

  // Disaster Recovery Handlers
  const handleDownloadMasterJson = () => {
    const data = getCompiledMasterData();
    disasterRecovery.downloadMasterJsonDatabase(data);
  };

  const handleDownloadZipBundle = async () => {
    setIsGeneratingZip(true);
    try {
      const data = getCompiledMasterData();
      await disasterRecovery.downloadDisasterRecoveryZip(data);
    } finally {
      setIsGeneratingZip(false);
    }
  };

  const handleGenerateCloudLink = () => {
    const data = getCompiledMasterData();
    const info = disasterRecovery.generateCloudRestoreLink(data);
    setCloudLinkInfo(info);
  };

  const handleCopyCloudLink = () => {
    if (cloudLinkInfo?.cloudRestoreUrl) {
      navigator.clipboard.writeText(cloudLinkInfo.cloudRestoreUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
    }
  };

  const handleRestoreFileSelected = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result;
        const result = disasterRecovery.restoreDatabaseFromJson(content);
        if (result.success) {
          setRestoreStatus({
            success: true,
            message: `Successfully restored database! Products: ${result.restoredCounts.products}, Invoices: ${result.restoredCounts.invoices}, Vehicles: ${result.restoredCounts.vehicles}, Inventory: ${result.restoredCounts.inventory}, Documents: ${result.restoredCounts.driveFiles}.`
          });
          refreshFiles();
          if (onReloadData) onReloadData();
        } else {
          setRestoreStatus({ success: false, message: result.error || 'Failed to restore backup.' });
        }
      } catch (err) {
        setRestoreStatus({ success: false, message: err.message || 'Error processing backup file.' });
      }
    };
    reader.readAsText(file);
  };

  // Upload file action
  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!uploadFileName.trim()) {
      alert('Please enter a document name.');
      return;
    }

    const res = await driveService.addFileRecord({
      fileName: uploadFileName.endsWith('.pdf') ? uploadFileName : `${uploadFileName}.pdf`,
      folderCategory: uploadCategory,
      fileSizeKB: uploadFile ? uploadFile.size / 1024 : uploadSizeKB,
      driveId: uploadDriveId,
      fileBlob: uploadFile || null,
      mimeType: uploadFile ? uploadFile.type : null,
      firmId: firm?.id
    });

    if (res.error) {
      alert(res.error.message);
      return;
    }

    await workActivityService.logActivity({
      module: 'Cloud Drives',
      action: 'UPLOADED_FILE',
      itemTitle: res.data?.file_name || uploadFileName,
      details: `Drive: ${(uploadDriveId || 'drive_a').toUpperCase()} • ${uploadCategory}`,
      firmId: firm?.id
    });

    setIsUploadModalOpen(false);
    setUploadFileName('');
    setUploadFile(null);
    refreshFiles();
    if (onReloadData) onReloadData();
  };

  // Edit file action
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingFile) return;

    await driveService.updateFile(editingFile.id, {
      file_name: editName,
      folder_category: editCategory,
      drive_id: editDriveId
    });
    await workActivityService.logActivity({
      module: 'Cloud Drives',
      action: 'UPDATED_FILE',
      itemTitle: editName || editingFile.file_name,
      firmId: firm?.id
    });

    setEditingFile(null);
    refreshFiles();
    if (onReloadData) onReloadData();
  };

  // Delete / Soft delete action
  const handleDeleteAction = async (file) => {
    const alertIfFailed = (res) => {
      if (res?.error) {
        alert(`The server delete failed (${res.error.message}). The file was removed on this device; please check your connection and try again so it is removed everywhere.`);
        return true;
      }
      return false;
    };
    if (file.is_deleted) {
      if (confirm(`Permanently delete "${file.file_name}" from Drive I (Recycle Bin)? This cannot be undone.`)) {
        const res = await driveService.deleteFile(file.id, true);
        await workActivityService.logActivity({
          module: 'Cloud Drives',
          action: 'PERMANENT_DELETE_FILE',
          itemTitle: file.file_name,
          firmId: firm?.id
        });
        refreshFiles();
        if (onReloadData) onReloadData();
        alertIfFailed(res);
      }
    } else {
      if (confirm(`Move "${file.file_name}" to Drive I (Recycle Bin)?`)) {
        const res = await driveService.deleteFile(file.id, false);
        await workActivityService.logActivity({
          module: 'Cloud Drives',
          action: 'MOVED_TO_RECYCLE_BIN',
          itemTitle: file.file_name,
          firmId: firm?.id
        });
        refreshFiles();
        if (onReloadData) onReloadData();
        alertIfFailed(res);
      }
    }
  };

  // Restore action (restores Drive files OR deleted CRM records back to their module)
  const handleRestoreAction = async (file) => {
    if (file.entity_type && file.entity_data) {
      const data = { ...file.entity_data, firm_id: file.entity_data.firm_id || firm?.id };
      if (file.entity_type === 'inventory') {
        await inventoryService.addItem({ ...data, initial_stock: data.current_stock ?? 0 });
      } else if (file.entity_type === 'vehicle') {
        await vehicleService.addVehicle(data);
      } else if (file.entity_type === 'invoice') {
        await billingService.createInvoice({
          ...data,
          customerName: data.customer_name,
          customerEmail: data.customer_email,
          customerPhone: data.customer_phone,
          whatsappNo: data.whatsapp_no,
          customerAddress: data.customer_address,
          vehicleNo: data.vehicle_no,
          invoiceDate: data.invoice_date,
          dueDate: data.due_date,
          taxRate: data.tax_rate,
          discountAmount: data.discount_amount,
          paymentMethod: data.payment_method,
          autoDeductStock: false
        });
      }
      await driveService.deleteFile(file.id, true);
    } else {
      const res = await driveService.restoreFile(file.id);
      if (res?.error) {
        alert(`Cloud restore failed (${res.error.message}). It was restored on this device only.`);
      }
    }
    await workActivityService.logActivity({
      module: 'Cloud Drives',
      action: 'RESTORED_FILE',
      itemTitle: file.file_name,
      firmId: firm?.id
    });
    refreshFiles();
    if (onReloadData) onReloadData();
  };

  // Empty Recycle Bin
  const handleEmptyRecycleBin = async () => {
    if (confirm('Permanently wipe all files in Drive I (Recycle Bin)?')) {
      const res = await driveService.emptyRecycleBin();
      if (res?.error) {
        alert(`Some files could not be deleted on the server (${res.error.message}). Please check your connection and empty the bin again.`);
      }
      await workActivityService.logActivity({
        module: 'Cloud Drives',
        action: 'EMPTIED_RECYCLE_BIN',
        itemTitle: 'Drive I Recycle Bin',
        firmId: firm?.id
      });
      refreshFiles();
      if (onReloadData) onReloadData();
    }
  };

  const userEmail = user?.email || 'admin@shashwatgroup.com';
  const userName = user?.name || `${user?.firstName || 'Admin'} ${user?.lastName || ''}`;

  return (
    <div className="space-y-6">
      
      {/* ===================================================================== */}
      {/* CRITICAL STORAGE EXHAUSTION ALARM BANNER (When all drives full)       */}
      {/* ===================================================================== */}
      {chainHierarchy.allDrivesFull && (
        <div className="bg-gradient-to-r from-red-600 via-rose-700 to-red-600 text-white rounded-2xl p-5 shadow-lg border-2 border-red-400 animate-pulse flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center space-x-3.5">
            <div className="w-11 h-11 rounded-xl bg-white/20 border border-white/40 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider px-2 py-0.5 rounded bg-black/30 text-red-200">
                  CRITICAL STORAGE EXHAUSTION ALARM
                </span>
                <span className="text-[11px] font-mono font-bold text-red-100">
                  ALL 4 CLOUD DRIVES FULL (100%)
                </span>
              </div>
              <h3 className="text-base font-black tracking-tight text-white mt-0.5">
                Drive A, B, C &amp; D Capacity Exhausted &bull; Auto-Failover Sequence Blocked
              </h3>
              <p className="text-xs text-red-100 mt-1 max-w-2xl leading-relaxed">
                Emergency alert dispatched to registered admin Gmail: <strong>{userEmail}</strong>. New automatic document saves are paused to protect against data overwrite.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-end md:self-auto shrink-0">
            <button
              type="button"
              onClick={handleSendGmailStorageAlarm}
              className="px-3.5 py-2 rounded-xl bg-white text-red-700 hover:bg-red-50 text-xs font-black transition shadow-md flex items-center gap-1.5 cursor-pointer"
              title="Open pre-composed alert email in Gmail"
            >
              <Mail className="w-4 h-4 text-red-600" />
              <span>Send Gmail Alert</span>
            </button>

            <button
              type="button"
              onClick={() => setIsDisasterRecoveryOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-red-950/80 hover:bg-red-950 text-white border border-red-400 text-xs font-bold transition shadow-md flex items-center gap-1.5 cursor-pointer"
            >
              <FileArchive className="w-4 h-4 text-amber-300" />
              <span>Download Backup (ZIP)</span>
            </button>

            <button
              type="button"
              onClick={handleResetChain}
              className="px-3 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold transition cursor-pointer"
              title="Unlock all drives and reset to Drive A"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Chain</span>
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 1. TOP HEADER & DISASTER RECOVERY ACCESS                              */}
      {/* ===================================================================== */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-[#FDF7F5] text-[#BD5338] border border-[#E5D2CB]">
              <Cloud className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <span>DATA Storage Drives</span>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#FDF7F5] text-[#8A341E] border border-[#E5D2CB]">
                  CHAIN AUTO-FAILOVER READY
                </span>
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                Sequential Failover (Drive A &rarr; B &rarr; C &rarr; D) with Gmail Critical Alerts &amp; Offline Disaster Recovery Vault.
              </p>
            </div>
          </div>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {/* USER REQUEST: Dedicated Disaster Recovery Button */}
          <button
            type="button"
            onClick={() => setIsDisasterRecoveryOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-[#BD5338] via-[#A74229] to-[#8A341E] hover:from-[#A74229] hover:to-[#6E2A19] text-white rounded-xl text-xs font-black transition shadow-md cursor-pointer ring-2 ring-[#BD5338]/30"
            title="Download complete CRM database (ZIP / JSON / Cloud Link) for virus / corruption protection"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-300" />
            <span>Disaster Recovery Vault</span>
          </button>

          <button
            type="button"
            onClick={() => excelExporter.exportCloudDriveManifestToExcel({ files: activeFiles, drives: drivesConfig, firm })}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            title="Download Drive Storage Manifest as Excel Spreadsheet (.xlsx)"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-200" />
            <span>Excel Manifest</span>
          </button>

          <button
            type="button"
            onClick={() => excelExporter.exportToMicroCsv(
              activeFiles.map((f, idx) => ({
                'Sr. No.': idx + 1,
                'File Name': f.file_name || f.name || '',
                'Drive': (f.drive_id || 'drive_a').toUpperCase(),
                'Category': f.folder_category || f.category || '',
                'Size (KB)': Number(f.file_size_kb || 0).toFixed(1),
                'Provider': f.drive_provider || '',
                'Uploaded At': f.uploaded_at || f.created_at || '',
                'Cloud Link': f.web_view_link || ''
              })),
              `Cloud_Drive_Manifest_Micro_${Date.now()}.csv`
            )}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            title="Download Drive Storage Manifest as micro-size CSV (smallest file)"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-teal-200" />
            <span>CSV Manifest (Micro)</span>
          </button>

          <button
            type="button"
            onClick={() => setIsDriveConfigOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition border border-slate-300 cursor-pointer shadow-xs"
            title="Configure cloud drive partitions (secure cloud folders A-H + Recycle)"
          >
            <Settings className="w-3.5 h-3.5 text-slate-600" />
            <span>Drive Config</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setUploadDriveId(driveService.getDefaultTargetDrive() || 'drive_a');
              setIsUploadModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-sm cursor-pointer"
          >
            <UploadCloud className="w-4 h-4" />
            <span>Upload Document</span>
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 2. THE DRIVE CHAIN FLOW VISUALIZER & CASCADE MONITOR                  */}
      {/* ===================================================================== */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white rounded-2xl p-5 shadow-md space-y-4 border border-blue-900/60">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="flex items-center space-x-2">
            <span className="p-1.5 rounded-lg bg-blue-500/20 text-blue-300 border border-blue-400/30">
              <Zap className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-sm font-black tracking-tight text-white flex items-center gap-2">
                <span>Autonomous Drive Chain &amp; Failover Sequence</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  CYCLE: A &rarr; B &rarr; C &rarr; D
                </span>
              </h3>
              <p className="text-[11px] text-slate-300 mt-0.5">
                If primary fills up, the next drive automatically promotes to Primary. If all 4 drives exhaust, critical Gmail alarm triggers to: <span className="font-mono text-amber-300 underline underline-offset-2">{userEmail}</span>.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSendGmailStorageAlarm}
              className="px-2.5 py-1 rounded-lg bg-red-600/30 hover:bg-red-600/50 text-red-200 border border-red-400/40 text-[10px] font-bold transition flex items-center gap-1 cursor-pointer"
              title="Test Gmail storage alert notification"
            >
              <Mail className="w-3 h-3 text-red-300" />
              <span>Test Gmail Alert</span>
            </button>

            <button
              type="button"
              onClick={handleResetChain}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 border border-white/20 text-[10px] font-bold transition flex items-center gap-1 cursor-pointer"
              title="Reset all drives to empty/unlocked"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Chain</span>
            </button>
          </div>
        </div>

        {/* Chain Visual Flow Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {chainHierarchy.chain.map((d, idx) => {
            const isFull = d.is_full;
            const isPrimary = d.is_primary;

            return (
              <div 
                key={d.id}
                className={`p-3.5 rounded-xl border transition relative flex flex-col justify-between ${
                  isFull 
                    ? 'bg-rose-950/40 border-rose-500/60 text-rose-100 ring-1 ring-rose-500/30'
                    : isPrimary
                      ? 'bg-emerald-950/40 border-emerald-500 text-emerald-50 ring-2 ring-emerald-500/40'
                      : 'bg-white/5 border-white/15 text-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-black text-sm tracking-tight flex items-center gap-1.5">
                      {isFull ? <Lock className="w-3.5 h-3.5 text-rose-400" /> : <HardDrive className="w-3.5 h-3.5 text-blue-400" />}
                      <span>{d.name}</span>
                    </span>
                    <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                      isFull 
                        ? 'bg-rose-500 text-white'
                        : isPrimary
                          ? 'bg-emerald-500 text-slate-950 font-black'
                          : 'bg-white/15 text-slate-300'
                    }`}>
                      {d.roleBadge}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-300 mt-2 font-medium">
                    {d.roleLabel}
                  </p>

                  <div className="mt-2 text-[10px] font-mono text-slate-400 space-y-0.5">
                    <p className="truncate">Secure cloud partition</p>
                    <p>Allocation: Shared 25 GB cloud pool</p>
                  </div>
                </div>

                {/* Simulation Control Toggle */}
                <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between">
                  <span className="text-[10px] text-slate-400">
                    Status: {isFull ? '100% Full (Locked)' : 'Space Available'}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleToggleDriveFull(d.id)}
                    className={`px-2 py-1 rounded text-[10px] font-black uppercase transition cursor-pointer flex items-center gap-1 ${
                      isFull 
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
                        : 'bg-rose-600/80 hover:bg-rose-600 text-white shadow-xs'
                    }`}
                    title={isFull ? `Mark ${d.name} as available space` : `Simulate ${d.name} as 100% full to test failover`}
                  >
                    {isFull ? <Unlock className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
                    <span>{isFull ? 'Unlock Space' : 'Simulate Full'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 3. THE 9 DRIVES ARCHITECTURE METRICS CARDS (A-H Active + I Recycle)   */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
        {/* DRIVE A: PRIMARY STORAGE */}
        <div 
          onClick={() => setSelectedDrive('drive_a')}
          className={`p-4 rounded-xl border transition cursor-pointer flex flex-col justify-between ${
            selectedDrive === 'drive_a'
              ? 'bg-blue-50/70 border-blue-400 ring-2 ring-blue-500/20 shadow-sm'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 font-mono">
              Drive A (Primary)
            </span>
            {chainStates.drive_a?.is_full ? (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black">LOCKED</span>
            ) : chainHierarchy.primaryDriveId === 'drive_a' ? (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-bold">PRIMARY</span>
            ) : (
              <span className="w-2 h-2 rounded-full bg-blue-500" />
            )}
          </div>
          <div className="mt-2">
            <h3 className="text-xl font-black text-slate-900">
              {chainStates.drive_a?.is_full ? '25.0 GB (FULL)' : `${(stats.drive_a?.used_kb || 0).toFixed(1)} KB`} <span className="text-xs text-slate-500 font-normal">/ 25 GB pool</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">{stats.drive_a?.count || 0} Active Documents</p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-600">
            <span>Daily Operations</span>
            <span className={`font-bold ${chainStates.drive_a?.is_full ? 'text-rose-600' : 'text-blue-600'}`}>
              {chainStates.drive_a?.is_full ? 'Locked (Full)' : 'Active'}
            </span>
          </div>
        </div>

        {/* DRIVE B: SECONDARY STORAGE */}
        <div 
          onClick={() => setSelectedDrive('drive_b')}
          className={`p-4 rounded-xl border transition cursor-pointer flex flex-col justify-between ${
            selectedDrive === 'drive_b'
              ? 'bg-emerald-50/70 border-emerald-400 ring-2 ring-emerald-500/20 shadow-sm'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 font-mono">
              Drive B (Secondary)
            </span>
            {chainStates.drive_b?.is_full ? (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black">LOCKED</span>
            ) : chainHierarchy.primaryDriveId === 'drive_b' ? (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-bold">PROMOTED PRIMARY</span>
            ) : (
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            )}
          </div>
          <div className="mt-2">
            <h3 className="text-xl font-black text-slate-900">
              {chainStates.drive_b?.is_full ? '25.0 GB (FULL)' : `${(stats.drive_b?.used_kb || 0).toFixed(1)} KB`} <span className="text-xs text-slate-500 font-normal">/ 25 GB pool</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">{stats.drive_b?.count || 0} Active Documents</p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-600">
            <span>Logistics &amp; Fleet</span>
            <span className={`font-bold ${chainStates.drive_b?.is_full ? 'text-rose-600' : 'text-emerald-600'}`}>
              {chainStates.drive_b?.is_full ? 'Locked' : chainHierarchy.primaryDriveId === 'drive_b' ? 'Active Primary' : 'Secondary'}
            </span>
          </div>
        </div>

        {/* DRIVE C: EXTENDED ARCHIVE */}
        <div 
          onClick={() => setSelectedDrive('drive_c')}
          className={`p-4 rounded-xl border transition cursor-pointer flex flex-col justify-between ${
            selectedDrive === 'drive_c'
              ? 'bg-purple-50/70 border-purple-400 ring-2 ring-purple-500/20 shadow-sm'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-purple-700 font-mono">
              Drive C (Archive)
            </span>
            {chainStates.drive_c?.is_full ? (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black">LOCKED</span>
            ) : chainHierarchy.primaryDriveId === 'drive_c' ? (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-bold">PROMOTED PRIMARY</span>
            ) : (
              <span className="w-2 h-2 rounded-full bg-purple-500" />
            )}
          </div>
          <div className="mt-2">
            <h3 className="text-xl font-black text-slate-900">
              {chainStates.drive_c?.is_full ? '25.0 GB (FULL)' : `${(stats.drive_c?.used_kb || 0).toFixed(1)} KB`} <span className="text-xs text-slate-500 font-normal">/ 25 GB pool</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">{stats.drive_c?.count || 0} Archived Records</p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-600">
            <span>Legal &amp; Permits</span>
            <span className={`font-bold ${chainStates.drive_c?.is_full ? 'text-rose-600' : 'text-purple-600'}`}>
              {chainStates.drive_c?.is_full ? 'Locked' : chainHierarchy.primaryDriveId === 'drive_c' ? 'Active Primary' : 'Archive'}
            </span>
          </div>
        </div>

        {/* DRIVE D: BACKUP & COLD STORAGE */}
        <div 
          onClick={() => setSelectedDrive('drive_d')}
          className={`p-4 rounded-xl border transition cursor-pointer flex flex-col justify-between ${
            selectedDrive === 'drive_d'
              ? 'bg-amber-50/70 border-amber-400 ring-2 ring-amber-500/20 shadow-sm'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 font-mono">
              Drive D (Backup)
            </span>
            {chainStates.drive_d?.is_full ? (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black">LOCKED</span>
            ) : chainHierarchy.primaryDriveId === 'drive_d' ? (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-bold">LAST STORAGE TIER</span>
            ) : (
              <span className="w-2 h-2 rounded-full bg-amber-500" />
            )}
          </div>
          <div className="mt-2">
            <h3 className="text-xl font-black text-slate-900">
              {chainStates.drive_d?.is_full ? '25.0 GB (FULL)' : `${(stats.drive_d?.used_kb || 0).toFixed(1)} KB`} <span className="text-xs text-slate-500 font-normal">/ 25 GB pool</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">{stats.drive_d?.count || 0} Backup Records</p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-600">
            <span>Cold Data &amp; Logs</span>
            <span className={`font-bold ${chainStates.drive_d?.is_full ? 'text-rose-600' : 'text-amber-600'}`}>
              {chainStates.drive_d?.is_full ? 'Locked' : 'Cold Backup'}
            </span>
          </div>
        </div>

        {/* DRIVE E: EXTENDED STORAGE */}
        <div
          onClick={() => setSelectedDrive('drive_e')}
          className={`p-4 rounded-xl border transition cursor-pointer flex flex-col justify-between ${
            selectedDrive === 'drive_e'
              ? 'bg-cyan-50/70 border-cyan-400 ring-2 ring-cyan-500/20 shadow-sm'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-700 font-mono">Drive E (Extended)</span>
            {chainStates.drive_e?.is_full ? (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black">LOCKED</span>
            ) : chainHierarchy.primaryDriveId === 'drive_e' ? (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-bold">PROMOTED PRIMARY</span>
            ) : (
              <span className="w-2 h-2 rounded-full bg-cyan-500" />
            )}
          </div>
          <div className="mt-2">
            <h3 className="text-xl font-black text-slate-900">
              {chainStates.drive_e?.is_full ? '25.0 GB (FULL)' : `${(stats.drive_e?.used_kb || 0).toFixed(1)} KB`} <span className="text-xs text-slate-500 font-normal">/ 25 GB pool</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">{stats.drive_e?.count || 0} Extended Records</p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-600">
            <span>Operations Archive</span>
            <span className={`font-bold ${chainStates.drive_e?.is_full ? 'text-rose-600' : 'text-cyan-600'}`}>{chainStates.drive_e?.is_full ? 'Locked' : 'Extended'}</span>
          </div>
        </div>

        {/* DRIVE F: EXTENDED STORAGE */}
        <div
          onClick={() => setSelectedDrive('drive_f')}
          className={`p-4 rounded-xl border transition cursor-pointer flex flex-col justify-between ${
            selectedDrive === 'drive_f'
              ? 'bg-indigo-50/70 border-indigo-400 ring-2 ring-indigo-500/20 shadow-sm'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 font-mono">Drive F (Extended)</span>
            {chainStates.drive_f?.is_full ? (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black">LOCKED</span>
            ) : chainHierarchy.primaryDriveId === 'drive_f' ? (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-bold">PROMOTED PRIMARY</span>
            ) : (
              <span className="w-2 h-2 rounded-full bg-indigo-500" />
            )}
          </div>
          <div className="mt-2">
            <h3 className="text-xl font-black text-slate-900">
              {chainStates.drive_f?.is_full ? '25.0 GB (FULL)' : `${(stats.drive_f?.used_kb || 0).toFixed(1)} KB`} <span className="text-xs text-slate-500 font-normal">/ 25 GB pool</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">{stats.drive_f?.count || 0} Extended Records</p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-600">
            <span>Logistics Archive</span>
            <span className={`font-bold ${chainStates.drive_f?.is_full ? 'text-rose-600' : 'text-indigo-600'}`}>{chainStates.drive_f?.is_full ? 'Locked' : 'Extended'}</span>
          </div>
        </div>

        {/* DRIVE G: EXTENDED STORAGE */}
        <div
          onClick={() => setSelectedDrive('drive_g')}
          className={`p-4 rounded-xl border transition cursor-pointer flex flex-col justify-between ${
            selectedDrive === 'drive_g'
              ? 'bg-lime-50/70 border-lime-400 ring-2 ring-lime-500/20 shadow-sm'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-lime-700 font-mono">Drive G (Extended)</span>
            {chainStates.drive_g?.is_full ? (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black">LOCKED</span>
            ) : chainHierarchy.primaryDriveId === 'drive_g' ? (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-bold">PROMOTED PRIMARY</span>
            ) : (
              <span className="w-2 h-2 rounded-full bg-lime-500" />
            )}
          </div>
          <div className="mt-2">
            <h3 className="text-xl font-black text-slate-900">
              {chainStates.drive_g?.is_full ? '25.0 GB (FULL)' : `${(stats.drive_g?.used_kb || 0).toFixed(1)} KB`} <span className="text-xs text-slate-500 font-normal">/ 25 GB pool</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">{stats.drive_g?.count || 0} Extended Records</p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-600">
            <span>Certificate Vault</span>
            <span className={`font-bold ${chainStates.drive_g?.is_full ? 'text-rose-600' : 'text-lime-600'}`}>{chainStates.drive_g?.is_full ? 'Locked' : 'Extended'}</span>
          </div>
        </div>

        {/* DRIVE H: EXTENDED STORAGE */}
        <div
          onClick={() => setSelectedDrive('drive_h')}
          className={`p-4 rounded-xl border transition cursor-pointer flex flex-col justify-between ${
            selectedDrive === 'drive_h'
              ? 'bg-fuchsia-50/70 border-fuchsia-400 ring-2 ring-fuchsia-500/20 shadow-sm'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-fuchsia-700 font-mono">Drive H (Extended)</span>
            {chainStates.drive_h?.is_full ? (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black">LOCKED</span>
            ) : chainHierarchy.primaryDriveId === 'drive_h' ? (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-bold">PROMOTED PRIMARY</span>
            ) : (
              <span className="w-2 h-2 rounded-full bg-fuchsia-500" />
            )}
          </div>
          <div className="mt-2">
            <h3 className="text-xl font-black text-slate-900">
              {chainStates.drive_h?.is_full ? '25.0 GB (FULL)' : `${(stats.drive_h?.used_kb || 0).toFixed(1)} KB`} <span className="text-xs text-slate-500 font-normal">/ 25 GB pool</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">{stats.drive_h?.count || 0} Extended Records</p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-600">
            <span>Deep Archive</span>
            <span className={`font-bold ${chainStates.drive_h?.is_full ? 'text-rose-600' : 'text-fuchsia-600'}`}>{chainStates.drive_h?.is_full ? 'Locked' : 'Extended'}</span>
          </div>
        </div>

        {/* DRIVE I: RECYCLE BIN & RECOVERY VAULT */}
        <div 
          onClick={() => setSelectedDrive('recycle_bin')}
          className={`p-4 rounded-xl border transition cursor-pointer flex flex-col justify-between ${
            selectedDrive === 'recycle_bin'
              ? 'bg-rose-50/70 border-rose-400 ring-2 ring-rose-500/20 shadow-sm'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 font-mono flex items-center gap-1">
              <Trash2 className="w-3.5 h-3.5" /> Drive I (Trash)
            </span>
            <span className="px-1.5 py-0.2 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
              {stats.recycle_bin?.count || 0} in Trash
            </span>
          </div>
          <div className="mt-2">
            <h3 className="text-xl font-black text-slate-900">
              {(stats.recycle_bin?.used_kb || 0).toFixed(1)} KB <span className="text-xs text-slate-500 font-normal">/ 25 GB pool</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">Auto-Recovery Vault</p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-600">
            <span>Restorable Storage</span>
            <span className="font-bold text-rose-600">Protected</span>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 4. DRIVE NAVIGATION TABS & RECYCLE BIN BANNER                         */}
      {/* ===================================================================== */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/80 border border-slate-300 overflow-x-auto text-xs font-bold text-slate-700">
          <button
            type="button"
            onClick={() => setSelectedDrive('all')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
              selectedDrive === 'all'
                ? 'bg-white text-blue-600 shadow-xs'
                : 'hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>All Active (25 GB pool)</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedDrive('drive_a')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer shrink-0 ${
              selectedDrive === 'drive_a'
                ? 'bg-white text-blue-600 shadow-xs'
                : 'hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span>Drive A (25 GB pool)</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedDrive('drive_b')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer shrink-0 ${
              selectedDrive === 'drive_b'
                ? 'bg-white text-emerald-600 shadow-xs'
                : 'hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span>Drive B (25 GB pool)</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedDrive('drive_c')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer shrink-0 ${
              selectedDrive === 'drive_c'
                ? 'bg-white text-purple-600 shadow-xs'
                : 'hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span>Drive C (25 GB pool)</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedDrive('drive_d')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer shrink-0 ${
              selectedDrive === 'drive_d'
                ? 'bg-white text-amber-600 shadow-xs'
                : 'hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span>Drive D (25 GB pool)</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedDrive('drive_e')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer shrink-0 ${
              selectedDrive === 'drive_e'
                ? 'bg-white text-cyan-600 shadow-xs'
                : 'hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span>Drive E (25 GB pool)</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedDrive('drive_f')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer shrink-0 ${
              selectedDrive === 'drive_f'
                ? 'bg-white text-indigo-600 shadow-xs'
                : 'hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span>Drive F (25 GB pool)</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedDrive('drive_g')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer shrink-0 ${
              selectedDrive === 'drive_g'
                ? 'bg-white text-lime-600 shadow-xs'
                : 'hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span>Drive G (25 GB pool)</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedDrive('drive_h')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer shrink-0 ${
              selectedDrive === 'drive_h'
                ? 'bg-white text-fuchsia-600 shadow-xs'
                : 'hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span>Drive H (25 GB pool)</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedDrive('recycle_bin')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1 shrink-0 ${
              selectedDrive === 'recycle_bin'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'hover:text-rose-700 hover:bg-rose-50 text-rose-600'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Recycle Bin (Drive I)</span>
          </button>
        </div>

        {/* Search & Category Filter */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <input
            type="text"
            placeholder="Search documents by name or folder..."
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            className="px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 flex-1 sm:w-56"
          />

          <select
            value={activeCategory}
            onChange={(e) => setActiveCategory(e.target.value)}
            className="px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none"
          >
            {categories.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Recycle Bin Top Banner (When Recycle Bin is active) */}
      {selectedDrive === 'recycle_bin' && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center justify-between text-xs text-rose-900 animate-in fade-in">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-rose-600 text-white rounded-lg">
              <Trash2 className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-bold text-rose-950">Drive I: Dedicated Recycle Bin Vault</h4>
              <p className="text-rose-700 text-[11px]">
                Files moved here are kept safely on the shared-pool Recycle Drive (Drive I). You can restore them back to their original drive anytime.
              </p>
            </div>
          </div>
          {recycleFiles.length > 0 && (
            <button
              type="button"
              onClick={handleEmptyRecycleBin}
              className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg transition shadow-xs cursor-pointer text-xs shrink-0"
            >
              Empty Recycle Bin
            </button>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* 5. FILES & DOCUMENTS TABLE                                            */}
      {/* ===================================================================== */}
      <div ref={filesTableRef} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto max-h-[54vh] min-h-[250px] overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px] shadow-2xs">
              <tr>
                <th className="py-3 px-4">Document / File Name</th>
                <th className="py-3 px-4">Storage Drive</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Size</th>
                <th className="py-3 px-4">Uploaded Date</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {displayedFiles.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-400">
                    <Cloud className="w-10 h-10 mx-auto mb-2 text-slate-300 stroke-1" />
                    <p className="text-sm font-semibold">No documents found in this view.</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Upload a new PDF document or select "All Active" to view existing records.
                    </p>
                  </td>
                </tr>
              ) : (
                displayedFiles.map((file) => {
                  const driveName = (file.drive_id || 'drive_a').replace('_', ' ').toUpperCase();
                  const isDeleted = file.is_deleted === true || file.drive_id === 'recycle_bin';

                  return (
                    <tr key={file.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3 px-4">
                        <div className="flex items-center space-x-2.5">
                          <div className={`p-1.5 rounded-lg shrink-0 ${
                            isDeleted ? 'bg-rose-100 text-rose-600' : 'bg-blue-50 text-blue-600'
                          }`}>
                            <FileText className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="font-bold text-slate-900 block truncate max-w-xs sm:max-w-md">
                              {file.file_name}
                            </span>
                            <span className="text-[10px] text-slate-400 block font-mono">
                              ID: {file.id}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          file.drive_id === 'recycle_bin' 
                            ? 'bg-rose-100 text-rose-700 border border-rose-200' 
                            : file.drive_id === 'drive_b'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : file.drive_id === 'drive_c'
                                ? 'bg-purple-100 text-purple-800 border border-purple-200'
                                : file.drive_id === 'drive_d'
                                  ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                  : 'bg-blue-100 text-blue-800 border border-blue-200'
                        }`}>
                          💾 {driveName}
                        </span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold border border-slate-200">
                          {file.folder_category || file.category || 'Operations'}
                        </span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap font-mono text-slate-600">
                        {Number(file.file_size_kb || 5).toFixed(1)} KB
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap font-mono text-slate-500 text-[11px]">
                        {file.uploaded_at || file.created_at || '2026-11-20'}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-center">
                        <div className="flex items-center justify-center space-x-1.5">
                          {isDeleted ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setPreviewFile(file)}
                                className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                                title="Preview Document / Record"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRestoreAction(file)}
                                className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition cursor-pointer"
                                title="Restore to original drive"
                              >
                                <RotateCcw className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteAction(file)}
                                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                                title="Delete Permanently"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          ) : (
                            <>
                              {/* Preview File */}
                              <button
                                type="button"
                                onClick={() => setPreviewFile(file)}
                                className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                                title="Preview Document / Record"
                              >
                                <Eye className="w-4 h-4" />
                              </button>

                              {/* Send to WhatsApp */}
                              <button
                                type="button"
                                onClick={() => setWhatsAppDriveFile(file)}
                                className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition cursor-pointer"
                                title="Send Document PDF to WhatsApp"
                              >
                                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                                  <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86s.275.072.376-.044c.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.043.073.043.419-.101.824z"/>
                                </svg>
                              </button>

                              {/* Edit File Metadata / Reassign Drive */}
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingFile(file);
                                  setEditName(file.file_name);
                                  setEditCategory(file.folder_category || file.category || 'Operations');
                                  setEditDriveId(file.drive_id || 'drive_a');
                                }}
                                className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg transition cursor-pointer"
                                title="Edit File or Move Drive"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>

                              {/* Move to Recycle Bin (Soft Delete) */}
                              <button
                                type="button"
                                onClick={() => handleDeleteAction(file)}
                                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                                title="Move to Recycle Bin (Drive I)"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 6. DISASTER RECOVERY & TOTAL DATA VAULT MODAL                         */}
      {/* ===================================================================== */}
      {isDisasterRecoveryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full p-6 animate-in fade-in my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md">
                  <ShieldCheck className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 tracking-tight flex items-center gap-2">
                    <span>Disaster Recovery &amp; Safe Data Vault</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-100 text-blue-800 border border-blue-200">
                      RANSOMWARE &bull; CORRUPTION &bull; VIRUS SAFE
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Export your complete CRM data safely to USB, external SSD, or email for instant 1-second system restoration.
                  </p>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setIsDisasterRecoveryOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {restoreStatus && (
              <div className={`my-4 p-3.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                restoreStatus.success ? 'bg-emerald-50 text-emerald-900 border-emerald-300' : 'bg-rose-50 text-rose-900 border-rose-300'
              }`}>
                {restoreStatus.success ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />}
                <span>{restoreStatus.message}</span>
              </div>
            )}

            <div className="my-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              
              {/* OPTION 1: DIRECT DOWNLOAD (JSON DATABASE) */}
              <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/50 hover:bg-blue-50 transition flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-blue-900 flex items-center gap-1.5">
                      <Database className="w-4 h-4 text-blue-600" /> Option 1: Direct Master JSON
                    </span>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-blue-600 text-white">
                      ONE-CLICK
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 mt-1">
                    Complete Database Snapshot (.json)
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                    Downloads the raw encrypted database containing 100% of your products, customer invoices, fleet passes, stock ledgers, and challans in a single portable file.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadMasterJson}
                  className="w-full py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition shadow-xs cursor-pointer flex items-center justify-center gap-1.5 text-xs"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Master Database (.json)</span>
                </button>
              </div>

              {/* OPTION 2: DOWNLOAD AS ZIP FILE */}
              <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 transition flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
                      <FileArchive className="w-4 h-4 text-emerald-600" /> Option 2: Full ZIP Bundle
                    </span>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-emerald-600 text-white">
                      RECOMMENDED
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 mt-1">
                    Offline Disaster Recovery Archive (.zip)
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                    Packages the complete Master JSON + 8 CSV tables viewable directly in Excel (Invoices, Products, Fleet, Stock) + step-by-step restoration readme guide.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadZipBundle}
                  disabled={isGeneratingZip}
                  className="w-full py-2.5 px-3 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl transition shadow-xs cursor-pointer flex items-center justify-center gap-1.5 text-xs disabled:opacity-50"
                >
                  {isGeneratingZip ? <RefreshCw className="w-4 h-4 animate-spin" /> : <FileArchive className="w-4 h-4 text-emerald-200" />}
                  <span>{isGeneratingZip ? 'Generating Bundle...' : 'Download Complete Archive (.zip)'}</span>
                </button>
              </div>

              {/* OPTION 3: GENERATE CLOUD RESTORE LINK */}
              <div className="p-4 rounded-xl border border-purple-200 bg-purple-50/50 hover:bg-purple-50 transition flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-purple-900 flex items-center gap-1.5">
                      <Link className="w-4 h-4 text-purple-600" /> Option 3: Remote Backup Link
                    </span>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-purple-600 text-white">
                      REMOTE CLOUD
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 mt-1">
                    Cryptographic Cloud Snapshot Link
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                    Generates a timestamped cloud restore link with SHA-256 verification so you can download and restore your data on another laptop or mobile phone.
                  </p>
                </div>

                {cloudLinkInfo ? (
                  <div className="space-y-2">
                    <div className="p-2 bg-white rounded-lg border border-purple-300 font-mono text-[10px] text-purple-950 truncate">
                      {cloudLinkInfo.cloudRestoreUrl}
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyCloudLink}
                      className="w-full py-2 px-3 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 text-xs"
                    >
                      {copiedLink ? <CheckCircle2 className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                      <span>{copiedLink ? 'Link Copied to Clipboard!' : 'Copy Cloud Restore Link'}</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleGenerateCloudLink}
                    className="w-full py-2.5 px-3 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl transition shadow-xs cursor-pointer flex items-center justify-center gap-1.5 text-xs"
                  >
                    <Link className="w-4 h-4" />
                    <span>Generate Cloud Restore Link</span>
                  </button>
                )}
              </div>

              {/* OPTION 4: SYSTEM RESTORE FROM BACKUP FILE */}
              <div className="p-4 rounded-xl border border-amber-300 bg-amber-50/50 hover:bg-amber-50 transition flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-amber-950 flex items-center gap-1.5">
                      <RotateCcw className="w-4 h-4 text-amber-600" /> Restore System
                    </span>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-amber-600 text-white">
                      RECOVERY
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 mt-1">
                    Restore from Backup JSON
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                    Upload a previously downloaded `.json` backup file to immediately reinstate all invoices, stock, products, and vehicles on this or any new computer.
                  </p>
                </div>

                <label className="w-full py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl transition shadow-xs cursor-pointer flex items-center justify-center gap-1.5 text-xs">
                  <UploadCloud className="w-4 h-4 text-amber-300" />
                  <span>Choose Backup File to Restore</span>
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleRestoreFileSelected}
                    className="hidden"
                  />
                </label>
              </div>

            </div>

            <div className="pt-4 border-t border-slate-200 flex justify-between items-center text-xs">
              <span className="text-[11px] text-slate-500 font-mono">
                Admin: {userEmail} &bull; Firm: {firm?.name || 'Shashwat Group'}
              </span>
              <button
                type="button"
                onClick={() => setIsDisasterRecoveryOpen(false)}
                className="px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition cursor-pointer"
              >
                Close Vault
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 7. UPLOAD DOCUMENT MODAL                                              */}
      {/* ===================================================================== */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 animate-in fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UploadCloud className="w-5 h-5 text-blue-600" />
                <span>Upload Document to Cloud Storage</span>
              </h3>
              <button 
                type="button" 
                onClick={() => setIsUploadModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Attach Real File (uploads to secure cloud + record)</label>
                <input
                  type="file"
                  accept=".pdf,image/*,.xlsx,.xls,.doc,.docx,.zip,.txt"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setUploadFile(f);
                    if (f) {
                      setUploadFileName(f.name);
                      setUploadSizeKB(Math.max(1, Math.round(f.size / 1024)));
                    }
                  }}
                  className="w-full px-3 py-2 border border-dashed border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 bg-slate-50"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  {uploadFile
                    ? `Selected: ${uploadFile.name} (${(uploadFile.size / 1024).toFixed(1)} KB) — will upload to secure cloud folder “Shashwat-CRM/${uploadCategory}”.`
                    : 'Optional: choosing a file uploads its real bytes to secure cloud (images auto-compressed). Leaving it empty creates a cloud-synced record only.'}
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Document Title / File Name</label>
                <input
                  type="text"
                  required
                  value={uploadFileName}
                  onChange={(e) => setUploadFileName(e.target.value)}
                  placeholder="e.g. Sawn_Timber_Transit_Challan_Nov2026.pdf"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Target Storage Drive (Chain Failover Enabled)</label>
                <select
                  value={uploadDriveId}
                  onChange={(e) => setUploadDriveId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="drive_a">Drive A {chainStates.drive_a?.is_full ? '(FULL - LOCKED)' : '(Primary - 25 GB pool)'}</option>
                  <option value="drive_b">Drive B {chainStates.drive_b?.is_full ? '(FULL - LOCKED)' : '(Secondary - 25 GB pool)'}</option>
                  <option value="drive_c">Drive C {chainStates.drive_c?.is_full ? '(FULL - LOCKED)' : '(Extended Archive - 25 GB pool)'}</option>
                  <option value="drive_d">Drive D {chainStates.drive_d?.is_full ? '(FULL - LOCKED)' : '(Backup & Cold - 25 GB pool)'}</option>
                  <option value="drive_e">Drive E {chainStates.drive_e?.is_full ? '(FULL - LOCKED)' : '(Extended - 25 GB pool)'}</option>
                  <option value="drive_f">Drive F {chainStates.drive_f?.is_full ? '(FULL - LOCKED)' : '(Extended - 25 GB pool)'}</option>
                  <option value="drive_g">Drive G {chainStates.drive_g?.is_full ? '(FULL - LOCKED)' : '(Extended - 25 GB pool)'}</option>
                  <option value="drive_h">Drive H {chainStates.drive_h?.is_full ? '(FULL - LOCKED)' : '(Extended - 25 GB pool)'}</option>
                </select>
                <p className="text-[10px] text-slate-500 mt-1">
                  If selected drive is full, the chain automatically reroutes to: <strong>{(chainHierarchy.primaryDriveId || 'DRIVE A').replace('_', ' ').toUpperCase()}</strong>.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none"
                  >
                    <option value="Operations">Stock &amp; Operations</option>
                    <option value="Logistics">Logistics &amp; Transport</option>
                    <option value="Permits">Forest Permits</option>
                    <option value="Certificates">BIS Test Certificates</option>
                    <option value="Accounts">Accounts &amp; Vouchers</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Estimated Size (KB)</label>
                  <input
                    type="number"
                    min="1"
                    value={uploadSizeKB}
                    onChange={(e) => setUploadSizeKB(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold transition shadow-sm cursor-pointer"
                >
                  Save to Cloud
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 8. EDIT FILE / MOVE DRIVE MODAL                                       */}
      {/* ===================================================================== */}
      {editingFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 animate-in fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Pencil className="w-4 h-4 text-amber-600" />
                <span>Edit Document / Reassign Drive</span>
              </h3>
              <button 
                type="button" 
                onClick={() => setEditingFile(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">File Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Assigned Storage Drive</label>
                <select
                  value={editDriveId}
                  onChange={(e) => setEditDriveId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-bold focus:outline-none"
                >
                  <option value="drive_a">Drive A (Primary Storage - 25 GB pool)</option>
                  <option value="drive_b">Drive B (Secondary Storage - 25 GB pool)</option>
                  <option value="drive_c">Drive C (Extended Archive - 25 GB pool)</option>
                  <option value="drive_d">Drive D (Backup &amp; Cold Storage - 25 GB pool)</option>
                  <option value="drive_e">Drive E (Extended Storage - 25 GB pool)</option>
                  <option value="drive_f">Drive F (Extended Storage - 25 GB pool)</option>
                  <option value="drive_g">Drive G (Extended Storage - 25 GB pool)</option>
                  <option value="drive_h">Drive H (Extended Storage - 25 GB pool)</option>
                  <option value="recycle_bin">Drive I (Recycle Bin - 25 GB pool)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Category</label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 focus:outline-none"
                >
                  <option value="Operations">Stock &amp; Operations</option>
                  <option value="Logistics">Logistics &amp; Transport</option>
                  <option value="Permits">Forest Permits</option>
                  <option value="Certificates">BIS Test Certificates</option>
                  <option value="Accounts">Accounts &amp; Vouchers</option>
                </select>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingFile(null)}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold transition shadow-sm cursor-pointer"
                >
                  Update File
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 9. GOOGLE DRIVE MULTI-ACCOUNT CONFIGURATION MODAL                    */}
      {/* ===================================================================== */}
      {isDriveConfigOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-2xl w-full p-6 animate-in fade-in max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Settings className="w-5 h-5 text-blue-600" />
                <span>Google Cloud Drives Architecture</span>
              </h3>
              <button 
                type="button" 
                onClick={() => setIsDriveConfigOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="my-4 space-y-4 text-xs">
              <p className="text-slate-600">
                Files are distributed across <strong>8 active drive partitions (A–H, 25 GB pool quota each)</strong> with automatic chain failover, plus <strong>Drive I</strong> as the dedicated Recycle Bin. Each partition maps to its own secure cloud folder — the total pool (25 GB) is shared across all partitions.
              </p>

              <div className="space-y-3">
                {drivesConfig.map((d) => (
                  <div key={d.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">{d.name}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          d.is_recycle_bin ? 'bg-rose-100 text-rose-700' : 'bg-blue-100 text-blue-700'
                        }`}>
                          {d.total_gb} GB • {d.label}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Ready &amp; Connected
                      </span>
                    </div>

                    <div className="text-[11px]">
                      <span className="text-slate-500">Capacity:</span>{' '}
                      <span className="font-mono font-semibold text-slate-800">{d.total_gb} GB pool (shared)</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setIsDriveConfigOpen(false)}
                className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold transition shadow-sm cursor-pointer text-xs"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DOCUMENT / RECORD PREVIEW MODAL */}
      {previewFile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          onClick={(e) => { if (e.target === e.currentTarget) setPreviewFile(null); }}
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 animate-in fade-in space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
                  <Eye className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 truncate max-w-xs">{previewFile.file_name}</h3>
                  <p className="text-[11px] text-slate-500">
                    {(previewFile.drive_id || 'drive_a').replace('_', ' ').toUpperCase()} &bull; {previewFile.folder_category || previewFile.category || 'Operations'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-2 text-xs">
              <div className="flex justify-between"><span className="text-slate-500">Title:</span><span className="font-bold text-slate-900 text-right">{previewFile.title || previewFile.file_name}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Size:</span><span className="font-mono font-semibold text-slate-800">{Number(previewFile.file_size_kb || 5).toFixed(1)} KB</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Uploaded By:</span><span className="font-semibold text-slate-800">{previewFile.uploaded_by || previewFile.created_by_name || 'CRM User'}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">Date:</span><span className="font-mono text-slate-700">{previewFile.uploaded_at || previewFile.created_at || '-'}</span></div>
              {previewFile.original_drive && (
                <div className="flex justify-between"><span className="text-slate-500">Original Drive:</span><span className="font-bold text-rose-700">{previewFile.original_drive.replace('_', ' ').toUpperCase()}</span></div>
              )}
              {previewFile.entity_data && (
                <div className="pt-2 border-t border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Archived Record Snapshot ({previewFile.entity_type})</span>
                  <pre className="text-[10px] font-mono bg-white p-2.5 rounded-lg border border-slate-200 max-h-40 overflow-y-auto text-slate-700 whitespace-pre-wrap">
                    {JSON.stringify(previewFile.entity_data, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
              {previewFile.web_view_link && previewFile.web_view_link !== 'https://drive.google.com' && (
                <a
                  href={previewFile.web_view_link}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open File
                </a>
              )}
              {(previewFile.is_deleted || previewFile.drive_id === 'recycle_bin') ? (
                <button
                  type="button"
                  onClick={() => { const f = previewFile; setPreviewFile(null); handleRestoreAction(f); }}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Restore
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const f = previewFile;
                    setPreviewFile(null);
                    setEditingFile(f);
                    setEditName(f.file_name);
                    setEditCategory(f.folder_category || f.category || 'Operations');
                    setEditDriveId(f.drive_id || 'drive_a');
                  }}
                  className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </button>
              )}
              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WHATSAPP SHARING MODAL */}
      {whatsAppDriveFile && (
        <WhatsAppModal
          isOpen={true}
          onClose={() => setWhatsAppDriveFile(null)}
          type="drive"
          data={whatsAppDriveFile}
          firm={firm}
        />
      )}
    </div>
  );
}

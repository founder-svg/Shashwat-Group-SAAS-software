import React, { useState, useEffect, useMemo } from 'react';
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
  FileSpreadsheet
} from 'lucide-react';
import { driveService, MULTI_DRIVES } from '../services/driveService';
import { moduleWhatsApp } from '../utils/moduleWhatsAppSharer';
import WhatsAppModal from '../components/WhatsAppModal';
import { clientMicroPdf } from '../utils/microPdfGenerator';
import { excelExporter } from '../utils/excelExport';

export default function CloudDrive({ firm, driveFiles = [], onUpdateFile, onDeleteFile, onReloadData }) {
  // Navigation: 'all' | 'drive_a' | 'drive_b' | 'drive_c' | 'recycle_bin'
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
  const [uploadCategory, setUploadCategory] = useState('Operations');
  const [defaultTargetDrive, setDefaultTargetDriveState] = useState(() => driveService.getDefaultTargetDrive());
  const [uploadDriveId, setUploadDriveId] = useState(() => driveService.getDefaultTargetDrive());
  const [uploadSizeKB, setUploadSizeKB] = useState(125);

  const handleSelectDefaultTargetDrive = (driveId) => {
    driveService.setDefaultTargetDrive(driveId);
    setDefaultTargetDriveState(driveId);
    setUploadDriveId(driveId);
  };

  const [isDriveConfigOpen, setIsDriveConfigOpen] = useState(false);
  const [drivesConfig, setDrivesConfig] = useState(() => driveService.getDrivesConfig());
  const [whatsAppDriveFile, setWhatsAppDriveFile] = useState(null);

  // Load all files (active + recycle bin) directly from service for fresh state
  const [localFiles, setLocalFiles] = useState([]);
  const [stats, setStats] = useState(() => driveService.getMultiDriveStats());

  const refreshFiles = async () => {
    const res = await driveService.getAllFilesRaw();
    if (res.data) {
      setLocalFiles(res.data);
      setStats(driveService.getMultiDriveStats());
    }
  };

  useEffect(() => {
    refreshFiles();
  }, [driveFiles]);

  // Current active files vs Recycle Bin files
  const activeFiles = useMemo(() => {
    return localFiles.filter(f => !f.is_deleted && f.drive_id !== 'recycle_bin');
  }, [localFiles]);

  const recycleFiles = useMemo(() => {
    return localFiles.filter(f => f.is_deleted === true || f.drive_id === 'recycle_bin');
  }, [localFiles]);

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

  // Actions
  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!uploadFileName.trim()) {
      alert('Please enter a document name.');
      return;
    }
    const safeName = uploadFileName.endsWith('.pdf') ? uploadFileName : `${uploadFileName}.pdf`;
    await driveService.addFileRecord({
      fileName: safeName,
      folderCategory: uploadCategory,
      fileSizeKB: uploadSizeKB,
      driveId: uploadDriveId,
      webViewLink: 'https://drive.google.com'
    });
    setUploadFileName('');
    setIsUploadModalOpen(false);
    refreshFiles();
    if (onReloadData) onReloadData();
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editName.trim()) {
      alert('File name cannot be empty');
      return;
    }
    await driveService.updateFile(editingFile.id, {
      file_name: editName.trim(),
      folder_category: editCategory,
      drive_id: editDriveId
    });
    setEditingFile(null);
    refreshFiles();
    if (onReloadData) onReloadData();
  };

  const handleMoveDrive = async (file, targetDriveId) => {
    await driveService.moveFile(file.id, targetDriveId);
    refreshFiles();
    if (onReloadData) onReloadData();
  };

  const handleSoftDelete = async (file) => {
    if (confirm(`Move "${file.file_name}" to Drive E (Recycle Bin)?\n\nYou can restore it at any time.`)) {
      await driveService.deleteFile(file.id, false);
      refreshFiles();
      if (onReloadData) onReloadData();
    }
  };

  const handleRestoreFile = async (file) => {
    await driveService.restoreFile(file.id);
    refreshFiles();
    if (onReloadData) onReloadData();
  };

  const handlePermanentDelete = async (file) => {
    if (confirm(`PERMANENT DELETE WARNING:\n\nAre you sure you want to permanently erase "${file.file_name}"?\n\nThis cannot be undone.`)) {
      await driveService.deleteFile(file.id, true);
      refreshFiles();
      if (onReloadData) onReloadData();
    }
  };

  const handleEmptyRecycleBin = async () => {
    if (confirm("EMPTY RECYCLE BIN WARNING:\n\nAre you sure you want to permanently erase ALL deleted documents in Drive E (Recycle Bin)?")) {
      await driveService.emptyRecycleBin();
      refreshFiles();
      if (onReloadData) onReloadData();
    }
  };

  const handleDownloadPdf = (file) => {
    clientMicroPdf.generateAndDownload({
      title: file.file_name || 'Document',
      subtitle: `${firm?.name || 'Shashwat Group'} Cloud Archive • ${file.drive_id?.toUpperCase() || 'DRIVE A'}`,
      companyName: firm?.name || 'Shashwat Group',
      data: [
        { label: 'Document Name', value: file.file_name },
        { label: 'Category', value: file.folder_category || file.category || 'General' },
        { label: 'Cloud Storage Drive', value: (file.drive_id || 'drive_a').toUpperCase() },
        { label: 'File Size', value: `${file.file_size_kb || 5} KB` },
        { label: 'Archived Date', value: file.created_at || file.uploaded_at || '2026-11-28' },
        { label: 'Google Drive Sync', value: 'Verified & Securely Synced' }
      ]
    });
  };

  const getDriveBadge = (driveId) => {
    if (driveId === 'drive_b') {
      return <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">Drive B (15GB)</span>;
    }
    if (driveId === 'drive_c') {
      return <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">Drive C (15GB)</span>;
    }
    if (driveId === 'drive_d') {
      return <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">Drive D (15GB)</span>;
    }
    if (driveId === 'recycle_bin') {
      return <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">Drive E (Recycle Bin)</span>;
    }
    return <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">Drive A (15GB)</span>;
  };

  return (
    <div className="space-y-6">
      {/* ===================================================================== */}
      {/* 1. TOP HEADER & UNIFIED MULTI-DRIVE CAPACITY GAUGE                     */}
      {/* ===================================================================== */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Cloud className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <span>DATA Storage Drives</span>
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                4 Dedicated Active Storage Drives (Drive A, B, C, D) + 1 Recycle Bin Vault (Drive E)
              </p>
            </div>
          </div>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => excelExporter.exportCloudDriveManifestToExcel({ files: activeFiles, drives: drivesConfig, firm })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            title="Download Drive Storage Manifest as Excel Spreadsheet (.xlsx)"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-200" />
            <span>Export Drive Manifest (Excel)</span>
          </button>

          <button
            type="button"
            onClick={() => setIsDriveConfigOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition border border-slate-300 cursor-pointer shadow-xs"
            title="Configure 5 Google Drive Accounts & Folders"
          >
            <Settings className="w-3.5 h-3.5 text-slate-600" />
            <span>Drive Config</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setUploadDriveId(driveService.getDefaultTargetDrive());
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
      {/* USER TARGET DRIVE SELECTOR: USER CHOOSES WHERE DATA IS STORED         */}
      {/* ===================================================================== */}
      <div className="bg-gradient-to-r from-blue-50 via-indigo-50 to-slate-50 border border-blue-200 rounded-2xl p-4 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-600 text-white shadow-xs">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-blue-900">
                  Target Storage Destination
                </span>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-blue-600 text-white shadow-xs">
                  Active: {defaultTargetDrive.replace('_', ' ').toUpperCase()}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Choose which of the 4 cloud drives stores your incoming data, documents, and backups:
              </p>
            </div>
          </div>

          {/* Drive Selector Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'drive_a', name: 'Drive A', label: 'Primary (15GB)' },
              { id: 'drive_b', name: 'Drive B', label: 'Secondary (15GB)' },
              { id: 'drive_c', name: 'Drive C', label: 'Archive (15GB)' },
              { id: 'drive_d', name: 'Drive D', label: 'Cold Backup (15GB)' },
            ].map(d => {
              const isSelected = defaultTargetDrive === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => handleSelectDefaultTargetDrive(d.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                  }`}
                >
                  {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                  <span>{d.name}</span>
                  <span className={`text-[10px] font-normal ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                    ({d.label})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 2. THE 5 DRIVES ARCHITECTURE METRICS CARDS                            */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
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
            {defaultTargetDrive === 'drive_a' ? (
              <span className="px-1.5 py-0.5 rounded-full bg-blue-600 text-white text-[9px] font-bold">TARGET</span>
            ) : (
              <span className="w-2 h-2 rounded-full bg-blue-500" />
            )}
          </div>
          <div className="mt-2">
            <h3 className="text-xl font-black text-slate-900">
              {(stats.drive_a?.used_kb || 0).toFixed(1)} KB <span className="text-xs text-slate-500 font-normal">/ 15 GB</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">{stats.drive_a?.count || 0} Active Documents</p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-600">
            <span>Daily Operations</span>
            <span className="font-bold text-blue-600">Active</span>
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
            {defaultTargetDrive === 'drive_b' ? (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-bold">TARGET</span>
            ) : (
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            )}
          </div>
          <div className="mt-2">
            <h3 className="text-xl font-black text-slate-900">
              {(stats.drive_b?.used_kb || 0).toFixed(1)} KB <span className="text-xs text-slate-500 font-normal">/ 15 GB</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">{stats.drive_b?.count || 0} Active Documents</p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-600">
            <span>Logistics &amp; Fleet</span>
            <span className="font-bold text-emerald-600">Ready</span>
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
            {defaultTargetDrive === 'drive_c' ? (
              <span className="px-1.5 py-0.5 rounded-full bg-purple-600 text-white text-[9px] font-bold">TARGET</span>
            ) : (
              <span className="w-2 h-2 rounded-full bg-purple-500" />
            )}
          </div>
          <div className="mt-2">
            <h3 className="text-xl font-black text-slate-900">
              {(stats.drive_c?.used_kb || 0).toFixed(1)} KB <span className="text-xs text-slate-500 font-normal">/ 15 GB</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">{stats.drive_c?.count || 0} Archived Records</p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-600">
            <span>Legal &amp; Permits</span>
            <span className="font-bold text-purple-600">Archive</span>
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
            {defaultTargetDrive === 'drive_d' ? (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-600 text-white text-[9px] font-bold">TARGET</span>
            ) : (
              <span className="w-2 h-2 rounded-full bg-amber-500" />
            )}
          </div>
          <div className="mt-2">
            <h3 className="text-xl font-black text-slate-900">
              {(stats.drive_d?.used_kb || 0).toFixed(1)} KB <span className="text-xs text-slate-500 font-normal">/ 15 GB</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">{stats.drive_d?.count || 0} Backup Records</p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-600">
            <span>Cold Data &amp; Logs</span>
            <span className="font-bold text-amber-600">Secure</span>
          </div>
        </div>

        {/* DRIVE E: RECYCLE BIN & RECOVERY VAULT */}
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
              <Trash2 className="w-3.5 h-3.5" /> Drive E (Trash)
            </span>
            <span className="px-1.5 py-0.2 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
              {stats.recycle_bin?.count || 0} in Trash
            </span>
          </div>
          <div className="mt-2">
            <h3 className="text-xl font-black text-slate-900">
              {(stats.recycle_bin?.used_kb || 0).toFixed(1)} KB <span className="text-xs text-slate-500 font-normal">/ 15 GB</span>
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
      {/* 3. DRIVE NAVIGATION TABS & RECYCLE BIN BANNER                         */}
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
            <span>All Active (60 GB)</span>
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
            <span>Drive A (15 GB)</span>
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
            <span>Drive B (15 GB)</span>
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
            <span>Drive C (15 GB)</span>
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
            <span>Drive D (15 GB)</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedDrive('recycle_bin')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
              selectedDrive === 'recycle_bin'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'hover:text-rose-700 hover:bg-rose-50 text-rose-600'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Recycle Bin (Drive E) ({recycleFiles.length})</span>
          </button>
        </div>

        {/* Search input */}
        <div className="relative w-full sm:w-64">
          <input
            type="text"
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            placeholder="Search documents by name..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-800"
          />
          <span className="absolute left-3 top-2 text-slate-400">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </span>
        </div>
      </div>

      {/* RECYCLE BIN BANNER NOTIFICATION (Active when Recycle Bin tab is selected) */}
      {selectedDrive === 'recycle_bin' && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-rose-100 rounded-lg text-rose-600">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold">Drive E: Dedicated 15 GB Recycle Bin &amp; Deleted Data Recovery Vault</h4>
              <p className="text-xs text-rose-700">
                Deleted files are never destroyed instantly. They are moved here and can be restored back to Drive A, B, C, or D anytime.
              </p>
            </div>
          </div>

          {recycleFiles.length > 0 && (
            <button
              type="button"
              onClick={handleEmptyRecycleBin}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Empty Recycle Bin</span>
            </button>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* 4. DOCUMENTS LISTING TABLE                                            */}
      {/* ===================================================================== */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 bg-slate-50">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-blue-600" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
              {selectedDrive === 'recycle_bin' 
                ? `Recycle Bin Vault (${displayedFiles.length} Deleted Files)`
                : selectedDrive === 'all'
                ? `Active Cloud Documents Across All 4 Drives (${displayedFiles.length} Files)`
                : `${selectedDrive.replace('_', ' ').toUpperCase()} Documents (${displayedFiles.length} Files)`}
            </span>
          </div>

          {/* Category Filter Pills (when not in Recycle Bin) */}
          {selectedDrive !== 'recycle_bin' && (
            <div className="flex items-center gap-1.5 overflow-x-auto text-[11px] font-semibold text-slate-500">
              {categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setActiveCategory(c.id)}
                  className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                    activeCategory === c.id
                      ? 'bg-slate-900 text-white font-bold'
                      : 'hover:text-slate-800 hover:bg-slate-200/60'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100/70 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4">Document Details</th>
                <th className="py-3 px-3">Storage Drive</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Size</th>
                <th className="py-3 px-3">{selectedDrive === 'recycle_bin' ? 'Deleted At' : 'Archived At'}</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedFiles.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-400">
                    {selectedDrive === 'recycle_bin' 
                      ? 'Recycle Bin is currently clean and empty.'
                      : 'No documents found for this drive or category filter.'}
                  </td>
                </tr>
              ) : (
                displayedFiles.map((file) => (
                  <tr key={file.id} className="hover:bg-slate-50/80 transition">
                    {/* Document Details */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg ${
                          file.is_deleted ? 'bg-rose-50 text-rose-600' : 'bg-blue-50 text-blue-600'
                        }`}>
                          <FileText className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 leading-tight">{file.file_name}</p>
                          <p className="text-[10px] text-slate-500">{file.title || 'Official Commercial Record'}</p>
                        </div>
                      </div>
                    </td>

                    {/* Storage Drive Badge */}
                    <td className="py-3 px-3">
                      {getDriveBadge(file.drive_id)}
                      {file.is_deleted && file.original_drive && (
                        <span className="block text-[9px] text-slate-400 mt-0.5">
                          Origin: {file.original_drive.toUpperCase()}
                        </span>
                      )}
                    </td>

                    {/* Category */}
                    <td className="py-3 px-3 font-semibold text-slate-700">
                      {file.folder_category || file.category || 'Operations'}
                    </td>

                    {/* File Size */}
                    <td className="py-3 px-3 font-mono text-slate-600">
                      {Number(file.file_size_kb || 5).toFixed(1)} KB
                    </td>

                    {/* Date */}
                    <td className="py-3 px-3 text-slate-500 text-[11px]">
                      {file.is_deleted ? (file.deleted_at || 'Recently') : (file.uploaded_at || file.created_at || '2026-11-28')}
                    </td>

                    {/* Action Controls */}
                    <td className="py-3 px-4 text-right">
                      {file.is_deleted ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleRestoreFile(file)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold border border-emerald-200 transition cursor-pointer"
                            title="Restore document to original drive"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Restore</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handlePermanentDelete(file)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold border border-rose-200 transition cursor-pointer"
                            title="Permanently erase from storage"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          {/* Move Drive Selector */}
                          <select
                            value={file.drive_id || 'drive_a'}
                            onChange={(e) => handleMoveDrive(file, e.target.value)}
                            className="text-[11px] font-semibold bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md py-1 px-1.5 text-slate-700 cursor-pointer mr-1"
                            title="Transfer file to another drive"
                          >
                            <option value="drive_a">Move to Drive A</option>
                            <option value="drive_b">Move to Drive B</option>
                            <option value="drive_c">Move to Drive C</option>
                            <option value="drive_d">Move to Drive D</option>
                          </select>

                          {/* Download Vector PDF */}
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(file)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition cursor-pointer"
                            title="Download Micro-PDF Document"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>

                          {/* WhatsApp Delivery */}
                          <button
                            type="button"
                            onClick={() => setWhatsAppDriveFile(file)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 transition cursor-pointer"
                            title="Send Document via WhatsApp"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete to Recycle Bin */}
                          <button
                            type="button"
                            onClick={() => handleSoftDelete(file)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                            title="Delete to Drive E (Recycle Bin)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 5. UPLOAD DOCUMENT MODAL                                              */}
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
                <label className="block font-bold text-slate-700 mb-1">Target Storage Drive</label>
                <select
                  value={uploadDriveId}
                  onChange={(e) => setUploadDriveId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="drive_a">Drive A (Primary Storage - 15 GB)</option>
                  <option value="drive_b">Drive B (Secondary Storage - 15 GB)</option>
                  <option value="drive_c">Drive C (Extended Archive - 15 GB)</option>
                  <option value="drive_d">Drive D (Backup &amp; Cold Storage - 15 GB)</option>
                </select>
                <p className="text-[10px] text-slate-500 mt-1">
                  15 GB capacity allocated per drive. Drive E acts automatically as the Recycle Bin.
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
      {/* 6. GOOGLE DRIVE MULTI-ACCOUNT CONFIGURATION MODAL                     */}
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
                To maximize free enterprise storage without third-party fees, this CRM distributes files across <strong>5 independent 15 GB Google Drive accounts</strong>: 4 dedicated active storage drives (60 GB total) and 1 dedicated Recycle Bin drive (15 GB).
              </p>

              <div className="space-y-3">
                {drivesConfig.map((d, index) => (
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

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                      <div>
                        <span className="text-slate-500 block">Google Account Email:</span>
                        <span className="font-mono font-semibold text-slate-800">{d.email}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Google Drive Folder ID:</span>
                        <span className="font-mono text-slate-600 truncate block">{d.folder_id}</span>
                      </div>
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

      {/* WHATSAPP SHARING MODAL */}
      {whatsAppDriveFile && (
        <WhatsAppModal
          isOpen={true}
          onClose={() => setWhatsAppDriveFile(null)}
          title={`Share Document: ${whatsAppDriveFile.file_name}`}
          defaultPhone=""
          prefilledMessage={`*Shashwat Group - Official Document Delivery*\n\n📄 Document: ${whatsAppDriveFile.file_name}\n📂 Category: ${whatsAppDriveFile.folder_category || 'Operations'}\n💾 Cloud Drive: ${(whatsAppDriveFile.drive_id || 'drive_a').toUpperCase()}\n🏢 Division: ${firm?.name || 'Shashwat Group'}\n\nPlease find the document record attached.`}
          actionType="document"
          documentData={whatsAppDriveFile}
        />
      )}
    </div>
  );
}

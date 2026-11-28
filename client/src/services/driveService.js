import { supabase, isConfigured } from '../config/supabaseClient';
import { getDemoDriveFiles } from '../data/demoData';

const LOCAL_DRIVE_KEY = 'shashwat_drive_cache';
const LOCAL_DRIVES_CONFIG_KEY = 'shashwat_multi_drives_config';
const LOCAL_TARGET_DRIVE_KEY = 'shashwat_selected_target_drive';

export const MULTI_DRIVES = [
  {
    id: 'drive_a',
    name: 'Drive A',
    label: 'Primary Active Storage',
    total_gb: 15,
    email: 'shashwat.drive.a@gmail.com',
    folder_id: 'GDRIVE_A_PRIMARY_ROOT_15GB',
    color: 'blue',
    is_recycle_bin: false
  },
  {
    id: 'drive_b',
    name: 'Drive B',
    label: 'Secondary Cloud Storage',
    total_gb: 15,
    email: 'shashwat.drive.b@gmail.com',
    folder_id: 'GDRIVE_B_SECONDARY_ROOT_15GB',
    color: 'emerald',
    is_recycle_bin: false
  },
  {
    id: 'drive_c',
    name: 'Drive C',
    label: 'Extended Archive Storage',
    total_gb: 15,
    email: 'shashwat.drive.c@gmail.com',
    folder_id: 'GDRIVE_C_ARCHIVE_ROOT_15GB',
    color: 'purple',
    is_recycle_bin: false
  },
  {
    id: 'drive_d',
    name: 'Drive D',
    label: 'Backup & Cold Storage',
    total_gb: 15,
    email: 'shashwat.drive.d@gmail.com',
    folder_id: 'GDRIVE_D_BACKUP_ROOT_15GB',
    color: 'amber',
    is_recycle_bin: false
  },
  {
    id: 'recycle_bin',
    name: 'Drive E (Recycle Bin)',
    label: 'Trash & Deleted Recovery Vault',
    total_gb: 15,
    email: 'shashwat.recycle.e@gmail.com',
    folder_id: 'GDRIVE_E_RECYCLE_ROOT_15GB',
    color: 'rose',
    is_recycle_bin: true
  }
];

function getCachedFiles() {
  if (typeof window !== 'undefined' && localStorage.getItem('shashwat_factory_reset_done') === 'true') {
    const cached = localStorage.getItem(LOCAL_DRIVE_KEY);
    return cached ? JSON.parse(cached) : [];
  }
  const cached = localStorage.getItem(LOCAL_DRIVE_KEY);
  if (cached) {
    try { 
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (e) {}
  }

  // Initial seed distributed across Drive A, Drive B, Drive C, Drive D, and Recycle Bin
  const demo = getDemoDriveFiles().map((f, idx) => {
    let driveId = 'drive_a';
    if (idx === 1) driveId = 'drive_b';
    if (idx === 2) driveId = 'drive_c';
    if (idx === 3) driveId = 'drive_d';
    return {
      ...f,
      drive_id: f.drive_id || driveId,
      is_deleted: f.is_deleted || false,
      folder_category: f.folder_category || f.category || 'Operations'
    };
  });

  // Sample deleted file in Recycle Bin (Drive E)
  demo.push({
    id: 'df-recycle-demo',
    firm_id: 'shashwat_woods',
    title: 'Archived Antarjal Sawmill Maintenance Log (Q1)',
    file_name: 'Sawmill_Antarjal_Maintenance_Q1.pdf',
    folder_category: 'Operations',
    file_size_kb: 195,
    uploaded_by: 'Maintenance Team',
    uploaded_at: '2026-11-20',
    drive_id: 'recycle_bin',
    original_drive: 'drive_a',
    is_deleted: true,
    deleted_at: '2026-11-26 14:30',
    web_view_link: 'https://drive.google.com'
  });

  saveCachedFiles(demo);
  return demo;
}

function saveCachedFiles(files) {
  if (typeof window !== 'undefined') {
    localStorage.setItem(LOCAL_DRIVE_KEY, JSON.stringify(files));
  }
}

export const driveService = {
  getDrivesConfig() {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(LOCAL_DRIVES_CONFIG_KEY);
      if (saved) {
        try { 
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length >= 5) return parsed;
        } catch (e) {}
      }
    }
    return MULTI_DRIVES;
  },

  saveDrivesConfig(drives) {
    if (typeof window !== 'undefined') {
      localStorage.setItem(LOCAL_DRIVES_CONFIG_KEY, JSON.stringify(drives));
    }
  },

  // User-chosen active storage target drive for all incoming data
  getDefaultTargetDrive() {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(LOCAL_TARGET_DRIVE_KEY);
      if (saved && ['drive_a', 'drive_b', 'drive_c', 'drive_d'].includes(saved)) {
        return saved;
      }
    }
    return 'drive_a';
  },

  setDefaultTargetDrive(driveId) {
    if (typeof window !== 'undefined') {
      localStorage.setItem(LOCAL_TARGET_DRIVE_KEY, driveId);
    }
  },

  async getFiles(driveId = null, category = null) {
    let list = getCachedFiles();
    
    // Filter by drive
    if (driveId && driveId !== 'all') {
      if (driveId === 'recycle_bin' || driveId === 'drive_e') {
        list = list.filter(f => f.is_deleted === true || f.drive_id === 'recycle_bin');
      } else {
        list = list.filter(f => !f.is_deleted && (f.drive_id === driveId || (!f.drive_id && driveId === 'drive_a')));
      }
    } else {
      // 'all' means all active files (excluding deleted/recycle bin)
      list = list.filter(f => !f.is_deleted && f.drive_id !== 'recycle_bin');
    }

    if (category && category !== 'all' && category !== 'ALL') {
      list = list.filter(f => (f.folder_category || f.category || '').toLowerCase() === category.toLowerCase());
    }

    return { data: list, error: null };
  },

  async getAllFilesRaw() {
    return { data: getCachedFiles(), error: null };
  },

  async addFileRecord({ fileName, folderCategory, fileSizeKB, driveId = null, webViewLink }) {
    const files = getCachedFiles();
    const targetDrive = driveId || this.getDefaultTargetDrive() || 'drive_a';
    const newFile = {
      id: `df-${Date.now()}`,
      file_name: fileName,
      title: fileName.replace(/\.[^/.]+$/, ""),
      folder_category: folderCategory || 'Operations',
      category: folderCategory || 'Operations',
      file_size_kb: Number(fileSizeKB) || 5.0,
      drive_id: targetDrive,
      is_deleted: false,
      uploaded_at: new Date().toISOString().replace('T', ' ').slice(0, 16),
      created_at: new Date().toISOString().replace('T', ' ').slice(0, 16),
      web_view_link: webViewLink || 'https://drive.google.com'
    };
    files.unshift(newFile);
    saveCachedFiles(files);
    return { data: newFile, error: null };
  },

  async moveFile(fileId, targetDriveId) {
    const files = getCachedFiles();
    const idx = files.findIndex(f => f.id === fileId);
    if (idx !== -1) {
      files[idx].drive_id = targetDriveId;
      saveCachedFiles(files);
      return { data: files[idx], error: null };
    }
    return { error: { message: 'File not found' } };
  },

  async updateFile(fileId, updates) {
    const files = getCachedFiles();
    const idx = files.findIndex(f => f.id === fileId);
    if (idx !== -1) {
      files[idx] = { ...files[idx], ...updates };
      saveCachedFiles(files);
      return { data: files[idx], error: null };
    }
    return { error: { message: 'File not found' } };
  },

  // Soft delete: moves file to Drive E (Recycle Bin)
  async deleteFile(fileId, permanent = false) {
    let files = getCachedFiles();
    const idx = files.findIndex(f => f.id === fileId);
    if (idx === -1) return { error: { message: 'File not found' } };

    if (permanent || files[idx].is_deleted) {
      // Permanently remove from Recycle Bin
      files = files.filter(f => f.id !== fileId);
      saveCachedFiles(files);
      return { data: { success: true, permanent: true }, error: null };
    } else {
      // Soft-delete to Drive E Recycle Bin
      files[idx].is_deleted = true;
      files[idx].original_drive = files[idx].drive_id || 'drive_a';
      files[idx].drive_id = 'recycle_bin';
      files[idx].deleted_at = new Date().toISOString().replace('T', ' ').slice(0, 16);
      saveCachedFiles(files);
      return { data: { success: true, file: files[idx] }, error: null };
    }
  },

  // Restore file from Recycle Bin back to original drive
  async restoreFile(fileId) {
    const files = getCachedFiles();
    const idx = files.findIndex(f => f.id === fileId);
    if (idx !== -1) {
      files[idx].is_deleted = false;
      files[idx].drive_id = files[idx].original_drive || 'drive_a';
      delete files[idx].deleted_at;
      saveCachedFiles(files);
      return { data: files[idx], error: null };
    }
    return { error: { message: 'File not found' } };
  },

  // Empty all deleted files from Recycle Bin
  async emptyRecycleBin() {
    let files = getCachedFiles();
    files = files.filter(f => !f.is_deleted && f.drive_id !== 'recycle_bin');
    saveCachedFiles(files);
    return { data: { success: true }, error: null };
  },

  // Calculate stats for all 5 drives (4 Active 15GB each = 60GB + 1 Recycle Bin 15GB = 75GB total)
  getMultiDriveStats() {
    const files = getCachedFiles();
    const stats = {
      drive_a: { count: 0, used_kb: 0, total_gb: 15 },
      drive_b: { count: 0, used_kb: 0, total_gb: 15 },
      drive_c: { count: 0, used_kb: 0, total_gb: 15 },
      drive_d: { count: 0, used_kb: 0, total_gb: 15 },
      recycle_bin: { count: 0, used_kb: 0, total_gb: 15 },
      total_active_used_kb: 0,
      total_active_capacity_gb: 60,
      total_recycle_used_kb: 0,
      total_recycle_capacity_gb: 15,
      total_system_capacity_gb: 75
    };

    files.forEach(f => {
      const kb = Number(f.file_size_kb) || 5.0;
      if (f.is_deleted || f.drive_id === 'recycle_bin') {
        stats.recycle_bin.count += 1;
        stats.recycle_bin.used_kb += kb;
        stats.total_recycle_used_kb += kb;
      } else {
        const d = f.drive_id || 'drive_a';
        if (stats[d]) {
          stats[d].count += 1;
          stats[d].used_kb += kb;
        }
        stats.total_active_used_kb += kb;
      }
    });

    return stats;
  },

  getDriveInfo(driveId) {
    const d = MULTI_DRIVES.find(dr => dr.id === driveId);
    return d || MULTI_DRIVES[0];
  },

  async syncCrmRecord({ fileName, folderCategory = 'Operations', fileSizeKB = 4.5, driveId, title }) {
    const targetDrive = driveId || driveService.getDefaultTargetDrive();
    return await driveService.addFileRecord({
      fileName,
      folderCategory,
      fileSizeKB,
      driveId: targetDrive,
      title: title || fileName,
      webViewLink: 'https://drive.google.com'
    });
  }
};

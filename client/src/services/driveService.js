import { supabase, isConfigured } from '../config/supabaseClient';
import { getDemoDriveFiles } from '../data/demoData';
import { getActiveUserActor } from './workActivityService';
import { emailGatewayService } from './emailGatewayService';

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
    // If chain auto-failover is active, resolve target through the chain
    return this.getActiveTargetDriveForSave();
  },

  setDefaultTargetDrive(driveId) {
    if (typeof window !== 'undefined') {
      localStorage.setItem(LOCAL_TARGET_DRIVE_KEY, driveId);
    }
  },

  // --------------------------------------------------------------------------
  // DRIVE CHAIN CASCADE SYSTEM (A -> B -> C -> D Auto-Failover & Rotation)
  // --------------------------------------------------------------------------
  getChainStates() {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('shashwat_drive_chain_states');
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {}
      }
    }
    return {
      drive_a: { is_full: false, simulated_full: false },
      drive_b: { is_full: false, simulated_full: false },
      drive_c: { is_full: false, simulated_full: false },
      drive_d: { is_full: false, simulated_full: false }
    };
  },

  setDriveFullState(driveId, isFull) {
    if (typeof window !== 'undefined') {
      const states = this.getChainStates();
      states[driveId] = { is_full: !!isFull, simulated_full: !!isFull };
      localStorage.setItem('shashwat_drive_chain_states', JSON.stringify(states));
      
      const hierarchy = this.getChainHierarchy();
      window.dispatchEvent(new CustomEvent('shashwat_drive_chain_updated', { detail: { states, hierarchy } }));

      // If all drives become full, fire storage alarm!
      if (hierarchy.allDrivesFull) {
        window.dispatchEvent(new CustomEvent('shashwat_storage_alarm', { detail: { reason: 'ALL_DRIVES_FULL', hierarchy } }));
      }
      return hierarchy;
    }
    return null;
  },

  resetDriveChain() {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('shashwat_drive_chain_states');
      const hierarchy = this.getChainHierarchy();
      window.dispatchEvent(new CustomEvent('shashwat_drive_chain_updated', { detail: { states: {}, hierarchy } }));
      return hierarchy;
    }
    return null;
  },

  getChainHierarchy() {
    const states = this.getChainStates();
    const activeDriveIds = ['drive_a', 'drive_b', 'drive_c', 'drive_d'];
    const drivesConfig = this.getDrivesConfig();

    const chain = [];
    let primaryDriveId = null;
    let secondaryDriveId = null;
    let archiveDriveId = null;
    let coldBackupDriveId = null;
    const availableDrives = [];

    activeDriveIds.forEach((id) => {
      const isFull = !!(states[id]?.is_full || states[id]?.simulated_full);
      if (!isFull) {
        availableDrives.push(id);
      }
    });

    // Dynamic rotation cascade:
    // If A is not full -> A = Primary, B = Secondary, C = Extended Archive, D = Cold Backup
    // If A is full -> A = Full (Locked), B = Primary, C = Secondary, D = Cold Backup & Archive
    // If A & B are full -> A & B = Full, C = Primary, D = Secondary
    // If A, B & C are full -> A, B, C = Full, D = Primary
    // If A, B, C & D are full -> ALL FULL (Alarm sent via Gmail)
    if (availableDrives.length > 0) {
      primaryDriveId = availableDrives[0];
      secondaryDriveId = availableDrives[1] || null;
      archiveDriveId = availableDrives[2] || null;
      coldBackupDriveId = availableDrives[3] || null;
    }

    activeDriveIds.forEach(id => {
      const isFull = !!(states[id]?.is_full || states[id]?.simulated_full);
      const conf = drivesConfig.find(d => d.id === id) || { name: id.toUpperCase(), label: 'Drive' };
      let roleLabel = 'Standby Storage';
      let roleBadge = 'STANDBY';
      let roleColor = 'blue';

      if (isFull) {
        roleLabel = 'Full (Locked - Auto-Rerouted)';
        roleBadge = 'FULL (LOCKED)';
        roleColor = 'rose';
      } else if (id === primaryDriveId) {
        roleLabel = 'Primary Active Storage (Live Saves)';
        roleBadge = 'PRIMARY ACTIVE';
        roleColor = 'emerald';
      } else if (id === secondaryDriveId) {
        roleLabel = 'Secondary Standby Storage (Next in Line)';
        roleBadge = 'SECONDARY STANDBY';
        roleColor = 'blue';
      } else if (id === archiveDriveId) {
        roleLabel = 'Extended Archive Storage';
        roleBadge = 'EXTENDED ARCHIVE';
        roleColor = 'purple';
      } else if (id === coldBackupDriveId) {
        roleLabel = 'Cold Backup & Deep Vault';
        roleBadge = 'COLD BACKUP';
        roleColor = 'amber';
      }

      chain.push({
        id,
        name: conf.name,
        email: conf.email,
        folder_id: conf.folder_id,
        is_full: isFull,
        is_primary: id === primaryDriveId,
        roleLabel,
        roleBadge,
        roleColor
      });
    });

    const allDrivesFull = availableDrives.length === 0;

    return {
      chain,
      primaryDriveId,
      secondaryDriveId,
      archiveDriveId,
      coldBackupDriveId,
      activeTargetDriveId: primaryDriveId,
      allDrivesFull,
      availableCount: availableDrives.length
    };
  },

  // Auto-failover resolver for every save across the CRM
  getActiveTargetDriveForSave(preferredDriveId = null) {
    const hierarchy = this.getChainHierarchy();
    const states = this.getChainStates();

    if (hierarchy.allDrivesFull) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('shashwat_storage_alarm', { detail: { reason: 'ALL_DRIVES_FULL', hierarchy } }));
      }
      return null;
    }

    // If a specific drive was requested, verify it is not full
    if (preferredDriveId && preferredDriveId !== 'auto' && preferredDriveId !== 'chain') {
      const isPreferredFull = !!(states[preferredDriveId]?.is_full || states[preferredDriveId]?.simulated_full);
      if (!isPreferredFull) {
        return preferredDriveId;
      }
      console.warn(`[Auto Chain Failover]: Target ${preferredDriveId} is FULL. Automatically rerouting to active primary: ${hierarchy.primaryDriveId}`);
    }

    // Fall back to current primary in the chain (A -> B -> C -> D)
    return hierarchy.primaryDriveId || 'drive_a';
  },

  // Generates and triggers the Gmail Storage Exhaustion Alarm (auto-dispatches via Google Apps Script if connected)
  sendGmailStorageAlarm({ userEmail = 'info@shashwatashapurawoods.com', userName = 'Administrator (HQ)', firmName = 'Shashwat Group' } = {}) {
    const today = new Date().toLocaleString('en-IN');
    const recipient = userEmail || 'info@shashwatashapurawoods.com';
    const rawSubject = `[CRITICAL CRM STORAGE ALARM] All 4 Cloud Drives Full - Auto-Failover Exhausted (${firmName})`;
    const rawBody =
      `URGENT STORAGE ALARM - SHASHWAT GROUP ENTERPRISE CRM\n` +
      `----------------------------------------------------------------------\n` +
      `Date & Time: ${today}\n` +
      `Recipient User: ${userName} (${recipient})\n` +
      `Affected Firm: ${firmName}\n` +
      `System State: CRITICAL STORAGE EXHAUSTION (ALL DRIVES FULL)\n\n` +
      `INCIDENT SUMMARY:\n` +
      `- Drive A (Primary 15GB): 100% Full (Locked)\n` +
      `- Drive B (Secondary 15GB): 100% Full (Locked)\n` +
      `- Drive C (Extended Archive 15GB): 100% Full (Locked)\n` +
      `- Drive D (Cold Backup 15GB): 100% Full (Locked)\n\n` +
      `AUTOMATIC CASCADE FAILOVER STATUS:\n` +
      `All 4 sequential storage tiers in the drive chain (A -> B -> C -> D) have been exhausted.\n` +
      `To prevent accidental data loss or file overwrite, new automatic saves are currently on hold.\n\n` +
      `IMMEDIATE ACTIONS REQUIRED:\n` +
      `1. Log in to Shashwat Group CRM -> DATA (Storage Drives).\n` +
      `2. Download a complete Disaster Recovery Archive (ZIP or Master JSON) from the Disaster Recovery Vault.\n` +
      `3. Empty Recycle Bin (Drive E) or connect additional Google Drive storage.\n` +
      `4. In Drive Config, reset or unlock drive quotas.\n\n` +
      `----------------------------------------------------------------------\n` +
      `Automated Notification generated by Shashwat Group SaaS CRM Engine.\n`;

    // Automatically deliver background email via Google Apps Script relay when connected
    emailGatewayService.sendStorageAlarmEmail({
      userEmail: recipient,
      userName,
      firmName,
      subject: rawSubject,
      textBody: rawBody
    }).catch(() => {});

    const mailtoUrl = `mailto:${recipient}?subject=${encodeURIComponent(rawSubject)}&body=${encodeURIComponent(rawBody)}`;
    if (typeof window !== 'undefined' && !emailGatewayService.getConfig().hasGas) {
      window.open(mailtoUrl, '_blank');
    }
    return mailtoUrl;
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

  async addFileRecord({ fileName, folderCategory, fileSizeKB, driveId = null, webViewLink, title }) {
    const files = getCachedFiles();
    const targetDrive = this.getActiveTargetDriveForSave(driveId);
    
    if (!targetDrive) {
      return { 
        data: null, 
        error: { 
          message: 'CRITICAL STORAGE EXHAUSTION: All cloud storage drives (Drive A, B, C, D) are full. Alarm alert sent to user Gmail.' 
        } 
      };
    }

    const actor = getActiveUserActor();
    const newFile = {
      id: `df-${Date.now()}`,
      file_name: fileName,
      title: title || fileName.replace(/\.[^/.]+$/, ""),
      folder_category: folderCategory || 'Operations',
      category: folderCategory || 'Operations',
      file_size_kb: Number(fileSizeKB) || 5.0,
      drive_id: targetDrive,
      is_deleted: false,
      created_by_email: actor.user_email,
      created_by_name: actor.user_name,
      created_by_role: actor.user_role,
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

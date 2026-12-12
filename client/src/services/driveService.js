import { supabase, isConfigured } from '../config/supabaseClient';
import { getDemoDriveFiles } from '../data/demoData';
import { getActiveUserActor } from './workActivityService';
import { emailGatewayService } from './emailGatewayService';
import { readCachedList, trackDeletedSyncId, getDeletedSyncIds, cloudDeleteWithRetry, cloudUpdateWithRetry } from '../utils/cacheHelpers';
import { getActiveFirmId } from '../utils/firmScope';

const LOCAL_DRIVE_KEY = 'shashwat_drive_cache';
const DELETED_DRIVE_KEY = 'shashwat_deleted_drive_ids';
const LOCAL_DRIVES_CONFIG_KEY = 'shashwat_multi_drives_config';
const LOCAL_TARGET_DRIVE_KEY = 'shashwat_selected_target_drive';

export const MULTI_DRIVES = [
  {
    id: 'drive_a',
    name: 'Drive A',
    label: 'Primary Active Storage',
    total_gb: 25,
    email: 'shashwat.drive.a@gmail.com',
    folder_id: 'shashwat-crm/drive_a',
    color: 'blue',
    is_recycle_bin: false
  },
  {
    id: 'drive_b',
    name: 'Drive B',
    label: 'Secondary Cloud Storage',
    total_gb: 25,
    email: 'shashwat.drive.b@gmail.com',
    folder_id: 'shashwat-crm/drive_b',
    color: 'emerald',
    is_recycle_bin: false
  },
  {
    id: 'drive_c',
    name: 'Drive C',
    label: 'Extended Archive Storage',
    total_gb: 25,
    email: 'shashwat.drive.c@gmail.com',
    folder_id: 'shashwat-crm/drive_c',
    color: 'purple',
    is_recycle_bin: false
  },
  {
    id: 'drive_d',
    name: 'Drive D',
    label: 'Backup & Cold Storage',
    total_gb: 25,
    email: 'shashwat.drive.d@gmail.com',
    folder_id: 'shashwat-crm/drive_d',
    color: 'amber',
    is_recycle_bin: false
  },
  {
    id: 'drive_e',
    name: 'Drive E',
    label: 'Extended Storage (E)',
    total_gb: 25,
    email: 'shashwat.drive.e@gmail.com',
    folder_id: 'shashwat-crm/drive_e',
    color: 'cyan',
    is_recycle_bin: false
  },
  {
    id: 'drive_f',
    name: 'Drive F',
    label: 'Extended Storage (F)',
    total_gb: 25,
    email: 'shashwat.drive.f@gmail.com',
    folder_id: 'shashwat-crm/drive_f',
    color: 'indigo',
    is_recycle_bin: false
  },
  {
    id: 'drive_g',
    name: 'Drive G',
    label: 'Extended Storage (G)',
    total_gb: 25,
    email: 'shashwat.drive.g@gmail.com',
    folder_id: 'shashwat-crm/drive_g',
    color: 'lime',
    is_recycle_bin: false
  },
  {
    id: 'drive_h',
    name: 'Drive H',
    label: 'Extended Storage (H)',
    total_gb: 25,
    email: 'shashwat.drive.h@gmail.com',
    folder_id: 'shashwat-crm/drive_h',
    color: 'fuchsia',
    is_recycle_bin: false
  },
  {
    id: 'recycle_bin',
    name: 'Drive I (Recycle Bin)',
    label: 'Trash & Deleted Recovery Vault',
    total_gb: 25,
    email: 'shashwat.recycle.i@gmail.com',
    folder_id: 'shashwat-crm/recycle_bin',
    color: 'rose',
    is_recycle_bin: true
  }
];

// 8 active drives (A-H) + 1 recycle bin (Drive I). Each drive is a logical
// partition mapped to its own cloud folder/prefix:
//   Cloudinary:      shashwat-crm/<drive_id>/<category>/...
//   Supabase Storage: <drive_id>/<category>/...
// The provider pool (Cloudinary 25 GB free) is shared across ALL drives
// (one account, one pool) - per-drive labels show "25 GB pool" for this reason.
export const ACTIVE_DRIVE_IDS = [
  'drive_a', 'drive_b', 'drive_c', 'drive_d',
  'drive_e', 'drive_f', 'drive_g', 'drive_h'
];

function getCachedFiles() {
  return readCachedList({
    key: LOCAL_DRIVE_KEY,
    // Factory-reset delivery: no demo files are seeded on fresh devices.
    seedFn: () => []
  });
}

function saveCachedFiles(files) {
  if (typeof window !== 'undefined') {
    localStorage.setItem(LOCAL_DRIVE_KEY, JSON.stringify(files));
  }
}

// --- Live cloud sync (Supabase drive_files + Cloudinary/Supabase Storage) ---
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isUuid(v) { return UUID_RE.test(String(v || '')); }

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const s = String(reader.result || '');
      resolve(s.includes(',') ? s.split(',')[1] : s);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function encodeFirmTag(text, firmId) {
  const clean = String(text || '').replace(/<!--FIRM:[^>]+-->/g, '').trim();
  return firmId ? `${clean}${clean ? ' ' : ''}<!--FIRM:${firmId}-->` : clean;
}

function parseFirmTag(text) {
  const m = String(text || '').match(/<!--FIRM:([^>]+)-->/);
  return m ? m[1].trim() : null;
}

function toCloudDriveRow(f) {
  const firmId = f.firm_id || getActiveFirmId();
  return {
    file_name: f.file_name,
    title: encodeFirmTag(f.title || f.file_name, firmId),
    folder_category: f.folder_category || f.category || 'Operations',
    drive_provider: f.drive_provider || 'manual_record',
    drive_file_id: f.drive_file_id || null,
    web_view_link: f.web_view_link || 'https://drive.google.com',
    download_link: f.web_view_link || null,
    file_size_bytes: Math.round((Number(f.file_size_kb) || 0) * 1024),
    file_size_kb: Number(f.file_size_kb) || 0,
    drive_id: f.drive_id || 'drive_a',
    is_deleted: !!f.is_deleted,
    deleted_at: f.deleted_at || null,
    original_drive: f.original_drive || null,
    uploaded_by: f.uploaded_by || f.created_by_name || null,
    created_by_email: f.created_by_email || null
  };
}

function fromCloudDriveRow(row) {
  const parsedFirm = parseFirmTag(row.title);
  const cleanTitle = String(row.title || row.file_name || '').replace(/<!--FIRM:[^>]+-->/g, '').trim();
  return {
    id: row.id,
    firm_id: row.firm_id || parsedFirm || 'shashwat_woods',
    file_name: row.file_name,
    title: cleanTitle || row.file_name,
    folder_category: row.folder_category || 'Operations',
    category: row.folder_category || 'Operations',
    file_size_kb: Number(row.file_size_kb) || (Number(row.file_size_bytes) || 0) / 1024,
    drive_id: row.drive_id || 'drive_a',
    drive_provider: row.drive_provider || 'manual_record',
    drive_file_id: row.drive_file_id || null,
    is_deleted: !!row.is_deleted,
    deleted_at: row.deleted_at ? String(row.deleted_at).replace('T', ' ').slice(0, 16) : null,
    original_drive: row.original_drive || null,
    uploaded_by: row.uploaded_by || 'Cloud Sync',
    created_by_email: row.created_by_email || null,
    uploaded_at: row.created_at ? String(row.created_at).replace('T', ' ').slice(0, 16) : '',
    created_at: row.created_at ? String(row.created_at).replace('T', ' ').slice(0, 16) : '',
    web_view_link: row.web_view_link || 'https://drive.google.com'
  };
}

async function mergeCloudDriveFiles() {
  const local = getCachedFiles();
  if (!isConfigured || !supabase) return local;
  try {
    const { data, error } = await supabase
      .from('drive_files')
      .select('*')
      .order('created_at', { ascending: false });
    if (error || !Array.isArray(data)) return local;
    // Tombstones: never resurrect a file whose permanent delete is pending
    // or failed on the server (cloud row wins elsewhere by design).
    const deletedIds = getDeletedSyncIds(DELETED_DRIVE_KEY);
    const cloud = data
      .filter((row) => !deletedIds.has(String(row.id)))
      .map(fromCloudDriveRow);
    // Refresh signed URLs for private Supabase Storage files (stored link expires;
    // the bucket object path in drive_file_id is permanent).
    try {
      const supaPaths = cloud
        .filter(f => f.drive_provider === 'supabase_storage' && f.drive_file_id && !String(f.drive_file_id).startsWith('http'))
        .map(f => f.drive_file_id);
      if (supaPaths.length) {
        const { data: signed } = await supabase.storage.from('crm-documents').createSignedUrls(supaPaths, 31536000);
        if (Array.isArray(signed)) {
          const byPath = new Map(signed.map(s => [s.path, s.signedUrl]));
          cloud.forEach(f => { const u = byPath.get(f.drive_file_id); if (u) f.web_view_link = u; });
        }
      }
    } catch (e) { /* keep stored links */ }
    const merged = [...cloud, ...local.filter(f => !isUuid(f.id))];
    saveCachedFiles(merged);
    return merged;
  } catch (e) {
    return local;
  }
}

async function cloudDriveInsert(file) {
  if (!isConfigured || !supabase) return;
  try {
    const { data, error } = await supabase
      .from('drive_files')
      .insert([toCloudDriveRow(file)])
      .select()
      .single();
    if (!error && data) {
      const mapped = fromCloudDriveRow(data);
      const files = getCachedFiles();
      const idx = files.findIndex(x => x.id === file.id);
      if (idx > -1) { files[idx] = { ...files[idx], ...mapped }; saveCachedFiles(files); }
      file.id = mapped.id;
      file.web_view_link = mapped.web_view_link;
    }
  } catch (e) {
    console.warn('Supabase drive_files sync notice (saved locally):', e?.message || e);
  }
}

async function cloudDriveUpdate(file) {
  if (!isConfigured || !supabase || !isUuid(file?.id)) return { error: null };
  // Verified: previously the returned `{ error }` was ignored, so a failed
  // soft-delete silently reverted on the next cloud merge (file came back).
  return cloudUpdateWithRetry(supabase, 'drive_files', 'id', file.id, toCloudDriveRow(file));
}

async function cloudDriveDelete(id) {
  if (!isConfigured || !supabase || !isUuid(id)) return { error: null };
  return cloudDeleteWithRetry(supabase, 'drive_files', 'id', id);
}

// --- Real file-bytes storage providers (in priority order) ---
// 1) Cloudinary (25 GB free): browser direct upload via unsigned preset.
//    Configure VITE_CLOUDINARY_CLOUD_NAME + VITE_CLOUDINARY_UPLOAD_PRESET.
// 2) Supabase Storage bucket 'crm-documents' (private): always available
//    when Supabase is configured, so uploads work with zero extra setup.
function getCloudinaryConfig() {
  const cloudName = ((typeof import.meta !== 'undefined' && import.meta.env?.VITE_CLOUDINARY_CLOUD_NAME) || '').trim();
  const preset = ((typeof import.meta !== 'undefined' && import.meta.env?.VITE_CLOUDINARY_UPLOAD_PRESET) || '').trim();
  return { cloudName, preset, configured: Boolean(cloudName && preset) };
}

// Micro-size images before upload: resize to max 1600px and re-encode as
// JPEG (quality 0.82). Phone photos of 3-8 MB typically become 200-500 KB.
// PDFs/other documents are passed through untouched (already micro-size).
async function compressImageBlob(blob) {
  try {
    if (!blob || !String(blob.type || '').startsWith('image/')) return blob;
    if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return blob;
    const bitmap = await createImageBitmap(blob);
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && blob.size < 300 * 1024) return blob;
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    const out = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    return out && out.size < blob.size ? out : blob;
  } catch (e) {
    return blob;
  }
}

async function uploadToCloudinary({ fileBlob, fileName, folderCategory, driveId }) {
  const { cloudName, preset, configured } = getCloudinaryConfig();
  if (!configured) throw new Error('Cloudinary not configured');
  const form = new FormData();
  form.append('file', fileBlob, fileName);
  form.append('upload_preset', preset);
  form.append('folder', `shashwat-crm/${driveId || 'drive_a'}/${folderCategory || 'Operations'}`);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`, { method: 'POST', body: form });
  if (!res.ok) throw new Error('Cloudinary upload failed HTTP ' + res.status);
  const j = await res.json();
  return { url: j.secure_url, id: j.public_id, provider: 'cloudinary' };
}

async function uploadToSupabaseStorage({ fileBlob, fileName, folderCategory, driveId }) {
  if (!isConfigured || !supabase) throw new Error('Supabase not configured');
  const safeName = String(fileName || 'document.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
  const objectPath = `${driveId || 'drive_a'}/${folderCategory || 'Operations'}/${Date.now()}-${safeName}`;
  const { error } = await supabase.storage.from('crm-documents').upload(objectPath, fileBlob, {
    contentType: fileBlob.type || 'application/pdf',
    upsert: false
  });
  if (error) throw error;
  const { data } = await supabase.storage.from('crm-documents').createSignedUrl(objectPath, 31536000);
  return { url: data?.signedUrl || '', id: objectPath, provider: 'supabase_storage' };
}

export const driveService = {
  getDrivesConfig() {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(LOCAL_DRIVES_CONFIG_KEY);
      if (saved) {
        try { 
          const parsed = JSON.parse(saved);
          // Require the full current drive list; older saved 5-drive configs
          // are superseded by the 9-drive (A-H + Recycle) defaults.
          if (Array.isArray(parsed) && parsed.length >= MULTI_DRIVES.length) return parsed;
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
  // DRIVE CHAIN CASCADE SYSTEM (A -> B -> ... -> H Auto-Failover & Rotation)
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
    return Object.fromEntries(
      ACTIVE_DRIVE_IDS.map((id) => [id, { is_full: false, simulated_full: false }])
    );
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
    const activeDriveIds = ACTIVE_DRIVE_IDS;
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
    const driveLines = ACTIVE_DRIVE_IDS
      .map((id) => `- ${id.replace('drive_', 'Drive ').toUpperCase()} (25 GB pool): 100% Full (Locked)`)
      .join('\n');
    const rawSubject = `[CRITICAL CRM STORAGE ALARM] All ${ACTIVE_DRIVE_IDS.length} Cloud Drives Full - Auto-Failover Exhausted (${firmName})`;
    const rawBody =
      `URGENT STORAGE ALARM - SHASHWAT GROUP ENTERPRISE CRM\n` +
      `----------------------------------------------------------------------\n` +
      `Date & Time: ${today}\n` +
      `Recipient User: ${userName} (${recipient})\n` +
      `Affected Firm: ${firmName}\n` +
      `System State: CRITICAL STORAGE EXHAUSTION (ALL DRIVES FULL)\n\n` +
      `INCIDENT SUMMARY:\n` +
      `${driveLines}\n\n` +
      `AUTOMATIC CASCADE FAILOVER STATUS:\n` +
      `All ${ACTIVE_DRIVE_IDS.length} sequential storage tiers in the drive chain (A -> B -> ... -> H) have been exhausted.\n` +
      `To prevent accidental data loss or file overwrite, new automatic saves are currently on hold.\n\n` +
      `IMMEDIATE ACTIONS REQUIRED:\n` +
      `1. Log in to Shashwat Group CRM -> DATA (Storage Drives).\n` +
      `2. Download a complete Disaster Recovery Archive (ZIP or Master JSON) from the Disaster Recovery Vault.\n` +
      `3. Empty Recycle Bin (Drive I) or connect additional cloud storage.\n` +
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
    let list = await mergeCloudDriveFiles();
    
    // Filter by drive
    if (driveId && driveId !== 'all') {
      if (driveId === 'recycle_bin') {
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

  // Full cloud-merged list (active + recycle bin) for pages that must not
  // serve stale cache-only data after a delete on another device.
  async syncFilesFromCloud() {
    return mergeCloudDriveFiles();
  },

  async addFileRecord({ fileName, folderCategory, fileSizeKB, driveId = null, webViewLink, title, fileBlob = null, mimeType = null, firmId = null }) {
    const files = getCachedFiles();
    const targetDrive = this.getActiveTargetDriveForSave(driveId);

    if (!targetDrive) {
      return {
        data: null,
        error: {
          message: 'CRITICAL STORAGE EXHAUSTION: All cloud storage drives (Drive A-H) are full. Alarm alert sent to user Gmail.'
        }
      };
    }

    // Real file-bytes upload when bytes are available:
    // 1) Cloudinary (25 GB free) when configured, else
    // 2) Supabase Storage private bucket, else metadata-only record.
    // (Metadata syncs to Supabase drive_files in all cases below.)
    let realSizeKB = Number(fileSizeKB) || 0;
    let realWebLink = webViewLink || 'https://drive.google.com';
    let driveFileId = null;
    let storageProvider = null;
    if (fileBlob) {
      fileBlob = await compressImageBlob(fileBlob);
      realSizeKB = Number(fileSizeKB) || (fileBlob.size ? fileBlob.size / 1024 : 0);
      try {
        const up = await uploadToCloudinary({ fileBlob, fileName, folderCategory, driveId: targetDrive });
        if (up.url) { realWebLink = up.url; driveFileId = up.id; storageProvider = up.provider; }
      } catch (e1) {
        try {
          const up2 = await uploadToSupabaseStorage({ fileBlob, fileName, folderCategory, driveId: targetDrive });
          if (up2.url) { realWebLink = up2.url; driveFileId = up2.id; storageProvider = up2.provider; }
        } catch (e2) { /* fall back to metadata-only record */ }
      }
    }

    const actor = getActiveUserActor();
    const resolvedFirmId = firmId || getActiveFirmId();
    const newFile = {
      id: `df-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      firm_id: resolvedFirmId,
      file_name: fileName,
      title: title || fileName.replace(/\.[^/.]+$/, ""),
      folder_category: folderCategory || 'Operations',
      category: folderCategory || 'Operations',
      file_size_kb: realSizeKB || 5.0,
      drive_id: targetDrive,
      drive_provider: storageProvider,
      drive_file_id: driveFileId,
      is_deleted: false,
      created_by_email: actor.user_email,
      created_by_name: actor.user_name,
      created_by_role: actor.user_role,
      uploaded_by: actor.user_name,
      uploaded_at: new Date().toISOString().replace('T', ' ').slice(0, 16),
      created_at: new Date().toISOString().replace('T', ' ').slice(0, 16),
      web_view_link: realWebLink
    };
    files.unshift(newFile);
    saveCachedFiles(files);
    await cloudDriveInsert(newFile);
    return { data: newFile, error: null };
  },

  async moveFile(fileId, targetDriveId) {
    const files = getCachedFiles();
    const idx = files.findIndex(f => f.id === fileId);
    if (idx !== -1) {
      files[idx].drive_id = targetDriveId;
      saveCachedFiles(files);
      const res = await cloudDriveUpdate(files[idx]);
      if (res.error) return { data: files[idx], error: { message: res.error.message || 'Cloud update failed (saved on this device only)' } };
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
      const res = await cloudDriveUpdate(files[idx]);
      if (res.error) return { data: files[idx], error: { message: res.error.message || 'Cloud update failed (saved on this device only)' } };
      return { data: files[idx], error: null };
    }
    return { error: { message: 'File not found' } };
  },

  // Soft delete: moves file to Drive I (Recycle Bin)
  async deleteFile(fileId, permanent = false) {
    let files = getCachedFiles();
    const idx = files.findIndex(f => f.id === fileId);
    if (idx === -1) return { error: { message: 'File not found' } };

    if (permanent || files[idx].is_deleted) {
      // Permanently remove from Recycle Bin
      const cloudId = files[idx].id;
      trackDeletedSyncId(DELETED_DRIVE_KEY, cloudId);
      files = files.filter(f => f.id !== fileId);
      saveCachedFiles(files);
      const res = await cloudDriveDelete(cloudId);
      if (res.error) {
        return { error: { message: res.error.message || 'Server delete failed. Please check connection and try again.' } };
      }
      return { data: { success: true, permanent: true }, error: null };
    } else {
      // Soft-delete to Drive I Recycle Bin
      files[idx].is_deleted = true;
      files[idx].original_drive = files[idx].drive_id || 'drive_a';
      files[idx].drive_id = 'recycle_bin';
      files[idx].deleted_at = new Date().toISOString().replace('T', ' ').slice(0, 16);
      saveCachedFiles(files);
      const res = await cloudDriveUpdate(files[idx]);
      if (res.error) {
        return { error: { message: res.error.message || 'Server delete failed. Please check connection and try again.' } };
      }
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
      const res = await cloudDriveUpdate(files[idx]);
      if (res.error) return { data: files[idx], error: { message: res.error.message || 'Cloud restore failed (saved on this device only)' } };
      return { data: files[idx], error: null };
    }
    return { error: { message: 'File not found' } };
  },

  // Empty all deleted files from Recycle Bin
  async emptyRecycleBin() {
    let files = getCachedFiles();
    const cloudIds = files.filter(f => f.is_deleted || f.drive_id === 'recycle_bin').map(f => f.id).filter(isUuid);
    cloudIds.forEach((cid) => trackDeletedSyncId(DELETED_DRIVE_KEY, cid));
    files = files.filter(f => !f.is_deleted && f.drive_id !== 'recycle_bin');
    saveCachedFiles(files);
    let firstError = null;
    for (const cid of cloudIds) {
      const res = await cloudDriveDelete(cid);
      if (res.error && !firstError) firstError = res.error;
    }
    if (firstError) {
      return { error: { message: firstError.message || 'Some files could not be deleted on the server. Please try emptying the bin again.' } };
    }
    return { data: { success: true }, error: null };
  },

  // Calculate stats for all drives. Real capacity is ONE shared 25 GB
  // Cloudinary pool across all 8 active drives + Recycle Bin (per-drive
  // labels show "25 GB pool"); used_kb per drive is summed from real records.
  getMultiDriveStats(firmId = null) {
    const files = getCachedFiles().filter(f => !firmId || (f.firm_id || 'shashwat_woods') === firmId);
    const stats = {
      total_active_used_kb: 0,
      total_active_capacity_gb: 25,
      total_recycle_used_kb: 0,
      total_recycle_capacity_gb: 25,
      total_system_capacity_gb: 25
    };
    ACTIVE_DRIVE_IDS.forEach((id) => { stats[id] = { count: 0, used_kb: 0, total_gb: 25 }; });
    stats.recycle_bin = { count: 0, used_kb: 0, total_gb: 25 };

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

  // Save a generated document record (used by Order Confirmation engine).
  // Accepts the legacy payload shape {file_name/name, file_size_kb,
  // folder_category, notes} plus optional fileBlob for a real cloud upload.
  // Returns the saved file record (with drive_id) or null on failure.
  async saveGeneratedDoc(payload = {}, preferredDrive = null) {
    const result = await this.addFileRecord({
      fileName: payload.file_name || payload.name || 'document.pdf',
      folderCategory: payload.folder_category || payload.folderCategory || 'Operations',
      fileSizeKB: payload.file_size_kb || payload.fileSizeKB || 5,
      driveId: preferredDrive || payload.drive_id || payload.driveId || null,
      title: payload.notes || payload.title || payload.file_name || payload.name,
      fileBlob: payload.fileBlob || payload.blob || null,
      mimeType: payload.mimeType || null
    });
    return result?.data || null;
  },

  async syncCrmRecord({ fileName, folderCategory = 'Operations', fileSizeKB = 4.5, driveId, title, fileBlob = null, mimeType = null, firmId = null }) {
    const targetDrive = driveId || driveService.getDefaultTargetDrive();
    return await driveService.addFileRecord({
      fileName,
      folderCategory,
      fileSizeKB,
      driveId: targetDrive,
      title: title || fileName,
      webViewLink: 'https://drive.google.com',
      fileBlob,
      mimeType,
      firmId: firmId || getActiveFirmId()
    });
  },

  async archiveDeletedRecord({ entityType, record, title, driveId = 'drive_a', firmId = null }) {
    if (!record) return null;
    const files = getCachedFiles();
    const actor = getActiveUserActor();
    const resolvedFirmId = firmId || record.firm_id || getActiveFirmId();
    const archived = {
      id: `trash-${entityType}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      firm_id: resolvedFirmId,
      file_name: title || `${entityType}_${record.sku || record.invoice_number || record.vehicle_number || record.id}`,
      title: title || `Deleted ${entityType}`,
      folder_category: 'Operations',
      file_size_kb: 4.0,
      drive_id: 'recycle_bin',
      original_drive: driveId || record.drive_id || 'drive_a',
      is_deleted: true,
      deleted_at: new Date().toISOString().replace('T', ' ').slice(0, 16),
      entity_type: entityType,
      entity_data: record,
      created_by_email: actor.user_email,
      created_by_name: actor.user_name,
      uploaded_by: actor.user_name,
      uploaded_at: new Date().toISOString().replace('T', ' ').slice(0, 16),
      created_at: new Date().toISOString().replace('T', ' ').slice(0, 16),
      web_view_link: 'https://drive.google.com'
    };
    files.unshift(archived);
    saveCachedFiles(files);
    return archived;
  }
};

import { supabase, isConfigured } from '../config/supabaseClient';
import { getDemoVehicles } from '../data/demoData';
import { driveService } from './driveService';
import { getActiveUserActor } from './workActivityService';
import { readCachedList, isUuid, trackDeletedSyncId, getDeletedSyncIds, cloudDeleteWithRetry, cloudUpdateWithRetry } from '../utils/cacheHelpers';
import { getActiveFirmId } from '../utils/firmScope';

const LOCAL_VEHICLE_KEY = 'shashwat_vehicles_cache';
const DELETED_VEHICLE_KEY = 'shashwat_deleted_vehicle_ids';

export function getCachedVehicles() {
  return readCachedList({
    key: LOCAL_VEHICLE_KEY,
    seedFn: getDemoVehicles,
    legacyFilter: (v) => v && !['v-1', 'v-2'].includes(v.id)
  });
}

export function saveCachedVehicles(list) {
  try {
    localStorage.setItem(LOCAL_VEHICLE_KEY, JSON.stringify(list));
  } catch (e) {}
}

// Only real vehicles columns may be sent to Supabase (form objects carry
// UI-only keys like drive_id whose presence failed every cloud insert).
const VEHICLE_CLOUD_COLUMNS = ['vehicle_number', 'vehicle_type', 'driver_name', 'driver_phone', 'capacity_kg', 'status', 'current_destination', 'notes', 'firm_id'];
function toCloudVehiclePayload(source) {
  const out = {};
  for (const k of VEHICLE_CLOUD_COLUMNS) {
    if (source && source[k] !== undefined) out[k] = source[k];
  }
  return out;
}

async function backfillLocalVehiclesToCloud(vehicles) {
  if (!isConfigured || !supabase || !Array.isArray(vehicles)) return vehicles;
  for (const v of vehicles) {
    if (!v || isUuid(v.id) || !v.vehicle_number) continue;
    try {
      const { data, error } = await supabase
        .from('vehicles')
        .insert([toCloudVehiclePayload(v)])
        .select()
        .single();
      if (!error && data) v.id = data.id;
    } catch (e) { /* retried on next load */ }
  }
  return vehicles;
}

export const vehicleService = {
  async getVehicles() {
    const cached = getCachedVehicles();
    if (!isConfigured || !supabase) {
      return { data: cached, error: null };
    }
    try {
      const { data, error } = await supabase
        .from('vehicles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        return { data: cached, error: null };
      }

      const deletedIds = getDeletedSyncIds(DELETED_VEHICLE_KEY);
      const map = new Map();
      cached.forEach(v => map.set(v.id || v.vehicle_number, v));
      const cloudIds = new Set();
      (data || []).forEach(v => {
        cloudIds.add(String(v.id));
        if (!deletedIds.has(String(v.id))) {
          map.set(v.id || v.vehicle_number, v);
        }
      });

      // Cross-device delete handling (see inventoryService): drop cached
      // UUID vehicles that no longer exist in the cloud.
      const merged = Array.from(map.values()).filter(
        (v) => !(isUuid(v.id) && !cloudIds.has(String(v.id)))
      );
      // Self-healing: push device-local vehicles whose first cloud save
      // failed, then persist the merge so deletes stick offline too.
      const synced = await backfillLocalVehiclesToCloud(merged);
      saveCachedVehicles(synced);
      return { data: synced, error: null };
    } catch (e) {
      return { data: cached, error: null };
    }
  },

  async addVehicle(vehicleData) {
    const actor = getActiveUserActor();
    const list = getCachedVehicles();
    const targetDrive = vehicleData.drive_id || driveService.getDefaultTargetDrive();
    const resolvedFirmId = vehicleData.firm_id || getActiveFirmId();
    const newV = {
      id: `v-${Date.now()}`,
      ...vehicleData,
      firm_id: resolvedFirmId,
      drive_id: targetDrive,
      created_by_email: actor.user_email,
      created_by_name: actor.user_name,
      created_by_role: actor.user_role,
      created_at: new Date().toISOString()
    };
    list.unshift(newV);
    saveCachedVehicles(list);

    // Automatically sync cloud document record to the chosen drive
    try {
      driveService.syncCrmRecord({
        fileName: `Vehicle_${newV.vehicle_number}_Manifest.pdf`,
        folderCategory: 'Logistics',
        fileSizeKB: 5.2,
        driveId: targetDrive,
        title: `Vehicle Registration & Driver Profile: ${newV.vehicle_number} (${newV.driver_name})`,
        firmId: resolvedFirmId
      });
    } catch (e) {}

    if (isConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('vehicles')
          .insert([toCloudVehiclePayload({ ...vehicleData, firm_id: resolvedFirmId })])
          .select()
          .single();

        if (!error && data) {
          newV.id = data.id;
          saveCachedVehicles(list);
        }
      } catch (e) {
        console.warn('Supabase vehicle sync notice (saved locally):', e);
      }
    }

    return { data: newV, error: null };
  },

  async updateStatus(id, status, currentDestination = '') {
    const list = getCachedVehicles();
    const item = list.find(v => v.id === id || v.vehicle_number === id);
    if (item) {
      item.status = status;
      if (currentDestination) item.current_destination = currentDestination;
      saveCachedVehicles(list);
    }

    if (isConfigured && supabase && isUuid(id)) {
      const res = await cloudUpdateWithRetry(supabase, 'vehicles', 'id', id, {
        status,
        current_destination: currentDestination,
        updated_at: new Date()
      });
      if (res.error) {
        return {
          data: item || { id, status, currentDestination },
          error: { message: res.error.message || 'Cloud status update failed (saved on this device)' }
        };
      }
    }

    return { data: item || { id, status, currentDestination }, error: null };
  },

  async updateVehicle(id, vehicleData) {
    const list = getCachedVehicles();
    const idx = list.findIndex(v => v.id === id || v.vehicle_number === id);
    let updatedV = null;
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...vehicleData, updated_at: new Date().toISOString() };
      saveCachedVehicles(list);
      updatedV = list[idx];
    }

    if (isConfigured && supabase && isUuid(id)) {
      const res = await cloudUpdateWithRetry(supabase, 'vehicles', 'id', id, {
        ...toCloudVehiclePayload(vehicleData),
        updated_at: new Date()
      });
      if (res.error) {
        return { data: updatedV || vehicleData, error: { message: res.error.message || 'Cloud update failed (saved on this device only)' } };
      }
    }

    return { data: updatedV || vehicleData, error: null };
  },

  async deleteVehicle(id) {
    let list = getCachedVehicles();
    const target = list.find(v => v.id === id || v.vehicle_number === id);
    list = list.filter(v => v.id !== id && v.vehicle_number !== id);
    saveCachedVehicles(list);
    trackDeletedSyncId(DELETED_VEHICLE_KEY, id);
    if (target?.vehicle_number) trackDeletedSyncId(DELETED_VEHICLE_KEY, target.vehicle_number);

    if (isConfigured && supabase && isUuid(id)) {
      const res = await cloudDeleteWithRetry(supabase, 'vehicles', 'id', id);
      if (res.error) {
        return { error: { message: res.error.message || 'Server delete failed. Please check connection and try again.' } };
      }
    }

    return { data: { success: true }, error: null };
  },

  getCachedVehicles,
  saveCachedVehicles
};

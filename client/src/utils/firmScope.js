import { isPlywoodItem } from './woodCalculator';

export function getActiveFirmId() {
  try {
    if (typeof window !== 'undefined') {
      const raw = window.localStorage.getItem('shashwat_firm');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.id) return parsed.id;
      }
    }
  } catch (e) {}
  return 'shashwat_woods';
}

export function inferRecordFirmId(record, fallbackFirmId = 'shashwat_woods') {
  if (record?.firm_id) return record.firm_id;
  if (record && (record.sku || record.category || record.item_type) && isPlywoodItem(record)) {
    return 'shashwat_ashapura_woods';
  }
  return fallbackFirmId;
}

export function belongsToFirm(record, activeFirmId, fallbackFirmId = 'shashwat_woods') {
  if (!activeFirmId) return true;
  return inferRecordFirmId(record, fallbackFirmId) === activeFirmId;
}

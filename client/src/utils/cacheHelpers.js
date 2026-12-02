/**
 * Shared local-cache reader & UUID validator for Shashwat Group CRM services.
 * Ensures empty user-deleted lists (`[]`) never resurrect demo rows and safely handles factory resets.
 */

export function isUuid(val) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(val || '').trim());
}

export function readCachedList({ key, seedFn, legacyFilter = null }) {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return seedFn ? seedFn() : [];
  }

  const isReset = localStorage.getItem('shashwat_factory_reset_done') === 'true';
  const raw = localStorage.getItem(key);

  if (isReset) {
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  if (raw !== null) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return legacyFilter ? parsed.filter(legacyFilter) : parsed;
      }
    } catch (e) {}
  }

  const seeded = seedFn ? seedFn() : [];
  try {
    localStorage.setItem(key, JSON.stringify(seeded));
  } catch (e) {}
  return seeded;
}

export function trackDeletedSyncId(storageKey, id) {
  if (typeof localStorage === 'undefined' || !id) return;
  try {
    const raw = localStorage.getItem(storageKey);
    const arr = raw ? JSON.parse(raw) : [];
    const strId = String(id);
    if (!arr.includes(strId)) {
      arr.push(strId);
      localStorage.setItem(storageKey, JSON.stringify(arr.slice(-500)));
    }
  } catch (e) {}
}

export function getDeletedSyncIds(storageKey) {
  if (typeof localStorage === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(storageKey);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch (e) {
    return new Set();
  }
}

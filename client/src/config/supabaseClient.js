import { createClient } from '@supabase/supabase-js';

const SB_URL_KEY = 'shashwat_supabase_url';
const SB_KEY_KEY = 'shashwat_supabase_anon_key';

// Allow 1-click cross-device config sharing via ?sb_url=...&sb_key=...
if (typeof window !== 'undefined') {
  try {
    const params = new URLSearchParams(window.location.search);
    const paramUrl = params.get('sb_url');
    const paramKey = params.get('sb_key');
    if (paramUrl && paramUrl.startsWith('https://') && paramKey) {
      localStorage.setItem(SB_URL_KEY, paramUrl.trim());
      localStorage.setItem(SB_KEY_KEY, paramKey.trim());
      // Clean sensitive params from visible URL
      params.delete('sb_url');
      params.delete('sb_key');
      const cleanUrl = window.location.pathname + (params.toString() ? `?${params.toString()}` : '') + window.location.hash;
      window.history.replaceState({}, document.title, cleanUrl);
    }
  } catch (e) {}
}

// Committed public defaults (Supabase anon/public key - designed to ship in
// browsers; data is protected by Row Level Security, see
// database/migrations/2026-12-08_cloud_sync_fixes.sql). These guarantee every
// deployment (GitHub Pages / Netlify / local) connects to the SAME shared
// project even when CI secrets are missing, so data, users and deletes are
// shared across all devices by default. Build env vars and the runtime
// (?sb_url= link / saved config) still override them.
const FALLBACK_SUPABASE_URL = 'https://ymunsylwdfyswbppsnux.supabase.co';
const FALLBACK_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InltdW5zeWx3ZGZ5c3dicHBzbnV4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0MDU5NjksImV4cCI6MjExMTk4MTk2OX0.wy3GzixCDKBq5uqnQsbsW7YO53Chvs5iqHiU8tpcEQw';

function usableUrl(v) {
  const s = String(v || '').trim();
  return s.startsWith('https://') && !s.includes('YOUR-PROJECT') && !s.includes('__FALLBACK') ? s : '';
}
function usableKey(v) {
  const s = String(v || '').trim();
  return s && !s.includes('eyJhbGciOi...') && !s.includes('PASTE_YOUR') && !s.includes('__FALLBACK') ? s : '';
}

export function getSupabaseConfig() {
  const envUrl = usableUrl(import.meta.env.VITE_SUPABASE_URL);
  const envKey = usableKey(import.meta.env.VITE_SUPABASE_ANON_KEY);
  const lsUrl = usableUrl(typeof window !== 'undefined' && localStorage.getItem(SB_URL_KEY));
  const lsKey = usableKey(typeof window !== 'undefined' && localStorage.getItem(SB_KEY_KEY));
  const fbUrl = usableUrl(FALLBACK_SUPABASE_URL);
  const fbKey = usableKey(FALLBACK_SUPABASE_ANON_KEY);

  // Runtime (explicitly shared via setup link) wins, then build env, then
  // committed public defaults. Previously env always won, which silently
  // broke the 1-click cross-device setup link on the live build.
  const url = lsUrl || envUrl || fbUrl;
  const anonKey = lsKey || envKey || fbKey;
  const configured = Boolean(url && anonKey);
  const source = lsUrl ? 'runtime' : (envUrl ? 'env' : (fbUrl ? 'embedded-default' : 'none'));

  return { url, anonKey, configured, source };
}

let currentConfig = getSupabaseConfig();
export let isConfigured = currentConfig.configured;
export let supabase = currentConfig.configured ? createClient(currentConfig.url, currentConfig.anonKey) : null;

export function saveSupabaseConfig(url, anonKey) {
  if (typeof window === 'undefined') return false;
  const cleanUrl = (url || '').trim();
  const cleanKey = (anonKey || '').trim();
  if (!cleanUrl.startsWith('https://') || !cleanKey) {
    throw new Error('Please enter a valid Supabase Project URL (https://...) and Anon Public Key.');
  }
  localStorage.setItem(SB_URL_KEY, cleanUrl);
  localStorage.setItem(SB_KEY_KEY, cleanKey);
  currentConfig = getSupabaseConfig();
  isConfigured = currentConfig.configured;
  supabase = isConfigured ? createClient(currentConfig.url, currentConfig.anonKey) : null;
  window.dispatchEvent(new CustomEvent('shashwat-cloud-config-updated'));
  return true;
}

export function clearSupabaseConfig() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(SB_URL_KEY);
  localStorage.removeItem(SB_KEY_KEY);
  currentConfig = getSupabaseConfig();
  isConfigured = currentConfig.configured;
  supabase = isConfigured ? createClient(currentConfig.url, currentConfig.anonKey) : null;
  window.dispatchEvent(new CustomEvent('shashwat-cloud-config-updated'));
}

export function getShareableSyncLink() {
  const cfg = getSupabaseConfig();
  if (!cfg.configured || typeof window === 'undefined') return '';
  const base = window.location.origin + window.location.pathname;
  let link = `${base}?sb_url=${encodeURIComponent(cfg.url)}&sb_key=${encodeURIComponent(cfg.anonKey)}`;
  try {
    const emailCfgRaw = localStorage.getItem('shashwat_email_gateway_config');
    if (emailCfgRaw) {
      const emailCfg = JSON.parse(emailCfgRaw);
      if (emailCfg?.gasUrl) {
        link += `&gas_url=${encodeURIComponent(emailCfg.gasUrl)}`;
      }
    }
  } catch (e) {}
  return link;
}

// Fresh empty data store - no mock or demo records
export const initialDemoData = {
  inventory: [],
  invoices: [],
  transactions: [],
  driveFiles: [],
  vehicles: []
};

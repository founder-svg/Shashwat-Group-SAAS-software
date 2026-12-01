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

export function getSupabaseConfig() {
  const envUrl = import.meta.env.VITE_SUPABASE_URL || '';
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
  const lsUrl = (typeof window !== 'undefined' && localStorage.getItem(SB_URL_KEY)) || '';
  const lsKey = (typeof window !== 'undefined' && localStorage.getItem(SB_KEY_KEY)) || '';

  const url = (envUrl && !envUrl.includes('YOUR-PROJECT') ? envUrl : lsUrl).trim();
  const anonKey = (envKey && !envKey.includes('eyJhbGciOi...') ? envKey : lsKey).trim();
  const configured = Boolean(url && anonKey && !url.includes('YOUR-PROJECT') && url.startsWith('https://'));

  return { url, anonKey, configured, source: envUrl && !envUrl.includes('YOUR-PROJECT') ? 'env' : (lsUrl ? 'runtime' : 'none') };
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

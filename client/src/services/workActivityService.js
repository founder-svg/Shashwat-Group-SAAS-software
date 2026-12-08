import { supabase, isConfigured } from '../config/supabaseClient';

const WORK_LOG_KEY = 'shashwat_work_activity_log';
const SESSION_USER_KEY = 'shashwat_user';

export function getActiveUserActor() {
  try {
    const raw = localStorage.getItem(SESSION_USER_KEY);
    if (raw) {
      const u = JSON.parse(raw);
      return {
        user_email: u.email || 'system@shashwatgroup.com',
        user_name: u.name || `${u.firstName || 'CRM'} ${u.lastName || 'User'}`.trim(),
        user_role: u.role || 'Worker / Data Entry Operator',
        account_type: u.accountType || ((u.role || '').toLowerCase().includes('boss') ? 'boss' : 'worker')
      };
    }
  } catch (e) {}
  return {
    user_email: 'operator@shashwatgroup.com',
    user_name: 'CRM Operator',
    user_role: 'Worker / Data Entry Operator',
    account_type: 'worker'
  };
}

function getLocalLogs() {
  try {
    if (typeof window !== 'undefined' && localStorage.getItem('shashwat_factory_reset_done') === 'true') {
      const raw = localStorage.getItem(WORK_LOG_KEY);
      return raw ? JSON.parse(raw) : [];
    }
    const raw = localStorage.getItem(WORK_LOG_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function saveLocalLogs(logs, notify = true) {
  try {
    localStorage.setItem(WORK_LOG_KEY, JSON.stringify(logs));
    // getLogs() persists merged cloud logs via this path too; notifying
    // there re-triggered listeners that call getLogs() again (refresh
    // loop hammering the network). Only genuine new entries notify.
    if (notify && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('shashwat-work-logs-updated'));
    }
  } catch (e) {}
}

export const workActivityService = {
  async getLogs() {
    const local = getLocalLogs();
    if (!isConfigured || !supabase) return local;
    try {
      const { data, error } = await supabase
        .from('work_activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);

      if (error || !data) return local;

      const map = new Map();
      local.forEach(l => map.set(l.id, l));
      data.forEach(l => map.set(l.id, l));
      const merged = Array.from(map.values()).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      saveLocalLogs(merged, false);
      return merged;
    } catch (e) {
      return local;
    }
  },

  async logActivity({ module, action, itemTitle = '', details = '', firmId = '' }) {
    const actor = getActiveUserActor();
    const entry = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...actor,
      module,
      action,
      item_title: itemTitle,
      details,
      firm_id: firmId || 'shashwat_woods',
      created_at: new Date().toISOString()
    };

    const logs = getLocalLogs();
    logs.unshift(entry);
    saveLocalLogs(logs.slice(0, 1000));

    if (isConfigured && supabase) {
      // Verified insert with one retry: Supabase resolves `{ error }`
      // instead of throwing, so the old try/catch lost boss-monitor
      // entries across devices whenever the first save was rejected.
      const attempt = () => supabase.from('work_activity_logs').insert([entry]);
      try {
        let { error } = await attempt();
        if (error) {
          await new Promise((r) => setTimeout(r, 600));
          ({ error } = await attempt());
          if (error) console.warn('Work log cloud sync notice (saved locally):', error.message);
        }
      } catch (e) { /* local copy already saved; next loads re-merge */ }
    }

    return entry;
  },

  /**
   * Build unified worker scorecard from all modules + work logs
   */
  buildWorkerSummary({ users = [], logs = [], inventory = [], transactions = [], invoices = [], vehicles = [], driveFiles = [], challans = [], vendorOrders = [], avgEntries = [] }) {
    const userMap = new Map();

    const ensureWorker = (email, name, role, accountType) => {
      const key = (email || name || 'unknown').toLowerCase();
      if (!userMap.has(key)) {
        userMap.set(key, {
          key,
          email: email || '-',
          name: name || email || 'Team Member',
          role: role || 'Worker / Data Entry Operator',
          accountType: accountType || ((role || '').toLowerCase().includes('boss') || (email || '').includes('manan@') || (email || '').includes('info@shashwatashapura') ? 'boss' : 'worker'),
          products: 0,
          stockMovements: 0,
          invoices: 0,
          pendingOrders: 0,
          vehicles: 0,
          driveUploads: 0,
          actionsLogged: 0,
          totalEntries: 0,
          lastActive: null
        });
      }
      return userMap.get(key);
    };

    users.forEach(u => {
      ensureWorker(u.email, u.name, u.role, u.accountType || u.account_type);
    });

    const bump = (record, field) => {
      if (!record) return;
      const email = record.created_by_email || record.user_email || record.uploaded_by_email || '';
      const name = record.created_by_name || record.user_name || record.uploaded_by || '';
      if (!email && !name) return;
      const w = ensureWorker(email, name, record.created_by_role || record.user_role);
      w[field] = (w[field] || 0) + 1;
      w.totalEntries += 1;
      const ts = record.created_at || record.invoice_date || record.uploaded_at;
      if (ts && (!w.lastActive || new Date(ts) > new Date(w.lastActive))) {
        w.lastActive = ts;
      }
    };

    inventory.forEach(i => bump(i, 'products'));
    transactions.forEach(t => bump(t, 'stockMovements'));
    invoices.forEach(inv => bump(inv, 'invoices'));
    challans.forEach(c => bump(c, 'pendingOrders'));
    vendorOrders.forEach(v => bump(v, 'pendingOrders'));
    avgEntries.forEach(a => bump(a, 'pendingOrders'));
    vehicles.forEach(v => bump(v, 'vehicles'));
    driveFiles.forEach(d => bump(d, 'driveUploads'));

    logs.forEach(l => {
      const w = ensureWorker(l.user_email, l.user_name, l.user_role, l.account_type);
      w.actionsLogged += 1;
      if (!w.lastActive || new Date(l.created_at) > new Date(w.lastActive)) {
        w.lastActive = l.created_at;
      }
    });

    return Array.from(userMap.values()).sort((a, b) => (b.totalEntries + b.actionsLogged) - (a.totalEntries + a.actionsLogged));
  }
};

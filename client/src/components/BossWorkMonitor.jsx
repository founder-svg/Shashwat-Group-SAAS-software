import React, { useMemo, useState } from 'react';
import {
  Crown,
  Users,
  Activity,
  Package,
  ArrowUpDown,
  FileText,
  ClipboardList,
  Truck,
  HardDrive,
  Search,
  Cloud,
  CloudOff,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldCheck,
  UserMinus
} from 'lucide-react';
import { workActivityService } from '../services/workActivityService';
import { authService } from '../services/authService';
import { isConfigured } from '../config/supabaseClient';

export default function BossWorkMonitor({
  currentUser,
  users = [],
  logs = [],
  inventory = [],
  transactions = [],
  invoices = [],
  vehicles = [],
  driveFiles = [],
  challans = [],
  vendorOrders = [],
  avgEntries = [],
  onOpenCloudSync,
  onDeleteUserAccount,
  onRefreshData
}) {
  const [selectedWorkerEmail, setSelectedWorkerEmail] = useState('ALL');
  const [selectedModule, setSelectedModule] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingEmail, setDeletingEmail] = useState('');

  const isBoss = authService.isBossUser(currentUser);

  const handleRemoveWorkerClick = async (e, worker) => {
    e.stopPropagation();
    if (!onDeleteUserAccount || !worker?.email) return;
    if (String(worker.email).toLowerCase() === 'info@shashwatashapurawoods.com') return;

    const ok = window.confirm(
      `Remove user account for ${worker.name} (${worker.email})?\n\nThey will no longer be able to sign in to Shashwat Group CRM, while all bills, stock, products, and vehicle records remain safely preserved.`
    );
    if (!ok) return;

    setDeletingEmail(worker.email);
    try {
      await onDeleteUserAccount(worker.email);
      if (selectedWorkerEmail.toLowerCase() === String(worker.email).toLowerCase()) {
        setSelectedWorkerEmail('ALL');
      }
    } finally {
      setDeletingEmail('');
    }
  };

  const workerSummaries = useMemo(() => {
    return workActivityService.buildWorkerSummary({
      users,
      logs,
      inventory,
      transactions,
      invoices,
      vehicles,
      driveFiles,
      challans,
      vendorOrders,
      avgEntries
    });
  }, [users, logs, inventory, transactions, invoices, vehicles, driveFiles, challans, vendorOrders, avgEntries]);

  const totalTeamEntries = useMemo(
    () => workerSummaries.reduce((sum, w) => sum + (w.totalEntries || 0), 0),
    [workerSummaries]
  );

  const workerLogsCount = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (logs || []).filter((log) => {
      if (!isBoss && currentUser?.email && String(log.user_email || '').toLowerCase() !== String(currentUser.email).toLowerCase()) {
        return false;
      }
      if (selectedWorkerEmail !== 'ALL' && String(log.user_email || '').toLowerCase() !== selectedWorkerEmail.toLowerCase()) {
        return false;
      }
      if (selectedModule !== 'ALL' && String(log.module || '').toLowerCase() !== selectedModule.toLowerCase()) {
        return false;
      }
      if (q) {
        const hay = `${log.user_name || ''} ${log.user_email || ''} ${log.module || ''} ${log.action || ''} ${log.item_title || ''} ${log.details || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, isBoss, currentUser, selectedWorkerEmail, selectedModule, searchQuery]);

  const visibleSummaries = useMemo(() => {
    if (isBoss) return workerSummaries;
    const myEmail = String(currentUser?.email || '').toLowerCase();
    return workerSummaries.filter((w) => String(w.email || '').toLowerCase() === myEmail);
  }, [workerSummaries, isBoss, currentUser]);

  const moduleList = ['ALL', 'Inventory', 'Billing', 'Pending Orders', 'Vehicles', 'Cloud Drives', 'Auth'];

  const formatTime = (iso) => {
    if (!iso) return 'No activity yet';
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return String(iso);
      return d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return String(iso);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
      {/* Header Banner */}
      <div className="px-6 py-5 bg-gradient-to-r from-[#2D1409] via-[#4A210D] to-[#7A3413] text-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#E8A54B]/20 border border-[#E8A54B]/40 flex items-center justify-center shrink-0">
            {isBoss ? <Crown className="w-6 h-6 text-[#F5C56B]" /> : <Activity className="w-6 h-6 text-[#F5C56B]" />}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-extrabold tracking-tight">
                {isBoss ? 'Boss Supervision & Worker Entry Monitor' : 'My Work Activity & Shared Company Ledger'}
              </h3>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border ${
                isBoss
                  ? 'bg-amber-400/20 text-amber-200 border-amber-300/40'
                  : 'bg-emerald-400/20 text-emerald-200 border-emerald-300/40'
              }`}>
                {isBoss ? 'Boss View • Manan Sir' : 'Worker Account'}
              </span>
            </div>
            <p className="text-xs text-amber-100/80 mt-1">
              {isBoss
                ? 'Live tracking of every product, stock movement, invoice, challan, vehicle, and drive entry created by your team.'
                : 'All entries you create are saved to the shared company database so Manan Sir and your team see unified real-time records.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenCloudSync}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all border ${
              isConfigured
                ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 border-emerald-400/40'
                : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 border-amber-400/40'
            }`}
          >
            {isConfigured ? <Cloud className="w-4 h-4" /> : <CloudOff className="w-4 h-4" />}
            <span>{isConfigured ? 'Shared Cloud DB Active' : 'Connect Shared Cloud DB'}</span>
          </button>
          {onRefreshData && (
            <button
              type="button"
              onClick={onRefreshData}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 border border-white/15 transition-all"
              title="Refresh team activity and shared records"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync Now</span>
            </button>
          )}
        </div>
      </div>

      {/* Cloud Sync Notice if offline/local */}
      {!isConfigured && (
        <div className="px-6 py-3 bg-amber-50 border-b border-amber-200/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <CloudOff className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Local Device Mode:</strong> Connect Supabase Shared Cloud DB so workers&apos; laptops/phones sync every entry directly to Manan Sir&apos;s screen.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenCloudSync}
            className="text-xs font-extrabold text-[#A84E24] hover:underline shrink-0 text-left"
          >
            Setup Cross-Device Cloud Sync →
          </button>
        </div>
      )}

      {/* Top KPI Row (scoped cleanly for worker vs boss view) */}
      <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 border-b border-slate-100 bg-slate-50/50">
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{isBoss ? 'Authorized Team Accounts' : 'Active Account'}</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{isBoss ? (users.length || workerSummaries.length) : 1}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">OTP Approved via HQ</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#FDF4EB] text-[#C86432] flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{isBoss ? 'Total Attributed Entries' : 'My Entries'}</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{isBoss ? totalTeamEntries : visibleSummaries.reduce((s, w) => s + (w.totalEntries || 0), 0)}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Across all CRM modules</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Logged Work Actions</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{isBoss ? (logs || []).length : workerLogsCount.length}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Audit trail events recorded</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Activity className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Shared Company Data</p>
            <p className="text-2xl font-black text-slate-900 mt-1">Unified</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Boss &amp; Worker common pool</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Per-Worker Breakdown Table */}
      <div className="p-6 border-b border-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h4 className="text-sm font-extrabold text-slate-900">
              {isBoss ? 'Team Productivity & Entry Count per User' : 'Your Recorded Entry Breakdown'}
            </h4>
            <p className="text-xs text-slate-500">
              Click any team member row to filter the detailed work log below.
            </p>
          </div>
          {selectedWorkerEmail !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedWorkerEmail('ALL')}
              className="text-xs font-bold text-[#C86432] hover:underline self-start sm:self-auto"
            >
              Show All Workers
            </button>
          )}
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
                <th className="px-4 py-3">User / Role</th>
                <th className="px-3 py-3 text-center"><span className="inline-flex items-center gap-1"><Package className="w-3.5 h-3.5" /> Products</span></th>
                <th className="px-3 py-3 text-center"><span className="inline-flex items-center gap-1"><ArrowUpDown className="w-3.5 h-3.5" /> Stock In/Out</span></th>
                <th className="px-3 py-3 text-center"><span className="inline-flex items-center gap-1"><FileText className="w-3.5 h-3.5" /> Bills / OC</span></th>
                <th className="px-3 py-3 text-center"><span className="inline-flex items-center gap-1"><ClipboardList className="w-3.5 h-3.5" /> Orders / Avg</span></th>
                <th className="px-3 py-3 text-center"><span className="inline-flex items-center gap-1"><Truck className="w-3.5 h-3.5" /> Vehicles</span></th>
                <th className="px-3 py-3 text-center"><span className="inline-flex items-center gap-1"><HardDrive className="w-3.5 h-3.5" /> Drives</span></th>
                <th className="px-3 py-3 text-center">Total Entries</th>
                <th className="px-4 py-3 text-right">Last Active</th>
                {isBoss && onDeleteUserAccount && <th className="px-3 py-3 text-center">Account</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {visibleSummaries.length === 0 ? (
                <tr>
                  <td colSpan={isBoss && onDeleteUserAccount ? 10 : 9} className="px-4 py-8 text-center text-slate-400">
                    No attributed entries yet. As soon as a user creates a product, stock move, bill, challan, or vehicle entry, it appears here.
                  </td>
                </tr>
              ) : (
                visibleSummaries.map((w) => {
                  const isRowBoss = w.accountType === 'boss' || String(w.role || '').toLowerCase().includes('boss');
                  const isSelected = selectedWorkerEmail.toLowerCase() === String(w.email || '').toLowerCase();
                  return (
                    <tr
                      key={w.key}
                      onClick={() => isBoss && w.email && w.email !== '-' && setSelectedWorkerEmail(isSelected ? 'ALL' : w.email)}
                      className={`transition-colors ${isBoss ? 'cursor-pointer hover:bg-amber-50/50' : ''} ${
                        isSelected ? 'bg-[#FDF4EB]' : ''
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                            isRowBoss ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}>
                            {(w.name || 'U').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-900">{w.name}</span>
                              {isRowBoss ? (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-extrabold uppercase">Boss</span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-bold uppercase">Worker</span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500">{w.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center font-semibold text-slate-700">{w.products}</td>
                      <td className="px-3 py-3 text-center font-semibold text-slate-700">{w.stockMovements}</td>
                      <td className="px-3 py-3 text-center font-semibold text-slate-700">{w.invoices}</td>
                      <td className="px-3 py-3 text-center font-semibold text-slate-700">{w.pendingOrders}</td>
                      <td className="px-3 py-3 text-center font-semibold text-slate-700">{w.vehicles}</td>
                      <td className="px-3 py-3 text-center font-semibold text-slate-700">{w.driveUploads}</td>
                      <td className="px-3 py-3 text-center">
                        <span className="inline-flex items-center justify-center min-w-[2rem] px-2 py-0.5 rounded-full bg-[#C86432]/10 text-[#9B4318] font-black">
                          {w.totalEntries}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-[11px] text-slate-500 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatTime(w.lastActive)}
                        </span>
                      </td>
                      {isBoss && onDeleteUserAccount && (
                        <td className="px-3 py-3 text-center whitespace-nowrap">
                          {!w.email || w.email === '-' ? (
                            <span className="text-[10px] font-bold text-slate-400 px-2 py-0.5 rounded bg-slate-100">
                              System / Unlinked
                            </span>
                          ) : String(w.email || '').toLowerCase() === 'info@shashwatashapurawoods.com' ? (
                            <span className="text-[10px] font-bold text-slate-400 px-2 py-0.5 rounded bg-slate-100">
                              Primary HQ
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={deletingEmail === w.email}
                              onClick={(e) => handleRemoveWorkerClick(e, w)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-extrabold transition cursor-pointer disabled:opacity-50"
                              title={`Delete account for ${w.email} (employee left company)`}
                            >
                              <UserMinus className="w-3 h-3" />
                              <span>{deletingEmail === w.email ? 'Removing...' : 'Delete Account'}</span>
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Chronological Worker Work Feed */}
      <div className="p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
          <h4 className="text-sm font-extrabold text-slate-900">
            Recent Work Entries Audit Log ({workerLogsCount.length})
          </h4>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search worker, bill, wood item..."
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C86432]/30"
              />
            </div>
            <select
              value={selectedModule}
              onChange={(e) => setSelectedModule(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50 focus:outline-none"
            >
              {moduleList.map((m) => (
                <option key={m} value={m}>
                  {m === 'ALL' ? 'All Modules' : m}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-slate-50/30">
          {workerLogsCount.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No matching activity events yet. Create, update, or dispatch any item in the CRM to record an audit log entry.
            </div>
          ) : (
            workerLogsCount.slice(0, 60).map((log) => (
              <div key={log.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white hover:bg-slate-50/80 transition-colors">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[#FDF4EB] text-[#9B4318] text-[10px] font-extrabold uppercase">
                      {log.module || 'CRM'}
                    </span>
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {log.action?.replace(/_/g, ' ') || 'ACTION'}: {log.item_title || 'Record'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                    By <strong className="text-slate-700">{log.user_name}</strong> ({log.user_email})
                    {log.details ? ` • ${log.details}` : ''}
                  </p>
                </div>
                <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap shrink-0">
                  {formatTime(log.created_at)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

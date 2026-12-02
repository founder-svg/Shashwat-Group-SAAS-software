import React, { useState, useEffect } from 'react';
import {
  X, Database, CheckCircle2, AlertCircle, Copy, Link, ShieldCheck, RefreshCw, Trash2
} from 'lucide-react';
import {
  getSupabaseConfig,
  saveSupabaseConfig,
  clearSupabaseConfig,
  getShareableSyncLink,
  supabase
} from '../config/supabaseClient';

export default function CloudSyncModal({ isOpen, onClose, onSynced }) {
  const [url, setUrl] = useState('');
  const [anonKey, setAnonKey] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [testing, setTesting] = useState(false);
  const [copied, setCopied] = useState(false);

  const cfg = getSupabaseConfig();

  useEffect(() => {
    if (isOpen) {
      const current = getSupabaseConfig();
      setUrl(current.url || '');
      setAnonKey(current.anonKey || '');
      setStatusMsg('');
      setErrorMsg('');
      setCopied(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    setTesting(true);
    try {
      saveSupabaseConfig(url, anonKey);
      if (supabase) {
        const { error } = await supabase.from('inventory_items').select('id').limit(1);
        if (error) {
          const msg = String(error.message || '');
          if (msg.toLowerCase().includes('does not exist') || error.code === '42P01') {
            setStatusMsg('Supabase keys saved! Run database/schema.sql in Supabase SQL Editor if tables are not created yet.');
          } else {
            setErrorMsg(`Connection check failed: ${msg}`);
            return;
          }
        } else {
          setStatusMsg('Connected to Shared Multi-Device Supabase Database! All devices & users now share live data.');
        }
      }
      if (onSynced) onSynced();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save Supabase credentials.');
    } finally {
      setTesting(false);
    }
  };

  const handleClear = () => {
    if (window.confirm('Disconnect custom runtime Supabase link and return to default / offline storage?')) {
      clearSupabaseConfig();
      setUrl('');
      setAnonKey('');
      setStatusMsg('Disconnected runtime Cloud DB keys.');
    }
  };

  const shareUrl = getShareableSyncLink();
  const handleCopyShareLink = () => {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-4 overflow-y-auto no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border-2 border-[#E5D2CB] w-full max-w-xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#2E0F07] via-[#5C2314] to-[#BD5338] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center text-[#F7D6CB]">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black tracking-tight">
                Shared Multi-Device Cloud Database (Supabase)
              </h3>
              <p className="text-[11px] text-[#F7D6CB]">
                Share common company data live across Manan Sir&apos;s PC, workers&apos; PCs &amp; mobile devices
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 px-3 py-1.5 bg-black/30 hover:bg-black/50 text-white font-bold text-xs rounded-xl border border-white/20 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Status Indicator */}
          <div className={`p-3 rounded-xl border flex items-start gap-2.5 ${
            cfg.configured ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}>
            {cfg.configured ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-bold">
                {cfg.configured
                  ? `Connected (${cfg.source === 'env' ? 'Environment Config' : 'Shared Cloud Link'})`
                  : 'Currently Running in Local Browser Cache Mode'}
              </p>
              <p className="text-[11px] mt-0.5 opacity-90">
                {cfg.configured
                  ? 'All products, inventory, billing, pending orders, drives & worker logs sync across every connected device.'
                  : 'To share data live across multiple laptops/phones, paste your free Supabase Project URL & Anon Key below.'}
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-medium">
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium">
              {statusMsg}
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Supabase Project URL *
              </label>
              <input
                type="url"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://your-project-ref.supabase.co"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#BD5338]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Supabase Anon Public Key *
              </label>
              <input
                type="text"
                required
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#BD5338]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {cfg.source === 'runtime' && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Disconnect</span>
                </button>
              )}

              <button
                type="submit"
                disabled={testing}
                className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 bg-[#BD5338] hover:bg-[#A74229] text-white font-black rounded-xl shadow-xs transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
                <span>{testing ? 'Connecting...' : 'Save & Connect Cloud Database'}</span>
              </button>
            </div>
          </form>

          {/* 1-Click Cross-Device Team Link */}
          {shareUrl && (
            <div className="p-3.5 rounded-xl bg-[#FAF6F3] border border-[#E5D2CB] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#8A341E] flex items-center gap-1.5">
                  <Link className="w-3.5 h-3.5" />
                  <span>1-Click Team Device Setup Link</span>
                </span>
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#E5D2CB] hover:border-[#BD5338] text-[#8A341E] font-bold text-[11px] cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>{copied ? 'Copied!' : 'Copy Team Link'}</span>
                </button>
              </div>
              <p className="text-[10px] text-slate-600 leading-relaxed">
                Share this link with any worker or Manan Sir&apos;s laptop/phone once — opening it automatically binds that device to the same shared company database before they sign in.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

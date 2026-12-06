import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Building2, 
  Users, 
  LogOut, 
  RefreshCw, 
  Shield, 
  RotateCcw,
  Search,
  Send,
  Bell,
  Sparkles,
  X,
  AlertTriangle,
  FileText,
  Package,
  Truck,
  ArrowRight,
  ExternalLink,
  CheckCircle2,
  Phone,
  Calendar,
  Layers,
  ChevronRight,
  HardDrive,
  Cloud,
  CloudOff,
  Crown,
  UserMinus,
  Menu
} from 'lucide-react';
import { isConfigured } from '../config/supabaseClient';
import { authService } from '../services/authService';
import { SHASHWAT_WOODS_LOGO, SHASHWAT_ASHAPURA_WOODS_LOGO } from '../constants/firmLogos';

export default function Navbar({ 
  firm, 
  user, 
  onSwitchFirm, 
  onToggleDivision,
  onLogout, 
  onFactoryReset,
  onReloadDemoData,
  onOpenWhatsAppReport,
  onOpenOrderConfirmation,
  onOpenCloudSync,
  onDeleteOwnAccount,
  inventory = [],
  vehicles = [],
  driveFiles = [],
  setActiveTab,
  onToggleMobileMenu
}) {
  const isAshapura = firm?.id === 'shashwat_ashapura_woods' || firm?.name?.toLowerCase().includes('ashapura');

  // Search Palette State
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFilter, setSearchFilter] = useState('all'); // 'all' | 'attention' | 'inventory' | 'vehicles' | 'data'
  const modalInputRef = useRef(null);

  const getInitials = (name) => {
    if (!name) return 'SG';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.substring(0, 2).toUpperCase();
  };

  const handleResetClick = () => {
    if (confirm("FACTORY RESET WARNING:\n\nAre you sure you want to permanently clear all space and delete all data (inventory, vehicles, documents, and history)?\n\nThis will give you completely fresh, clean software to enter new records.")) {
      if (onFactoryReset) {
        onFactoryReset();
      }
    }
  };

  // Keyboard shortcut listener for Ctrl+K / Cmd+K and Esc
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
      }
      if (e.key === 'Escape' && isSearchOpen) {
        setIsSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSearchOpen]);

  // Focus modal input when search palette opens
  useEffect(() => {
    if (isSearchOpen && modalInputRef.current) {
      setTimeout(() => {
        modalInputRef.current?.focus();
      }, 50);
    }
  }, [isSearchOpen]);

  // Compute "Needs Immediate Attention" records (Fleet transit & Stock threshold)
  const attentionItems = useMemo(() => {
    // 1. Active fleet vehicles on route / delivery
    const transitVehicles = vehicles
      .filter((v) => {
        const s = (v.status || '').toLowerCase();
        return s === 'on_delivery' || s.includes('route') || s.includes('transit') || s.includes('busy');
      })
      .map((v) => ({
        type: 'vehicle_transit',
        title: `Active Delivery: ${v.vehicle_number || v.plate}`,
        subtitle: `${v.driver_name || 'Driver'} • Route: ${v.current_destination || v.destination || 'Gandhinagar - Ahmedabad'} • Mo: ${v.driver_phone || '+91 98250 11234'}`,
        badge: 'Vehicle In Transit',
        badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
        actionLabel: 'Fleet Tracker',
        data: v,
        onClick: () => {
          setIsSearchOpen(false);
          if (setActiveTab) setActiveTab('vehicles');
        }
      }));

    // 2. Low stock inventory warnings
    const lowStock = inventory
      .filter((item) => {
        const qty = Number(item.current_stock ?? item.quantity ?? item.stock ?? 0);
        const minLvl = Number(item.min_reorder_level || 25);
        return qty > 0 && qty <= minLvl;
      })
      .map((item) => {
        const qty = Number(item.current_stock ?? item.quantity ?? item.stock ?? 0);
        const rate = Number(item.selling_price ?? item.unit_price ?? item.rate ?? 0);
        return {
          type: 'stock_low',
          title: `Low Stock Notice: ${item.name || item.product_name}`,
          subtitle: `Only ${qty} ${item.unit || 'units'} left in warehouse • Rate ₹${rate}`,
          badge: 'Reorder Warning',
          badgeColor: 'bg-amber-50 text-amber-800 border-amber-300',
          actionLabel: 'Add Stock',
          data: item,
          onClick: () => {
            setIsSearchOpen(false);
            if (setActiveTab) setActiveTab('inventory');
          }
        };
      });

    return [...transitVehicles, ...lowStock];
  }, [vehicles, inventory, setActiveTab]);

  // Compute live search filtered items
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    // Matching Inventory
    const filteredInventory = inventory.filter((item) => {
      if (!q) return true;
      const name = (item.name || item.product_name || '').toLowerCase();
      const cat = (item.category || '').toLowerCase();
      const spec = (item.wood_type || item.thickness || '').toLowerCase();
      return name.includes(q) || cat.includes(q) || spec.includes(q);
    });

    // Matching Vehicles
    const filteredVehicles = vehicles.filter((v) => {
      if (!q) return true;
      const num = (v.vehicle_number || v.plate || '').toLowerCase();
      const driver = (v.driver_name || '').toLowerCase();
      const type = (v.vehicle_type || v.type || v.model || '').toLowerCase();
      return num.includes(q) || driver.includes(q) || type.includes(q);
    });

    // Matching Cloud Drive Files (9 Drives: A-H active + Recycle)
    const filteredDriveFiles = driveFiles.filter((f) => {
      if (!q) return true;
      const name = (f.file_name || '').toLowerCase();
      const title = (f.title || '').toLowerCase();
      const drive = (f.drive_id || '').toLowerCase();
      return name.includes(q) || title.includes(q) || drive.includes(q);
    });

    return {
      inventory: filteredInventory,
      vehicles: filteredVehicles,
      driveFiles: filteredDriveFiles,
      totalCount: filteredInventory.length + filteredVehicles.length + filteredDriveFiles.length
    };
  }, [searchQuery, inventory, vehicles, driveFiles]);

  return (
    <header className="no-print bg-white border-b border-[#E5D2CB] sticky top-0 z-30 shrink-0 px-4 sm:px-6 py-2.5 shadow-xs text-slate-800">
      <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5">
        {/* Top Left: Mobile Menu + Active Firm Division Identity */}
        <div className="flex items-center space-x-2.5 sm:space-x-3 self-start md:self-auto">
          {onToggleMobileMenu && (
            <button
              type="button"
              onClick={onToggleMobileMenu}
              className="lg:hidden p-2 rounded-xl border border-[#E5D2CB] bg-[#FAF6F3] text-slate-800 hover:bg-[#F5EBE5] transition cursor-pointer"
              title="Toggle Navigation Menu"
            >
              <Menu className="w-4 h-4" />
            </button>
          )}
          {/* Circular Glowing Logo Frame */}
          <div className="relative group shrink-0">
            <div className="absolute -inset-1 bg-gradient-to-r from-[#BD5338] to-[#E87A50] rounded-full blur-xs opacity-70 group-hover:opacity-100 transition duration-300"></div>
            <div className="logo-glow-round relative w-10 h-10 rounded-full bg-white border-2 border-[#BD5338] p-1 flex items-center justify-center shrink-0 shadow-md shadow-[#BD5338]/25 ring-2 ring-[#BD5338]/30 overflow-hidden">
              <img
                src={firm?.logo || (isAshapura ? SHASHWAT_ASHAPURA_WOODS_LOGO : SHASHWAT_WOODS_LOGO)}
                alt={firm?.name || 'Firm Logo'}
                onError={(e) => {
                  e.currentTarget.src = isAshapura ? SHASHWAT_ASHAPURA_WOODS_LOGO : SHASHWAT_WOODS_LOGO;
                }}
                className="max-h-full max-w-full object-contain"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-black text-slate-900 tracking-tight leading-none uppercase">
                {firm?.shortName || (isAshapura ? 'ASHAPURA' : 'SHASHWAT')}
              </h1>
              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                isAshapura ? 'bg-[#FDF7F5] text-[#8A341E] border-[#E5D2CB]' : 'bg-[#FDF7F5] text-[#8A341E] border-[#E5D2CB]'
              }`}>
                {isAshapura ? 'Plywood Division' : 'Timber Division'}
              </span>
            </div>

            <div className="flex items-center gap-2 mt-1">
              <button
                type="button"
                onClick={onToggleDivision}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#FAF6F3] hover:bg-[#F5ECE4] border border-[#E5D2CB] text-[10px] font-bold text-slate-700 hover:text-slate-900 transition shadow-xs cursor-pointer"
                title={`Switch to ${isAshapura ? 'Shashwat Woods (Timber)' : 'Shashwat Ashapura Woods (Plywood)'}`}
              >
                <RefreshCw className="w-2.5 h-2.5 text-[#BD5338]" />
                <span>Switch to {isAshapura ? 'Timber' : 'Plywood'}</span>
              </button>

              <button
                type="button"
                onClick={onSwitchFirm}
                className="text-[10px] font-bold text-[#BD5338] hover:text-[#8A341E] underline transition cursor-pointer"
                title="All divisions portal"
              >
                All Divisions
              </button>
            </div>
          </div>
        </div>

        {/* Center: Search & Attention Bar (Shashwat Terracotta & Teak Theme) */}
        <div className="w-full md:w-auto flex-1 max-w-md mx-auto">
          <div 
            onClick={() => setIsSearchOpen(true)}
            className="relative flex items-center rounded-full bg-[#FAF6F3] hover:bg-[#F5ECE4] border border-[#E5D2CB] hover:border-[#BD5338] px-3.5 py-1.5 shadow-inner transition duration-200 group cursor-pointer focus-within:ring-2 focus-within:ring-[#BD5338]/20"
          >
            {/* Chromatic Orb */}
            <div className="relative flex items-center justify-center mr-2.5 shrink-0">
              <span className="absolute w-4 h-4 rounded-full bg-gradient-to-tr from-[#BD5338] via-[#E87A50] to-amber-400 blur-[2px] opacity-70 animate-pulse" />
              <span className="relative w-3.5 h-3.5 rounded-full bg-gradient-to-tr from-[#BD5338] to-[#8A341E] shadow-xs" />
            </div>

            <input
              type="text"
              readOnly
              value={searchQuery}
              placeholder="Search products, stock, fleet vehicles, and 4x cloud drives..."
              className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none font-medium truncate cursor-pointer select-none"
            />

            <div className="hidden sm:flex items-center gap-1.5 ml-2 mr-1">
              <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white border border-[#E5D2CB] text-slate-500">Ctrl+K</kbd>
            </div>

            {/* Clickable Search Icon */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsSearchOpen(true);
              }}
              className="p-1 -mr-1 rounded-full text-slate-400 group-hover:text-[#BD5338] hover:bg-[#E5D2CB]/30 transition cursor-pointer"
              title="Search and Attention Center"
            >
              <Search className="w-4 h-4 shrink-0 transition-transform group-hover:scale-110" />
            </button>
          </div>
        </div>

        {/* Top Right: WhatsApp Summary, Order Confirmation & User Profile */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2.5 self-end md:self-auto">
          {/* Quick Order Confirmation (OC) Action Button */}
          {onOpenOrderConfirmation && (
            <button
              type="button"
              onClick={() => onOpenOrderConfirmation({
                firmName: firm?.name || 'Shashwat Woods',
                customerName: 'Shashwat Woods',
                state: 'Gujarat',
                deliveryDays: '7 days',
                paymentTerms: '45 days from the date of dispatch'
              })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#BD5338] hover:bg-[#A74229] text-white text-xs font-black transition shadow-xs cursor-pointer"
              title="Create New Order Confirmation (OC) Document"
            >
              <FileText className="w-3.5 h-3.5 text-[#F7D6CB]" />
              <span className="hidden sm:inline">Order Confirmation</span>
              <span className="sm:hidden font-mono">OC</span>
            </button>
          )}

          {/* WhatsApp Executive Summary Report */}
          {onOpenWhatsAppReport && (
            <button
              type="button"
              onClick={onOpenWhatsAppReport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
              title="Send Executive PDF Report to WhatsApp"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">WhatsApp</span>
            </button>
          )}

          {/* Cloud Database Multi-Device Sync Button */}
          {onOpenCloudSync && (
            <button
              type="button"
              onClick={onOpenCloudSync}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer border ${
                isConfigured
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
              }`}
              title={isConfigured ? 'Shared Team Cloud DB Connected (Click to manage or share sync link)' : 'Connect Shared Supabase Cloud DB for multi-device worker sync'}
            >
              {isConfigured ? <Cloud className="w-3.5 h-3.5" /> : <CloudOff className="w-3.5 h-3.5" />}
              <span className="hidden xl:inline">{isConfigured ? 'Cloud Sync' : 'Setup Sync'}</span>
            </button>
          )}

          {/* Active Logged-in User Profile with Official Round Framed Shashwat Logo */}
          <div className="flex items-center space-x-2 pl-2 border-l border-[#E5D2CB]">
            <div className="logo-glow-round w-9 h-9 rounded-full bg-white border-2 border-[#BD5338] p-0.5 flex items-center justify-center shrink-0 overflow-hidden shadow-md shadow-[#BD5338]/30 ring-2 ring-[#BD5338]/25">
              <img
                src={firm?.logo || (isAshapura ? SHASHWAT_ASHAPURA_WOODS_LOGO : SHASHWAT_WOODS_LOGO)}
                alt="Shashwat Group Logo"
                onError={(e) => {
                  e.currentTarget.src = isAshapura ? SHASHWAT_ASHAPURA_WOODS_LOGO : SHASHWAT_WOODS_LOGO;
                }}
                className="max-h-full max-w-full object-contain"
              />
            </div>

            <div className="hidden lg:block text-left leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="block font-bold text-slate-900 text-xs tracking-tight truncate max-w-[120px]">
                  {user?.name || `${user?.firstName || 'Shashwat Enterprise'} ${user?.lastName || 'Admin'}`}
                </span>
                {authService.isBossUser(user) ? (
                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[9px] font-black uppercase inline-flex items-center gap-0.5">
                    <Crown className="w-2.5 h-2.5" /> Boss
                  </span>
                ) : (
                  <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[9px] font-bold uppercase">
                    Worker
                  </span>
                )}
              </div>
              <span className="text-[10px] font-bold text-[#BD5338] flex items-center gap-1 truncate max-w-[165px]">
                <Shield className="w-2.5 h-2.5 text-[#BD5338] shrink-0" />
                {user?.role || (authService.isBossUser(user) ? 'Boss / Owner (Manan Sir)' : 'Worker / Data Entry Operator')}
              </span>
            </div>

            {/* Reload Demo Data Button */}
            {onReloadDemoData && (
              <button
                onClick={onReloadDemoData}
                type="button"
                className="px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[11px] font-bold transition flex items-center gap-1 shadow-xs cursor-pointer"
                title="Reload Rich Demo Data (Timber, Plywoods, Cloud Drives, Fleet)"
              >
                <Sparkles className="w-3 h-3 text-emerald-600" />
                <span className="hidden lg:inline">Demo Data</span>
              </button>
            )}

            {/* Factory Reset Button */}
            <button
              onClick={handleResetClick}
              type="button"
              className="px-2.5 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-700 text-[11px] font-bold transition flex items-center gap-1 shadow-xs cursor-pointer"
              title="Factory Reset (Wipe All Records to Zero Before Client Delivery)"
            >
              <RotateCcw className="w-3 h-3 text-amber-600" />
              <span className="hidden lg:inline">Reset</span>
            </button>

            {/* Delete My Account (when leaving company, protected for Primary HQ) */}
            {onDeleteOwnAccount && user?.email && String(user.email).toLowerCase() !== 'info@shashwatashapurawoods.com' && (
              <button
                onClick={() => {
                  const ok = window.confirm(
                    `Delete your account (${user.email})?\n\nYour login access to Shashwat Group CRM will be permanently removed while all company data remains safe.`
                  );
                  if (ok) onDeleteOwnAccount(user.email);
                }}
                type="button"
                className="px-2 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-bold transition flex items-center gap-1 shadow-xs cursor-pointer"
                title="Delete My Account (if leaving Shashwat Group)"
              >
                <UserMinus className="w-3 h-3 text-rose-600" />
                <span className="hidden xl:inline">Delete Account</span>
              </button>
            )}

            {/* Logout Button */}
            <button
              onClick={onLogout}
              type="button"
              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-slate-100 transition cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* UNIVERSAL SEARCH & ATTENTION COMMAND MODAL                            */}
      {/* ===================================================================== */}
      {isSearchOpen && (
        <div 
          className="no-print fixed inset-0 z-50 flex items-start justify-center pt-14 sm:pt-20 px-3 sm:px-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setIsSearchOpen(false)}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
          >
            {/* Modal Search Header Input */}
            <div className="p-4 sm:p-5 border-b border-[#E5D2CB] bg-[#FAF6F3] flex items-center gap-3">
              <Search className="w-5 h-5 text-[#BD5338] shrink-0" />

              <input
                ref={modalInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search wood products, plywood sheets, vehicle #, or 4x cloud drive files..."
                className="w-full bg-transparent text-sm sm:text-base text-slate-900 placeholder:text-slate-400 focus:outline-none font-medium"
              />

              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition cursor-pointer"
                  title="Clear input"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                className="px-2.5 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-xs font-semibold text-slate-700 transition cursor-pointer flex items-center gap-1"
                title="Close (Esc)"
              >
                <span>Esc</span>
              </button>
            </div>

            {/* Filter Pills Navigation */}
            <div className="px-4 py-2 border-b border-[#E5D2CB] bg-white flex items-center gap-2 overflow-x-auto text-xs font-semibold text-slate-600">
              <button
                type="button"
                onClick={() => setSearchFilter('all')}
                className={`px-3 py-1 rounded-full transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
                  searchFilter === 'all' 
                    ? 'bg-[#BD5338] text-white font-bold shadow-xs' 
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>All Scope</span>
              </button>

              <button
                type="button"
                onClick={() => setSearchFilter('attention')}
                className={`px-3 py-1 rounded-full transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
                  searchFilter === 'attention' 
                    ? 'bg-amber-600 text-white font-bold shadow-xs' 
                    : 'bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Attention ({attentionItems.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setSearchFilter('inventory')}
                className={`px-3 py-1 rounded-full transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
                  searchFilter === 'inventory' 
                    ? 'bg-[#BD5338] text-white font-bold shadow-xs' 
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Package className="w-3.5 h-3.5" />
                <span>Products &amp; Stock ({searchResults.inventory.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setSearchFilter('vehicles')}
                className={`px-3 py-1 rounded-full transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
                  searchFilter === 'vehicles' 
                    ? 'bg-[#BD5338] text-white font-bold shadow-xs' 
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Fleet Vehicles ({searchResults.vehicles.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setSearchFilter('data')}
                className={`px-3 py-1 rounded-full transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
                  searchFilter === 'data' 
                    ? 'bg-[#BD5338] text-white font-bold shadow-xs' 
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <HardDrive className="w-3.5 h-3.5" />
                <span>Cloud Data ({searchResults.driveFiles.length})</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
              {/* SECTION: ATTENTION REQUIRED */}
              {(searchFilter === 'all' || searchFilter === 'attention') && attentionItems.length > 0 && !searchQuery && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1.5 mb-2.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <span>Immediate Attention Required ({attentionItems.length})</span>
                  </h3>

                  <div className="space-y-2">
                    {attentionItems.map((item, idx) => (
                      <div
                        key={idx}
                        onClick={item.onClick}
                        className="p-3 rounded-xl border border-slate-200 hover:border-blue-400 bg-slate-50/70 hover:bg-blue-50/30 transition cursor-pointer flex justify-between items-center gap-2"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${item.badgeColor}`}>
                              {item.badge}
                            </span>
                            <span className="text-xs font-bold text-slate-900">{item.title}</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">{item.subtitle}</p>
                        </div>
                        <button
                          type="button"
                          className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-bold shadow-xs cursor-pointer shrink-0 flex items-center gap-1"
                        >
                          <span>{item.actionLabel}</span>
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SECTION: PRODUCTS & STOCK */}
              {(searchFilter === 'all' || searchFilter === 'inventory') && searchResults.inventory.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5 mb-2.5">
                    <Package className="w-4 h-4 text-blue-600" />
                    <span>Products &amp; Warehouse Stock ({searchResults.inventory.length})</span>
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {searchResults.inventory.slice(0, 8).map((item) => (
                      <div
                        key={item.id || item.name}
                        onClick={() => {
                          setIsSearchOpen(false);
                          if (setActiveTab) setActiveTab('inventory');
                        }}
                        className="p-3 rounded-xl border border-slate-200 hover:border-blue-400 bg-white hover:bg-slate-50 transition cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                            {item.category || (isAshapura ? 'Plywood' : 'Timber')}
                          </span>
                          <span className="font-mono text-xs font-bold text-slate-900">
                            ₹{Number(item.selling_price ?? item.unit_price ?? item.rate ?? 0).toLocaleString('en-IN')}/{item.unit || 'pc'}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-slate-900 truncate">{item.name || item.product_name}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Available: <span className="font-bold text-slate-800">{item.current_stock ?? item.quantity ?? item.stock ?? 0} {item.unit || 'units'}</span>
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SECTION: FLEET VEHICLES */}
              {(searchFilter === 'all' || searchFilter === 'vehicles') && searchResults.vehicles.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5 mb-2.5">
                    <Truck className="w-4 h-4 text-emerald-600" />
                    <span>Fleet Vehicles ({searchResults.vehicles.length})</span>
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {searchResults.vehicles.slice(0, 6).map((v) => (
                      <div
                        key={v.id || v.vehicle_number}
                        onClick={() => {
                          setIsSearchOpen(false);
                          if (setActiveTab) setActiveTab('vehicles');
                        }}
                        className="p-3 rounded-xl border border-slate-200 hover:border-blue-400 bg-white hover:bg-slate-50 transition cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-mono font-bold text-slate-900">{v.vehicle_number || v.plate}</span>
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                            (v.status || '').toLowerCase() === 'on_delivery' || (v.status || '').toLowerCase().includes('route')
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}>
                            {v.status === 'on_delivery' ? 'On Delivery' : (v.status || 'Available')}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-slate-800 truncate">{v.vehicle_type || v.type || v.model || 'Commercial Truck'}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Driver: {v.driver_name || 'Driver'} • Mo: {v.driver_phone || '+91 98250 11234'}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SECTION: CLOUD 5X DRIVES FILES */}
              {(searchFilter === 'all' || searchFilter === 'data') && searchResults.driveFiles.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5 mb-2.5">
                    <HardDrive className="w-4 h-4 text-purple-600" />
                    <span>Cloud Documents ({searchResults.driveFiles.length})</span>
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {searchResults.driveFiles.slice(0, 6).map((f) => (
                      <div
                        key={f.id || f.file_name}
                        onClick={() => {
                          setIsSearchOpen(false);
                          if (setActiveTab) setActiveTab('data');
                        }}
                        className="p-3 rounded-xl border border-slate-200 hover:border-blue-400 bg-white hover:bg-slate-50 transition cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                            {(f.drive_id || 'drive_a').toUpperCase()}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">{f.file_size_kb || 5} KB</span>
                        </div>
                        <p className="text-xs font-bold text-slate-900 truncate">{f.file_name}</p>
                        <p className="text-[10px] text-slate-500 mt-0.5">{f.folder_category || 'Operations'}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* EMPTY STATE */}
              {searchQuery && searchResults.totalCount === 0 && (
                <div className="text-center py-10 text-slate-400">
                  <Search className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                  <p className="text-xs font-bold text-slate-600">No records found for "{searchQuery}"</p>
                  <p className="text-[11px] text-slate-400 mt-1">Try searching by material name, vehicle plate, or document title.</p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-300 font-mono text-slate-700">Esc</kbd> to close
              </span>
              <span className="font-semibold text-slate-700">{firm?.name || 'Shashwat Group'}</span>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

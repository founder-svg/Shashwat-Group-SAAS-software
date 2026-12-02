import React from 'react';
import { 
  LayoutDashboard, 
  Package, 
  Truck, 
  Boxes, 
  Database, 
  History,
  Building2,
  ExternalLink,
  Sparkles,
  Clock,
  Menu,
  X
} from 'lucide-react';
import { SHASHWAT_WOODS_LOGO, SHASHWAT_ASHAPURA_WOODS_LOGO } from '../constants/firmLogos';
import wixfoxLogo from '../assets/wixfox-logo.png';

export default function Sidebar({ activeTab, setActiveTab, firm, mobileOpen = false, onCloseMobile }) {
  // Modules per client specification: Invoice & Billing replaced with Pending Orders.
  const modules = [
    { id: 'dashboard', number: '1', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'pending_orders', number: '2', label: 'Pending Orders', icon: Clock },
    { id: 'products', number: '3', label: 'Product Management', icon: Package },
    { id: 'vehicles', number: '4', label: 'Vehicle Management', icon: Truck },
    { id: 'inventory', number: '5', label: 'Inventory Management', icon: Boxes },
    { id: 'data', number: '6', label: 'DATA', icon: Database },
    { id: 'history', number: '7', label: 'History', icon: History },
  ];

  const handleNavClick = (id) => {
    setActiveTab(id);
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside className={`no-print fixed inset-y-0 left-0 z-50 w-64 bg-[#23120B] text-slate-300 flex flex-col justify-between shrink-0 shadow-2xl h-full overflow-y-auto border-r border-[#3E2115] transform transition-transform duration-200 lg:static lg:translate-x-0 ${
        mobileOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
      <div>
        {/* Top Left: Active Division / Firm Branding */}
        <div className="p-4 border-b border-[#3E2115] bg-[#1A0C07]/80">
          <div className="flex items-center space-x-3">
            {/* Circular Glowing Logo Frame */}
            <div className="relative group shrink-0">
              <div className="absolute -inset-1 bg-gradient-to-r from-[#BD5338] to-[#E87A50] rounded-full blur-xs opacity-70 group-hover:opacity-100 transition duration-300"></div>
              <div className="logo-glow-round relative w-11 h-11 rounded-full bg-white border-2 border-[#BD5338] p-1 flex items-center justify-center shrink-0 overflow-hidden shadow-md shadow-[#BD5338]/40 ring-2 ring-[#BD5338]/30">
                <img
                  src={firm?.logo || (firm?.id === 'shashwat_ashapura_woods' ? SHASHWAT_ASHAPURA_WOODS_LOGO : SHASHWAT_WOODS_LOGO)}
                  alt={firm?.name || 'Firm Logo'}
                  onError={(e) => {
                    e.currentTarget.src = firm?.id === 'shashwat_ashapura_woods' ? SHASHWAT_ASHAPURA_WOODS_LOGO : SHASHWAT_WOODS_LOGO;
                  }}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            </div>
            <div className="overflow-hidden">
              <span className="block text-[10px] font-mono font-bold text-[#F7D6CB] tracking-wider uppercase truncate">
                {firm?.shortName || 'SHASHWAT'} DIVISION
              </span>
              <h2 className="text-xs font-black text-white tracking-tight truncate uppercase">
                {firm?.name || 'SHASHWAT GROUP'}
              </h2>
              <p className="text-[10px] text-amber-200/80 truncate font-serif italic">
                {firm?.motto || '|| नीति शतकम् ||'}
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Section Header */}
        <div className="px-4 pt-4 pb-2">
          <p className="text-[10px] font-black uppercase tracking-widest text-[#E5D2CB]/60">
            Operations Menu
          </p>
        </div>

        {/* Modules Navigation */}
        <nav className="px-3 space-y-1">
          {modules.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all duration-150 group cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-[#BD5338] to-[#8A341E] text-white shadow-lg shadow-[#BD5338]/30'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <div className="flex items-center space-x-3">
                  <div className={`p-1.5 rounded-lg transition ${
                    isActive ? 'bg-white/20 text-white' : 'bg-black/30 text-[#DE886D] group-hover:text-white group-hover:bg-[#BD5338]/30'
                  }`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="truncate">{item.label}</span>
                </div>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Left: Developer & Provider Branding (Wixfox Technologies) */}
      <div className="p-3 m-3 rounded-2xl bg-gradient-to-b from-[#1A0C07] to-[#2B150D] border border-[#3E2115] shadow-lg">
        <a
          href="https://www.wixfox.com"
          target="_blank"
          rel="noopener noreferrer"
          className="block group transition"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#F7D6CB] flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#F7D6CB]" /> Technology Partner
            </span>
            <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-[#F7D6CB] transition" />
          </div>

          <div className="flex items-center space-x-2.5">
            {/* Official Wixfox Logo from www.wixfox.com */}
            <div className="logo-glow-round relative w-11 h-11 rounded-full bg-white border-2 border-[#FF6B00] p-0.5 shadow-md shadow-orange-500/40 shrink-0 ring-2 ring-[#1A6FD4]/35 flex items-center justify-center overflow-hidden">
              <img
                src={wixfoxLogo}
                alt="Wixfox Technologies"
                className="w-full h-full object-contain rounded-full"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                  const fallback = e.currentTarget.parentElement?.querySelector('.wixfox-fallback');
                  if (fallback) fallback.classList.remove('hidden');
                }}
              />
              <div className="wixfox-fallback hidden w-full h-full rounded-full bg-[#0F172A] flex items-center justify-center font-black text-white text-xs">
                WF
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-white group-hover:text-[#F7D6CB] transition">
                Wixfox Technologies
              </p>
              <p className="text-[10px] text-slate-400">
                www.wixfox.com
              </p>
            </div>
          </div>
        </a>
      </div>
    </aside>
    </>
  );
}

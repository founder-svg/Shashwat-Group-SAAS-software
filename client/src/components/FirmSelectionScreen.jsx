import React from 'react';
import {
  Building2,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Sparkles,
  ExternalLink,
  KeyRound,
  UserPlus,
  LogIn,
  CheckCircle2
} from 'lucide-react';
import { FIRMS } from '../constants/firms';
import { SHASHWAT_WOODS_LOGO, SHASHWAT_ASHAPURA_WOODS_LOGO, SHASHWAT_GROUP_LOGO } from '../constants/firmLogos';
import wixfoxLogo from '../assets/wixfox-logo.png';

export default function FirmSelectionScreen({
  user = null,
  lastFirm = null,
  onSelectFirm,
  onBackToAuth,
  onBackToDashboard
}) {
  const firmList = Object.values(FIRMS);

  return (
    <div className="relative min-h-screen text-slate-900 bg-[#FAF6F3] flex flex-col justify-between p-4 sm:p-8 isolate overflow-hidden selection:bg-[#BD5338] selection:text-white">
      {/* Dynamic trade background wallpaper with subtle warm terracotta overlay */}
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-30 bg-cover bg-center transition-all duration-1000 transform scale-105"
        style={{
          backgroundImage: `url(https://images.unsplash.com/photo-1546484396-fb3fc6f95f98?auto=format&fit=crop&w=2400&q=85)`,
          filter: 'brightness(0.35) saturate(1.1)',
        }}
      />
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-20 bg-gradient-to-br from-[#2E0F07]/90 via-[#4A1B0E]/85 to-[#1A0905]/95 backdrop-blur-[3px] pointer-events-none"
      />

      {/* Top Navigation Bar with Back to Login/Signup */}
      <div className="max-w-6xl mx-auto w-full pt-2 flex flex-wrap items-center justify-between gap-3">
        {/* Back to Login Button */}
        <button
          type="button"
          onClick={() => onBackToAuth && onBackToAuth('login')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold transition shadow-lg cursor-pointer group backdrop-blur-md"
          title="Go back to previous Login / Sign In page"
        >
          <ArrowLeft className="w-4 h-4 text-[#F7D6CB] group-hover:-translate-x-1 transition-transform" />
          <span>← Back to Sign In / Login</span>
        </button>

        <div className="flex items-center gap-2">
          {user ? (
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-2xl bg-white/15 border border-white/20 text-white text-xs backdrop-blur-md shadow-sm">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Signed in: <strong className="text-[#F7D6CB]">{user.first_name || user.name || user.email}</strong></span>
              {onBackToDashboard && (
                <button
                  type="button"
                  onClick={onBackToDashboard}
                  className="ml-1 text-[#F7D6CB] hover:text-white font-black underline cursor-pointer"
                >
                  Dashboard →
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onBackToAuth && onBackToAuth('signup')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#BD5338] hover:bg-[#A74229] border border-[#DE886D]/40 text-white text-xs font-bold transition shadow-md cursor-pointer"
              title="Create new employee account"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>New User? Create Account</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Header */}
      <header className="max-w-6xl mx-auto w-full pt-4 sm:pt-6 text-center flex flex-col items-center">
        {/* Sacred Traditional Invocation */}
        <span className="text-sm font-bold tracking-widest text-[#F7D6CB] uppercase font-serif mb-2">
          ॥ श्री गणेशाय नमः ॥
        </span>

        {/* Official Shashwat Group Master Logo Emblem with Hindi Calligraphy */}
        <div className="mb-4 relative group">
          <div className="absolute -inset-3 bg-gradient-to-r from-[#BD5338] via-[#E87A50] to-[#BD5338] rounded-full blur-xl opacity-80 group-hover:opacity-100 transition duration-500 animate-pulse"></div>
          <div className="logo-glow-round relative w-36 h-36 sm:w-44 sm:h-44 rounded-full bg-white shadow-2xl shadow-[#BD5338]/40 border-4 border-[#BD5338] ring-6 ring-[#BD5338]/20 backdrop-blur-md flex items-center justify-center p-3.5 transform hover:scale-105 transition-all duration-300 overflow-hidden mx-auto">
            <img
              src={SHASHWAT_GROUP_LOGO}
              alt="Shashwat Group Official Seal"
              className="max-h-full max-w-full object-contain"
            />
          </div>
        </div>

        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-[#F7D6CB] text-xs font-bold uppercase tracking-wider mb-3 shadow-inner backdrop-blur-md">
          <Sparkles className="w-3.5 h-3.5 text-[#F7D6CB]" />
          <span>Shashwat Group Enterprise Gateway</span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white drop-shadow-sm">
          SHASHWAT GROUP
        </h1>
        <p className="text-slate-200 text-sm sm:text-base max-w-xl mx-auto mt-2 font-medium drop-shadow-xs">
          Commercial Management System for Billing, Inventory, Fleet Logistics &amp; Cloud Drives. Select your operational division to begin.
        </p>

        {/* Quick Back Action Bar */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => onBackToAuth && onBackToAuth('login')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs font-bold transition shadow-sm cursor-pointer backdrop-blur-md"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#F7D6CB]" />
            <span>Go Back to Sign In Page</span>
          </button>

          <button
            type="button"
            onClick={() => onBackToAuth && onBackToAuth('signup')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#BD5338]/90 hover:bg-[#BD5338] border border-[#DE886D]/50 text-white text-xs font-bold transition cursor-pointer shadow-sm"
          >
            <KeyRound className="w-3.5 h-3.5 text-[#F7D6CB]" />
            <span>Go to Create Account Page</span>
          </button>
        </div>
      </header>

      {/* Main Firm Cards */}
      <main className="max-w-5xl mx-auto w-full my-8">
        <div className="text-center mb-6">
          <p className="text-xs font-mono uppercase tracking-widest text-slate-300 font-bold">
            Step 1: Choose Your Business Division
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
          {firmList.map((firm) => (
            <div
              key={firm.id}
              onClick={() => onSelectFirm(firm)}
              className="group relative rounded-3xl bg-white/95 border-2 border-[#E5D2CB] hover:border-[#BD5338] p-6 sm:p-8 transition-all duration-300 hover:shadow-2xl hover:shadow-[#BD5338]/20 cursor-pointer flex flex-col justify-between overflow-hidden text-slate-900"
            >
              {/* Subtle Ambient Glow */}
              <div className="absolute -right-20 -top-20 w-48 h-48 bg-[#BD5338]/10 rounded-full blur-3xl group-hover:bg-[#BD5338]/20 transition-all duration-500"></div>

              <div>
                {/* Firm Logo Container - Circular Glowing Frame */}
                <div className="relative mx-auto mb-5 w-36 h-36 sm:w-44 sm:h-44">
                  <div className="absolute -inset-2 bg-gradient-to-r from-[#BD5338] via-[#E87A50] to-[#BD5338] rounded-full blur-md opacity-60 group-hover:opacity-90 transition duration-300"></div>
                  <div className="logo-glow-round relative w-full h-full rounded-full bg-white border-3 border-[#BD5338] shadow-xl shadow-[#BD5338]/25 p-3.5 flex items-center justify-center overflow-hidden group-hover:scale-105 transition-all duration-300 ring-4 ring-[#BD5338]/20">
                    <img
                      src={firm.logo || (firm.id === 'shashwat_ashapura_woods' ? SHASHWAT_ASHAPURA_WOODS_LOGO : SHASHWAT_WOODS_LOGO)}
                      alt={firm.name}
                      onError={(e) => {
                        e.currentTarget.src = firm.id === 'shashwat_ashapura_woods' ? SHASHWAT_ASHAPURA_WOODS_LOGO : SHASHWAT_WOODS_LOGO;
                      }}
                      className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                </div>

                {/* Firm Titles & Details */}
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#BD5338] text-white">
                    {firm.shortName} DIVISION
                  </span>
                  {firm.motto && (
                    <span className="text-xs text-[#8A341E] font-serif font-black italic">
                      {firm.motto}
                    </span>
                  )}
                </div>

                <h2 className="text-xl sm:text-2xl font-black text-slate-900 group-hover:text-[#BD5338] transition tracking-tight">
                  {firm.name}
                </h2>

                <p className="text-[#8A341E] text-xs sm:text-sm font-bold mt-1">
                  {firm.tagline}
                </p>

                <p className="text-slate-600 text-xs mt-2 line-clamp-2 leading-relaxed">
                  {firm.description}
                </p>
              </div>

              {/* Action Button */}
              <div className="mt-6 pt-4 border-t border-[#F0E4DE] flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 group-hover:text-slate-900 transition flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" /> Authorized Team Portal
                </span>
                <button
                  type="button"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#BD5338] to-[#8A341E] text-white font-black text-xs uppercase tracking-wider shadow-md group-hover:from-[#A74229] group-hover:to-[#6E2A19] transition cursor-pointer"
                >
                  <span>Enter Division</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </main>

      {/* Bottom Footer: WixFox Branding */}
      <footer className="max-w-6xl mx-auto w-full pt-6 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-300 gap-4">
        <div>
          &copy; 2026-27 <strong>Shashwat Group</strong> &bull; Commercial SaaS ERP Platform.
        </div>

        <a
          href="https://www.wixfox.com"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-2xl bg-white/10 border border-white/20 hover:border-[#FF6B00] transition group backdrop-blur-md"
        >
          <div className="logo-glow-round w-7 h-7 rounded-full bg-white p-0.5 flex items-center justify-center shrink-0 overflow-hidden shadow-md shadow-orange-500/30 ring-1 ring-[#FF6B00]/50">
            <img
              src={wixfoxLogo}
              alt="Wixfox Technologies"
              className="w-full h-full object-contain rounded-full"
            />
          </div>
          <span className="text-slate-200 group-hover:text-white font-medium">
            Engineered by <strong className="text-[#F7D6CB]">Wixfox Technologies</strong>
          </span>
          <ExternalLink className="w-3 h-3 text-slate-300 group-hover:text-[#F7D6CB]" />
        </a>
      </footer>
    </div>
  );
}

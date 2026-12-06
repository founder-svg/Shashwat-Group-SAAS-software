import React, { useState, useEffect } from 'react';
import {
  Lock, Mail, User, Phone, Briefcase, ArrowLeft, KeyRound,
  CheckCircle2, AlertCircle, Sparkles, ShieldCheck, Eye, EyeOff,
  ExternalLink, MessageSquare, RefreshCw, Database
} from 'lucide-react';
import { authService } from '../services/authService';
import { SHASHWAT_WOODS_LOGO, SHASHWAT_ASHAPURA_WOODS_LOGO, SHASHWAT_GROUP_LOGO } from '../constants/firmLogos';
import wixfoxLogo from '../assets/wixfox-logo.png';
import { EMPLOYEE_ROLES, OFFICIAL_APPROVER_EMAILS } from '../constants/firms';
import { isConfigured } from '../config/supabaseClient';
import { getEmailGatewayConfig, syncEmailGatewayFromCloud } from '../services/emailGatewayService';
import CloudSyncModal from './CloudSyncModal';
import EmailGatewayModal from './EmailGatewayModal';

export default function AuthScreen({ firm, onBackToFirms, onLoginSuccess, initialMode = 'login' }) {
  // Mode: 'login' | 'signup' | 'otp_signup' | 'forgot_password' | 'otp_reset'
  const [mode, setMode] = useState(initialMode || 'login');
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [showEmailGatewayModal, setShowEmailGatewayModal] = useState(false);
  const [emailGatewayCfg, setEmailGatewayCfg] = useState(() => getEmailGatewayConfig());

  useEffect(() => {
    if (initialMode) {
      setMode(initialMode);
    }
  }, [initialMode]);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  // Form states
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [role, setRole] = useState(EMPLOYEE_ROLES[0] || 'Worker / Data Entry Operator');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState(() => {
    try { return localStorage.getItem('shashwat_remembered_login_email') || ''; } catch (e) { return ''; }
  });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [approverChoice, setApproverChoice] = useState('info'); // Single official approver: info@shashwatashapurawoods.com
  const [rememberMe, setRememberMe] = useState(true);

  // Persist/clear the remembered login email (email only - never the password;
  // passwords are left to the browser/OS password manager via autocomplete).
  const persistRememberedLogin = (loginEmail) => {
    try {
      const clean = String(loginEmail || '').trim().toLowerCase();
      if (rememberMe && clean) localStorage.setItem('shashwat_remembered_login_email', clean);
      else localStorage.removeItem('shashwat_remembered_login_email');
    } catch (e) {}
  };

  // OTP states
  const [otpCode, setOtpCode] = useState('');
  const [timer, setTimer] = useState(60);
  const [dispatchDetails, setDispatchDetails] = useState(null);

  // Countdown timer for OTP
  useEffect(() => {
    let interval = null;
    if ((mode === 'otp_signup' || mode === 'otp_reset') && timer > 0) {
      interval = setInterval(() => setTimer((t) => t - 1), 1000);
    }
    return () => clearInterval(interval);
  }, [mode, timer]);

  // Sync user list and Google Apps Script OTP relay URL from cloud on auth mount
  useEffect(() => {
    authService.syncUsersFromCloud();
    syncEmailGatewayFromCloud().then((cfg) => {
      if (cfg) setEmailGatewayCfg(cfg);
    });
    const onEmailUpdated = () => setEmailGatewayCfg(getEmailGatewayConfig());
    window.addEventListener('shashwat-email-gateway-updated', onEmailUpdated);
    return () => window.removeEventListener('shashwat-email-gateway-updated', onEmailUpdated);
  }, []);

  // Handlers
  const handleSignUpInit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (!firstName.trim() || !lastName.trim()) {
      setErrorMsg('Please enter both First Name and Last Name.');
      return;
    }
    if (!phone.trim()) {
      setErrorMsg('Please enter your active phone number.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter a valid Gmail / Work Email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please re-enter your password.');
      return;
    }

    setLoading(true);
    try {
      const details = await authService.dispatchOtp({
        email,
        firstName,
        lastName,
        role,
        purpose: 'signup',
        phone,
        approverChoice,
        firmName: firm?.name || 'Shashwat Group'
      });
      setDispatchDetails(details);
      setTimer(60);
      setOtpCode('');
      setInfoMsg(`Approval OTP sent strictly to ${details.targetEmails.join(' & ')} (NOT to ${email}). Ask Manan Sir / HQ Desk for the code — Gmail may place it under All Mail or the Promotions/Updates tab, not only Primary Inbox.`);
      setMode('otp_signup');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to dispatch verification code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySignUpOtp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (otpCode.trim().length !== 6) {
      setErrorMsg('Please enter the full 6-digit approval OTP code.');
      return;
    }

    const isValid = authService.verifyOtp(email, otpCode);
    if (!isValid) {
      setErrorMsg('Invalid or expired 6-digit OTP. Please ask Manan Sir / Admin Desk for the exact code sent to their official email.');
      return;
    }

    setLoading(true);
    try {
      const approvedByEmail = dispatchDetails?.targetEmails?.join(', ') || 'info@shashwatashapurawoods.com';
      const newUser = await authService.register(
        {
          email,
          password,
          firstName,
          lastName,
          phone,
          role,
          approvedByEmail
        },
        firm
      );

      persistRememberedLogin(email);
      setInfoMsg('Account approved & created successfully! Opening Shashwat Group CRM...');
      setTimeout(() => {
        onLoginSuccess(newUser, firm);
      }, 600);
    } catch (err) {
      setErrorMsg(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }

    setLoading(true);
    try {
      const user = await authService.authenticate(email, password, firm);
      persistRememberedLogin(email);
      setInfoMsg(`Welcome back, ${user.name}! Opening command center...`);
      setTimeout(() => {
        onLoginSuccess(user, firm);
      }, 500);
    } catch (err) {
      setErrorMsg(err.message || 'Login failed. Please verify credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPasswordInit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter your registered Gmail or Work Email address.');
      return;
    }

    setLoading(true);
    try {
      const details = await authService.dispatchOtp({
        email,
        firstName: email.split('@')[0],
        purpose: 'reset',
        approverChoice,
        firmName: firm?.name || 'Shashwat Group'
      });
      setDispatchDetails(details);
      setTimer(60);
      setOtpCode('');
      setInfoMsg(`A 6-digit password reset approval OTP has been sent to ${details.targetEmails.join(' & ')}.`);
      setMode('otp_reset');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to dispatch reset code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (otpCode.trim().length !== 6) {
      setErrorMsg('Please enter the 6-digit OTP code.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    const isValid = authService.verifyOtp(email, otpCode);
    if (!isValid) {
      setErrorMsg('Invalid or expired reset code. Please check the official admin inbox.');
      return;
    }

    setLoading(true);
    try {
      const user = await authService.resetPassword(email, password);
      setInfoMsg('Password updated successfully! Logging in...');
      setTimeout(() => {
        onLoginSuccess(user, firm);
      }, 600);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update password.');
    } finally {
      setLoading(false);
    }
  };

  // Quick 1-click Demo Fill
  const fillDemoAccount = (accEmail, accPass) => {
    setEmail(accEmail);
    setPassword(accPass);
    setErrorMsg('');
    setInfoMsg(`Autofilled demo credentials for ${accEmail}`);
  };

  return (
    <div className="min-h-screen bg-[#FAF6F3] text-slate-900 flex flex-col justify-center items-center p-4 selection:bg-[#BD5338] selection:text-white">
      <div className="max-w-md w-full my-6">

        {/* Sacred Traditional Invocation */}
        <div className="text-center mb-2">
          <span className="text-sm font-bold tracking-widest text-[#BD5338] uppercase font-serif">
            ॥ श्री गणेशाय नमः ॥
          </span>
        </div>

        {/* Shashwat Group Official Master Seal with Hindi Calligraphy */}
        <div className="flex justify-center mb-3">
          <div className="relative group">
            <div className="absolute -inset-2 bg-gradient-to-r from-[#BD5338] via-[#E87A50] to-[#BD5338] rounded-full blur-md opacity-75 group-hover:opacity-100 transition duration-500 animate-pulse"></div>
            <div className="logo-glow-round relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-white shadow-xl shadow-[#BD5338]/30 border-3 border-[#BD5338] ring-4 ring-[#BD5338]/25 p-2.5 flex items-center justify-center overflow-hidden transform hover:scale-105 transition-all duration-300">
              <img
                src={SHASHWAT_GROUP_LOGO}
                alt="Shashwat Group - Timber & Plywood Manufacturing"
                className="max-h-full max-w-full object-contain"
              />
            </div>
          </div>
        </div>

        {/* Division Indicator & Back Link */}
        <div className="flex items-center justify-between mb-3 px-1">
          <button
            onClick={onBackToFirms}
            type="button"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8A341E] hover:text-[#BD5338] transition group cursor-pointer"
            title="Switch Operating Division"
          >
            <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
            <span>Switch Division</span>
          </button>

          <span className="text-[11px] font-mono font-bold text-slate-500 bg-white/80 px-2.5 py-0.5 rounded-full border border-[#E5D2CB] shadow-2xs">
            {firm?.shortName || 'SHASHWAT'}
          </span>
        </div>

        {/* Main Authentication Card */}
        <div className="rounded-3xl bg-white border-2 border-[#EADCD6] p-6 sm:p-7 shadow-xl shadow-[#BD5338]/5">
          
          {/* Active Operating Division Header */}
          <div className="flex items-center gap-3.5 pb-4 border-b border-[#F0E4DE]">
            <div className="relative group shrink-0">
              <div className="absolute -inset-1 bg-gradient-to-r from-[#BD5338] to-[#E87A50] rounded-full blur-sm opacity-70 group-hover:opacity-100 transition duration-300"></div>
              <div className="logo-glow-round relative w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-white border-2 border-[#BD5338] p-1.5 flex items-center justify-center shrink-0 overflow-hidden shadow-md shadow-[#BD5338]/25 ring-2 ring-[#BD5338]/30">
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
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#BD5338] text-white">
                  Active Plant
                </span>
                {firm?.motto && (
                  <span className="text-[11px] text-[#A74229] font-serif font-bold">
                    {firm.motto}
                  </span>
                )}
              </div>
              <h2 className="text-base font-black text-slate-900 tracking-tight mt-1 truncate">
                {firm?.name || 'Shashwat Group'}
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                {firm?.tagline || 'Specialized Timber, Plywood & Logistics'}
              </p>
            </div>
          </div>

          {/* Mode Switch Tabs (Sign In vs Create Account) */}
          {(mode === 'login' || mode === 'signup') && (
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#FAF6F3] rounded-2xl border border-[#EADCD6] mt-5">
              <button
                type="button"
                onClick={() => { setMode('login'); setErrorMsg(''); setInfoMsg(''); }}
                className={`py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#BD5338] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('signup'); setErrorMsg(''); setInfoMsg(''); }}
                className={`py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-[#BD5338] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {/* Feedback Banners */}
          {errorMsg && (
            <div className="mt-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2 shadow-2xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span className="font-medium">{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div className="mt-4 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2 shadow-2xs">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span className="font-medium">{infoMsg}</span>
            </div>
          )}

          {/* ================================================================ */}
          {/* 1. SIGN IN (LOGIN)                                               */}
          {/* ================================================================ */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Gmail / Work Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    name="username"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@gmail.com"
                    className="w-full pl-10 pr-3 py-2.5 bg-[#FAF6F3] border border-[#E5D2CB] rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#BD5338] focus:bg-white transition"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => { setMode('forgot_password'); setErrorMsg(''); setInfoMsg(''); }}
                    className="text-[11px] font-bold text-[#BD5338] hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-2.5 bg-[#FAF6F3] border border-[#E5D2CB] rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#BD5338] focus:bg-white transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                    title={showPassword ? 'Hide Password' : 'Show Password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-600">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => {
                      setRememberMe(e.target.checked);
                      if (!e.target.checked) {
                        try { localStorage.removeItem('shashwat_remembered_login_email'); } catch (err) {}
                      }
                    }}
                    className="rounded border-[#E5D2CB] text-[#BD5338] focus:ring-[#BD5338]"
                  />
                  <span>Remember my email on this device</span>
                </label>
                <span className="text-[10px] font-mono text-slate-400">v2.4 Secured</span>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#BD5338] to-[#8A341E] hover:from-[#A74229] hover:to-[#6E2A19] text-white font-black text-xs uppercase tracking-wider shadow-md shadow-[#BD5338]/20 transition cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Authenticating...' : 'Sign In to CRM'}
              </button>

              {/* 1-Click Quick Demo Accounts Bar */}
              <div className="pt-3 border-t border-[#F0E4DE]">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2 text-center">
                  Quick Access (Boss &amp; Worker Accounts)
                </p>
                <div className="flex flex-wrap gap-1.5 justify-center">
                  <button
                    type="button"
                    onClick={() => fillDemoAccount('info@shashwatashapurawoods.com', 'shashwat@123')}
                    className="px-2.5 py-1 rounded-lg bg-[#FDF7F5] border border-[#BD5338]/40 text-[10px] font-black text-[#8A341E] hover:bg-[#FBECE7] transition cursor-pointer"
                    title="Sign in as Manan Sir / Info HQ (Boss)"
                  >
                    👑 Manan Sir / Info HQ (Boss)
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemoAccount('akashu069@gmail.com', 'shashwat@123')}
                    className="px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[10px] font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                    title="Sign in as Akash (Worker)"
                  >
                    👷 Akash (Worker)
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemoAccount('woods@shashwatgroup.com', 'shashwat@123')}
                    className="px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[10px] font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                    title="Sign in as Timber Stock Lead"
                  >
                    🌲 Timber Staff
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* ================================================================ */}
          {/* 2. CREATE ACCOUNT (SIGN UP)                                      */}
          {/* ================================================================ */}
          {mode === 'signup' && (
            <form onSubmit={handleSignUpInit} className="mt-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    First Name
                  </label>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="e.g. Akash"
                      className="w-full pl-9 pr-3 py-2 bg-[#FAF6F3] border border-[#E5D2CB] rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#BD5338] focus:bg-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Last Name
                  </label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="e.g. Patel"
                    className="w-full px-3 py-2 bg-[#FAF6F3] border border-[#E5D2CB] rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#BD5338] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Employee Role &amp; Designation
                </label>
                <div className="relative">
                  <Briefcase className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-[#FAF6F3] border border-[#E5D2CB] rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#BD5338] focus:bg-white cursor-pointer"
                  >
                    {EMPLOYEE_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Active Phone Number (for WhatsApp OTP)
                </label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91-9876543210"
                    className="w-full pl-9 pr-3 py-2 bg-[#FAF6F3] border border-[#E5D2CB] rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#BD5338] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Gmail / Work Email Address
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="akashu069@gmail.com"
                    className="w-full pl-9 pr-3 py-2 bg-[#FAF6F3] border border-[#E5D2CB] rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#BD5338] focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 6 chars"
                      className="w-full pl-3 pr-8 py-2 bg-[#FAF6F3] border border-[#E5D2CB] rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#BD5338] focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat"
                      className="w-full pl-3 pr-8 py-2 bg-[#FAF6F3] border border-[#E5D2CB] rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#BD5338] focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      {showConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Single Verified Official Company Email for 6-Digit Approval OTP */}
              <div className="p-3 rounded-2xl bg-[#FDF7F5] border border-[#E5D2CB] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-[11px] font-black text-[#8A341E] uppercase tracking-wider">
                    Official Approval OTP Email:
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowEmailGatewayModal(true)}
                    className="text-[10px] font-bold text-[#BD5338] hover:underline cursor-pointer"
                  >
                    {emailGatewayCfg.hasGas
                      ? '✓ Google Apps Script Active'
                      : '⚙ Connect Google Apps Script'}
                  </button>
                </div>
                <div className="flex items-center gap-2.5 p-2.5 rounded-xl border border-[#BD5338] bg-white shadow-2xs text-xs font-bold text-slate-900">
                  <ShieldCheck className="w-4 h-4 text-[#BD5338] shrink-0" />
                  <div className="min-w-0">
                    <span className="block truncate">Shashwat Ashapura Official HQ</span>
                    <span className="text-[11px] font-mono text-[#BD5338] block truncate">info@shashwatashapurawoods.com</span>
                  </div>
                </div>
                <p className="text-[10px] text-slate-500 leading-snug">
                  Note: Your 6-digit approval OTP is sent ONLY to <strong>info@shashwatashapurawoods.com</strong> — NOT to your personal email.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3 rounded-xl bg-gradient-to-r from-[#BD5338] to-[#8A341E] hover:from-[#A74229] hover:to-[#6E2A19] text-white font-black text-xs uppercase tracking-wider shadow-md shadow-[#BD5338]/20 transition cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Sending Approval OTP...' : 'Send 6-Digit OTP to Official Email'}
              </button>
            </form>
          )}

          {/* ================================================================ */}
          {/* 3. OTP VERIFICATION (SENT ONLY TO OFFICIAL BOSS EMAILS)          */}
          {/* ================================================================ */}
          {mode === 'otp_signup' && (
            <form onSubmit={handleVerifySignUpOtp} className="mt-5 space-y-4 text-center">
              <div className="w-13 h-13 rounded-2xl bg-[#FDF7F5] text-[#BD5338] border-2 border-[#E5D2CB] flex items-center justify-center mx-auto shadow-2xs">
                <KeyRound className="w-6 h-6" />
              </div>

              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Enter 6-Digit Boss Approval OTP
                </h3>
                <p className="text-xs text-slate-600 mt-1 max-w-xs mx-auto leading-relaxed">
                  Approval OTP sent to:
                </p>
                <div className="mt-1 space-y-0.5">
                  {(dispatchDetails?.targetEmails || ['info@shashwatashapurawoods.com']).map((target) => (
                    <span key={target} className="block text-[11px] font-mono font-bold text-[#BD5338]">
                      {target}
                    </span>
                  ))}
                </div>
                <p className="text-[10px] text-slate-500 mt-1.5 leading-snug">
                  Applicant: <strong>{firstName} {lastName}</strong> ({email}). Ask Manan Sir / HQ Desk for the 6-digit code (valid 15 min). If he cannot see it in the Primary Inbox, it is usually under Gmail <strong>All Mail</strong> or the <strong>Promotions/Updates</strong> tab — opening it once and tapping <strong>“Report not spam”</strong> makes future codes land in the Inbox.
                </p>
              </div>

              {/* 6-Digit Input */}
              <div className="py-2">
                <input
                  type="text"
                  maxLength={6}
                  required
                  autoFocus
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="• • • • • •"
                  className="w-52 mx-auto text-center py-2.5 bg-[#FAF6F3] border-2 border-[#BD5338] rounded-2xl text-xl font-mono font-bold tracking-[0.3em] text-[#BD5338] focus:outline-none focus:bg-white shadow-inner"
                />
              </div>

              {/* Instant Verification Helper (Ping Manan Sir on WhatsApp without leaking OTP) */}
              <div className="p-3 bg-[#FAF6F3] rounded-2xl border border-[#E5D2CB] space-y-2">
                <div className="text-[11px] font-bold text-slate-700">
                  Need Manan Sir to check his inbox?
                </div>
                <div className="flex flex-col sm:flex-row gap-2 justify-center">
                  {dispatchDetails?.whatsappNotifyUrl && (
                    <a
                      href={dispatchDetails.whatsappNotifyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 hover:bg-emerald-100 text-xs font-bold transition shadow-2xs"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Notify Manan Sir (+91 91379 21191) on WhatsApp</span>
                      <ExternalLink className="w-3 h-3 text-emerald-500" />
                    </a>
                  )}
                </div>
                <p className="text-[10px] text-slate-400">
                  Sent via {dispatchDetails?.provider === 'google_apps_script' ? 'Google Apps Script' : 'Mail Relay'} at {dispatchDetails?.sentAt || 'just now'} to info@shashwatashapurawoods.com (check All Mail / Promotions / Updates / Spam — Gmail often files automatic mail there first).
                </p>
              </div>

              <div className="flex items-center justify-between text-xs px-2 text-slate-500">
                <span>
                  {timer > 0 ? `Resend available in ${timer}s` : 'Still waiting? (OTP valid 15 min)'}
                </span>
                <button
                  type="button"
                  disabled={timer > 0}
                  onClick={() => handleSignUpInit({ preventDefault: () => {} })}
                  className="text-[#BD5338] hover:underline disabled:opacity-40 font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Resend OTP</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white font-black text-xs uppercase tracking-wider shadow-md shadow-emerald-600/20 transition cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Verifying...' : 'Verify OTP & Create Account'}
              </button>

              <button
                type="button"
                onClick={() => setMode('signup')}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer block mx-auto"
              >
                ← Edit Registration Details
              </button>
            </form>
          )}

          {/* ================================================================ */}
          {/* 4. FORGOT PASSWORD                                               */}
          {/* ================================================================ */}
          {mode === 'forgot_password' && (
            <form onSubmit={handleForgotPasswordInit} className="mt-5 space-y-4">
              <div className="text-center">
                <h3 className="text-sm font-black text-slate-900">Reset Account Password</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Enter your account email and choose which official Boss/HQ email receives the reset approval OTP.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Registered Gmail / Work Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="akashu069@gmail.com"
                    className="w-full pl-10 pr-3 py-2.5 bg-[#FAF6F3] border border-[#E5D2CB] rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#BD5338] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Reset OTP Official Recipient:
                </label>
                <div className="px-3 py-2.5 bg-[#FAF6F3] border border-[#E5D2CB] rounded-xl text-xs font-bold text-[#BD5338] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>info@shashwatashapurawoods.com</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#BD5338] to-[#8A341E] hover:from-[#A74229] hover:to-[#6E2A19] text-white font-black text-xs uppercase tracking-wider shadow-md shadow-[#BD5338]/20 transition cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Sending Reset OTP...' : 'Send Reset OTP to Official Email'}
              </button>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  ← Back to Sign In
                </button>
              </div>
            </form>
          )}

          {/* ================================================================ */}
          {/* 5. OTP RESET PASSWORD (NO LEAKED CODE)                           */}
          {/* ================================================================ */}
          {mode === 'otp_reset' && (
            <form onSubmit={handleResetPassword} className="mt-5 space-y-3.5">
              <div className="text-center">
                <h3 className="text-sm font-black text-slate-900">Set New Password</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Enter the 6-digit reset OTP sent to <strong className="text-[#BD5338]">{(dispatchDetails?.targetEmails || ['info@shashwatashapurawoods.com']).join(' & ')}</strong>
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  6-Digit OTP Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  autoFocus
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="• • • • • •"
                  className="w-full text-center py-2.5 bg-[#FAF6F3] border-2 border-[#BD5338] rounded-xl text-lg font-mono font-bold tracking-widest text-[#BD5338] focus:outline-none focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="w-full pl-3 pr-8 py-2 bg-[#FAF6F3] border border-[#E5D2CB] rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#BD5338] focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="w-full px-3 py-2 bg-[#FAF6F3] border border-[#E5D2CB] rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#BD5338] focus:bg-white"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 text-white font-black text-xs uppercase tracking-wider shadow-md shadow-emerald-600/20 transition cursor-pointer"
              >
                Update Password &amp; Sign In
              </button>

              {dispatchDetails?.whatsappNotifyUrl && (
                <div className="text-center">
                  <a
                    href={dispatchDetails.whatsappNotifyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 hover:bg-emerald-100 text-xs font-bold transition"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Notify Manan Sir (+91 91379 21191) on WhatsApp</span>
                    <ExternalLink className="w-3 h-3 text-emerald-500" />
                  </a>
                </div>
              )}

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  ← Back to Sign In
                </button>
              </div>
            </form>
          )}

        </div>

        {/* Shared Cross-Device Cloud Sync + Free Email OTP Setup */}
        <div className="mt-4 text-center space-y-2">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setShowSyncModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E5D2CB] hover:border-[#BD5338] text-[11px] font-bold text-slate-700 shadow-2xs transition cursor-pointer"
            >
              <Database className={`w-3.5 h-3.5 ${isConfigured ? 'text-emerald-600' : 'text-amber-600'}`} />
              <span>
                {isConfigured ? 'Cloud DB Connected' : 'Connect Shared Cloud DB'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowEmailGatewayModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E5D2CB] hover:border-[#BD5338] text-[11px] font-bold text-slate-700 shadow-2xs transition cursor-pointer"
            >
              <Mail className={`w-3.5 h-3.5 ${emailGatewayCfg.hasGas ? 'text-emerald-600' : 'text-[#BD5338]'}`} />
              <span>
                {emailGatewayCfg.hasGas
                  ? 'Google Apps Script OTP Connected'
                  : 'Connect Google Apps Script OTP (Free)'}
              </span>
            </button>
          </div>

          <p className="text-[11px] text-slate-500 font-medium">
            Shashwat Group &bull; ISO Certified Timber &amp; Plywood Production &bull; 2026-27
          </p>

          <a
            href="https://www.wixfox.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#E5D2CB] hover:border-[#FF6B00] text-[11px] text-slate-600 shadow-2xs transition group"
          >
            <div className="logo-glow-round w-6 h-6 rounded-full bg-white p-0.5 flex items-center justify-center shrink-0 overflow-hidden ring-1 ring-[#FF6B00]/40">
              <img src={wixfoxLogo} alt="Wixfox Technologies" className="w-full h-full object-contain rounded-full" />
            </div>
            <span>
              Powered by <strong className="text-slate-900 group-hover:text-[#BD5338]">Wixfox Technologies</strong>
            </span>
            <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-[#BD5338]" />
          </a>
        </div>
      </div>

      <CloudSyncModal isOpen={showSyncModal} onClose={() => setShowSyncModal(false)} />
      <EmailGatewayModal
        isOpen={showEmailGatewayModal}
        onClose={() => setShowEmailGatewayModal(false)}
        onSaved={(cfg) => setEmailGatewayCfg(cfg)}
      />
    </div>
  );
}

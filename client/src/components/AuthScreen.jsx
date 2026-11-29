import React, { useState, useEffect } from 'react';
import {
  Lock, Mail, User, Phone, Briefcase, ArrowLeft, KeyRound,
  CheckCircle2, AlertCircle, Sparkles, ShieldCheck, Eye, EyeOff,
  ExternalLink, MessageSquare, RefreshCw
} from 'lucide-react';
import { authService } from '../services/authService';
import { SHASHWAT_WOODS_LOGO, SHASHWAT_ASHAPURA_WOODS_LOGO, SHASHWAT_GROUP_LOGO } from '../constants/firmLogos';
import { EMPLOYEE_ROLES } from '../constants/firms';

export default function AuthScreen({ firm, onBackToFirms, onLoginSuccess, initialMode = 'login' }) {
  // Mode: 'login' | 'signup' | 'otp_signup' | 'forgot_password' | 'otp_reset'
  const [mode, setMode] = useState(initialMode || 'login');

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
  const [role, setRole] = useState(EMPLOYEE_ROLES[0] || 'Administrator (HQ)');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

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
      setErrorMsg('Please enter your active phone number for WhatsApp verification.');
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
        purpose: 'signup',
        phone
      });
      setDispatchDetails(details);
      setTimer(60);
      setOtpCode('');
      setInfoMsg(`A 6-digit verification code has been dispatched to ${email}. Please check your Inbox and Spam folder.`);
      setMode('otp_signup');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to dispatch verification code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySignUpOtp = (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (otpCode.trim().length !== 6) {
      setErrorMsg('Please enter the full 6-digit OTP code.');
      return;
    }

    const isValid = authService.verifyOtp(email, otpCode);
    if (!isValid) {
      setErrorMsg('Invalid verification code. Please check your Gmail or use the WhatsApp dispatch.');
      return;
    }

    setLoading(true);
    try {
      const newUser = authService.register(
        {
          email,
          password,
          firstName,
          lastName,
          phone,
          role
        },
        firm
      );

      setInfoMsg('Account verified and created successfully! Welcome to Shashwat Group CRM.');
      setTimeout(() => {
        onLoginSuccess(newUser, firm);
      }, 600);
    } catch (err) {
      setErrorMsg(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }

    setLoading(true);
    try {
      const user = authService.authenticate(email, password, firm);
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
      setErrorMsg('Please enter your registered Gmail or Email address.');
      return;
    }

    setLoading(true);
    try {
      const details = await authService.dispatchOtp({
        email,
        firstName: email.split('@')[0],
        purpose: 'reset'
      });
      setDispatchDetails(details);
      setTimer(60);
      setOtpCode('');
      setInfoMsg(`A 6-digit password reset code has been sent to ${email}`);
      setMode('otp_reset');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to dispatch reset code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = (e) => {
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
      setErrorMsg('Invalid or expired reset code. Please try again.');
      return;
    }

    try {
      const user = authService.resetPassword(email, password);
      setInfoMsg('Password updated successfully! Logging in...');
      setTimeout(() => {
        onLoginSuccess(user, firm);
      }, 600);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update password.');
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
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-[#E5D2CB] text-[#BD5338] focus:ring-[#BD5338]"
                  />
                  <span>Keep me signed in</span>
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
                  Quick Demo Access (1-Click Fill)
                </p>
                <div className="flex flex-wrap gap-1.5 justify-center">
                  <button
                    type="button"
                    onClick={() => fillDemoAccount('admin@shashwatgroup.com', 'shashwat@123')}
                    className="px-2 py-1 rounded-lg bg-[#FDF7F5] border border-[#E5D2CB] text-[10px] font-bold text-[#8A341E] hover:bg-[#FBECE7] transition cursor-pointer"
                    title="Sign in as Administrator HQ"
                  >
                    👑 Admin (HQ)
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemoAccount('akashu069@gmail.com', 'shashwat@123')}
                    className="px-2 py-1 rounded-lg bg-[#FDF7F5] border border-[#E5D2CB] text-[10px] font-bold text-[#8A341E] hover:bg-[#FBECE7] transition cursor-pointer"
                    title="Sign in as Akash Patel"
                  >
                    👤 Akash Admin
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemoAccount('woods@shashwatgroup.com', 'shashwat@123')}
                    className="px-2 py-1 rounded-lg bg-[#FDF7F5] border border-[#E5D2CB] text-[10px] font-bold text-[#8A341E] hover:bg-[#FBECE7] transition cursor-pointer"
                    title="Sign in as Timber Stock Lead"
                  >
                    🌲 Timber Lead
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemoAccount('ashapura@shashwatgroup.com', 'shashwat@123')}
                    className="px-2 py-1 rounded-lg bg-[#FDF7F5] border border-[#E5D2CB] text-[10px] font-bold text-[#8A341E] hover:bg-[#FBECE7] transition cursor-pointer"
                    title="Sign in as Plywood Dispatch Lead"
                  >
                    🏭 Plywood Lead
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

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3 rounded-xl bg-gradient-to-r from-[#BD5338] to-[#8A341E] hover:from-[#A74229] hover:to-[#6E2A19] text-white font-black text-xs uppercase tracking-wider shadow-md shadow-[#BD5338]/20 transition cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Sending OTP to Gmail...' : 'Send OTP to Gmail & Create Account'}
              </button>
            </form>
          )}

          {/* ================================================================ */}
          {/* 3. OTP VERIFICATION (SIGN UP) - NO LEAKED CODE                    */}
          {/* ================================================================ */}
          {mode === 'otp_signup' && (
            <form onSubmit={handleVerifySignUpOtp} className="mt-5 space-y-4 text-center">
              <div className="w-13 h-13 rounded-2xl bg-[#FDF7F5] text-[#BD5338] border-2 border-[#E5D2CB] flex items-center justify-center mx-auto shadow-2xs">
                <KeyRound className="w-6 h-6" />
              </div>

              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Enter 6-Digit Gmail OTP
                </h3>
                <p className="text-xs text-slate-600 mt-1 max-w-xs mx-auto leading-relaxed">
                  We sent a confirmation code to <strong className="text-[#BD5338] font-mono">{email}</strong>
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Check your Inbox &amp; Spam/Junk folder (valid for 10 minutes).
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

              {/* Instant Verification Helpers (Open Gmail & WhatsApp) */}
              <div className="p-3 bg-[#FAF6F3] rounded-2xl border border-[#E5D2CB] space-y-2">
                <div className="text-[11px] font-bold text-slate-700">
                  Didn't receive email in Inbox?
                </div>
                <div className="flex flex-col sm:flex-row gap-2 justify-center">
                  <a
                    href={dispatchDetails?.gmailSearchUrl || `https://mail.google.com/mail/u/0/#search/${encodeURIComponent(email)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-700 hover:text-slate-900 hover:border-slate-400 text-xs font-bold transition shadow-2xs"
                  >
                    <Mail className="w-3.5 h-3.5 text-red-500" />
                    <span>Open in Gmail Web</span>
                    <ExternalLink className="w-3 h-3 text-slate-400" />
                  </a>

                  {dispatchDetails?.whatsappUrl && (
                    <a
                      href={dispatchDetails.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 hover:bg-emerald-100 text-xs font-bold transition shadow-2xs"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Send to WhatsApp</span>
                      <ExternalLink className="w-3 h-3 text-emerald-500" />
                    </a>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs px-2 text-slate-500">
                <span>
                  {timer > 0 ? `Resend available in ${timer}s` : 'Code expired?'}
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
                  Enter your registered Gmail to receive a password reset verification code.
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

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#BD5338] to-[#8A341E] hover:from-[#A74229] hover:to-[#6E2A19] text-white font-black text-xs uppercase tracking-wider shadow-md shadow-[#BD5338]/20 transition cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Sending Code...' : 'Send Reset OTP to Gmail'}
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
                  Enter the 6-digit code dispatched to <strong className="text-[#BD5338]">{email}</strong>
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

        {/* Footer Notice */}
        <p className="text-center text-[11px] text-slate-500 font-medium mt-4">
          Shashwat Group &bull; ISO Certified Timber &amp; Plywood Production &bull; 2026-27
        </p>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { ShieldAlert, Lock, KeyRound, Mail, X, RefreshCw, CheckCircle2, AlertTriangle } from 'lucide-react';
import { authService } from '../services/authService';
import { emailGatewayService } from '../services/emailGatewayService';

const RESET_APPROVER_EMAIL = 'info@shashwatashapurawoods.com';
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes

export default function ConfirmSoftwareResetModal({ isOpen, onClose, user, firm, onConfirmReset }) {
  const [step, setStep] = useState(1); // 1 = Password check, 2 = OTP verification
  const [password, setPassword] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [activeOtp, setActiveOtp] = useState(null);
  const [otpExpiresAt, setOtpExpiresAt] = useState(0);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  const resetModalState = () => {
    setStep(1);
    setPassword('');
    setOtpInput('');
    setActiveOtp(null);
    setOtpExpiresAt(0);
    setError('');
    setStatusMsg('');
    setBusy(false);
  };

  const handleClose = () => {
    resetModalState();
    onClose();
  };

  const dispatchResetOtp = async () => {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = Date.now() + OTP_TTL_MS;
    setActiveOtp(code);
    setOtpExpiresAt(expiresAt);

    const browserInfo = typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown Browser';
    const userName = user?.name || `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || user?.email || 'CRM User';

    const res = await emailGatewayService.sendOtpEmail({
      targetEmail: RESET_APPROVER_EMAIL,
      code,
      actionLabel: 'CRITICAL SECURITY ALERT: Software Factory Reset OTP',
      firmName: firm?.name || 'Shashwat Group CRM',
      applicantFullName: userName,
      applicantEmail: user?.email || 'unknown@shashwatgroupcrm.online',
      phone: `Device: ${browserInfo.slice(0, 75)} | Time: ${new Date().toLocaleString('en-IN')}`,
      role: user?.role || 'Authorized Staff'
    });

    if (res?.ok) {
      setStatusMsg(`Security alert & 6-digit OTP sent to ${RESET_APPROVER_EMAIL} (valid for 10 minutes).`);
    } else {
      setStatusMsg(
        `Email relay unavailable (${res?.error || 'offline/unconfigured'}). Please check your email relay settings or retry when online.`
      );
    }
  };

  const handleVerifyPassword = async (e) => {
    e.preventDefault();
    setError('');
    if (!password.trim()) {
      setError('Please enter your current login password.');
      return;
    }
    setBusy(true);
    try {
      await authService.authenticate(user?.email || '', password, firm);
      await dispatchResetOtp();
      setStep(2);
    } catch (err) {
      setError('Incorrect login password');
    } finally {
      setBusy(false);
    }
  };

  const handleResendOtp = async () => {
    setError('');
    setBusy(true);
    try {
      await dispatchResetOtp();
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtpAndReset = async (e) => {
    e.preventDefault();
    setError('');
    const cleanOtp = otpInput.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError('Please enter the 6-digit OTP.');
      return;
    }
    if (!activeOtp || Date.now() > otpExpiresAt) {
      setError('OTP has expired. Please click "Resend OTP" to request a new 6-digit code.');
      return;
    }
    if (cleanOtp !== activeOtp) {
      setError('Incorrect 6-digit OTP. Software reset blocked.');
      return;
    }

    setBusy(true);
    try {
      if (onConfirmReset) {
        await onConfirmReset();
      }
      handleClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget && !busy) handleClose(); }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-rose-200 max-w-md w-full overflow-hidden animate-in fade-in">
        <div className="px-5 py-4 bg-gradient-to-r from-rose-700 to-red-700 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 text-rose-100" />
            <div>
              <h3 className="text-sm font-black tracking-tight">Confirm Software Reset</h3>
              <p className="text-[11px] text-rose-100">
                Step {step} of 2 &bull; {step === 1 ? 'Login Password Verification' : 'Email OTP Approval'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={busy}
            className="p-1 rounded-lg hover:bg-white/15 transition cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Warning:</strong> Resetting software clears all inventory, invoices, vehicles, documents, and logs. Two-step verification is mandatory.
            </p>
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-300 text-red-800 font-bold">
              {error}
            </div>
          )}

          {step === 1 ? (
            <form onSubmit={handleVerifyPassword} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Active Account</label>
                <div className="px-3 py-2 rounded-lg bg-slate-100 border border-slate-200 font-mono text-slate-700">
                  {user?.email || 'Not signed in'}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-rose-600" />
                  <span>Enter Current Login Password *</span>
                </label>
                <input
                  type="password"
                  required
                  autoFocus
                  placeholder="Enter your login password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full text-xs px-3 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {busy ? 'Verifying...' : 'Verify Password & Send OTP'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtpAndReset} className="space-y-3.5">
              {statusMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-2">
                  <Mail className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{statusMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-rose-600" />
                  <span>Enter 6-Digit OTP sent to {RESET_APPROVER_EMAIL} *</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  autoFocus
                  placeholder="6-digit OTP"
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full text-center tracking-[0.4em] text-base font-mono font-black px-3 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={busy}
                  className="flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Resend OTP</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={busy}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold shadow-sm cursor-pointer disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{busy ? 'Resetting...' : 'Verify OTP & Reset'}</span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import {
  X, Mail, CheckCircle2, AlertCircle, Copy, Link, Sparkles, ShieldCheck, ExternalLink, Send, RefreshCw
} from 'lucide-react';
import {
  getEmailGatewayConfig,
  saveEmailGatewayConfig,
  getShareableOtpConfigLink,
  emailGatewayService,
  isValidGasUrl
} from '../services/emailGatewayService';
import { isConfigured } from '../config/supabaseClient';

const GAS_SCRIPT_SNIPPET = `var OFFICIAL_HQ_EMAIL = 'info@shashwatashapurawoods.com';

function doGet() {
  return ContentService
    .createTextOutput(JSON.stringify({
      ok: true,
      service: 'Shashwat CRM Google Apps Script Relay',
      officialRecipient: OFFICIAL_HQ_EMAIL,
      quotaRemaining: MailApp.getRemainingDailyQuota()
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var data = JSON.parse(raw);
    var action = data.action || 'otp';

    if (action === 'ping') {
      return ContentService
        .createTextOutput(JSON.stringify({
          ok: true,
          provider: 'google_apps_script',
          officialRecipient: OFFICIAL_HQ_EMAIL,
          quotaRemaining: MailApp.getRemainingDailyQuota()
        }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    var recipient = OFFICIAL_HQ_EMAIL;
    if (action === 'storage_alarm' && data.extraRecipient && String(data.extraRecipient).indexOf('@') > -1) {
      recipient = OFFICIAL_HQ_EMAIL + ',' + String(data.extraRecipient).trim();
    }

    MailApp.sendEmail({
      to: recipient,
      subject: data.subject || 'Shashwat Group CRM Verification OTP',
      body: data.textBody || '',
      htmlBody: data.htmlBody || '',
      name: 'Shashwat Group CRM Security'
    });

    return ContentService
      .createTextOutput(JSON.stringify({
        ok: true,
        provider: 'google_apps_script',
        action: action,
        deliveredTo: recipient,
        quotaRemaining: MailApp.getRemainingDailyQuota()
      }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({
        ok: false,
        provider: 'google_apps_script',
        error: err && err.message ? err.message : String(err)
      }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;

export default function EmailGatewayModal({ isOpen, onClose, onSaved }) {
  const [gasUrl, setGasUrl] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [testing, setTesting] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const cfg = getEmailGatewayConfig();
      setGasUrl(cfg.gasUrl || '');
      setStatusMsg('');
      setErrorMsg('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const current = getEmailGatewayConfig();

  const handleSaveOnly = (e) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');

    const clean = gasUrl.trim();
    if (!isValidGasUrl(clean)) {
      setErrorMsg('Please paste a valid Google Apps Script Web App URL starting with https://script.google.com/macros/s/ and ending with /exec');
      return;
    }

    const updated = saveEmailGatewayConfig({ gasUrl: clean });
    setStatusMsg(
      isConfigured
        ? 'Google Apps Script saved & synced to Supabase Cloud DB for all devices!'
        : 'Google Apps Script saved! Click "Send Live Test Email" to confirm delivery to info@shashwatashapurawoods.com.'
    );
    if (onSaved) onSaved(updated);
  };

  const handleSaveAndTest = async () => {
    setErrorMsg('');
    setStatusMsg('');
    const clean = gasUrl.trim();
    if (!isValidGasUrl(clean)) {
      setErrorMsg('Please paste a valid Google Apps Script Web App URL ending in /exec before testing.');
      return;
    }

    setTesting(true);
    try {
      const updated = saveEmailGatewayConfig({ gasUrl: clean });
      if (onSaved) onSaved(updated);

      const testRes = await emailGatewayService.sendTestEmail(clean);
      if (testRes.ok) {
        setStatusMsg(
          `Live test email delivered to info@shashwatashapurawoods.com! (Daily Gmail quota remaining: ${testRes.quotaRemaining ?? 'Available'})`
        );
      } else {
        setErrorMsg(
          testRes.error || 'Could not reach Web App URL. Make sure you deployed as Web App with "Who has access: Anyone".'
        );
      }
    } finally {
      setTesting(false);
    }
  };

  const handleCopyScript = () => {
    navigator.clipboard.writeText(GAS_SCRIPT_SNIPPET);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2000);
  };

  const handleCopyShareLink = () => {
    const link = getShareableOtpConfigLink();
    if (link) {
      navigator.clipboard.writeText(link);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl border border-slate-200 max-w-xl w-full shadow-2xl overflow-hidden my-6">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#23120B] to-[#8A341E] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center">
              <Mail className="w-5 h-5 text-[#F7D6CB]" />
            </div>
            <div>
              <h3 className="text-sm font-black tracking-tight">Google Apps Script OTP &amp; Alert Setup</h3>
              <p className="text-[11px] text-amber-100/80">
                100% Free Forever &bull; Official Inbox: <strong>info@shashwatashapurawoods.com</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/15 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSaveOnly} className="p-6 space-y-4">
          {/* Status Banner */}
          <div className={`p-3 rounded-2xl border text-xs flex items-center gap-2 ${
            current.hasGas
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}>
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              {current.hasGas
                ? 'Google Apps Script Active — OTPs & Drive Full Alarms deliver directly from your company Google account.'
                : 'Not Connected Yet — Follow the 4 quick steps below (~2 mins) to activate free unlimited-device OTP delivery.'}
            </span>
          </div>

          {/* Step-by-Step Guide */}
          <div className="p-4 rounded-2xl bg-[#FDF7F5] border border-[#E5D2CB] text-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-black text-[#8A341E] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> 1-Time Deployment in info@shashwatashapurawoods.com
              </span>
              <div className="flex items-center gap-1.5">
                <a
                  href="https://script.google.com/home/start"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-white border border-[#E5D2CB] hover:border-[#BD5338] text-[#8A341E] text-[10px] font-bold inline-flex items-center gap-1"
                >
                  <span>Open Apps Script</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="px-2.5 py-1 rounded-lg bg-[#BD5338] text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[#A74229]"
                >
                  <Copy className="w-3 h-3" />
                  <span>{copiedScript ? 'Copied Script!' : 'Copy Script Code'}</span>
                </button>
              </div>
            </div>

            <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-700 leading-relaxed">
              <li>Click <strong>Open Apps Script</strong> signed in as <strong>info@shashwatashapurawoods.com</strong> &rarr; <strong>New Project</strong>.</li>
              <li>Delete existing text, click <strong>Copy Script Code</strong> above, paste it, and press <strong>Save</strong>.</li>
              <li>Click <strong>Deploy &rarr; New Deployment &rarr; Web App</strong> (Execute as: <strong>Me</strong>, Who has access: <strong>Anyone</strong>).</li>
              <li>Authorize Gmail permissions once, copy the Web App URL (ending in <code>/exec</code>), and paste it below.</li>
            </ol>
          </div>

          {/* URL Input */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Paste Google Apps Script Web App URL *
            </label>
            <input
              type="url"
              required
              value={gasUrl}
              onChange={(e) => setGasUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/AKfycb.../exec"
              className="w-full px-3 py-2.5 text-xs border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#BD5338]/30 font-mono"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {statusMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{statusMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={handleCopyShareLink}
              disabled={!isValidGasUrl(gasUrl)}
              className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Link className="w-3.5 h-3.5" />
              <span>{copiedLink ? 'Copied Team Link!' : 'Copy Team Link'}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveAndTest}
                disabled={testing || !isValidGasUrl(gasUrl)}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                {testing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                <span>{testing ? 'Sending Test...' : 'Save & Send Live Test Email'}</span>
              </button>

              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#BD5338] hover:bg-[#A74229] text-white text-xs font-black shadow-sm cursor-pointer"
              >
                Save URL
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

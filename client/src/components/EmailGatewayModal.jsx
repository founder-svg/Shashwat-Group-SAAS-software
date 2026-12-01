import React, { useState, useEffect } from 'react';
import {
  X, Mail, CheckCircle2, AlertCircle, Copy, Link, Sparkles, ShieldCheck
} from 'lucide-react';
import {
  getEmailGatewayConfig,
  saveEmailGatewayConfig,
  getShareableOtpConfigLink
} from '../services/emailGatewayService';

const GAS_SCRIPT_SNIPPET = `var ALLOWED_RECIPIENT = 'info@shashwatashapurawoods.com';

function doGet() {
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, recipient: ALLOWED_RECIPIENT }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    var data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    MailApp.sendEmail({
      to: ALLOWED_RECIPIENT,
      subject: data.subject || 'Shashwat CRM Verification OTP',
      body: data.textBody || '',
      htmlBody: data.htmlBody || '',
      name: 'Shashwat Group CRM Security'
    });
    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, provider: 'google_apps_script' }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;

export default function EmailGatewayModal({ isOpen, onClose, onSaved }) {
  const [tab, setTab] = useState('gas'); // 'gas' | 'emailjs' | 'formsubmit'
  const [gasUrl, setGasUrl] = useState('');
  const [ejsService, setEjsService] = useState('');
  const [ejsTemplate, setEjsTemplate] = useState('');
  const [ejsKey, setEjsKey] = useState('');
  const [useFormSubmitAlias, setUseFormSubmitAlias] = useState(true);
  const [formsubmitToken, setFormsubmitToken] = useState('3b35ebb86b7411e2134cbfc9871efcdc');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const cfg = getEmailGatewayConfig();
      setGasUrl(cfg.gasUrl || '');
      setEjsService(cfg.emailjsServiceId || '');
      setEjsTemplate(cfg.emailjsTemplateId || '');
      setEjsKey(cfg.emailjsPublicKey || '');
      setUseFormSubmitAlias(cfg.useFormSubmitAlias !== undefined ? cfg.useFormSubmitAlias : true);
      setFormsubmitToken(cfg.formsubmitToken || '3b35ebb86b7411e2134cbfc9871efcdc');
      setStatusMsg('');
      setErrorMsg('');
      if (cfg.hasGas) setTab('gas');
      else if (cfg.hasEmailJs) setTab('emailjs');
      else setTab('gas');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = (e) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');

    if (tab === 'gas' && gasUrl.trim() && !/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/i.test(gasUrl.trim())) {
      setErrorMsg('Please enter a valid Google Apps Script Web App URL ending in /exec');
      return;
    }

    const updated = saveEmailGatewayConfig({
      gasUrl: tab === 'gas' ? gasUrl : '',
      emailjsServiceId: tab === 'emailjs' ? ejsService : '',
      emailjsTemplateId: tab === 'emailjs' ? ejsTemplate : '',
      emailjsPublicKey: tab === 'emailjs' ? ejsKey : '',
      useFormSubmitAlias,
      formsubmitToken
    });

    setStatusMsg(`Saved! Active OTP Delivery Provider: ${updated.activeProvider.replace(/_/g, ' ').toUpperCase()}.`);
    if (onSaved) onSaved(updated);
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

  const current = getEmailGatewayConfig();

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
              <h3 className="text-sm font-black tracking-tight">Free OTP Email Delivery Setup</h3>
              <p className="text-[11px] text-amber-100/80">
                Recipient locked to: <strong>info@shashwatashapurawoods.com</strong>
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

        <form onSubmit={handleSave} className="p-6 space-y-4">
          {/* Active status pill */}
          <div className={`p-3 rounded-2xl border text-xs flex items-center justify-between gap-2 ${
            current.hasGas || current.hasEmailJs
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                Active Relay: <strong>{current.activeProvider.replace(/_/g, ' ').toUpperCase()}</strong>
                {!current.hasGas && !current.hasEmailJs && ' (FormSubmit blocks localhost / Windows Desktop EXE unless upgraded)'}
              </span>
            </div>
          </div>

          {/* Provider Switcher */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-2xl">
            <button
              type="button"
              onClick={() => setTab('gas')}
              className={`py-2 px-2 rounded-xl text-[11px] font-extrabold transition cursor-pointer ${
                tab === 'gas' ? 'bg-white text-[#8A341E] shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ⭐ Google Script (Free)
            </button>
            <button
              type="button"
              onClick={() => setTab('emailjs')}
              className={`py-2 px-2 rounded-xl text-[11px] font-extrabold transition cursor-pointer ${
                tab === 'emailjs' ? 'bg-white text-[#8A341E] shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              EmailJS (200/mo Free)
            </button>
            <button
              type="button"
              onClick={() => setTab('formsubmit')}
              className={`py-2 px-2 rounded-xl text-[11px] font-extrabold transition cursor-pointer ${
                tab === 'formsubmit' ? 'bg-white text-[#8A341E] shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              FormSubmit Token
            </button>
          </div>

          {/* TAB 1: GOOGLE APPS SCRIPT */}
          {tab === 'gas' && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-[#FDF7F5] border border-[#E5D2CB] text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-black text-[#8A341E] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> Recommended #1: Sends directly from info@shashwatashapurawoods.com
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyScript}
                    className="px-2.5 py-1 rounded-lg bg-[#BD5338] text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[#A74229]"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedScript ? 'Copied Code!' : 'Copy Script'}</span>
                  </button>
                </div>
                <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-700 leading-relaxed">
                  <li>Open <strong>script.google.com</strong> logged in as <strong>info@shashwatashapurawoods.com</strong> → New Project.</li>
                  <li>Click <strong>Copy Script</strong> above, paste it, and save.</li>
                  <li>Click <strong>Deploy → New Deployment → Web App</strong> (Execute as: <strong>Me</strong>, Access: <strong>Anyone</strong>).</li>
                  <li>Paste the generated <code>https://script.google.com/macros/s/.../exec</code> URL below:</li>
                </ol>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Google Apps Script Web App URL</label>
                <input
                  type="url"
                  value={gasUrl}
                  onChange={(e) => setGasUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                  className="w-full px-3 py-2.5 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#BD5338]/30 font-mono"
                />
              </div>
            </div>
          )}

          {/* TAB 2: EMAILJS */}
          {tab === 'emailjs' && (
            <div className="space-y-3">
              <p className="text-[11px] text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200">
                Free 200 emails/month at <strong>emailjs.com</strong>. Create an Email Service connected to Gmail/Workspace and a template using <code>{'{{otp_code}}'}</code>, <code>{'{{applicant_name}}'}</code>, <code>{'{{applicant_email}}'}</code>, <code>{'{{to_email}}'}</code>.
              </p>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Service ID</label>
                <input
                  type="text"
                  value={ejsService}
                  onChange={(e) => setEjsService(e.target.value)}
                  placeholder="service_xxxxxxx"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Template ID</label>
                <input
                  type="text"
                  value={ejsTemplate}
                  onChange={(e) => setEjsTemplate(e.target.value)}
                  placeholder="template_xxxxxxx"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Public Key</label>
                <input
                  type="text"
                  value={ejsKey}
                  onChange={(e) => setEjsKey(e.target.value)}
                  placeholder="user_xxxxxxxxx or public key"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white font-mono"
                />
              </div>
            </div>
          )}

          {/* TAB 3: FORMSUBMIT TOKEN */}
          {tab === 'formsubmit' && (
            <div className="space-y-3">
              <p className="text-[11px] text-slate-600 bg-amber-50 p-3 rounded-xl border border-amber-200">
                Works ONLY on <strong>https://founder-svg.github.io/</strong> after clicking <strong>ACTIVATE FORM</strong> inside the FormSubmit email sent to <code>info@shashwatashapurawoods.com</code>. Not recommended for Desktop `.exe` or localhost.
              </p>
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useFormSubmitAlias}
                  onChange={(e) => setUseFormSubmitAlias(e.target.checked)}
                />
                <span>Use Activated FormSubmit Hash Token (Recommended over naked email)</span>
              </label>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">FormSubmit Random String Token</label>
                <input
                  type="text"
                  value={formsubmitToken}
                  onChange={(e) => setFormsubmitToken(e.target.value)}
                  placeholder="3b35ebb86b7411e2134cbfc9871efcdc"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 font-mono"
                />
              </div>
            </div>
          )}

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
              className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Link className="w-3.5 h-3.5" />
              <span>{copiedLink ? 'Copied Team Setup Link!' : 'Copy Setup Link'}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#BD5338] hover:bg-[#A74229] text-white text-xs font-black shadow-sm cursor-pointer"
              >
                Save Email Relay
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

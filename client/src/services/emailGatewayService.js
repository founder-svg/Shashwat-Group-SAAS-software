// ==============================================================================
// SHASHWAT GROUP SAAS CRM - GOOGLE APPS SCRIPT OTP & ALERT MAIL SERVICE
// Official Default Inbox: info@shashwatashapurawoods.com
// Syncs configuration across Supabase Cloud DB + URL params + localStorage
// ==============================================================================
import { supabase, isConfigured } from '../config/supabaseClient';

const EMAIL_GATEWAY_CONFIG_KEY = 'shashwat_email_gateway_config';
const CLOUD_CONFIG_RECORD_ID = 'system_email_gas_config';
const DEFAULT_OFFICIAL_APPROVER = 'info@shashwatashapurawoods.com';
// SECURITY: no hardcoded Apps Script URLs / FormSubmit tokens in source.
// Configure VITE_GAS_OTP_URL (GitHub Secret / client/.env) and optionally
// VITE_GOOGLE_DRIVE_GAS_URL + VITE_FORMSUBMIT_ALIAS at build time.
// NOTE: a browser-called endpoint URL is a public identifier by design -
// the URL is protected server-side inside the Apps Script (recipient locked
// to the official HQ inbox, files only under 'Shashwat-CRM').

function loadStoredConfig() {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(EMAIL_GATEWAY_CONFIG_KEY);
      if (raw) return JSON.parse(raw);
    }
  } catch (e) {}
  return {};
}

function readUrlBootParams() {
  if (typeof window === 'undefined') return {};
  try {
    const params = new URLSearchParams(window.location.search);
    const gasUrl = params.get('gas_url') || params.get('otp_url');
    const ejsService = params.get('ejs_service');
    const ejsTemplate = params.get('ejs_template');
    const ejsKey = params.get('ejs_key');
    const fsToken = params.get('fs_token');

    const incoming = {};
    if (gasUrl) incoming.gasUrl = gasUrl.trim();
    if (ejsService) incoming.emailjsServiceId = ejsService.trim();
    if (ejsTemplate) incoming.emailjsTemplateId = ejsTemplate.trim();
    if (ejsKey) incoming.emailjsPublicKey = ejsKey.trim();
    if (fsToken) incoming.formsubmitToken = fsToken.trim();

    if (Object.keys(incoming).length > 0) {
      const existing = loadStoredConfig();
      const merged = { ...existing, ...incoming };
      localStorage.setItem(EMAIL_GATEWAY_CONFIG_KEY, JSON.stringify(merged));
      return merged;
    }
  } catch (e) {}
  return {};
}

readUrlBootParams();

export function isValidGasUrl(url) {
  return /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec(\?.*)?$/i.test((url || '').trim());
}

export function getEmailGatewayConfig() {
  const stored = loadStoredConfig();
  const envGas = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GAS_OTP_URL) || '';
  const envEjsService = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_EMAILJS_SERVICE_ID) || '';
  const envEjsTemplate = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_EMAILJS_TEMPLATE_ID) || '';
  const envEjsKey = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_EMAILJS_PUBLIC_KEY) || '';
  const envFsToken = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_FORMSUBMIT_ALIAS) || '';

  const storedGas = (stored.gasUrl || '').trim();
  const gasUrl = (storedGas || envGas).trim();
  const emailjsServiceId = (stored.emailjsServiceId || envEjsService || '').trim();
  const emailjsTemplateId = (stored.emailjsTemplateId || envEjsTemplate || '').trim();
  const emailjsPublicKey = (stored.emailjsPublicKey || envEjsKey || '').trim();
  const formsubmitToken = (stored.formsubmitToken || envFsToken || '').trim();
  const useFormSubmitAlias = stored.useFormSubmitAlias !== undefined ? Boolean(stored.useFormSubmitAlias) : false;
  const preferredProvider = stored.preferredProvider || '';

  const hasGas = isValidGasUrl(gasUrl);
  const hasEmailJs = Boolean(emailjsServiceId && emailjsTemplateId && emailjsPublicKey);

  let activeProvider = 'unconfigured';
  if (hasEmailJs && preferredProvider === 'emailjs') activeProvider = 'emailjs';
  else if (hasGas) activeProvider = 'google_apps_script';
  else if (hasEmailJs) activeProvider = 'emailjs';
  else if (formsubmitToken || useFormSubmitAlias) activeProvider = 'formsubmit';

  return {
    gasUrl,
    emailjsServiceId,
    emailjsTemplateId,
    emailjsPublicKey,
    formsubmitToken,
    useFormSubmitAlias,
    preferredProvider,
    hasGas,
    hasEmailJs,
    activeProvider
  };
}

async function pushEmailConfigToCloud(cfg) {
  if (!isConfigured || !supabase || !cfg.gasUrl) return;
  try {
    await supabase.from('pending_orders_sync').upsert([{
      id: CLOUD_CONFIG_RECORD_ID,
      record_type: 'system_config',
      firm_id: 'shashwat_group',
      payload: {
        gasUrl: cfg.gasUrl,
        updatedAt: new Date().toISOString()
      },
      updated_at: new Date().toISOString()
    }], { onConflict: 'id' });
  } catch (e) {}
}

export async function syncEmailGatewayFromCloud() {
  const local = getEmailGatewayConfig();
  if (!isConfigured || !supabase) return local;
  try {
    const { data, error } = await supabase
      .from('pending_orders_sync')
      .select('payload')
      .eq('id', CLOUD_CONFIG_RECORD_ID)
      .single();

    if (!error && data?.payload?.gasUrl && isValidGasUrl(data.payload.gasUrl)) {
      const current = loadStoredConfig();
      if (current.gasUrl !== data.payload.gasUrl) {
        localStorage.setItem(
          EMAIL_GATEWAY_CONFIG_KEY,
          JSON.stringify({ ...current, gasUrl: data.payload.gasUrl })
        );
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('shashwat-email-gateway-updated'));
        }
      }
    }
  } catch (e) {}
  return getEmailGatewayConfig();
}

export function saveEmailGatewayConfig(config) {
  const current = loadStoredConfig();
  const next = {
    ...current,
    gasUrl: (config.gasUrl || '').trim(),
    emailjsServiceId: (config.emailjsServiceId || '').trim(),
    emailjsTemplateId: (config.emailjsTemplateId || '').trim(),
    emailjsPublicKey: (config.emailjsPublicKey || '').trim(),
    formsubmitToken: (config.formsubmitToken || '').trim(),
    useFormSubmitAlias: Boolean(config.useFormSubmitAlias),
    preferredProvider: config.preferredProvider !== undefined ? config.preferredProvider : (current.preferredProvider || '')
  };
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(EMAIL_GATEWAY_CONFIG_KEY, JSON.stringify(next));
  }
  pushEmailConfigToCloud(next);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('shashwat-email-gateway-updated'));
  }
  return getEmailGatewayConfig();
}

export function getShareableOtpConfigLink() {
  if (typeof window === 'undefined') return '';
  const cfg = getEmailGatewayConfig();
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  const params = new URLSearchParams();
  if (cfg.gasUrl) params.set('gas_url', cfg.gasUrl);
  if (cfg.emailjsServiceId && cfg.emailjsTemplateId && cfg.emailjsPublicKey) {
    params.set('ejs_service', cfg.emailjsServiceId);
    params.set('ejs_template', cfg.emailjsTemplateId);
    params.set('ejs_key', cfg.emailjsPublicKey);
  }
  if (cfg.formsubmitToken) params.set('fs_token', cfg.formsubmitToken);
  const qs = params.toString();
  return qs ? `${baseUrl}?${qs}` : baseUrl;
}

function buildOtpHtmlBody({ actionLabel, code, applicantFullName, applicantEmail, phone, role, firmName }) {
  return `
    <div style="font-family:Segoe UI,Arial,sans-serif;max-width:520px;margin:0 auto;border:2px solid #BD5338;border-radius:16px;overflow:hidden;background:#FAF6F3;">
      <div style="background:linear-gradient(135deg,#23120B,#8A341E);color:#fff;padding:18px 22px;text-align:center;">
        <div style="font-size:12px;letter-spacing:2px;color:#F7D6CB;font-weight:700;">॥ श्री गणेशाय नमः ॥</div>
        <h2 style="margin:6px 0 0;font-size:18px;letter-spacing:0.5px;">Shashwat Group SaaS CRM</h2>
        <div style="font-size:12px;color:#FDE68A;margin-top:4px;">${actionLabel}</div>
      </div>
      <div style="padding:22px;background:#ffffff;">
        <p style="font-size:13px;color:#334155;margin-top:0;">Namaste Admin Desk,</p>
        <p style="font-size:13px;color:#334155;">A team member has requested <strong>${actionLabel}</strong> for <strong>${firmName}</strong>:</p>
        <div style="background:#FDF7F5;border:1px solid #E5D2CB;border-radius:12px;padding:12px 14px;font-size:12px;color:#1E293B;line-height:1.7;">
          <div><strong>Name:</strong> ${applicantFullName}</div>
          <div><strong>Email:</strong> ${applicantEmail}</div>
          <div><strong>Phone:</strong> ${phone || 'Not provided'}</div>
          <div><strong>Role:</strong> ${role}</div>
        </div>
        <div style="margin:20px 0;text-align:center;background:#FAF6F3;border:2px dashed #BD5338;border-radius:14px;padding:16px;">
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:1.5px;color:#8A341E;font-weight:700;">6-Digit Approval OTP</div>
          <div style="font-size:32px;font-weight:900;letter-spacing:8px;color:#BD5338;margin-top:6px;font-family:monospace;">${code}</div>
          <div style="font-size:11px;color:#64748B;margin-top:6px;">Valid for 10 minutes. Share ONLY with verified staff.</div>
        </div>
      </div>
    </div>
  `;
}

async function postToGas(gasUrl, payload) {
  // POST with text/plain avoids CORS OPTIONS preflight against script.google.com/macros/s/.../exec
  const response = await fetch(gasUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });

  const text = await response.text();
  let parsed = null;
  try { parsed = JSON.parse(text); } catch (e) {}

  if (!response.ok || (parsed && parsed.ok === false)) {
    return {
      ok: false,
      provider: 'google_apps_script',
      error: parsed?.error || `Google Apps Script HTTP ${response.status}. Confirm Web App access is set to "Anyone".`
    };
  }
  return {
    ...(parsed || {}),
    ok: true,
    provider: parsed?.provider || 'google_apps_script',
    email: parsed?.deliveredTo || DEFAULT_OFFICIAL_APPROVER,
    quotaRemaining: parsed?.quotaRemaining,
    webViewLink: parsed?.webViewLink || null,
    fileId: parsed?.fileId || null
  };
}

async function sendViaEmailJs(cfg, emailPayload) {
  const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_id: cfg.emailjsServiceId,
      template_id: cfg.emailjsTemplateId,
      user_id: cfg.emailjsPublicKey,
      template_params: {
        to_email: emailPayload.targetEmail,
        subject: emailPayload.subject,
        otp_code: emailPayload.code,
        applicant_name: emailPayload.applicantFullName,
        applicant_email: emailPayload.applicantEmail,
        applicant_phone: emailPayload.phone || 'Not provided',
        requested_role: emailPayload.role,
        firm_name: emailPayload.firmName,
        action_type: emailPayload.actionLabel,
        message: emailPayload.textBody
      }
    })
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    return {
      ok: false,
      provider: 'emailjs',
      error: errText || `EmailJS HTTP ${response.status}`
    };
  }
  return { ok: true, provider: 'emailjs', email: emailPayload.targetEmail };
}

async function sendViaFormSubmit(cfg, emailPayload) {
  const endpointTarget =
    (cfg.useFormSubmitAlias && cfg.formsubmitToken) ||
    emailPayload.targetEmail;

  const response = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(endpointTarget)}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify({
      _subject: emailPayload.subject,
      _template: 'box',
      _captcha: 'false',
      Request_Type: emailPayload.actionLabel,
      Division: emailPayload.firmName,
      Applicant_Name: emailPayload.applicantFullName,
      Applicant_Email: emailPayload.applicantEmail,
      Applicant_Phone: emailPayload.phone || 'Not provided',
      Requested_Role: emailPayload.role,
      Approval_OTP_Code: emailPayload.code,
      Security_Notice: 'Valid for 10 minutes. Share this 6-digit code ONLY with the verified staff member above.',
      message: emailPayload.textBody
    })
  });

  const rawText = await response.text().catch(() => '');
  let parsed = null;
  try { parsed = JSON.parse(rawText); } catch (e) {}

  const reportedFalse = parsed && 'success' in parsed && String(parsed.success).toLowerCase() !== 'true';
  if (!response.ok || reportedFalse) {
    const rawMsg = parsed?.message || rawText || `HTTP ${response.status}`;
    return {
      ok: false,
      provider: 'formsubmit',
      needsActivation: /activat|local|web server/i.test(rawMsg),
      error: rawMsg
    };
  }
  return { ok: true, provider: 'formsubmit', email: emailPayload.targetEmail };
}

export const emailGatewayService = {
  getConfig: getEmailGatewayConfig,
  saveConfig: saveEmailGatewayConfig,
  syncFromCloud: syncEmailGatewayFromCloud,
  getShareableOtpConfigLink,
  isValidGasUrl,

  async sendTestEmail(gasUrl) {
    const cleanUrl = (gasUrl || getEmailGatewayConfig().gasUrl || '').trim();
    if (!isValidGasUrl(cleanUrl)) {
      return {
        ok: false,
        provider: 'google_apps_script',
        error: 'Enter a valid Google Apps Script Web App URL ending in /exec'
      };
    }
    try {
      return await postToGas(cleanUrl, {
        action: 'test',
        subject: '॥ श्री गणेशाय नमः ॥ Shashwat Group CRM - Google Apps Script Connected Successfully',
        textBody:
          `Jay Ganesh!\n\nYour Google Apps Script OTP & Cloud Alert relay is connected and working.\n` +
          `Time: ${new Date().toLocaleString('en-IN')}\n` +
          `Official Approver Inbox: ${DEFAULT_OFFICIAL_APPROVER}`,
        htmlBody: buildOtpHtmlBody({
          actionLabel: 'Live Connection Test Passed',
          code: 'OK-200',
          applicantFullName: 'Shashwat CRM System Check',
          applicantEmail: DEFAULT_OFFICIAL_APPROVER,
          phone: 'Verified Web App Relay',
          role: 'Google Apps Script (100% Free)',
          firmName: 'Shashwat Group SaaS CRM'
        })
      });
    } catch (e) {
      return {
        ok: false,
        provider: 'google_apps_script',
        error: e?.message || 'Network error testing Google Apps Script relay'
      };
    }
  },

  async sendStorageAlarmEmail({ userEmail, userName, firmName, subject, textBody }) {
    const cfg = getEmailGatewayConfig();
    if (!cfg.hasGas) return { ok: false, skipped: true };
    try {
      return await postToGas(cfg.gasUrl, {
        action: 'storage_alarm',
        extraRecipient: userEmail,
        subject,
        textBody,
        htmlBody: `<pre style="font-family:Consolas,monospace;font-size:13px;background:#FFF7ED;border:2px solid #DC2626;padding:16px;border-radius:12px;">${textBody}</pre>`
      });
    } catch (e) {
      return { ok: false, error: e?.message || 'Failed sending alarm via Google Apps Script' };
    }
  },

  // Real Google Drive upload via the same Apps Script relay (action: drive_upload).
  // Uses VITE_GOOGLE_DRIVE_GAS_URL if set, otherwise the OTP relay URL.
  async uploadFileToGoogleDrive({ fileName, mimeType = 'application/pdf', base64, folderCategory = 'Operations' }) {
    const envDriveGas = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GOOGLE_DRIVE_GAS_URL) || '';
    const cfg = getEmailGatewayConfig();
    const gasUrl = (envDriveGas || cfg.gasUrl || '').trim();
    if (!isValidGasUrl(gasUrl) || !base64) {
      return { ok: false, provider: 'google_drive_via_apps_script', error: 'Google Drive relay URL is not configured (set VITE_GOOGLE_DRIVE_GAS_URL or VITE_GAS_OTP_URL).' };
    }
    try {
      const res = await postToGas(gasUrl, {
        action: 'drive_upload',
        fileName,
        mimeType,
        folderCategory,
        base64
      });
      if (!res.ok) return res;
      // postToGas does not surface the Drive link, so re-read it via a direct call shape:
      return { ...res, ok: true, webViewLink: res.webViewLink || null, fileId: res.fileId || null };
    } catch (e) {
      return { ok: false, provider: 'google_drive_via_apps_script', error: e?.message || 'Network error contacting Google Drive relay.' };
    }
  },

  async sendOtpEmail({
    targetEmail = DEFAULT_OFFICIAL_APPROVER,
    code,
    actionLabel,
    firmName,
    applicantFullName,
    applicantEmail,
    phone,
    role
  }) {
    const cfg = getEmailGatewayConfig();
    const subject = `Shashwat Group - ${actionLabel} Code: ${code} (${applicantFullName})`;
    const textBody =
      `Namaste,\n\nA team member requested ${actionLabel} in Shashwat Group CRM.\n\n` +
      `Applicant Details:\n` +
      `Name: ${applicantFullName}\n` +
      `Email: ${applicantEmail}\n` +
      `Phone: ${phone || 'N/A'}\n` +
      `Role: ${role}\n` +
      `Division: ${firmName}\n\n` +
      `6-Digit Approval OTP: ${code}\n\n` +
      `Share this code only with ${applicantFullName} if you approve access (valid 15 minutes).`;

    const htmlBody = buildOtpHtmlBody({
      actionLabel,
      code,
      applicantFullName,
      applicantEmail,
      phone,
      role,
      firmName
    });

    const emailPayload = {
      targetEmail,
      subject,
      textBody,
      htmlBody,
      code,
      actionLabel,
      firmName,
      applicantFullName,
      applicantEmail,
      phone,
      role
    };

    try {
      if (cfg.hasEmailJs && cfg.preferredProvider === 'emailjs') {
        return await sendViaEmailJs(cfg, emailPayload);
      }
      if (cfg.hasGas) {
        return await postToGas(cfg.gasUrl, {
          action: 'otp',
          to: targetEmail,
          subject,
          textBody,
          htmlBody
        });
      }
      if (cfg.hasEmailJs) {
        return await sendViaEmailJs(cfg, emailPayload);
      }
      return await sendViaFormSubmit(cfg, emailPayload);
    } catch (e) {
      return {
        ok: false,
        provider: cfg.activeProvider,
        error: e?.message || 'Network error while contacting OTP email provider'
      };
    }
  }
};

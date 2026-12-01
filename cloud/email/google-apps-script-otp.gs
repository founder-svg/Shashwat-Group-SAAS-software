// ==============================================================================
// SHASHWAT GROUP SAAS CRM - FREE GOOGLE APPS SCRIPT MAIL RELAY
// Official Account: info@shashwatashapurawoods.com (100% Free, up to 1,500/day)
//
// ONE-TIME DEPLOYMENT STEPS (~2 minutes):
// 1. Sign in to Chrome with info@shashwatashapurawoods.com
// 2. Open https://script.google.com -> Click "New project"
// 3. Paste ALL code from this file and click Save (Ctrl+S)
// 4. Click "Deploy" -> "New deployment" -> Gear icon -> "Web app"
//    - Description: Shashwat CRM OTP Mailer
//    - Execute as: "Me (info@shashwatashapurawoods.com)"
//    - Who has access: "Anyone"
// 5. Click "Deploy" -> Authorize Gmail access once ("Allow")
// 6. Copy the Web App URL (ends with /exec) and paste it inside Shashwat CRM
// ==============================================================================

var OFFICIAL_HQ_EMAIL = 'info@shashwatashapurawoods.com';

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

    // Security lock: OTP & Test emails ONLY go to official Shashwat Ashapura HQ inbox
    var recipient = OFFICIAL_HQ_EMAIL;
    if (action === 'storage_alarm' && data.extraRecipient && String(data.extraRecipient).indexOf('@') > -1) {
      recipient = OFFICIAL_HQ_EMAIL + ',' + String(data.extraRecipient).trim();
    }

    var subject = data.subject || 'Shashwat Group CRM Verification OTP';
    var htmlBody = data.htmlBody || '';
    var textBody = data.textBody || 'Please view HTML email for Shashwat Group CRM details.';

    MailApp.sendEmail({
      to: recipient,
      subject: subject,
      body: textBody,
      htmlBody: htmlBody,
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
}

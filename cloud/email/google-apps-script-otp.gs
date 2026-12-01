// ==============================================================================
// SHASHWAT GROUP SAAS CRM - FREE GOOGLE APPS SCRIPT OTP MAIL RELAY
// Account: info@shashwatashapurawoods.com (100% Free, up to 1,500 emails/day)
//
// SETUP STEPS (Takes ~2 minutes):
// 1. Sign in to Chrome with info@shashwatashapurawoods.com
// 2. Open https://script.google.com -> Click "New project"
// 3. Replace all code with this file and click Save
// 4. Click "Deploy" -> "New deployment"
// 5. Select Type: "Web app"
//    - Execute as: "Me (info@shashwatashapurawoods.com)"
//    - Who has access: "Anyone"
// 6. Click "Deploy", authorize Gmail permissions once, and copy the Web App URL
// 7. Paste the Web App URL into "Email OTP Setup" on the Shashwat CRM Login screen
// ==============================================================================

var ALLOWED_RECIPIENT = 'info@shashwatashapurawoods.com';

function doGet() {
  return ContentService
    .createTextOutput(JSON.stringify({
      ok: true,
      service: 'Shashwat CRM Free OTP Mail Relay',
      recipient: ALLOWED_RECIPIENT
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var data = JSON.parse(raw);

    var subject = data.subject || 'Shashwat CRM Verification OTP';
    var htmlBody = data.htmlBody || '';
    var textBody = data.textBody || 'Please enable HTML view to see your Shashwat CRM OTP.';
    var toEmail = ALLOWED_RECIPIENT; // Strictly locked to official HQ email

    MailApp.sendEmail({
      to: toEmail,
      subject: subject,
      body: textBody,
      htmlBody: htmlBody,
      name: 'Shashwat Group CRM Security'
    });

    return ContentService
      .createTextOutput(JSON.stringify({
        ok: true,
        provider: 'google_apps_script',
        deliveredTo: toEmail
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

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
// 7. IMPORTANT (Drive uploads): select "testDriveUpload" from the function
//    dropdown at the top and click Run ONCE, then click "Allow" on Google's
//    Drive permission screen. Deploying alone does NOT grant Drive access -
//    without this step drive_upload fails with a permission error.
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

    // Real Google Drive upload (15 GB free account of the script owner).
    // Client sends { action:'drive_upload', fileName, mimeType, folderCategory, base64 }
    // Files are stored under: Shashwat-CRM/<folderCategory>/ and a shareable link is returned.
    if (action === 'drive_upload') {
      var safeName = String(data.fileName || 'crm-document.pdf').replace(/[\\/:*?"<>|]/g, '_').slice(0, 120);
      var safeFolder = String(data.folderCategory || 'Operations').replace(/[\\/:*?"<>|]/g, '_').slice(0, 60) || 'Operations';
      var mime = String(data.mimeType || 'application/pdf');
      if (!data.base64 || String(data.base64).length < 100) {
        throw new Error('drive_upload requires base64 file content.');
      }
      if (String(data.base64).length > 14000000) {
        throw new Error('File too large for Apps Script relay (max ~10 MB).');
      }
      var bytes = Utilities.base64Decode(String(data.base64));
      var blob = Utilities.newBlob(bytes, mime, safeName);
      var rootName = 'Shashwat-CRM';
      var roots = DriveApp.getFoldersByName(rootName);
      var root = roots.hasNext() ? roots.next() : DriveApp.createFolder(rootName);
      var subs = root.getFoldersByName(safeFolder);
      var sub = subs.hasNext() ? subs.next() : root.createFolder(safeFolder);
      var created = sub.createFile(blob);
      created.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      return ContentService
        .createTextOutput(JSON.stringify({
          ok: true,
          provider: 'google_drive_via_apps_script',
          action: action,
          fileId: created.getId(),
          fileName: created.getName(),
          webViewLink: created.getUrl(),
          deliveredTo: OFFICIAL_HQ_EMAIL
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
      name: 'Shashwat Group CRM'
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

// ONE-TIME OWNER AUTHORIZATION TEST:
// In the Apps Script editor, select this function from the dropdown and click
// Run once. Google will ask to allow Drive access - click Allow. After that,
// the Web App drive_upload action (used by the CRM) works for everyone.
function testDriveUpload() {
  var text = 'Shashwat Group CRM Google Drive setup test. You can delete this file.';
  var bytes = Utilities.newBlob(text, 'text/plain', 'crm-setup-test-delete-me.txt').getBytes();
  var blob = Utilities.newBlob(bytes, 'text/plain', 'crm-setup-test-delete-me.txt');
  var roots = DriveApp.getFoldersByName('Shashwat-CRM');
  var root = roots.hasNext() ? roots.next() : DriveApp.createFolder('Shashwat-CRM');
  var subs = root.getFoldersByName('Operations');
  var sub = subs.hasNext() ? subs.next() : root.createFolder('Operations');
  var created = sub.createFile(blob);
  created.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  Logger.log('Drive test file created: ' + created.getUrl());
  return created.getUrl();
}

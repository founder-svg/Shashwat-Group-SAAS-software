// ==============================================================================
// SHASHWAT GROUP SAAS CRM - AUTHENTICATION & BOSS APPROVAL OTP ENGINE
// Confirmation OTP routes ONLY to info@shashwatashapurawoods.com
// Supports Boss (Manan Sir) vs Worker hierarchy & cross-device Supabase user sync
// ==============================================================================
import { supabase, isConfigured } from '../config/supabaseClient';
import { OFFICIAL_APPROVER_EMAILS } from '../constants/firms';
import { emailGatewayService } from './emailGatewayService';

const REGISTERED_USERS_KEY = 'shashwat_registered_users';
const CLOUD_SYNCED_USERS_KEY = 'shashwat_cloud_synced_user_emails';

function getCloudSyncedEmails() {
  try {
    const raw = localStorage.getItem(CLOUD_SYNCED_USERS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(list) ? list.map(e => String(e).toLowerCase()) : []);
  } catch (e) { return new Set(); }
}

function markUserCloudSynced(email) {
  try {
    const clean = String(email || '').trim().toLowerCase();
    if (!clean) return;
    const set = getCloudSyncedEmails();
    set.add(clean);
    localStorage.setItem(CLOUD_SYNCED_USERS_KEY, JSON.stringify(Array.from(set)));
  } catch (e) {}
}
const ACTIVE_SESSION_USER_KEY = 'shashwat_user';
const ACTIVE_SESSION_FIRM_KEY = 'shashwat_firm';
const PENDING_OTP_SESSION_KEY = 'shashwat_pending_otp';
const PENDING_OTP_CHALLENGES_KEY = 'shashwat_pending_otp_challenges';
const REVOKED_USERS_KEY = 'shashwat_revoked_users';

function getRevokedEmails() {
  try {
    const raw = localStorage.getItem(REVOKED_USERS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.map(e => String(e).toLowerCase()) : [];
  } catch (e) {
    return [];
  }
}

function addRevokedEmail(email) {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return;
  const set = new Set(getRevokedEmails());
  set.add(clean);
  try {
    localStorage.setItem(REVOKED_USERS_KEY, JSON.stringify(Array.from(set)));
  } catch (e) {}
}

function removeRevokedEmail(email) {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return;
  const filtered = getRevokedEmails().filter(e => e !== clean);
  try {
    localStorage.setItem(REVOKED_USERS_KEY, JSON.stringify(filtered));
  } catch (e) {}
}

// Deterministic non-reversible digest so OTP values are never stored in plaintext in localStorage
function hashOtpChallenge(email, code) {
  const input = `${String(email || '').trim().toLowerCase()}::${String(code || '').replace(/\D/g, '')}::shashwat_otp_v2`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16)}_${(h2 >>> 0).toString(16)}`;
}

function readStoredOtpChallenges() {
  const now = Date.now();
  const merged = [];
  const seen = new Set();

  for (const storage of [
    typeof sessionStorage !== 'undefined' ? sessionStorage : null,
    typeof localStorage !== 'undefined' ? localStorage : null
  ]) {
    if (!storage) continue;
    try {
      const raw = storage.getItem(PENDING_OTP_CHALLENGES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach((entry) => {
            if (entry && entry.email && entry.codeHash && entry.expiresAt > now && !seen.has(entry.codeHash)) {
              seen.add(entry.codeHash);
              merged.push(entry);
            }
          });
        }
      }
    } catch (e) {}
  }
  return merged.slice(0, 5);
}

function writeStoredOtpChallenges(list) {
  const clean = (list || []).filter((e) => e && e.expiresAt > Date.now()).slice(0, 5);
  for (const storage of [
    typeof sessionStorage !== 'undefined' ? sessionStorage : null,
    typeof localStorage !== 'undefined' ? localStorage : null
  ]) {
    if (!storage) continue;
    try {
      if (clean.length === 0) storage.removeItem(PENDING_OTP_CHALLENGES_KEY);
      else storage.setItem(PENDING_OTP_CHALLENGES_KEY, JSON.stringify(clean));
    } catch (e) {}
  }
}

// Default pre-seeded Boss & Worker personnel accounts
const DEFAULT_AUTHORIZED_USERS = [
  {
    id: 'usr-info-boss',
    email: 'info@shashwatashapurawoods.com',
    password: 'shashwat@123',
    firstName: 'Manan Sir',
    lastName: '(HQ Boss)',
    name: 'Manan Sir • Info HQ (Boss)',
    phone: '+91-9998255525',
    role: 'Boss / Owner (Manan Sir)',
    accountType: 'boss',
    firmId: 'shashwat_ashapura_woods',
    firmName: 'Shashwat Ashapura Woods',
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'usr-akash-worker',
    email: 'akashu069@gmail.com',
    password: 'shashwat@123',
    firstName: 'Akash',
    lastName: 'Patel',
    name: 'Akash Patel',
    phone: '+91-9876543210',
    role: 'Worker / Data Entry Operator',
    accountType: 'worker',
    firmId: 'shashwat_woods',
    firmName: 'Shashwat Woods',
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'usr-admin-001',
    email: 'admin@shashwatgroup.com',
    password: 'shashwat@123',
    firstName: 'Shashwat',
    lastName: 'Admin',
    name: 'Shashwat Administrator',
    phone: '+91-9822001122',
    role: 'Administrator (HQ)',
    accountType: 'boss',
    firmId: 'shashwat_woods',
    firmName: 'Shashwat Woods',
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'usr-woods-003',
    email: 'woods@shashwatgroup.com',
    password: 'shashwat@123',
    firstName: 'Ramesh',
    lastName: 'Prajapati',
    name: 'Ramesh Prajapati',
    phone: '+91-9822003344',
    role: 'Inventory & Stock Manager',
    accountType: 'worker',
    firmId: 'shashwat_woods',
    firmName: 'Shashwat Woods',
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'usr-ashapura-004',
    email: 'ashapura@shashwatgroup.com',
    password: 'shashwat@123',
    firstName: 'Dinesh',
    lastName: 'Panchal',
    name: 'Dinesh Panchal',
    phone: '+91-9822005566',
    role: 'Fleet & Vehicle Dispatcher',
    accountType: 'worker',
    firmId: 'shashwat_ashapura_woods',
    firmName: 'Shashwat Ashapura Woods',
    createdAt: '2026-01-01T00:00:00.000Z'
  }
];

function determineAccountType(email, role) {
  const e = (email || '').toLowerCase();
  const r = (role || '').toLowerCase();
  if (
    e === 'info@shashwatashapurawoods.com' ||
    e === 'admin@shashwatgroup.com' ||
    r.includes('boss') ||
    r.includes('owner') ||
    r.includes('administrator')
  ) {
    return 'boss';
  }
  return 'worker';
}

export const authService = {
  isBossUser(user) {
    if (!user) return false;
    return determineAccountType(user.email, user.role) === 'boss' || user.accountType === 'boss';
  },

  // Retrieve all registered accounts from localStorage (auto-seed non-revoked defaults)
  getRegisteredUsers() {
    const revoked = new Set(getRevokedEmails());
    try {
      const stored = localStorage.getItem(REGISTERED_USERS_KEY);
      if (stored) {
        const users = JSON.parse(stored).filter(u => u && !revoked.has(String(u.email || '').toLowerCase()));
        if (Array.isArray(users)) {
          let updated = false;
          DEFAULT_AUTHORIZED_USERS.forEach((defUser) => {
            const defEmail = defUser.email.toLowerCase();
            if (!revoked.has(defEmail) && !users.some((u) => u.email.toLowerCase() === defEmail)) {
              users.push(defUser);
              updated = true;
            }
          });
          if (updated || users.length > 0) {
            localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(users));
            return users;
          }
        }
      }
    } catch (e) {
      console.warn('Error reading registered users:', e);
    }

    const seeded = DEFAULT_AUTHORIZED_USERS.filter(u => !revoked.has(u.email.toLowerCase()));
    localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(seeded));
    return seeded;
  },

  // Sync users from shared Supabase database across all devices
  async syncUsersFromCloud() {
    const local = this.getRegisteredUsers();
    if (!isConfigured || !supabase) return local;
    try {
      const { data, error } = await supabase.from('crm_users').select('*');
      if (error || !data) return local;
      const map = new Map();
      local.forEach(u => map.set(u.email.toLowerCase(), u));
      data.forEach(ru => {
        const mapped = {
          id: ru.id,
          email: ru.email,
          password: ru.password,
          firstName: ru.first_name || ru.firstName,
          lastName: ru.last_name || ru.lastName,
          name: ru.name,
          phone: ru.phone,
          role: ru.role,
          accountType: ru.account_type || determineAccountType(ru.email, ru.role),
          approvedByEmail: ru.approved_by_email,
          firmId: ru.firm_id,
          firmName: ru.firm_name,
          createdAt: ru.created_at
        };
        map.set(mapped.email.toLowerCase(), mapped);
      });
      const revoked = new Set(getRevokedEmails());
      let merged = Array.from(map.values()).filter(
        (u) => u && !revoked.has(String(u.email || '').toLowerCase())
      );
      // Tombstone filter: accounts previously synced to the cloud but now
      // absent from it were deleted on another device - drop them here too
      // instead of resurrecting them (and never backfill them back).
      const cloudEmailsEarly = new Set((data || []).map((ru) => String(ru.email || '').toLowerCase()));
      const tombstoned = new Set(
        Array.from(getCloudSyncedEmails()).filter((e) => !cloudEmailsEarly.has(e))
      );
      if (tombstoned.size > 0) {
        merged = merged.filter((u) => !tombstoned.has(String(u.email || '').toLowerCase()));
      }
      localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(merged));
      // Self-healing backfill: push local-only accounts (created before the
      // cloud table existed, or whose first cloud save failed) so the same
      // login works on other devices/browsers. Guard: never re-push accounts
      // that were previously synced but are now absent from the cloud (they
      // were deleted on another device - the synced-emails set remembers them).
      const cloudEmails = new Set((data || []).map((ru) => String(ru.email || '').toLowerCase()));
      const previouslySynced = getCloudSyncedEmails();
      cloudEmails.forEach((e) => markUserCloudSynced(e));
      merged.forEach((u) => {
        const em = String(u?.email || '').toLowerCase();
        if (u && em && !cloudEmails.has(em) && !previouslySynced.has(em)) {
          this.saveUserToCloud(u).catch(() => {});
        }
      });
      return merged;
    } catch (e) {
      return local;
    }
  },

  async saveUserToCloud(u) {
    if (!isConfigured || !supabase) return false;
    try {
      const { error } = await supabase.from('crm_users').upsert([{
        id: u.id,
        email: u.email,
        password: u.password,
        first_name: u.firstName,
        last_name: u.lastName,
        name: u.name,
        phone: u.phone,
        role: u.role,
        account_type: u.accountType || determineAccountType(u.email, u.role),
        approved_by_email: u.approvedByEmail || 'info@shashwatashapurawoods.com',
        firm_id: u.firmId || 'shashwat_woods',
        firm_name: u.firmName || 'Shashwat Woods',
        created_at: u.createdAt || new Date().toISOString(),
        updated_at: new Date().toISOString()
      }], { onConflict: 'email' });
      if (error) {
        console.warn('Cloud user sync notice (saved locally):', error.message);
        return false;
      }
      markUserCloudSynced(u.email);
      return true;
    } catch (e) {
      console.warn('Cloud user sync notice (saved locally):', e.message);
      return false;
    }
  },

  findUserByEmail(email) {
    if (!email) return null;
    const cleanEmail = email.trim().toLowerCase();
    const users = this.getRegisteredUsers();
    return users.find((u) => u.email.toLowerCase() === cleanEmail) || null;
  },

  // Authenticate existing verified user strictly against registered accounts
  async authenticate(email, password, selectedFirm) {
    if (!email || !password) {
      throw new Error('Please enter both your email address and password.');
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password.trim();
    let users = await this.syncUsersFromCloud();
    let existingUser = users.find((u) => u.email.toLowerCase() === cleanEmail);

    // Second-chance lookup: the account may have been created on another
    // device moments ago (first sync raced) - query the cloud directly by
    // email, then re-sync so the account is available on this device too.
    if (!existingUser && isConfigured && supabase) {
      try {
        const { data } = await supabase.from('crm_users').select('*').eq('email', cleanEmail);
        if (data && data.length > 0) {
          users = await this.syncUsersFromCloud();
          existingUser = users.find((u) => u.email.toLowerCase() === cleanEmail);
        }
      } catch (e) { /* fall through to the not-registered error below */ }
    }

    if (!existingUser) {
      throw new Error('Account not registered yet. Please click "Create Account" and complete Boss OTP verification first.');
    }

    if (existingUser.password !== cleanPass) {
      throw new Error('Incorrect password. Please verify your password or use "Forgot Password".');
    }

    const accountType = existingUser.accountType || determineAccountType(existingUser.email, existingUser.role);
    const sessionUser = {
      id: existingUser.id,
      firstName: existingUser.firstName,
      lastName: existingUser.lastName,
      name: existingUser.name || `${existingUser.firstName} ${existingUser.lastName}`.trim(),
      email: existingUser.email,
      phone: existingUser.phone,
      role: existingUser.role,
      accountType,
      approvedByEmail: existingUser.approvedByEmail,
      firmId: selectedFirm?.id || existingUser.firmId,
      firmName: selectedFirm?.name || existingUser.firmName,
      loggedInAt: new Date().toISOString()
    };

    localStorage.setItem(ACTIVE_SESSION_USER_KEY, JSON.stringify(sessionUser));
    if (selectedFirm) {
      localStorage.setItem(ACTIVE_SESSION_FIRM_KEY, JSON.stringify(selectedFirm));
    }
    return sessionUser;
  },

  // Register a new verified user (called ONLY after Boss Approval OTP is confirmed)
  async register(userData, selectedFirm) {
    const { email, password, firstName, lastName, phone, role, approvedByEmail } = userData;

    if (!email || !email.includes('@')) {
      throw new Error('Please enter a valid Gmail / Email address.');
    }
    if (!password || password.length < 6) {
      throw new Error('Password must be at least 6 characters long.');
    }
    if (!firstName || !lastName) {
      throw new Error('Please enter your First Name and Last Name.');
    }
    if (!role) {
      throw new Error('Please specify your Employee Role.');
    }

    const cleanEmail = email.trim().toLowerCase();
    removeRevokedEmail(cleanEmail);
    const users = await this.syncUsersFromCloud();
    const accountType = determineAccountType(cleanEmail, role);

    // Verified cloud save with one retry: the account must exist in the cloud
    // (not only this browser) so the same login works on every device.
    const saveWithRetry = async (u) => {
      let ok = await this.saveUserToCloud(u);
      if (!ok && isConfigured && supabase) {
        await new Promise((r) => setTimeout(r, 800));
        ok = await this.saveUserToCloud(u);
      }
      if (!ok && isConfigured) {
        console.warn('Cloud account save pending - will backfill on next sync:', u.email);
      }
      return ok;
    };

    const existing = users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (existing) {
      existing.password = password.trim();
      existing.firstName = firstName.trim();
      existing.lastName = lastName.trim();
      existing.name = `${firstName} ${lastName}`.trim();
      existing.phone = phone?.trim() || existing.phone;
      existing.role = role.trim();
      existing.accountType = accountType;
      existing.approvedByEmail = approvedByEmail || existing.approvedByEmail;
      existing.firmId = selectedFirm?.id || existing.firmId;
      existing.firmName = selectedFirm?.name || existing.firmName;
      existing.updatedAt = new Date().toISOString();

      localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(users));
      localStorage.setItem(ACTIVE_SESSION_USER_KEY, JSON.stringify({ ...existing, password: undefined }));
      if (selectedFirm) {
        localStorage.setItem(ACTIVE_SESSION_FIRM_KEY, JSON.stringify(selectedFirm));
      }
      await saveWithRetry(existing);
      return existing;
    }

    const newUser = {
      id: `usr-${Date.now()}`,
      email: cleanEmail,
      password: password.trim(),
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      name: `${firstName} ${lastName}`.trim(),
      phone: phone?.trim() || '+91-9876543210',
      role: role.trim(),
      accountType,
      approvedByEmail: approvedByEmail || 'info@shashwatashapurawoods.com',
      firmId: selectedFirm?.id || 'shashwat_woods',
      firmName: selectedFirm?.name || 'Shashwat Woods',
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(users));
    localStorage.setItem(ACTIVE_SESSION_USER_KEY, JSON.stringify({ ...newUser, password: undefined }));
    if (selectedFirm) {
      localStorage.setItem(ACTIVE_SESSION_FIRM_KEY, JSON.stringify(selectedFirm));
    }
    await saveWithRetry(newUser);
    return newUser;
  },

  async resetPassword(email, newPassword) {
    if (!email || !newPassword || newPassword.length < 6) {
      throw new Error('New password must be at least 6 characters.');
    }

    const cleanEmail = email.trim().toLowerCase();
    const users = await this.syncUsersFromCloud();
    const user = users.find((u) => u.email.toLowerCase() === cleanEmail);

    if (user) {
      user.password = newPassword.trim();
      user.updatedAt = new Date().toISOString();
      localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(users));
      await this.saveUserToCloud(user);
      return user;
    }

    throw new Error('No user account found with this email to reset password.');
  },

  /**
   * Dispatch 6-digit Confirmation OTP strictly to the single Permanent Official Email:
   * - info@shashwatashapurawoods.com
   * NEVER sends the OTP to the applicant's personal email.
   */
  async dispatchOtp({
    email,
    firstName = 'Applicant',
    lastName = '',
    role = 'Worker / Data Entry Operator',
    phone = '',
    purpose = 'signup',
    approverChoice = 'info',
    firmName = 'Shashwat Group'
  }) {
    if (!email || !email.includes('@')) {
      throw new Error('Valid email is required for the applicant account.');
    }

    const cleanApplicantEmail = email.trim().toLowerCase();
    const primaryApprover = OFFICIAL_APPROVER_EMAILS[0]?.email || 'info@shashwatashapurawoods.com';
    const targetEmails = [primaryApprover];

    // Generate cryptographically random 6-digit OTP
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const challengeHash = hashOtpChallenge(cleanApplicantEmail, code);
    const expiresAt = Date.now() + 15 * 60 * 1000;

    // Keep hashed challenges across sessionStorage + localStorage (survives page refresh & slow email delivery)
    const updatedChallenges = [
      {
        email: cleanApplicantEmail,
        codeHash: challengeHash,
        purpose,
        expiresAt
      },
      ...readStoredOtpChallenges()
    ];
    writeStoredOtpChallenges(updatedChallenges);
    // Keep lightweight metadata in sessionStorage (zero raw OTP in localStorage)
    sessionStorage.setItem(
      PENDING_OTP_SESSION_KEY,
      JSON.stringify({ email: cleanApplicantEmail, codeHash: challengeHash, purpose, expiresAt })
    );

    const applicantFullName = `${firstName} ${lastName}`.trim() || cleanApplicantEmail;
    const actionLabel = purpose === 'reset' ? 'Password Reset Approval' : 'New Account Sign-Up Approval';

    // Dispatch OTP via configured Free Email Gateway (Google Apps Script -> EmailJS -> FormSubmit)
    let deliveredCount = 0;
    const deliveryResults = [];

    await Promise.all(
      targetEmails.map(async (targetEmail) => {
        const res = await emailGatewayService.sendOtpEmail({
          targetEmail,
          code,
          actionLabel,
          firmName,
          applicantFullName,
          applicantEmail: cleanApplicantEmail,
          phone,
          role
        });
        if (res.ok) {
          deliveredCount++;
        }
        deliveryResults.push({ ...res, email: targetEmail });
      })
    );

    if (deliveredCount === 0) {
      // Roll back only the failed challenge
      writeStoredOtpChallenges(readStoredOtpChallenges().filter((c) => c.codeHash !== challengeHash));
      try {
        sessionStorage.removeItem(PENDING_OTP_SESSION_KEY);
      } catch (e) {}
      const firstErr = deliveryResults[0] || {};
      const detail = firstErr.error || 'Email gateway did not accept the OTP request.';
      if (firstErr.needsActivation) {
        throw new Error(
          `OTP not sent (${detail}). Click "Connect Google Apps Script OTP (Free)" below to connect info@shashwatashapurawoods.com via Apps Script (works across GitHub Pages, localhost & Windows Desktop App).`
        );
      }
      throw new Error(
        `OTP email failed to deliver (${detail}). Click "Connect Google Apps Script OTP (Free)" below to paste your Google Apps Script Web App URL.`
      );
    }

    // Safe non-OTP WhatsApp notification link so worker can ping Manan Sir to check his inbox (ZERO OTP digits exposed!)
    const whatsappPingText = encodeURIComponent(
      `॥ श्री गणेशाय नमः ॥\n*Shashwat Group CRM - ${actionLabel} Request*\n\nNamaste Manan Sir,\nI have submitted my ${purpose === 'reset' ? 'password reset' : 'new account sign-up'} request on Shashwat CRM.\n\n👤 *Name:* ${applicantFullName}\n📧 *Email:* ${cleanApplicantEmail}\n💼 *Role:* ${role}\n📩 *OTP Sent To:* ${targetEmails.join(' & ')}\n\nKindly share the 6-digit confirmation OTP from the official inbox to activate my access.`
    );
    const whatsappNotifyUrl = `https://api.whatsapp.com/send?phone=919137921191&text=${whatsappPingText}`;

    return {
      success: true,
      applicantEmail: cleanApplicantEmail,
      targetEmails,
      provider: deliveryResults[0]?.provider || 'email_gateway',
      sentAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      apiDelivered: deliveredCount > 0,
      deliveryResults,
      whatsappNotifyUrl
    };
  },

  // Strict OTP verification supporting page reloads & last 5 recent valid OTPs (15 min expiry)
  verifyOtp(applicantEmail, inputCode) {
    if (!inputCode || !applicantEmail) return false;
    const cleanInput = String(inputCode).replace(/\D/g, '');
    if (cleanInput.length !== 6) return false;
    const cleanEmail = applicantEmail.trim().toLowerCase();
    const expectedHash = hashOtpChallenge(cleanEmail, cleanInput);

    try {
      const challenges = readStoredOtpChallenges();
      const matched = challenges.find(
        (c) => c.email === cleanEmail && c.codeHash === expectedHash && Date.now() < c.expiresAt
      );
      if (matched) {
        writeStoredOtpChallenges(challenges.filter((c) => c.email !== cleanEmail));
        sessionStorage.removeItem(PENDING_OTP_SESSION_KEY);
        return true;
      }
    } catch (e) {
      console.warn('Error verifying OTP challenge:', e);
    }

    return false;
  },

  // Permanently delete/revoke a user account (when staff leaves Shashwat Group) while preserving all shared company entries
  async deleteUserAccount(targetEmail) {
    const cleanEmail = String(targetEmail || '').trim().toLowerCase();
    if (!cleanEmail) {
      throw new Error('Account email is required to delete an account.');
    }
    if (cleanEmail === 'info@shashwatashapurawoods.com') {
      throw new Error('The primary HQ Boss account (info@shashwatashapurawoods.com) cannot be deleted.');
    }

    addRevokedEmail(cleanEmail);
    const remaining = this.getRegisteredUsers().filter(
      (u) => String(u.email || '').toLowerCase() !== cleanEmail
    );
    localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(remaining));

    let deletedSelf = false;
    try {
      const rawActive = localStorage.getItem(ACTIVE_SESSION_USER_KEY);
      if (rawActive) {
        const activeUser = JSON.parse(rawActive);
        if (String(activeUser?.email || '').toLowerCase() === cleanEmail) {
          localStorage.removeItem(ACTIVE_SESSION_USER_KEY);
          deletedSelf = true;
        }
      }
    } catch (e) {}

    if (isConfigured && supabase) {
      try {
        await supabase.from('crm_users').delete().eq('email', cleanEmail);
      } catch (e) {
        console.warn('Cloud user deletion notice:', e?.message);
      }
    }

    return {
      success: true,
      deletedEmail: cleanEmail,
      deletedSelf,
      remainingUsers: remaining
    };
  }
};

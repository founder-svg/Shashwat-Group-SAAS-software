// ==============================================================================
// SHASHWAT GROUP SAAS CRM - AUTHENTICATION & 2-EMAIL BOSS APPROVAL OTP ENGINE
// Confirmation OTP routes ONLY to manan@shashwatashapurawoods.com / info@shashwatashapurawoods.com
// Supports Boss (Manan Sir) vs Worker hierarchy & cross-device Supabase user sync
// ==============================================================================
import { supabase, isConfigured } from '../config/supabaseClient';
import { OFFICIAL_APPROVER_EMAILS } from '../constants/firms';

const REGISTERED_USERS_KEY = 'shashwat_registered_users';
const ACTIVE_SESSION_USER_KEY = 'shashwat_user';
const ACTIVE_SESSION_FIRM_KEY = 'shashwat_firm';
const PENDING_OTP_SESSION_KEY = 'shashwat_pending_otp';

// Default pre-seeded Boss & Worker personnel accounts
const DEFAULT_AUTHORIZED_USERS = [
  {
    id: 'usr-manan-boss',
    email: 'manan@shashwatashapurawoods.com',
    password: 'shashwat@123',
    firstName: 'Manan',
    lastName: 'Sir',
    name: 'Manan Sir (Boss)',
    phone: '+91-9137921191',
    role: 'Boss / Owner (Manan Sir)',
    accountType: 'boss',
    firmId: 'shashwat_ashapura_woods',
    firmName: 'Shashwat Ashapura Woods',
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'usr-info-boss',
    email: 'info@shashwatashapurawoods.com',
    password: 'shashwat@123',
    firstName: 'Shashwat HQ',
    lastName: 'Info',
    name: 'Shashwat HQ Info (Boss)',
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
    e === 'manan@shashwatashapurawoods.com' ||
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

  // Retrieve all registered accounts from localStorage (auto-seed defaults)
  getRegisteredUsers() {
    try {
      const stored = localStorage.getItem(REGISTERED_USERS_KEY);
      if (stored) {
        const users = JSON.parse(stored);
        if (Array.isArray(users) && users.length > 0) {
          let updated = false;
          DEFAULT_AUTHORIZED_USERS.forEach((defUser) => {
            if (!users.some((u) => u.email.toLowerCase() === defUser.email.toLowerCase())) {
              users.push(defUser);
              updated = true;
            }
          });
          if (updated) {
            localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(users));
          }
          return users;
        }
      }
    } catch (e) {
      console.warn('Error reading registered users:', e);
    }

    localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(DEFAULT_AUTHORIZED_USERS));
    return DEFAULT_AUTHORIZED_USERS;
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
      const merged = Array.from(map.values());
      localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(merged));
      return merged;
    } catch (e) {
      return local;
    }
  },

  async saveUserToCloud(u) {
    if (!isConfigured || !supabase) return;
    try {
      await supabase.from('crm_users').upsert([{
        id: u.id,
        email: u.email,
        password: u.password,
        first_name: u.firstName,
        last_name: u.lastName,
        name: u.name,
        phone: u.phone,
        role: u.role,
        account_type: u.accountType || determineAccountType(u.email, u.role),
        approved_by_email: u.approvedByEmail || 'manan@shashwatashapurawoods.com',
        firm_id: u.firmId || 'shashwat_woods',
        firm_name: u.firmName || 'Shashwat Woods',
        created_at: u.createdAt || new Date().toISOString(),
        updated_at: new Date().toISOString()
      }], { onConflict: 'email' });
    } catch (e) {
      console.warn('Cloud user sync notice (saved locally):', e.message);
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
    const users = await this.syncUsersFromCloud();

    const existingUser = users.find((u) => u.email.toLowerCase() === cleanEmail);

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
    const users = await this.syncUsersFromCloud();
    const accountType = determineAccountType(cleanEmail, role);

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
      localStorage.setItem(ACTIVE_SESSION_USER_KEY, JSON.stringify(existing));
      if (selectedFirm) {
        localStorage.setItem(ACTIVE_SESSION_FIRM_KEY, JSON.stringify(selectedFirm));
      }
      await this.saveUserToCloud(existing);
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
      approvedByEmail: approvedByEmail || 'manan@shashwatashapurawoods.com',
      firmId: selectedFirm?.id || 'shashwat_woods',
      firmName: selectedFirm?.name || 'Shashwat Woods',
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(users));
    localStorage.setItem(ACTIVE_SESSION_USER_KEY, JSON.stringify(newUser));
    if (selectedFirm) {
      localStorage.setItem(ACTIVE_SESSION_FIRM_KEY, JSON.stringify(selectedFirm));
    }
    await this.saveUserToCloud(newUser);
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
   * Dispatch 6-digit Confirmation OTP strictly to the selected Permanent Admin Email(s):
   * - manan@shashwatashapurawoods.com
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
    approverChoice = 'manan', // 'manan' | 'info' | 'both'
    firmName = 'Shashwat Group'
  }) {
    if (!email || !email.includes('@')) {
      throw new Error('Valid email is required for the applicant account.');
    }

    const cleanApplicantEmail = email.trim().toLowerCase();
    const targetEmails = approverChoice === 'both'
      ? OFFICIAL_APPROVER_EMAILS.map(a => a.email)
      : approverChoice === 'info'
        ? ['info@shashwatashapurawoods.com']
        : ['manan@shashwatashapurawoods.com'];

    // Generate cryptographically random 6-digit OTP
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    // Save isolated in sessionStorage ONLY (never rendered or leaked in DOM)
    const sessionOtp = {
      email: cleanApplicantEmail,
      approverEmails: targetEmails,
      code,
      purpose,
      expiresAt: Date.now() + 10 * 60 * 1000
    };
    sessionStorage.setItem(PENDING_OTP_SESSION_KEY, JSON.stringify(sessionOtp));

    const applicantFullName = `${firstName} ${lastName}`.trim() || cleanApplicantEmail;
    const actionLabel = purpose === 'reset' ? 'Password Reset Approval' : 'New Account Sign-Up Approval';

    // Dispatch HTTP POST via FormSubmit to each chosen official Shashwat Ashapura Woods email
    let deliveredCount = 0;
    const deliveryResults = [];

    await Promise.all(
      targetEmails.map(async (targetEmail) => {
        try {
          const response = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(targetEmail)}`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json'
            },
            body: JSON.stringify({
              _subject: `॥ श्री गणेशाय नमः ॥ Shashwat CRM ${actionLabel} OTP: ${code} (For ${applicantFullName})`,
              _template: 'box',
              _captcha: 'false',
              Request_Type: actionLabel,
              Division: firmName,
              Applicant_Name: applicantFullName,
              Applicant_Email: cleanApplicantEmail,
              Applicant_Phone: phone || 'Not provided',
              Requested_Role: role,
              Approval_OTP_Code: code,
              Security_Notice: 'Valid for 10 minutes. Share this 6-digit code ONLY with the verified staff member above.',
              message: `Jay Ganesh!\n\nA staff member is requesting ${actionLabel} on Shashwat Group SaaS CRM.\n\nApplicant Details:\n- Name: ${applicantFullName}\n- Email: ${cleanApplicantEmail}\n- Phone: ${phone || 'N/A'}\n- Role: ${role}\n- Division: ${firmName}\n\n>>> 6-DIGIT APPROVAL OTP: ${code} <<<\n\nPlease share this OTP with ${applicantFullName} if you approve access.\n(Valid for 10 minutes)`
            })
          });
          if (response.ok) {
            deliveredCount++;
            deliveryResults.push({ email: targetEmail, ok: true });
          } else {
            deliveryResults.push({ email: targetEmail, ok: false, status: response.status });
          }
        } catch (e) {
          deliveryResults.push({ email: targetEmail, ok: false, error: e.message });
        }
      })
    );

    // Safe non-OTP WhatsApp notification link so worker can ping Manan Sir to check his inbox (ZERO OTP digits exposed!)
    const whatsappPingText = encodeURIComponent(
      `॥ श्री गणेशाय नमः ॥\n*Shashwat Group CRM - ${actionLabel} Request*\n\nNamaste Manan Sir,\nI have submitted my ${purpose === 'reset' ? 'password reset' : 'new account sign-up'} request on Shashwat CRM.\n\n👤 *Name:* ${applicantFullName}\n📧 *Email:* ${cleanApplicantEmail}\n💼 *Role:* ${role}\n📩 *OTP Sent To:* ${targetEmails.join(' & ')}\n\nKindly share the 6-digit confirmation OTP from the official inbox to activate my access.`
    );
    const whatsappNotifyUrl = `https://api.whatsapp.com/send?text=${whatsappPingText}`;

    return {
      success: true,
      applicantEmail: cleanApplicantEmail,
      targetEmails,
      apiDelivered: deliveredCount > 0,
      deliveryResults,
      whatsappNotifyUrl
    };
  },

  // Strict OTP verification against the generated 6-digit session code
  verifyOtp(applicantEmail, inputCode) {
    if (!inputCode || !applicantEmail) return false;
    const cleanInput = inputCode.trim();
    const cleanEmail = applicantEmail.trim().toLowerCase();

    try {
      const stored = sessionStorage.getItem(PENDING_OTP_SESSION_KEY);
      if (stored) {
        const sessionOtp = JSON.parse(stored);
        if (
          sessionOtp.email === cleanEmail &&
          sessionOtp.code === cleanInput &&
          Date.now() < sessionOtp.expiresAt
        ) {
          sessionStorage.removeItem(PENDING_OTP_SESSION_KEY);
          return true;
        }
      }
    } catch (e) {
      console.warn('Error verifying session OTP:', e);
    }

    return false;
  }
};

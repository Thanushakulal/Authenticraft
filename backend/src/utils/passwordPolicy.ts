/**
 * Password Policy Enforcement Utility for AuthentiCraft
 *
 * Policy Requirements:
 * 1. Minimum 16 characters.
 * 2. At least one uppercase letter.
 * 3. At least one lowercase letter.
 * 4. At least one number.
 * 5. At least one special character.
 * 6. Reject common or easily guessed passwords.
 * 7. Confirm password must match the password.
 */

export const COMMON_PASSWORDS = [
  'password', 'passphrase', 'changeme', 'admin', 'administrator', 'root', 'guest',
  'welcome', 'letmein', 'master', 'dragon', 'monkey', 'shadow', 'sunshine',
  'princess', 'football', 'baseball', 'superman', 'computer', 'internet',
  'security', 'secret', 'trustno1', 'qwerty', 'asdfgh', 'zxcvbn',
  'authenticraft', 'artisan', 'channapatna', 'mysuru', 'bengaluru', 'bangalore',
  'karnataka', 'india123', 'password123', 'admin123', 'welcome123'
];

export interface PasswordPolicyResult {
  isValid: boolean;
  errors: string[];
  requirements: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasNumber: boolean;
    hasSpecial: boolean;
    notCommon: boolean;
    matchesConfirm: boolean;
  };
}

export function validatePasswordPolicy(password: string, confirmPassword?: string): PasswordPolicyResult {
  const pwd = password || '';
  const minLength = pwd.length >= 16;
  const hasUpper = /[A-Z]/.test(pwd);
  const hasLower = /[a-z]/.test(pwd);
  const hasNumber = /[0-9]/.test(pwd);
  const hasSpecial = /[^A-Za-z0-9\s]/.test(pwd);

  // Common password checks
  let isCommon = false;
  let commonReason = '';
  const lower = pwd.toLowerCase();

  for (const word of COMMON_PASSWORDS) {
    if (lower === word || (word.length >= 5 && lower.includes(word))) {
      isCommon = true;
      commonReason = `Contains easily guessed pattern "${word}"`;
      break;
    }
  }

  // Check repeated characters (e.g., 5+ consecutive identical characters)
  if (!isCommon && /(.)\1{4,}/.test(pwd)) {
    isCommon = true;
    commonReason = 'Contains too many repeated characters in sequence';
  }

  // Check sequential keyboard / numeric patterns (6 or more sequential characters)
  if (!isCommon) {
    const sequences = [
      '0123456789012345',
      '9876543210987654',
      'abcdefghijklmnopqrstuvwxyz',
      'zyxwvutsrqponmlkjihgfedcba',
      'qwertyuiopasdfghjklzxcvbnm'
    ];
    for (const seq of sequences) {
      for (let i = 0; i <= seq.length - 6; i++) {
        const sub = seq.substring(i, i + 6);
        if (lower.includes(sub)) {
          isCommon = true;
          commonReason = `Contains sequential pattern "${sub}"`;
          break;
        }
      }
      if (isCommon) break;
    }
  }

  const matchesConfirm = confirmPassword !== undefined ? pwd === confirmPassword : true;

  const errors: string[] = [];
  if (!minLength) errors.push('Password must be at least 16 characters long');
  if (!hasUpper) errors.push('Password must contain at least one uppercase letter');
  if (!hasLower) errors.push('Password must contain at least one lowercase letter');
  if (!hasNumber) errors.push('Password must contain at least one number');
  if (!hasSpecial) errors.push('Password must contain at least one special character');
  if (isCommon) errors.push(`Password is too common or easily guessed: ${commonReason}`);
  if (confirmPassword !== undefined && !matchesConfirm) errors.push('Confirm password must match the password');

  return {
    isValid: errors.length === 0,
    errors,
    requirements: {
      minLength,
      hasUpper,
      hasLower,
      hasNumber,
      hasSpecial,
      notCommon: !isCommon,
      matchesConfirm
    }
  };
}

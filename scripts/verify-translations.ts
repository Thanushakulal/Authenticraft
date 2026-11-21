import { en } from '../src/translations/en';
import { kn } from '../src/translations/kn';
import { hi } from '../src/translations/hi';
import { ml } from '../src/translations/ml';
import { translateUI, type Language } from '../src/translations/index';

console.log('====================================================');
console.log('  AUTHENTICRAFT TRANSLATION & LOCALIZATION AUDIT  ');
console.log('====================================================\n');

const enKeys = Object.keys(en);
const knKeys = Object.keys(kn);
const hiKeys = Object.keys(hi);
const mlKeys = Object.keys(ml);

console.log(`[1] Total Key Counts:`);
console.log(`    English (en):    ${enKeys.length} keys`);
console.log(`    Kannada (kn):    ${knKeys.length} keys`);
console.log(`    Hindi (hi):      ${hiKeys.length} keys`);
console.log(`    Malayalam (ml):  ${mlKeys.length} keys`);

let errors: string[] = [];

// 1. Check Missing Keys against English baseline
const checkParity = (name: string, targetKeys: string[], targetDict: Record<string, string>) => {
  const missing = enKeys.filter(k => !targetKeys.includes(k));
  const extra = targetKeys.filter(k => !enKeys.includes(k));
  const empty = targetKeys.filter(k => !targetDict[k] || targetDict[k].trim() === '');

  console.log(`\n[*] Checking parity for ${name}:`);
  if (missing.length === 0) {
    console.log(`    ✓ 0 missing keys (100% matched to English)`);
  } else {
    console.error(`    ✕ Missing ${missing.length} keys:`, missing);
    errors.push(`${name} is missing keys: ${missing.join(', ')}`);
  }

  if (extra.length === 0) {
    console.log(`    ✓ 0 extraneous keys`);
  } else {
    console.error(`    ✕ Extraneous ${extra.length} keys:`, extra);
    errors.push(`${name} has extra keys: ${extra.join(', ')}`);
  }

  if (empty.length === 0) {
    console.log(`    ✓ 0 empty or whitespace-only values`);
  } else {
    console.error(`    ✕ Empty keys in ${name}:`, empty);
    errors.push(`${name} has empty keys: ${empty.join(', ')}`);
  }
};

checkParity('Kannada (kn)', knKeys, kn);
checkParity('Hindi (hi)', hiKeys, hi);
checkParity('Malayalam (ml)', mlKeys, ml);

// 2. Check Copyright Year 2026 and ensure NO Hackathon references exist
console.log('\n[2] Checking Footer Copyright Year & Hackathon Removal:');
const checkCopyright = (lang: string, dict: Record<string, string>) => {
  const text = dict.footer_copyright || '';
  console.log(`    ${lang}: "${text}"`);
  if (!text.includes('2026')) {
    errors.push(`${lang} footer_copyright does NOT contain 2026: "${text}"`);
  }
  if (text.includes('2024')) {
    errors.push(`${lang} footer_copyright contains obsolete year 2024: "${text}"`);
  }
  const prohibited = ['hackathon', 'smart india', 'ಹ್ಯಾಕಥಾನ್', 'ಸ್ಮಾರ್ಟ್ ಇಂಡಿಯಾ', 'हैकाथॉन', 'स्मार्ट इंडिया', 'ഹാക്കത്തോൺ', 'സ്മാർട്ട് ഇന്ത്യ'];
  for (const p of prohibited) {
    if (text.toLowerCase().includes(p.toLowerCase())) {
      errors.push(`${lang} footer_copyright contains prohibited text "${p}": "${text}"`);
    }
  }
};

checkCopyright('en', en);
checkCopyright('kn', kn);
checkCopyright('hi', hi);
checkCopyright('ml', ml);

// 3. Test `translateUI` helper across all 4 languages
console.log('\n[3] Testing `translateUI` dynamic resolution:');
const sampleKeys = [
  'nav_home',
  'footer_copyright',
  'artisan_id_label',
  'ai_compare_purpose_title',
  'iot_nfc_title',
  'badge_likely_authentic'
] as const;

const languages: Language[] = ['English', 'Kannada', 'Hindi', 'Malayalam'];

for (const lang of languages) {
  console.log(`\n  Language: ${lang}`);
  for (const key of sampleKeys) {
    const val = translateUI(key, lang);
    if (!val || val === key) {
      errors.push(`translateUI failed for language ${lang} and key ${key}`);
    }
    console.log(`    • ${key}: "${val}"`);
  }
}

console.log('\n====================================================');
if (errors.length === 0) {
  console.log('  SUCCESS: ALL 4 DICTIONARIES IN 100% PARITY (ZERO ERRORS)!');
  console.log('  2026 COPYRIGHT VERIFIED ACROSS ALL LANGUAGES.');
  console.log('====================================================\n');
  process.exit(0);
} else {
  console.error(`  FAILURES DETECTED (${errors.length} errors):`);
  errors.forEach(e => console.error(`    - ${e}`));
  console.log('====================================================\n');
  process.exit(1);
}

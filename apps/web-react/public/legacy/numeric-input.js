/* ============================================================
   Openfund — numeric input normalization (UI boundary only)

   Converts what a person types or pastes into a price field into a plain
   ASCII decimal string BEFORE the existing validation and trading logic
   see it. Nothing here rounds, rescales or validates prices; the decimal
   text is kept digit-for-digit so no floating-point step changes it.

   Accepted digits: ASCII 0-9, Extended Arabic-Indic (Persian) digits
   U+06F0…U+06F9 and Arabic-Indic digits U+0660…U+0669.

   '.' and the Arabic separator U+066B are decimal separators in every
   language (the terminal fills its own fields with '.'). A comma is the
   decimal separator in ru, es, fr and de, and a thousands separator
   elsewhere. With both '.' and ',' in one number, the last one is the
   decimal separator. A thousands separator (also U+066C and spaces) is
   accepted only in complete groups of three digits, so 1,5 is refused
   where a comma groups digits, never read as 15.

   One number is ambiguous: 1,000 in a comma-decimal language is one to its
   grammar and one thousand to many traders. It is refused with its own
   error and the person writes 1000 or 1.0. Bidi control marks pasted from
   RTL text are ignored. Anything else (letters, signs, exponents) is
   rejected — never silently "fixed". src/data/decimalInput.ts is the same
   parser for the website; a test compares the two.

   API (window.OpenfundNumericInput):
     normalizeDigits(text) → text with Persian/Arabic digits as ASCII
     parseDecimal(raw, { lang }) →
       { ok: true, empty: true }                    blank input
       { ok: true, text: '3995.5', value: 3995.5 }  valid
       { ok: false, error: 'invalid_number' }       rejected
       { ok: false, error: 'ambiguous_number' }     1,000 in ru, es, fr, de
   ============================================================ */
(function (global) {
  'use strict';
  const FA0 = 0x06F0, AR0 = 0x0660;
  const BIDI = /[‎‏‪-‮⁦-⁩؜]/g;

  function normalizeDigits(text) {
    let out = '';
    for (const ch of String(text == null ? '' : text)) {
      const c = ch.codePointAt(0);
      if (c >= FA0 && c <= FA0 + 9) out += String(c - FA0);
      else if (c >= AR0 && c <= AR0 + 9) out += String(c - AR0);
      else out += ch;
    }
    return out;
  }

  const commaDecimal = lang => /^(ru|es|fr|de)\b/i.test(String(lang || ''));
  const GROUPED = /^[1-9]\d{0,2}(G\d{3})+$/;
  const INVALID = { ok: false, error: 'invalid_number' };

  function parseDecimal(raw, opts) {
    const s = normalizeDigits(String(raw == null ? '' : raw)).replace(BIDI, '').trim().replace(/،/g, ',');
    if (!s) return { ok: true, empty: true };
    const comma = commaDecimal(opts && opts.lang);
    const count = ch => s.split(ch).length - 1;
    const dots = count('.'), commas = count(','), arabic = count('٫');
    let at = -1; /* index of the decimal separator */
    if (arabic) at = dots || arabic > 1 ? -2 : s.indexOf('٫');
    else if (dots && commas) {
      at = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
      if (count(s[at]) > 1) at = -2;
    } else if (dots === 1) at = s.indexOf('.');
    else if (dots > 1 && !comma) at = -2;
    else if (commas === 1 && comma) {
      if (/^[1-9]\d{0,2},\d{3}$/.test(s)) return { ok: false, error: 'ambiguous_number' };
      at = s.indexOf(',');
    }
    if (at === -2) return INVALID;
    let whole = at < 0 ? s : s.slice(0, at);
    const frac = at < 0 ? '' : s.slice(at + 1);
    if (!/^\d*$/.test(frac)) return INVALID;
    if (!/^\d*$/.test(whole)) {
      whole = whole.replace(/[.,٬\s]/g, 'G');
      if (!GROUPED.test(whole)) return INVALID;
      whole = whole.replace(/G/g, '');
    }
    if (!whole && !frac) return INVALID;
    const text = (whole || '0') + (frac ? '.' + frac : '');
    const value = Number(text);
    return Number.isFinite(value) ? { ok: true, text, value } : INVALID;
  }

  global.OpenfundNumericInput = { normalizeDigits, parseDecimal };
})(typeof window !== 'undefined' ? window : globalThis);

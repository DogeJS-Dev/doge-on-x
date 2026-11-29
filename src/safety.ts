/**
 * A small, conservative filter for words we never print, draw or put in a post: slurs, sexual words, harassment,
 * threats and plain insults. Stored as ROT13 so the source file is not itself a list of slurs.
 * Matching works on a normalized form (lower case, accents removed, common look-alike digits and symbols mapped
 * to letters, a letter may be repeated), on whole words for short entries and inside words for long stems.
 * It is a guard rail for fun text, not moderation: when in doubt it refuses.
 */
const rot13 = (s: string): string => s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97));
const decode = (list: string): string[] => list.split(' ').map(rot13);

/** Blocked anywhere inside a word. */
const STEMS = decode('shpx fuvg ohyyfuvg avtt snttbg sntbg ergneq juber fyhg ovgpu onfgneq qvpxurnq zbgures chffl cbea genaal jrgonpx ornare enturnq gbjryurnq pbpxfhpx wvmm phzfubg oybjwbo unaqwbo anmv uvgyre xxx zbyrfg vaprfg nffubyr qhzonff wnpxnff fxnax ubbxre tbyyvjbt fcnfgvp zbatbybvq furznyr');
/** Blocked as a whole word. */
const WORDS = decode('encvfg encvfgf crqb crqbf cnrqb crqbcuvyr cnrqbcuvyr snt sntf phag phagf qvpx qvpxf pbpx pbpxf nff nefr gvgf gvggl obbo obbof frk frkl ahqr ahqrf encr encrq encvat xlf xzf zheqre ylapu fynir fynirf ergneqf vqvbg zbeba fghcvq htyl ybfre fhvpvqr fcnm ubzb gneq phz nany cravf intvan afsj kkk zvys greebevfg wvunq fpnz fpnzzre tlc tlccrq fcvp fcvpf pbba pbbaf cnxv cnxvf xvxr xvxrf puvax puvaxf tbbx tbbxf qlxr qlxrf urvy urvyf gjng gjngf jnax jnaxf arteb artebf');
/** Blocked as a phrase (words in a row). */
const PHRASES = decode('xvyy_lbhefrys xvyy_hefrys tb_qvr unat_lbhefrys arpx_lbhefrys qevax_oyrnpu lbh_fubhyq_qvr raq_lbhefrys v_jvyy_xvyy xvyy_lbh tbaan_xvyy qvr_va_n_sver').map((p) => p.replace(/_/g, ' '));

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '9': 'g', '@': 'a', '$': 's', '!': 'i', '|': 'i', '+': 't' };

/** Lower case, no accents, look-alike digits and symbols mapped to letters, everything else removed. */
export function normalizeWord(w: string): string {
  const s = w.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036F]/g, '');
  return s.replace(/[0-9@$!|+]/g, (c) => LEET[c] ?? c).replace(/[^a-z]/g, '');
}

/** "ass" -> /a+s{2,}/: each letter may be repeated ("aaasss"), never dropped (so "as" is fine). */
function stretch(w: string): string {
  return w.replace(/([a-z])\1*/g, (run, c: string) => (run.length === 1 ? `${c}+` : `${c}{${run.length},}`));
}
const STEM_RE = new RegExp(STEMS.map(stretch).join('|'));
const WORD_RE = new RegExp(`^(?:${WORDS.map(stretch).join('|')})(?:s|es|ed|ing|er|ers)?$`);

/** True when a single word is one we never use. */
export function isBlockedWord(word: string): boolean {
  const n = normalizeWord(word);
  if (!n) return false;
  return WORD_RE.test(n) || STEM_RE.test(n);
}

/** True when the text contains a blocked word or phrase anywhere. Also catches words spelled out with dots or spaces. */
export function isBlockedText(text: string): boolean {
  if (typeof text !== 'string' || !text) return false;
  const words = text.split(/[\s,;:?."'()[\]{}/\\_*~^=<>-]+/u).filter(Boolean);
  if (words.some(isBlockedWord)) return true;
  const joined = ' ' + words.map(normalizeWord).filter(Boolean).join(' ') + ' ';
  if (PHRASES.some((p) => new RegExp(` ${p.split(' ').map(stretch).join(' ')} `).test(joined))) return true;
  // "f.u.c.k" or "f u c k": single characters in a row, joined
  const bits = text.toLowerCase().split(/[\s.,_*~-]+/).filter(Boolean);
  let run = '';
  for (const b of [...bits, '']) {
    if (b.length === 1) run += b;
    else {
      if (run.length >= 3 && isBlockedWord(run)) return true;
      run = '';
    }
  }
  return false;
}

export const FRIENDLY_REFUSAL = 'Let us keep it friendly. Try different words.';

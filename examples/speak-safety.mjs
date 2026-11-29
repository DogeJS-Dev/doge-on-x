// The word filter in front of doge-speak: unfriendly input is refused as a whole, ordinary words pass.
import { dogeSpeak, FRIENDLY_REFUSAL, isBlockedText, isBlockedWord, normalizeWord } from '@dogejs/xkit';

console.log(normalizeWord('W00W'));            // the form the filter compares
console.log(isBlockedWord('therapist'), isBlockedWord('Scunthorpe'), isBlockedText('gas fees are low today'));
const r = dogeSpeak('you are an idiot', 0, 3);
console.log(r.ok, r.ok ? r.lines : r.reason, r.ok ? '' : r.reason === FRIENDLY_REFUSAL);
console.log(dogeSpeak('', 0, 3));

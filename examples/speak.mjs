// Plain words in, doge-speak out. Same words and round: same lines.
import { dogeSpeak, isBlockedText, wowPost } from '@dogejs/xkit';

const first = dogeSpeak('We launched the new rocket today', 0, 3);
console.log(first.lines);
console.log(dogeSpeak('We launched the new rocket today', 1, 3).lines); // the Shuffle button adds 1
console.log(JSON.stringify(dogeSpeak('We launched the new rocket today', 0, 3)) === JSON.stringify(first));
console.log(dogeSpeak('thanks @someone, see https://example.com', 0, 2).lines); // mentions and links are dropped
console.log(isBlockedText('have a nice day'), wowPost(first.lines[0]));

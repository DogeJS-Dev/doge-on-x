// Post a doge-speak line: the text is kept under 240 (X's count) with the link, cut at a word with "...".
import { dogeSpeak, fitPost, postIntentUrl, wowPost, xLength } from '@dogejs/xkit';

const line = dogeSpeak('Our little bakery sold every croissant before nine this morning', 2, 1).lines[0];
console.log(line, '|', xLength(wowPost(line), 1), 'of 280');
console.log(postIntentUrl({ text: wowPost(line), url: 'https://dogejs.com/x/wow/' }));
const long = fitPost('such words. '.repeat(40), true);
console.log(long.length, xLength(long, 1), long.slice(-16));

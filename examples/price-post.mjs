// The "Post on X" button of the price page: text and link, no image (the person attaches the downloaded card).
import { headline, minorToKoinu, parsePriceText, postIntentUrl, pricePost, tagline } from '@dogejs/xkit';

const p = parsePriceText('A large pizza, $18');
const koinu = minorToKoinu(p.minor, 18_250_000n);
const text = pricePost(headline(p.item, koinu), tagline(koinu));
console.log(text);
console.log(postIntentUrl({ text, url: 'https://dogejs.com/x/price/' }));

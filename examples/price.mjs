// "A coffee, $4.50" in DOGE, with integers only.
import { formatFiat, formatRate, headline, minorToKoinu, parsePriceText, pricePost, tagline } from '@dogejs/xkit';

const rate = 18_250_000n; // priceE8: $0.1825 per DOGE x 1e8 (the page fetches the live rate)
for (const text of ['A coffee, $4.50', 'New sneakers, 120 EUR', 'A rocket launch, $67 million']) {
  const p = parsePriceText(text);
  const koinu = minorToKoinu(p.minor, rate);
  console.log(formatFiat(p.minor, p.currency), '->', headline(p.item, koinu), tagline(koinu));
}
console.log(formatRate(rate, 'USD'));
const p = parsePriceText('A coffee, $4.50'), k = minorToKoinu(p.minor, rate);
console.log(pricePost(headline(p.item, k), tagline(k)));

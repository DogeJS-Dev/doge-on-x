// Prices are read the way people write them, and stay integers: cents in, koinu out.
import { friendlyDoge, minorToKoinu, parsePriceText } from '@dogejs/xkit';

for (const t of ['$4.50', '4,50 €', '£1,234.56', 'Rent 1.234,56 EUR', 'A car, 48k', 'C$ 15', 'free']) {
  const p = parsePriceText(t);
  console.log(JSON.stringify(t).padEnd(22), p ? `${p.minor} ${p.currency} minor units, item "${p.item}"` : 'not a price');
}
// 1 cent at $0.1825 per DOGE, rounded half up to the koinu (1 DOGE = 100,000,000 koinu)
const k = minorToKoinu(1n, 18_250_000n);
console.log(k, 'koinu =', friendlyDoge(k), 'DOGE on the card');

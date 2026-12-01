// Read what people type into a tip-jar form, the way the tip page does.
import { addressHint, addressNetwork, handleHint, looksSecret, parseHandle } from '@dogejs/xkit';

for (const typed of ['@your_handle_goes_here', 'https://twitter.com/your_handle_goes_here/', 'doge js', 'much_too_long_name_here']) {
  const h = parseHandle(typed);
  console.log(JSON.stringify(typed), '->', h ?? handleHint(typed));
}
for (const typed of ['DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L', 'nUCAGGgZEPN1QyknmQe1oAku817bQAFKFt', 'DH5yaieqoZN36fDVciNyRueRGvGLR3mr7', 'bc1qexampleexampleexample']) {
  console.log(typed.slice(0, 12) + '...', '->', addressNetwork(typed) ?? addressHint(typed));
}
// A pasted recovery phrase or private key is recognised so the page can clear it and never keep it.
console.log(looksSecret('abandon ability able about above absent absorb abstract absurd abuse access accident'));

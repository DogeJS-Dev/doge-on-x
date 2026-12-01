// Build a post-composer link: X opens with the text filled in, the person presses Post.
import { addressNetwork, pinnedPost, postIntentUrl, tipLink, xLength } from '@dogejs/xkit';

const address = 'DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L';
const url = tipLink({ handle: 'your_handle_goes_here', address, network: addressNetwork(address) });
const text = pinnedPost();

console.log(text);
console.log('counts as', xLength(text, 1), 'of 280'); // X counts every link as 23
console.log(postIntentUrl({ text, url }));

try {
  postIntentUrl({ text: 'wow '.repeat(80) });
} catch (e) {
  console.log('refused:', e.message);
}

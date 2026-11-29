// What the header's QR code holds, and the post that shows the new header off.
import { addressNetwork, bioLine, postIntentUrl, profilePost, profileUrl, tipLink } from '@dogejs/xkit';

const address = 'nUCAGGgZEPN1QyknmQe1oAku817bQAFKFt'; // a test network address
const record = { handle: 'dogejs_demo', address, network: addressNetwork(address) };
console.log('QR code ->', tipLink(record));
console.log('bio     ->', bioLine(record));
console.log('profile ->', profileUrl(record.handle));
console.log(postIntentUrl({ text: profilePost(), url: tipLink(record) }));

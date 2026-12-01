// Build an X tip-jar link, the bio line, and read the link back.
import { addressNetwork, bioLine, decodeLink, encodeRecord, parseHandle, tipLink } from '@dogejs/xkit';

const handle = parseHandle('https://x.com/your_handle_goes_here'); // also "@your_handle_goes_here" or "your_handle_goes_here"
const address = 'DH5yaieqoZN36fDVciNyRueRGvGLR3mr7L';
const record = { handle, address, network: addressNetwork(address) }; // "mainnet"

console.log(encodeRecord(record)); // the part after "#"
console.log(tipLink(record));      // the page fans open
console.log(bioLine(record));      // what goes in the X bio

const read = decodeLink(tipLink(record));
console.log(read.ok, read.record.handle, read.record.network);

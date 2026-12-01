// The proof post: only a status link from the same account is accepted.
import { parseHandle, parsePostUrl, postUrl } from '@dogejs/xkit';

const handle = parseHandle('@your_handle_goes_here');
for (const link of [
  'https://x.com/your_handle_goes_here/status/1862001234567890123?s=20',
  'twitter.com/YOUR_HANDLE_GOES_HERE/status/1862001234567890123',
  'https://x.com/example_other_account/status/1862001234567890123',
  'https://x.com.example.net/your_handle_goes_here/status/1',
]) console.log(JSON.stringify(parsePostUrl(link, handle)));
console.log(postUrl(handle, '1862001234567890123'));

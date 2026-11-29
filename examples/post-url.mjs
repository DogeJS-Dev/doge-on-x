// The proof post: only a status link from the same account is accepted.
import { parseHandle, parsePostUrl, postUrl } from '@dogejs/xkit';

const handle = parseHandle('@DogeJS_Demo');
for (const link of [
  'https://x.com/dogejs_demo/status/1862001234567890123?s=20',
  'twitter.com/DOGEJS_DEMO/status/1862001234567890123',
  'https://x.com/someone_else/status/1862001234567890123',
  'https://x.com.example.net/dogejs_demo/status/1',
]) console.log(JSON.stringify(parsePostUrl(link, handle)));
console.log(postUrl(handle, '1862001234567890123'));

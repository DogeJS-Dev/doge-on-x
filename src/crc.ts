let TABLE: Uint32Array | undefined;

/** CRC-32 (IEEE) of bytes. Catches links that were cut or garbled; it is not a signature. */
export function crc32(bytes: Uint8Array): number {
  if (!TABLE) {
    TABLE = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      TABLE[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (const b of bytes) c = (TABLE[(c ^ b) & 255] as number) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** CRC-32 of a string's UTF-8 bytes as 8 lowercase hex digits. */
export function crcHex(s: string): string {
  return crc32(new TextEncoder().encode(s)).toString(16).padStart(8, '0');
}

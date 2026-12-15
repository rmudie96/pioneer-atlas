// Small ZIP32 writer for the fixed set of UTF-8 Atlas tables. No third-party service.
const encoder = new TextEncoder();
const checksums = Uint32Array.from({length: 256}, (_, index) => {
  let n = index;
  for (let bit = 0; bit < 8; bit++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
  return n;
});

export async function zipTables(files: Record<string, string>) {
  const parts: BlobPart[] = [], central: BlobPart[] = [];
  let offset = 0, dirSize = 0;
  for (const [filename, text] of Object.entries(files)) {
    const name = encoder.encode(filename), raw = encoder.encode(text);
    let crc = -1;
    for (const byte of raw) crc = checksums[(crc ^ byte) & 255] ^ (crc >>> 8);
    let body = raw, method = 0;
    try {
      const stream = new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate-raw"));
      body = new Uint8Array(await new Response(stream).arrayBuffer());
      method = 8;
    } catch { /* Older browsers can still save uncompressed ZIP entries. */ }
    const header = new DataView(new ArrayBuffer(30));
    header.setUint32(0, 0x04034b50, true);
    header.setUint16(4, 20, true);
    header.setUint16(6, 0x800, true);
    header.setUint16(8, method, true);
    header.setUint16(12, 33, true);
    header.setUint32(14, ~crc, true);
    header.setUint32(18, body.length, true);
    header.setUint32(22, raw.length, true);
    header.setUint16(26, name.length, true);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    new Uint8Array(entry.buffer, 6).set(new Uint8Array(header.buffer, 4));
    entry.setUint32(42, offset, true);
    parts.push(header, name, body);
    central.push(entry, name);
    offset += 30 + name.length + body.length;
    dirSize += 46 + name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, central.length / 2, true);
  end.setUint16(10, central.length / 2, true);
  end.setUint32(12, dirSize, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end], {type: "application/zip"});
}


// Minimal .gz / .tar.gz reader for the word-list script (no dependencies).
import { gunzipSync } from 'node:zlib';

/** Turn downloaded or saved bytes into text, unpacking .gz and .tar.gz if needed. */
export function bytesToText(buf) {
  let data = Buffer.from(buf);
  if (data[0] === 0x1f && data[1] === 0x8b) data = gunzipSync(data);
  if (isTar(data)) {
    const files = readTar(data).filter((f) => f.size > 0);
    const pick = files.find((f) => /\.jsonl?$/i.test(f.name)) ?? files.sort((a, b) => b.size - a.size)[0];
    if (!pick) throw new Error('The archive is empty.');
    return pick.content.toString('utf8');
  }
  return data.toString('utf8');
}

function isTar(buf) {
  return buf.length >= 512 && buf.toString('latin1', 257, 262) === 'ustar';
}

function readTar(buf) {
  const files = [];
  let off = 0;
  while (off + 512 <= buf.length) {
    const header = buf.subarray(off, off + 512);
    if (header.every((b) => b === 0)) break;
    const name = header.toString('utf8', 0, 100).replace(/\0.*$/s, '');
    const prefix = header.toString('utf8', 345, 500).replace(/\0.*$/s, '');
    const size = parseInt(header.toString('latin1', 124, 136).replace(/\0.*$/s, '').trim() || '0', 8);
    const type = String.fromCharCode(header[156] || 48);
    const start = off + 512;
    if (type === '0' || type === '\0') {
      files.push({ name: prefix ? `${prefix}/${name}` : name, size, content: buf.subarray(start, start + size) });
    }
    off = start + Math.ceil(size / 512) * 512;
  }
  return files;
}

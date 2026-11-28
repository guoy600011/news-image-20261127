// Friday 27 November 2026, the world's news in a single picture.
//
// What this program does: entry.png (a 1024x1024 infographic rendered from
// news.html) is the whole entry. Running this file copies it into the output
// directory the grader reads, then prints a short manifest of the eight
// stories the picture carries and warns on stderr if the picture ever breaks
// the gate's size limits (1 MiB, 1024x1024), so a bad export is caught by a
// local run instead of by the gate.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const GATE = { maxBytes: 1_048_576, maxWidth: 1024, maxHeight: 1024 };

// The eight stories on the front page, in the order the picture prints them.
const HEADLINES = [
  'Freighter hit in the Gulf of Oman; drones strike Kuwait',
  'Russian strikes pound Ukraine as grain truce is proposed',
  'EU summit ends with no budget deal; €45B loan deferred',
  'COP31 closes without an agreement',
  'Thanksgiving storm leaves 724,000 without power',
  'Hung parliament in New Zealand',
  'Mine flood in Indonesia kills 13',
  'Kim orders nuclear expansion as Putin launches a submarine',
];

const pictureUrl = new URL('./entry.png', import.meta.url);
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
copyFileSync(pictureUrl, join(outDir, 'entry.png'));

// The copy is the entry: prove it landed whole before reporting success.
// A short copy or a swapped file would hand the judge a different picture
// than the one that was checked, so compare length and a rolling checksum.
const landed = readFileSync(join(outDir, 'entry.png'));
const source = readFileSync(pictureUrl);
if (landed.length !== source.length || checksum(landed) !== checksum(source)) {
  throw new Error(`copied entry.png does not match the source (${landed.length} of ${source.length} bytes landed)`);
}

function checksum(b: Buffer): number {
  let h = 0;
  for (let i = 0; i < b.length; i++) h = (h * 31 + b[i]!) >>> 0;
  return h;
}

const bytes = source;
const size = pngOrJpegSize(bytes);
console.log(`entry.png: ${statSync(pictureUrl).size} bytes, ${size ? `${size.width}x${size.height}` : 'size unreadable'}`);
console.log(`front page, Friday 27 November 2026 — ${HEADLINES.length} stories:`);
HEADLINES.forEach((h, i) => console.log(`  ${i + 1}. ${h}`));

for (const problem of gateProblems(bytes.length, size)) console.error(`gate: ${problem}`);

function gateProblems(byteCount: number, size: { width: number; height: number } | null): string[] {
  const problems: string[] = [];
  if (byteCount > GATE.maxBytes) problems.push(`entry.png is ${byteCount} bytes, over the ${GATE.maxBytes}-byte cap`);
  if (size === null) problems.push('entry.png is neither a readable PNG nor a readable JPEG');
  else if (size.width > GATE.maxWidth || size.height > GATE.maxHeight) problems.push(`entry.png is ${size.width}x${size.height}, over the ${GATE.maxWidth}x${GATE.maxHeight} cap`);
  return problems;
}

// Width and height from the picture's own header bytes: a PNG carries them
// in its IHDR chunk, a JPEG in its first start-of-frame segment.
function pngOrJpegSize(b: Buffer): { width: number; height: number } | null {
  const isPng = b.length > 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  if (isPng) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let at = 2;
    while (at + 4 <= b.length && b[at] === 0xff) {
      const marker = b[at + 1]!;
      const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isFrame) return { width: b.readUInt16BE(at + 7), height: b.readUInt16BE(at + 5) };
      if (marker === 0xd9 || marker === 0xda) break;
      at += marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8) ? 2 : 2 + b.readUInt16BE(at + 2);
    }
  }
  return null;
}

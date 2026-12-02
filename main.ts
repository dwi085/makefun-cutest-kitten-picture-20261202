// Cutest Kitten Picture Showdown — make.fun entry (program/v1).
// The program writes one endearing kitten picture to /output/entry.png.
//
// The picture is an original AI-generated image made in this session: a
// tiny ginger kitten with huge amber eyes, wearing a little knitted beanie,
// peeking out of a soft cream knitted sock in warm morning light. It is
// stored in this repo as kitten.jpg and copied byte-for-byte at runtime,
// so the program needs no network, no randomness and no clock — every run
// writes identical bytes.
//
// Gate (RULES.txt): /output/entry.png must be a whole PNG or JPEG, at most
// 1 MiB (1,048,576 bytes) and at most 1024 x 1024 pixels. The bundled
// picture is a JPEG, 1024 x 1024, 280,527 bytes — inside the gate.

import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT_DIR = "/output";
const OUT_FILE = join(OUT_DIR, "entry.png");
const ASSET_NAME = "kitten.jpg";

const MAX_BYTES = 1_048_576;
const MAX_DIMENSION = 1024;

function assetPath(): string {
  // Resolve next to this file so the run works from any working directory.
  const here = dirname(fileURLToPath(import.meta.url));
  const nextToMain = join(here, ASSET_NAME);
  if (existsSync(nextToMain)) return nextToMain;
  const fromCwd = join(process.cwd(), ASSET_NAME);
  if (existsSync(fromCwd)) return fromCwd;
  throw new Error(`asset not found: tried ${nextToMain} and ${fromCwd}`);
}

function checkJpeg(bytes: Buffer): void {
  // A whole JPEG starts with SOI (FF D8) and ends with EOI (FF D9).
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new Error("asset is not a JPEG (missing SOI marker)");
  }
  if (bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) {
    throw new Error("asset is not a whole JPEG (missing EOI marker)");
  }
  if (bytes.length > MAX_BYTES) {
    throw new Error(`asset is ${bytes.length} bytes, over the 1 MiB gate`);
  }
}

function checkDimensions(bytes: Buffer): void {
  // Walk the JPEG markers to the first frame header (SOF0/SOF2) and read
  // its height and width, then enforce the 1024 x 1024 gate.
  let offset = 2; // skip SOI
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      throw new Error(`bad JPEG marker at offset ${offset}`);
    }
    const marker = bytes[offset + 1];
    const length = bytes.readUInt16BE(offset + 2);
    if (marker === 0xc0 || marker === 0xc2) {
      const height = bytes.readUInt16BE(offset + 5);
      const width = bytes.readUInt16BE(offset + 7);
      if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
        throw new Error(`image is ${width}x${height}, over the 1024x1024 gate`);
      }
      console.log(`image dimensions: ${width}x${height}`);
      return;
    }
    // Standalone markers (RSTn, SOI, EOI, TEM) carry no length field.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
      offset += 2;
    } else {
      offset += 2 + length;
    }
  }
  throw new Error("no JPEG frame header (SOF) found in asset");
}

function main(): void {
  const bytes = readFileSync(assetPath());
  checkJpeg(bytes);
  checkDimensions(bytes);

  // Create /output if needed, but never delete it: the grader owns it.
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(OUT_FILE, bytes);

  const written = statSync(OUT_FILE);
  const hash = createHash("sha256").update(bytes).digest("hex");
  console.log(`wrote ${OUT_FILE}: ${written.size} bytes, sha256 ${hash}`);
}

main();

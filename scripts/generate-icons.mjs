import fs from "fs";
import zlib from "zlib";

function crc32(buf) {
  let table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c;
  }
  let crc = 0 ^ (-1);
  for (let i = 0; i < buf.length; i++) {
    crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xff];
  }
  return (crc ^ (-1)) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcVal = crc32(crcInput);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crcVal, 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function createPng(size) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(size, 0);
  ihdrData.writeUInt32BE(size, 4);
  ihdrData[8] = 8; // 8 bits
  ihdrData[9] = 6; // RGBA
  ihdrData[10] = 0;
  ihdrData[11] = 0;
  ihdrData[12] = 0;
  const ihdr = makeChunk("IHDR", ihdrData);

  // Generate pixels (emerald green #10b981 background with rounded corners)
  const rowSize = 1 + size * 4;
  const rawData = Buffer.alloc(rowSize * size);

  const radius = size * 0.22;
  const cx1 = radius, cy1 = radius;
  const cx2 = size - radius, cy2 = size - radius;

  for (let y = 0; y < size; y++) {
    const rowOffset = y * rowSize;
    rawData[rowOffset] = 0; // Filter none
    for (let x = 0; x < size; x++) {
      const pxOffset = rowOffset + 1 + x * 4;
      // Check rounded corner distance
      let inside = true;
      let dx = 0, dy = 0;
      if (x < cx1 && y < cy1) { dx = cx1 - x; dy = cy1 - y; }
      else if (x > cx2 && y < cy1) { dx = x - cx2; dy = cy1 - y; }
      else if (x < cx1 && y > cy2) { dx = cx1 - x; dy = y - cy2; }
      else if (x > cx2 && y > cy2) { dx = x - cx2; dy = y - cy2; }

      if (dx * dx + dy * dy > radius * radius) {
        inside = false;
      }

      if (inside) {
        // Emerald gradient: #10B981 (16, 185, 129) to #059669 (5, 150, 105)
        const factor = y / size;
        rawData[pxOffset] = Math.round(16 * (1 - factor) + 5 * factor);
        rawData[pxOffset + 1] = Math.round(185 * (1 - factor) + 150 * factor);
        rawData[pxOffset + 2] = Math.round(129 * (1 - factor) + 105 * factor);
        rawData[pxOffset + 3] = 255;
      } else {
        rawData[pxOffset] = 0;
        rawData[pxOffset + 1] = 0;
        rawData[pxOffset + 2] = 0;
        rawData[pxOffset + 3] = 0;
      }
    }
  }

  const deflated = zlib.deflateSync(rawData);
  const idat = makeChunk("IDAT", deflated);
  const iend = makeChunk("IEND", Buffer.alloc(0));

  return Buffer.concat([sig, ihdr, idat, iend]);
}

fs.writeFileSync("public/icon-192.png", createPng(192));
fs.writeFileSync("public/icon-512.png", createPng(512));
fs.writeFileSync("public/favicon.ico", createPng(64));
console.log("Generated public/icon-192.png, public/icon-512.png, and public/favicon.ico successfully!");


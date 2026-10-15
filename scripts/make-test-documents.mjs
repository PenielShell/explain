import {writeFileSync} from "node:fs";
import zlib from "node:zlib";

// Minimal single-page PDF with Helvetica text. No dependencies.
function makePdf(lines) {
  const esc = (s) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  let content = "BT\n/F1 11 Tf\n50 790 Td\n15 TL\n";
  for (const line of lines) content += `(${esc(line)}) Tj T*\n`;
  content += "ET\n";

  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}endstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [];
  objs.forEach((o, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });

  const xrefAt = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) pdf += `${String(off).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}

// A synthetic German authority letter.
writeFileSync(process.argv[2], makePdf([
  "Jobcenter Musterstadt",
  "Behoerdenstrasse 12, 12345 Musterstadt",
  "",
  "Frau Erika Muster",
  "Beispielweg 3",
  "12345 Musterstadt",
  "",
  "Musterstadt, 05.10.2026",
  "Aktenzeichen: 1234/567890",
  "",
  "Aufforderung zur Mitwirkung",
  "",
  "Sehr geehrte Frau Muster,",
  "",
  "gemaess Paragraph 60 Abs. 1 SGB I sind Sie verpflichtet, die fuer die",
  "Leistung erheblichen Tatsachen anzugeben. Die von Ihnen eingereichten",
  "Unterlagen sind unvollstaendig.",
  "",
  "Wir fordern Sie auf, die fehlenden Einkommensnachweise fuer den",
  "Zeitraum 01.01.2026 bis 31.03.2026 bis zum 28.10.2026 nachzureichen.",
  "",
  "Ausserdem besteht eine offene Forderung in Hoehe von 487,50 EUR.",
  "",
  "Sollten Sie dieser Aufforderung nicht fristgerecht nachkommen, kann die",
  "Leistung gemaess Paragraph 66 SGB I ganz oder teilweise entzogen werden.",
  "",
  "Mit freundlichen Gruessen",
  "Sachgebiet Leistungen",
]));
console.log("wrote", process.argv[2]);

// A plainly unreadable image: a flat grey PNG with no text at all.
function makePng(w, h, grey) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = raw[o + 1] = raw[o + 2] = grey;
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
let T = null;
function crc32(buf) {
  if (!T) { T = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c; } }
  let c = 0xffffffff;
  for (const b of buf) c = T[(c ^ b) & 0xff] ^ (c >>> 8);
  return c ^ 0xffffffff;
}
writeFileSync(process.argv[3], makePng(240, 240, 180));
console.log("wrote", process.argv[3]);

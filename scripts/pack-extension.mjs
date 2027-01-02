// Makes the one zip that the Chrome Web Store and Edge Add-ons both take. node scripts/pack-extension.mjs
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { crc32, deflateRawSync } from "node:zlib";

const { version } = JSON.parse(readFileSync("extension/manifest.json", "utf8"));
const files = readdirSync("extension", { recursive: true, withFileTypes: true })
  .filter(f => f.isFile() && f.name !== "README.md")
  .map(f => `${f.parentPath}/${f.name}`.replaceAll("\\", "/"))
  .sort();

const parts = [];
const index = [];
let at = 0;
for (const file of files) {
  const data = readFileSync(file);
  const packed = deflateRawSync(data, { level: 9 });
  const name = Buffer.from(file.slice("extension/".length));
  const head = Buffer.alloc(26);
  head.writeUInt16LE(20, 0); // version needed
  head.writeUInt16LE(8, 4); // deflate
  head.writeUInt16LE(0x21, 8); // 1 January 1980, so the same files always make the same zip
  head.writeUInt32LE(crc32(data), 10);
  head.writeUInt32LE(packed.length, 14);
  head.writeUInt32LE(data.length, 18);
  head.writeUInt16LE(name.length, 22);
  parts.push(Buffer.from("PK\x03\x04", "latin1"), head, name, packed);
  const tail = Buffer.alloc(14);
  tail.writeUInt32LE(at, 10);
  index.push(Buffer.from("PK\x01\x02\x14\x00", "latin1"), head, tail, name);
  at += 4 + head.length + name.length + packed.length;
}
const list = Buffer.concat(index);
const end = Buffer.alloc(22);
end.write("PK\x05\x06", "latin1");
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(list.length, 12);
end.writeUInt32LE(at, 16);
mkdirSync("dist", { recursive: true });
const out = `dist/hexacv-extension-${version}.zip`;
writeFileSync(out, Buffer.concat([...parts, list, end]));
console.log(`${out}: ${files.length} files`);

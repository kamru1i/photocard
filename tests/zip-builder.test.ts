import { describe, expect, it } from "vitest";
import { buildZipArchive, crc32 } from "../src/core/zip-builder.ts";

describe("In-House PKZIP STORE Builder", () => {
  it("matches the standard IEEE 802.3 CRC-32 test vector", () => {
    const input = new TextEncoder().encode("123456789");
    expect(crc32(input)).toBe(0xcbf43926);
  });

  it("packs multiple entries including UTF-8 filenames into a valid PKZIP archive", () => {
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    const files = [
      { name: "01-delivery.png", data: encoder.encode("fake-png-bytes-one") },
      { name: "02-রিভিউ.jpg", data: encoder.encode("fake-jpg-payload-two-12345") },
    ];

    const archive = buildZipArchive(files);
    const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);

    // Local file header signature at offset 0
    expect(view.getUint32(0, true)).toBe(0x04034b50);

    // Verify EOCD record at tail (last 22 bytes with 0-byte comment)
    const eocdOffset = archive.length - 22;
    expect(view.getUint32(eocdOffset, true)).toBe(0x06054b50);
    expect(view.getUint16(eocdOffset + 10, true)).toBe(2); // total entries

    // Walk local entries and verify exact names, flags, CRC, and payloads
    let offset = 0;
    for (const file of files) {
      expect(view.getUint32(offset, true)).toBe(0x04034b50);
      expect(view.getUint16(offset + 6, true)).toBe(0x0800); // UTF-8 flag
      expect(view.getUint16(offset + 8, true)).toBe(0); // STORE method
      expect(view.getUint32(offset + 14, true)).toBe(crc32(file.data));
      const size = view.getUint32(offset + 22, true);
      const nameLen = view.getUint16(offset + 26, true);
      const name = decoder.decode(archive.slice(offset + 30, offset + 30 + nameLen));
      const payload = archive.slice(offset + 30 + nameLen, offset + 30 + nameLen + size);

      expect(name).toBe(file.name);
      expect(Array.from(payload)).toEqual(Array.from(file.data));

      offset += 30 + nameLen + size;
    }

    // Central directory starts immediately after local entries
    expect(view.getUint32(offset, true)).toBe(0x02014b50);
  });
});

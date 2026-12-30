export interface ZipEntryInput {
  name: string;
  data: Uint8Array;
  modifiedAt?: Date;
}

const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  CRC32_TABLE[i] = c >>> 0;
}

/**
 * Standard IEEE 802.3 CRC-32 checksum.
 */
export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function toDosTimeDate(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, Math.min(2107, date.getFullYear()));
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);

  const dosTime = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);
  return { dosTime, dosDate };
}

/**
 * Builds a standard PKZIP 2.0 STORE (uncompressed) archive in memory.
 * STORE mode is ideal and fast for already-compressed images (PNG, JPEG, WebP).
 */
export function buildZipArchive(entries: ZipEntryInput[]): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const prepared = entries.map((entry) => {
    const safeName = entry.name.replace(/\\/g, "/").replace(/^\/+/, "");
    const nameBytes = encoder.encode(safeName);
    const { dosTime, dosDate } = toDosTimeDate(entry.modifiedAt ?? new Date());
    const checksum = crc32(entry.data);
    return {
      nameBytes,
      data: entry.data,
      checksum,
      dosTime,
      dosDate,
      offset: 0,
    };
  });

  let localSize = 0;
  let centralSize = 0;
  for (const item of prepared) {
    localSize += 30 + item.nameBytes.length + item.data.length;
    centralSize += 46 + item.nameBytes.length;
  }

  const totalSize = localSize + centralSize + 22;
  const buffer = new ArrayBuffer(totalSize);
  const out = new Uint8Array(buffer);
  const view = new DataView(buffer);

  let pos = 0;
  for (const item of prepared) {
    item.offset = pos;

    // Local File Header
    view.setUint32(pos, 0x04034b50, true);
    pos += 4;
    view.setUint16(pos, 20, true); // version needed to extract (2.0)
    pos += 2;
    view.setUint16(pos, 0x0800, true); // general purpose bit flag (UTF-8)
    pos += 2;
    view.setUint16(pos, 0, true); // compression method: STORE
    pos += 2;
    view.setUint16(pos, item.dosTime, true);
    pos += 2;
    view.setUint16(pos, item.dosDate, true);
    pos += 2;
    view.setUint32(pos, item.checksum, true);
    pos += 4;
    view.setUint32(pos, item.data.length, true); // compressed size
    pos += 4;
    view.setUint32(pos, item.data.length, true); // uncompressed size
    pos += 4;
    view.setUint16(pos, item.nameBytes.length, true);
    pos += 2;
    view.setUint16(pos, 0, true); // extra field length
    pos += 2;

    out.set(item.nameBytes, pos);
    pos += item.nameBytes.length;
    out.set(item.data, pos);
    pos += item.data.length;
  }

  const centralDirStart = pos;
  for (const item of prepared) {
    // Central Directory File Header
    view.setUint32(pos, 0x02014b50, true);
    pos += 4;
    view.setUint16(pos, 20, true); // version made by
    pos += 2;
    view.setUint16(pos, 20, true); // version needed to extract
    pos += 2;
    view.setUint16(pos, 0x0800, true); // UTF-8 flag
    pos += 2;
    view.setUint16(pos, 0, true); // method: STORE
    pos += 2;
    view.setUint16(pos, item.dosTime, true);
    pos += 2;
    view.setUint16(pos, item.dosDate, true);
    pos += 2;
    view.setUint32(pos, item.checksum, true);
    pos += 4;
    view.setUint32(pos, item.data.length, true);
    pos += 4;
    view.setUint32(pos, item.data.length, true);
    pos += 4;
    view.setUint16(pos, item.nameBytes.length, true);
    pos += 2;
    view.setUint16(pos, 0, true); // extra field length
    pos += 2;
    view.setUint16(pos, 0, true); // file comment length
    pos += 2;
    view.setUint16(pos, 0, true); // disk number start
    pos += 2;
    view.setUint16(pos, 0, true); // internal file attrs
    pos += 2;
    view.setUint32(pos, 0, true); // external file attrs
    pos += 4;
    view.setUint32(pos, item.offset, true); // relative offset of local header
    pos += 4;

    out.set(item.nameBytes, pos);
    pos += item.nameBytes.length;
  }

  // End of Central Directory Record
  view.setUint32(pos, 0x06054b50, true);
  pos += 4;
  view.setUint16(pos, 0, true); // disk number
  pos += 2;
  view.setUint16(pos, 0, true); // disk where central dir starts
  pos += 2;
  view.setUint16(pos, prepared.length, true); // entries on this disk
  pos += 2;
  view.setUint16(pos, prepared.length, true); // total entries
  pos += 2;
  view.setUint32(pos, centralSize, true);
  pos += 4;
  view.setUint32(pos, centralDirStart, true);
  pos += 4;
  view.setUint16(pos, 0, true); // comment length

  return out;
}

/**
 * Convenience helper converting a list of Blobs into a downloadable ZIP Blob.
 */
export async function buildZipBlob(
  entries: Array<{ name: string; blob: Blob }>
): Promise<Blob> {
  const byteEntries: ZipEntryInput[] = await Promise.all(
    entries.map(async (entry) => ({
      name: entry.name,
      data: new Uint8Array(await entry.blob.arrayBuffer()),
    }))
  );

  const archive = buildZipArchive(byteEntries);
  return new Blob([archive], { type: "application/zip" });
}

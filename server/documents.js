import fs from "node:fs/promises";
import path from "node:path";
import * as vercelBlob from "@vercel/blob";

/** Looks at the file itself: names and types sent by a browser can be anything. */
export function detectType(bytes) {
  const starts = (...values) => values.every((value, index) => bytes[index] === value);
  if (starts(0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  return null;
}

export function fileDocuments(directory) {
  const at = (id) => path.join(directory, id);
  return {
    save: async (id, bytes) => { await fs.mkdir(directory, { recursive: true }); await fs.writeFile(at(id), bytes, { mode: 0o600 }); },
    read: (id) => fs.readFile(at(id)),
    remove: (id) => fs.rm(at(id), { force: true })
  };
}

export function blobDocuments(folder) {
  const at = (id) => `${folder}/documents/${id}`;
  return {
    save: (id, bytes, contentType) => vercelBlob.put(at(id), bytes, { access: "private", contentType, addRandomSuffix: false }),
    read: async (id) => {
      const found = await vercelBlob.get(at(id), { access: "private", useCache: false });
      if (!found) throw new Error("Document missing from storage");
      return Buffer.from(await new Response(found.stream).arrayBuffer());
    },
    remove: (id) => vercelBlob.del(at(id))
  };
}

import * as vercelBlob from "@vercel/blob";
import { withCollections } from "./collections.js";

const MAX_ATTEMPTS = 8;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The same interface as createStore, kept in a private Vercel Blob store.
 * Several copies of the server can run at once, so each save only succeeds if
 * nobody else saved since we read. Otherwise the change is redone on fresh data.
 */
export function createBlobStore({ pathname = "sherise/store.json", client = vercelBlob } = {}) {
  async function load() {
    // Ask for it uncompressed: compression turns the version label "x" into W/"x",
    // which a conditional save then never matches.
    const found = await client.get(pathname, { access: "private", useCache: false, headers: { "accept-encoding": "identity" } });
    if (!found) return { data: withCollections(), etag: null };
    return { data: withCollections(await new Response(found.stream).json()), etag: found.blob.etag.replace(/^W\//, "") };
  }

  return {
    read: async (reader) => reader((await load()).data),
    update: async (change) => {
      for (let attempt = 1; ; attempt += 1) {
        const { data, etag } = await load();
        const result = await change(data);
        try {
          await client.put(pathname, JSON.stringify(data), {
            access: "private",
            contentType: "application/json",
            addRandomSuffix: false,
            ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false })
          });
          return result;
        } catch (error) {
          const conflict = error instanceof vercelBlob.BlobPreconditionFailedError || (!etag && (await load()).etag);
          if (!conflict || attempt === MAX_ATTEMPTS) throw error;
          await pause(Math.random() * 60 * attempt);
        }
      }
    }
  };
}

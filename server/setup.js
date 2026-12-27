import path from "node:path";
import { createBlobStore } from "./blobStore.js";
import { blobDocuments, fileDocuments } from "./documents.js";
import { createPgStore } from "./pgStore.js";
import { createStore } from "./store.js";

/** Picks storage from the settings: Postgres if there is one, else private Blob, else a local file. */
export function chooseStorage({ dataFolder, seedPath, env = process.env }) {
  const url = env.DATABASE_URL_POOLED || env.DATABASE_URL || env.POSTGRES_URL;
  const onBlob = Boolean(env.BLOB_READ_WRITE_TOKEN || env.BLOB_STORE_ID);
  // Previews keep their own data, so trying something out never touches real requests.
  const folder = env.VERCEL_ENV && env.VERCEL_ENV !== "production" ? `sherise-${env.VERCEL_ENV}` : "sherise";
  const documents = onBlob ? blobDocuments(folder) : fileDocuments(path.join(dataFolder, "documents"));
  if (url) return { store: createPgStore({ connectionString: url }), documents, pollSeconds: 4, name: "Postgres" };
  // Blob allows few operations a month on the free plan, so pages check much less often.
  if (onBlob) return { store: createBlobStore({ pathname: `${folder}/store.json` }), documents, pollSeconds: 30, name: "Vercel Blob" };
  return { store: createStore(env.STORE_PATH || path.join(dataFolder, "store.json"), seedPath), documents, pollSeconds: 4, name: "local file" };
}

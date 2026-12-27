import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createApp } from "./app.js";
import { createStore } from "./store.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const production = process.env.NODE_ENV === "production" || process.argv.includes("--production");
const port = Number(process.env.PORT) || 4000;
const generatedKey = process.env.DESK_KEY ? "" : crypto.randomBytes(9).toString("base64url");

const store = createStore(
  process.env.STORE_PATH || path.join(here, "data", "store.json"),
  // Sample requests are for local development only.
  production ? null : path.join(here, "data", "seed.json")
);

const app = createApp({
  store,
  deskKey: process.env.DESK_KEY || generatedKey,
  allowedOrigin: process.env.ALLOWED_ORIGIN
});

// Behind one hosting proxy (Render, Railway...), so limits apply per visitor.
if (process.env.TRUST_PROXY) app.set("trust proxy", Number(process.env.TRUST_PROXY));

const dist = path.join(here, "..", "dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get("/*splat", (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

app.listen(port, () => {
  console.log(`SheRise running on http://localhost:${port}`);
  if (generatedKey) console.log(`Support desk key for this run: ${generatedKey}`);
});

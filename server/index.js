import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { createApp } from "./app.js";
import { companionSettings } from "./companion.js";
import { chooseStorage } from "./setup.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const production = process.env.NODE_ENV === "production" || process.argv.includes("--production");
const port = Number(process.env.PORT) || 4000;
const generatedKey = process.env.DESK_KEY ? "" : crypto.randomBytes(9).toString("base64url");

const dataFolder = path.join(here, "data");
// Sample requests are for local development only.
const { store, documents, pollSeconds, name } = chooseStorage({ dataFolder, seedPath: production ? null : path.join(dataFolder, "seed.json") });

const app = createApp({
  store, documents, pollSeconds,
  deskKey: process.env.DESK_KEY || generatedKey,
  demoPassword: process.env.DEMO_PASSWORD,
  ai: companionSettings(),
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
  console.log(`SheRise running on http://localhost:${port}, saving to ${name}`);
  if (generatedKey) console.log(`Support desk key for this run: ${generatedKey}`);
});

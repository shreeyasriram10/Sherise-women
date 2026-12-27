// Vercel runs the API from here. On any other host, server/index.js is used.
import { createApp } from "../server/app.js";
import { createBlobStore } from "../server/blobStore.js";

const app = createApp({ store: createBlobStore(), deskKey: process.env.DESK_KEY, allowedOrigin: process.env.ALLOWED_ORIGIN });
app.set("trust proxy", 1);

export default app;

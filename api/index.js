// Vercel runs the API from here. On any other host, server/index.js is used.
import { createApp } from "../server/app.js";
import { chooseStorage } from "../server/setup.js";

const { store, documents, pollSeconds } = chooseStorage({ dataFolder: "/tmp" });
const app = createApp({ store, documents, pollSeconds, deskKey: process.env.DESK_KEY, demoPassword: process.env.DEMO_PASSWORD, allowedOrigin: process.env.ALLOWED_ORIGIN });
app.set("trust proxy", 1);

export default app;

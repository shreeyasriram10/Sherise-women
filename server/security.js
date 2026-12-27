import crypto from "node:crypto";

// No 0/O, 1/I/L: the code may be copied by hand.
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function createTrackingCode() {
  const characters = Array.from({ length: 12 }, () => CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)]);
  return characters.join("").replace(/(.{4})(?=.)/g, "$1-");
}

export function normalizeTrackingCode(value) {
  return String(value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function createToken() {
  return crypto.randomBytes(32).toString("base64url");
}

/** Codes and tokens are long and random, so a plain SHA-256 is enough to store them. */
export function hashSecret(value) {
  return crypto.createHash("sha256").update(String(value)).digest("hex");
}

export function secretsMatch(a, b) {
  return crypto.timingSafeEqual(Buffer.from(hashSecret(a)), Buffer.from(hashSecret(b)));
}

/** Small in-memory limiter. Addresses are never written to disk or logged. */
export function rateLimit({ windowMs, max, countOnlyFailures = false }) {
  const hits = new Map();

  return (req, res, next) => {
    const now = Date.now();
    if (hits.size > 5000) {
      for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
    }

    let entry = hits.get(req.ip);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(req.ip, entry);
    }

    if (entry.count >= max) {
      res.set("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
      res.status(429).json({ message: "Too many attempts. Please wait a few minutes. In danger, call 112." });
      return;
    }

    if (countOnlyFailures) {
      res.on("finish", () => {
        if (res.statusCode === 401 || res.statusCode === 404) entry.count += 1;
      });
    } else {
      entry.count += 1;
    }
    next();
  };
}

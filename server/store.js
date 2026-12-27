import fs from "node:fs/promises";
import path from "node:path";

const EMPTY = { volunteers: [], cases: [] };

/**
 * JSON-file store. Changes run one at a time and are written to a temporary
 * file first, so simultaneous requests cannot overwrite each other and a crash
 * cannot leave a half-written file.
 */
export function createStore(filePath, seedPath) {
  let state = null;
  let queue = Promise.resolve();

  async function readJson(target) {
    try {
      return JSON.parse(await fs.readFile(target, "utf-8"));
    } catch (error) {
      if (error.code === "ENOENT") return null;
      throw error;
    }
  }

  async function load() {
    if (!state) {
      const saved = (await readJson(filePath)) ?? (seedPath ? await readJson(seedPath) : null);
      state = { ...structuredClone(EMPTY), ...saved };
    }
    return state;
  }

  async function save(next) {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const temporary = `${filePath}.tmp`;
    await fs.writeFile(temporary, JSON.stringify(next, null, 2), { encoding: "utf-8", mode: 0o600 });
    await fs.rename(temporary, filePath);
  }

  function enqueue(task) {
    const run = queue.then(task);
    queue = run.catch(() => {});
    return run;
  }

  return {
    read: (reader) => enqueue(async () => reader(await load())),
    // The change is made on a copy: if it throws or cannot be saved, nothing changes.
    update: (change) =>
      enqueue(async () => {
        const draft = structuredClone(await load());
        const result = await change(draft);
        await save(draft);
        state = draft;
        return result;
      })
  };
}

import assert from "node:assert/strict";
import test from "node:test";
import { BlobPreconditionFailedError } from "@vercel/blob";
import { createBlobStore } from "../blobStore.js";

function fakeBlob({ weakLabels = false } = {}) {
  let saved = null;
  let version = 0;
  const wait = () => new Promise((resolve) => setTimeout(resolve, 1));
  return {
    get: async (_path, options) => {
      assert.equal(options.access, "private");
      assert.equal(options.useCache, false);
      await wait();
      return saved && { stream: new Response(saved.body).body, blob: { etag: weakLabels ? `W/${saved.etag}` : saved.etag } };
    },
    put: async (_path, body, options) => {
      await wait();
      assert.equal(options.access, "private");
      if (options.ifMatch ? options.ifMatch !== saved?.etag : saved) {
        throw options.ifMatch ? new BlobPreconditionFailedError() : new Error("This blob already exists");
      }
      saved = { body, etag: `"v${(version += 1)}"` };
    }
  };
}

test("saves made at the same moment by different servers are all kept", async () => {
  const client = fakeBlob();
  const servers = [createBlobStore({ client }), createBlobStore({ client }), createBlobStore({ client })];
  await Promise.all(servers.map((store, id) => store.update((data) => { data.cases.push({ id }); })));
  assert.deepEqual((await servers[0].read((data) => data.cases.map((item) => item.id))).sort(), [0, 1, 2]);
});

test("a refused change saves nothing, and storage faults are reported", async () => {
  const client = fakeBlob();
  const store = createBlobStore({ client });
  await assert.rejects(store.update((data) => { data.cases.push({}); throw new Error("no"); }), /no/);
  assert.equal(await store.read((data) => data.cases.length), 0);
  const broken = createBlobStore({ client: { ...client, put: async () => { throw new Error("storage down"); } } });
  await assert.rejects(broken.update(() => {}), /storage down/);
});

test("saving still works when storage compresses the data (regression: deletes failed)", async () => {
  const store = createBlobStore({ client: fakeBlob({ weakLabels: true }) });
  await store.update((data) => { data.cases.push({ id: 1 }); });
  await store.update((data) => { data.cases = []; });
  assert.equal(await store.read((data) => data.cases.length), 0);
});

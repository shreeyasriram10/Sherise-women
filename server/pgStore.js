import pg from "pg";
import { COLLECTIONS, withCollections } from "./collections.js";

const SCHEMA = `
  create table if not exists sherise_records (
    collection text not null,
    id text not null,
    position bigserial,
    data jsonb not null,
    primary key (collection, id)
  )`;
const LOCK = 7411201; // any fixed number: one writer at a time

/** The same interface as createStore, kept in Postgres. One row for each record. */
export function createPgStore({ connectionString, pool = new pg.Pool({ connectionString, max: 3 }) }) {
  let ready = null;
  const prepare = () => (ready ??= pool.query(SCHEMA).catch((error) => { ready = null; throw error; }));

  async function load(client) {
    const { rows } = await client.query("select collection, data from sherise_records order by position");
    const data = {};
    for (const row of rows) (data[row.collection] ??= []).push(row.data);
    return withCollections(data);
  }

  return {
    read: async (reader) => { await prepare(); return reader(await load(pool)); },
    update: async (change) => {
      await prepare();
      const client = await pool.connect();
      try {
        await client.query("begin");
        await client.query("select pg_advisory_xact_lock($1)", [LOCK]);
        const data = await load(client);
        const before = new Map(COLLECTIONS.flatMap((name) => data[name].map((item) => [`${name}/${item.id}`, JSON.stringify(item)])));
        const result = await change(data);
        for (const name of COLLECTIONS) {
          for (const item of data[name]) {
            const key = `${name}/${item.id}`;
            const json = JSON.stringify(item);
            if (before.get(key) !== json) {
              await client.query("insert into sherise_records (collection, id, data) values ($1, $2, $3) on conflict (collection, id) do update set data = excluded.data", [name, item.id, json]);
            }
            before.delete(key);
          }
        }
        for (const key of before.keys()) {
          const cut = key.indexOf("/");
          await client.query("delete from sherise_records where collection = $1 and id = $2", [key.slice(0, cut), key.slice(cut + 1)]);
        }
        await client.query("commit");
        return result;
      } catch (error) {
        await client.query("rollback").catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
    close: () => pool.end()
  };
}

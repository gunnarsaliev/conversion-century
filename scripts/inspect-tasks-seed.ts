// Read-only: what the tasks seed needs to know about the dev DB.
import { getPayload } from "payload";
import config from "@payload-config";

const payload = await getPayload({ config });
const db = payload.db as unknown as { drizzle: { execute: (q: string) => Promise<{ rows: unknown[] }> } };
const sql = async (label: string, query: string) => {
  try {
    console.log(label, JSON.stringify((await db.drizzle.execute(query)).rows));
  } catch (error) {
    console.log(label, "ERR", (error as Error).message);
  }
};
await sql("host", "select inet_server_addr() as ip, current_database() as db");
await sql("migrations", "select name from payload_migrations order by id desc limit 3");
await sql("keys", "select k.id, k.label, k.user_id, u.role from payload_mcp_api_keys k left join users u on u.id = k.user_id");
await sql("users", "select id, first_name, last_name, email is not null as e, role, status from users order by id limit 20");
await sql("offers", "select id, status, client_id from offers where status = 'accepted' limit 5");
await sql("clients", "select id, company_name, status from clients where status = 'active' or id in (45, 75) order by id desc limit 12");
await sql("tasks", "select count(*) from tasks");
process.exit(0);

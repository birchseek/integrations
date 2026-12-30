// Makes the tables and the user. Payload changes the schema on its own only outside production.
import config from "@payload-config";
import { getPayload } from "payload";

const payload = await getPayload({ config });
await payload.create({ collection: "users", data: { email: "admin@example.com", password: "northfield-desk" } as never });
process.exit(0);

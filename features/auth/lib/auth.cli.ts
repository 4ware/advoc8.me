import { createAuth } from "@/features/auth/lib/auth"
import type { Database } from "@/lib/db"

/** Only for `bun run auth:generate`, which reads the config but no data. */
export const auth = createAuth({
  db: {} as Database,
  secret: "only-used-to-generate-the-database-schema",
  baseURL: "http://localhost:3000",
})

import { getAuthEnv } from "@/features/auth/lib/auth"
import { sendReminders } from "@/features/tasks/lib/reminders"
import { getDb } from "@/lib/db"

const result = await sendReminders({ db: getDb(), baseURL: getAuthEnv().BETTER_AUTH_URL })
console.log(`Reminders sent: ${result.sent}, failed: ${result.failed}`)
process.exit(result.failed ? 1 : 0)

import { hashPassword } from '../auth/hash'
import { db, client } from '../db/client'
import { users } from '../db/schema'

async function main(): Promise<void> {
  const [email, password] = process.argv.slice(2)
  if (!email || !password) {
    console.error('Usage: npm run create-user -- <email> <password>')
    process.exitCode = 1
    return
  }

  const passwordHash = await hashPassword(password)
  const [user] = await db
    .insert(users)
    .values({ email: email.toLowerCase(), passwordHash })
    .returning()
  console.log(`Created user ${user.email} (${user.id})`)
}

main()
  .catch((err: unknown) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => client.end())

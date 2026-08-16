import { defineConfig } from 'drizzle-kit'

const connectionString = process.env.DATABASE_URL ?? 'postgres://ereader:ereader_dev_only@localhost:5433/ereader'

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: connectionString
  }
})

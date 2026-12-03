import { defineConfig } from 'prisma/config'

// No datasource: the app never runs migrate or db commands, and prisma generate must work without DATABASE_URL (CI, Docker build).
export default defineConfig({
  schema: 'src/schema.prisma',
})

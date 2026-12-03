import { PrismaPg } from '@prisma/adapter-pg'

import { PrismaClient } from '../generated/prisma/client'

const prismaClientSingleton = () => {
  const prisma = new PrismaClient({
    // TLS comes from the sslmode of DATABASE_URL: unlike Prisma 5's engine (sslmode=prefer by default), pg does not try TLS on its own.
    // Connect and idle timeouts as in Prisma 5 (pg has none otherwise). pg also uses connectionTimeoutMillis to wait for a free
    // connection: 5 s instead of Prisma's 10 s. Its pool holds 10 connections instead of CPUs × 2 + 1.
    adapter: new PrismaPg({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 300_000,
    }),
    log: [
      {
        emit: 'event',
        level: 'query',
      },
      {
        emit: 'stdout',
        level: 'error',
      },
      {
        emit: 'stdout',
        level: 'info',
      },
      {
        emit: 'stdout',
        level: 'warn',
      },
    ],
  })

  // prisma.$on('query', (eventType) => {
  //   console.log('Query: ' + eventType.query)
  //   console.log('Params: ' + eventType.params)
  //   console.log('Duration: ' + eventType.duration + 'ms')
  // })

  return prisma
}

declare global {
  const prismaGlobal: ReturnType<typeof prismaClientSingleton> | undefined
}

// @ts-expect-error
// eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
const prisma = (globalThis.prismaGlobal as PrismaClient) ?? prismaClientSingleton()

export default prisma

if (process.env.NODE_ENV !== 'production') {
  // @ts-expect-error
  globalThis.prismaGlobal = prisma
}

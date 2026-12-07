import { PrismaClient } from "@prisma/client";

// Reuse the Prisma client across hot-reloads in dev to avoid exhausting
// the Supabase connection pool, but bust cache when schema changes.
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaVersion?: number;
};

// Increment version whenever schema changes to bust Next.js dev server cache
const SCHEMA_VERSION = 9;

export const prisma =
  globalForPrisma.prisma && globalForPrisma.prismaVersion === SCHEMA_VERSION
    ? globalForPrisma.prisma
    : (() => {
        const client = new PrismaClient({
          log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
        });
        if (process.env.NODE_ENV !== "production") {
          globalForPrisma.prisma = client;
          globalForPrisma.prismaVersion = SCHEMA_VERSION;
        }
        return client;
      })();


import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

export function criarDb(url = process.env.DATABASE_URL) {
  if (!url) throw new Error("DATABASE_URL não definida. Rode: npm run preparar");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}

const global = globalThis as unknown as { __db?: PrismaClient };
/** Cliente único, criado no primeiro uso. */
export function obterDb(): PrismaClient {
  return (global.__db ??= criarDb());
}

export type Db = PrismaClient;
export type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

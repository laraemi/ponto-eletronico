import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Migrações usam o dono do banco; a aplicação usa outro usuário, com menos poderes.
  datasource: { url: process.env.DATABASE_URL_DONO ?? "" },
});

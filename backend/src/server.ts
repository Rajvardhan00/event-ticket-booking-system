import 'dotenv/config';
import { createApp } from './app';
import { createPrismaClient } from './db/prisma';

const port = Number(process.env.PORT ?? 4000);
const prisma = createPrismaClient();
const app = createApp({ prisma });

const server = app.listen(port, () => {
  console.log(`Backend listening on http://localhost:${port}`);
});

async function shutdown(): Promise<void> {
  server.close();
  await prisma.$disconnect();
}

process.on('SIGINT', () => {
  void shutdown();
});
process.on('SIGTERM', () => {
  void shutdown();
});

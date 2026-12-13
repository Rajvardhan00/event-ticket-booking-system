import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const testDbPath = path.resolve(__dirname, '../prisma/test.db');
const testDbUrl = `file:${testDbPath.replace(/\\/g, '/')}`;

export function setup(): void {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = testDbUrl;
  process.env.JWT_SECRET = 'test-jwt-secret';

  // Ensure a clean, isolated test database file before running the suite.
  for (const suffix of ['', '-journal', '-wal', '-shm']) {
    const file = `${testDbPath}${suffix}`;
    if (fs.existsSync(file)) {
      fs.unlinkSync(file);
    }
  }

  execSync('npx prisma db push --skip-generate', {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: testDbUrl },
    stdio: 'pipe'
  });
}

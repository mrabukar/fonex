// Starts a temporary Postgres in Docker. The tests never use the database in .env.
const { execFileSync } = require('node:child_process');

const docker = (...args) =>
  execFileSync('docker', args, { encoding: 'utf8' }).trim();

module.exports = async () => {
  const id = docker(
    'run',
    '-d',
    '--rm',
    '-e',
    'POSTGRES_USER=test',
    '-e',
    'POSTGRES_PASSWORD=test',
    '-e',
    'POSTGRES_DB=test',
    '-p',
    '127.0.0.1::5432',
    'postgres:17-alpine',
  );
  globalThis.testDatabaseId = id;
  try {
    const port = docker('port', id, '5432').split(':').pop();
    // Made-up values. Everything the API reads from .env is replaced here.
    Object.assign(process.env, {
      DATABASE_URL: `postgresql://test:test@127.0.0.1:${port}/test`,
      BETTER_AUTH_SECRET: 'only-for-tests-0123456789abcdefghijkl',
      BETTER_AUTH_URL: 'http://localhost:8000',
      WEB_ORIGIN: 'http://localhost:3000',
      R2_ENDPOINT: 'http://127.0.0.1:1',
      R2_ACCESS_KEY_ID: 'test',
      R2_SECRET_ACCESS_KEY: 'test',
      R2_BUCKET_NAME: 'test',
      R2_PUBLIC_URL: 'http://127.0.0.1:2',
      SMTP_HOST: '127.0.0.1',
      SMTP_PORT: '1',
      SMTP_USER: 'test@example.com',
      SMTP_PASS: 'test',
      CONTACT_NOTIFICATION_EMAIL: 'test@example.com',
      ORDER_NOTIFICATION_EMAIL: 'orders@example.com',
    });
    for (let tries = 0; ; tries++) {
      try {
        docker('exec', id, 'pg_isready', '-h', '127.0.0.1', '-U', 'test');
        break;
      } catch (error) {
        if (tries === 60) throw error;
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }
    execFileSync('npx', ['prisma', 'migrate', 'deploy'], { stdio: 'pipe' });
  } catch (error) {
    docker('rm', '-f', '-v', id);
    throw error;
  }
};

import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ZodValidationPipe } from 'nestjs-zod';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { auth } from '../src/auth/auth';
import { PrismaService } from '../src/prisma/prisma.service';

/** An address as if the photo had been uploaded. Tests never reach the real storage. */
export const photo = (name: string, folder = 'products') =>
  `${process.env.R2_PUBLIC_URL}/${folder}/${name}.webp`;

export type TestApp = Awaited<ReturnType<typeof startTestApp>>;

/** The real API on the temporary database, with an admin and an ordinary user signed in. */
export async function startTestApp() {
  if (!process.env.DATABASE_URL?.includes('127.0.0.1'))
    throw new Error('These tests delete data and need the test database');
  // Never the real Stripe account from .env: the card tests set their own made-up key.
  process.env.STRIPE_SECRET_KEY = '';
  process.env.STRIPE_WEBHOOK_SECRET = '';
  const module = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = module.createNestApplication<NestExpressApplication<App>>({
    bodyParser: false,
  });
  app.set('trust proxy', 'loopback');
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ZodValidationPipe());
  // One port for every request. A new one each time can land on another program's.
  await app.listen(0, '127.0.0.1');

  const as = (cookie: string[]) => {
    const send =
      (method: 'get' | 'post' | 'put' | 'patch' | 'delete') =>
      (url: string, body?: object) =>
        request(app.getHttpServer())
          [method](url)
          .set('Cookie', cookie)
          .send(body);
    return {
      get: send('get'),
      post: send('post'),
      put: send('put'),
      patch: send('patch'),
      delete: send('delete'),
    };
  };

  async function signIn(role: 'admin' | 'user') {
    const password = 'only-for-tests-1';
    const email = `${role}-${Date.now()}@example.com`;
    await auth.api.createUser({ body: { email, password, name: role, role } });
    const res = await request(app.getHttpServer())
      .post('/api/auth/sign-in/email')
      .set('Origin', 'http://localhost:3000')
      .send({ email, password })
      .expect(200);
    return as(res.get('Set-Cookie') ?? []);
  }

  const admin = await signIn('admin');
  const user = await signIn('user');
  return {
    prisma: app.get(PrismaService),
    admin: () => admin,
    user: () => user,
    stranger: () => as([]),
    /** For requests that need their own headers. */
    raw: () => request(app.getHttpServer()),
    close: () => app.close(),
  };
}

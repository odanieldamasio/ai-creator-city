import request from 'supertest';
import type { TestApp } from './app.js';
import { TEST_APP_ORIGIN } from './app.js';

/** `POST /api/companies` as the session in `cookie`. */
export function postCompany(testApp: TestApp, cookie: string, body: Record<string, unknown>) {
  return request(testApp.server)
    .post('/api/companies')
    .set('Origin', TEST_APP_ORIGIN)
    .set('Cookie', cookie)
    .send(body);
}

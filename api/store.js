import { productionDatabase } from '../server/db.js';
import { handle, reply } from '../server/service.js';
export default async function handler(req, res) {
  try {
    await handle(req, res, productionDatabase(), { password: process.env.ADMIN_PASSWORD, live: true });
  } catch {
    reply(res, 503, { error: 'The store connection needs attention. Please try again later.' });
  }
}

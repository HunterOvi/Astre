import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { handle, reply } from './service.js';

const dir = '.astre-local';
await mkdir(dir, { recursive: true });
const db = new PGlite(path.resolve(dir, 'database'));
const wrap = client => async (sql, params = []) => (await client.query(sql, params)).rows;
const store = { query: wrap(db), transaction: fn => db.transaction(tx => fn(wrap(tx))) };
let password;
try { password = await readFile(dir + '/password.txt', 'utf8'); }
catch (err) {
  if (err.code !== 'ENOENT') throw err;
  password = randomBytes(12).toString('hex');
  await writeFile(dir + '/password.txt', password, { mode: 0o600 });
}
const [existing] = await store.query("select to_regclass('astre.products') as name");
if (!existing.name) {
  await db.exec(await readFile('database/schema.sql', 'utf8'));
  await db.exec(`update astre.products set price=case id when 'polo' then 1190 when 'crewneck' then 1690 else 1890 end, published=true;
    update astre.variants set stock=4;
    update astre.settings set inside_fee=70,outside_fee=130;`);
}
await db.exec(await readFile('database/media.sql', 'utf8'));
const mime = { '.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.webp':'image/webp', '.jpg':'image/jpeg' };
const root = path.resolve('public');
const server = createServer(async (req,res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/store') return await handle(req,res,store,{password,live:false});
    let file = decodeURIComponent(url.pathname);
    if (file === '/admin') { res.writeHead(302,{Location:'/admin/'}); return res.end(); }
    if (file.endsWith('/')) file += 'index.html';
    const full = path.resolve(root, '.' + file);
    if (!full.startsWith(root + path.sep)) return reply(res,404,{error:'Missing page'});
    const data = await readFile(full);
    res.writeHead(200,{'Content-Type':mime[path.extname(full)] || 'application/octet-stream','X-Content-Type-Options':'nosniff'});
    res.end(data);
  } catch { reply(res,404,{error:'Page unavailable.'}); }
});
const port=Number(process.env.PORT || 3000);
server.on('error', err => { console.error(err.message); process.exit(1); });
server.listen(port,'127.0.0.1',() => console.log(`ASTRE local preview: http://localhost:${port}\nAdmin: http://localhost:${port}/admin/\nLocal admin password: ${password}\nSample prices, inventory and orders apply only on this computer.\nKeep this terminal open.`));

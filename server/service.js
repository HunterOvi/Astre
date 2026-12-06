import { randomBytes, randomUUID, createHash, timingSafeEqual } from 'node:crypto';

const digest = value => createHash('sha256').update(value).digest('hex');
function fail(status, message) { throw Object.assign(new Error(message), { status }); }
const requireValue = (ok, message) => { if (!ok) fail(400, message); };
const tokenFrom = req => (req.headers.cookie || '').match(/(?:^|; *)astre_session=([a-f0-9]{64})(?:;|$)/)?.[1] || '';
const cookie = (token, age, live) => `astre_session=${token}; Path=/api/; Max-Age=${age}; HttpOnly; SameSite=Strict${live ? '; Secure' : ''}`;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function reply(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}
function string(value, max, label, optional = false) {
  requireValue(typeof value === 'string' && value.trim().length <= max && (optional || value.trim().length), 'Check ' + label + '.');
  return value.trim();
}
function number(value, max, label) {
  requireValue(Number.isSafeInteger(value) && value >= 0 && value <= max, 'Check ' + label + '.');
  return value;
}
function imagePath(value) {
  requireValue(typeof value === 'string' && (/^\/assets\/[a-z0-9-]+\.(webp|jpg)$/.test(value) ||
    (value.startsWith('/api/store?action=photo&id=') && uuid.test(value.slice(27)))), 'Choose a product photo.');
  return value;
}
async function readBody(req) {
  requireValue(req.headers['content-type']?.split(';')[0] === 'application/json', 'Send JSON.');
  if (req.headers.origin) {
    let origin;
    try { origin = new URL(req.headers.origin).host; } catch { fail(403, 'Invalid origin.'); }
    if (origin !== req.headers.host) fail(403, 'Invalid origin.');
  }
  let body = req.body;
  if (body === undefined) {
    const chunks = [];
    let bytes = 0;
    for await (const part of req) {
      bytes += part.length;
      if (bytes > 3000000) fail(413, 'File too large.');
      chunks.push(part);
    }
    body = Buffer.concat(chunks).toString();
  }
  if (typeof body === 'string' || Buffer.isBuffer(body)) {
    try { body = JSON.parse(body); } catch { fail(400, 'Invalid form.'); }
  }
  requireValue(body && typeof body === 'object' && !Array.isArray(body), 'Invalid form.');
  return body;
}
async function limit(q,key,max) {
  const [row] = await q(`insert into astre.attempts as a(key,since,count) values($1,now(),1)
    on conflict(key) do update set count=case when a.since < now()-interval '15 minutes' then 1 else a.count+1 end,
    since=case when a.since < now()-interval '15 minutes' then now() else a.since end returning count`, [key]);
  if (row.count > max) fail(429, 'Too many attempts. Please try again in 15 minutes.');
}
async function catalog(q,admin) {
  const [catalog] = await q(`select
    (select coalesce(jsonb_agg(to_jsonb(p) || jsonb_build_object('variants', (
      select coalesce(jsonb_agg(to_jsonb(v) order by v.color,
        case v.size when 'XS' then 1 when 'S' then 2 when 'M' then 3 when 'L' then 4 when 'XL' then 5 else 6 end,
        v.size), '[]'::jsonb)
      from astre.variants v where v.product=p.id
    )) order by p.created_at,p.id), '[]'::jsonb)
    from astre.products p ${admin ? '' : 'where p.published'}) as products,
    jsonb_build_object('inside_fee',inside_fee,'outside_fee',outside_fee,
      'media',media,'media_revision',media_revision) as settings
    from astre.settings where id=1`);
  return catalog;
}
async function saveProduct(q,b) {
  const p = b.product || {};
  const id = p.id || randomUUID();
  const [old] = await q('select revision from astre.products where id=$1 for update',[id]);
  if ((old?.revision || 0) !== p.revision) fail(409,'Inventory or product details changed. Reload and edit again.');
  const price = number(p.price,1000000,'price');
  requireValue(!p.published || price>0,'Enter the selling price before publishing.');
  const values = [id,string(p.name,120,'name'),string(p.description,2000,'description',true),string(p.category,60,'category'),
    string(p.collection,60,'collection'),string(p.chart,2000,'size guide',true),price,!!p.published,imagePath(p.image),p.extra ? imagePath(p.extra) : ''];
  requireValue(Array.isArray(p.variants) && p.variants.length>0 && p.variants.length<=100,'Add between 1 and 100 size/color combinations.');
  await q(`insert into astre.products(id,name,description,category,collection,chart,price,published,image,extra)
    values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict(id) do update set name=excluded.name,
    description=excluded.description,category=excluded.category,collection=excluded.collection,chart=excluded.chart,
    price=excluded.price,published=excluded.published,image=excluded.image,extra=excluded.extra,revision=astre.products.revision+1`,values);
  const existing = await q('select id,color,size from astre.variants where product=$1',[id]);
  const seen = new Set(), ids = new Set();
  for (const v of p.variants) {
    const color = string(v.color,40,'color'), size = string(v.size,20,'size'), key = JSON.stringify([color.toLowerCase(),size.toLowerCase()]);
    requireValue(!seen.has(key),'Each color and size must be unique.'); seen.add(key);
    const stock = number(v.stock,100000,'stock'), image = imagePath(v.image || p.image);
    if (v.id) {
      requireValue(existing.some(e=>e.id===v.id && e.color===color && e.size===size),'Existing sizes and colors must retain their names.');
      ids.add(v.id);
      await q('update astre.variants set stock=$1,image=$2 where id=$3 and product=$4',[stock,image,v.id,id]);
    } else await q('insert into astre.variants(id,product,color,size,stock,image) values($1,$2,$3,$4,$5,$6)',[randomUUID(),id,color,size,stock,image]);
  }
  requireValue(existing.every(e => ids.has(e.id)),'Keep existing variants. Set stock to zero to stop selling one.');
  return {id};
}
async function checkout(q,b) {
  requireValue(uuid.test(b.key),'Refresh checkout and try again.');
  const customer = string(b.name,100,'name'), phone = string(b.phone,24,'phone').replace(/[\s()-]/g,''),
    address = string(b.address,600,'delivery address');
  requireValue(/^(?:\+?88)?01[3-9][0-9]{8}$/.test(phone),'Enter a Bangladesh mobile number.');
  requireValue(['inside','outside'].includes(b.zone),'Choose a delivery area.');
  requireValue(Array.isArray(b.items) && b.items.length>0 && b.items.length<=50,'Check the bag.');
  const lines=b.items.map(x => ({id:string(x.id,140,'item'),qty:number(x.qty,20,'quantity'),price:number(x.price,1000000,'price')}));
  requireValue(lines.every(x=>x.qty>0) && new Set(lines.map(x=>x.id)).size===lines.length,'Check the item quantities.');
  const hash=digest(JSON.stringify([customer,phone,address,b.zone,b.delivery,lines]));
  // Serialize identical retries before checking for an earlier successful submission.
  await q('select pg_advisory_xact_lock(hashtext($1))',[b.key]);
  const [prior]=await q('select request_hash,total,id from astre.orders where id=$1',[b.key]);
  if(prior) {
    if(prior.request_hash!==hash) fail(409,'This checkout has changed. Start a fresh order.');
    return {id:prior.id,total:prior.total};
  }
  const [settings]=await q('select * from astre.settings where id=1 for share');
  const fee=settings[b.zone+'_fee'];
  if(fee===null || fee!==b.delivery) fail(409,'Delivery rates changed. Refresh before ordering.');
  const items=[];
  // Lock products in consistent order. Admin inventory saves use the same product locks.
  const variants=await q(`select p.id product,p.name,p.price,p.published,v.id,v.color,v.size,v.stock
    from astre.products p join astre.variants v on v.product=p.id where v.id=any($1::text[])
    order by p.id,v.id for update of p,v`,[lines.map(x=>x.id)]);
  for (const line of lines) {
    const v=variants.find(v=>v.id===line.id);
    if(!v || !v.published || v.price!==line.price || v.stock<line.qty) fail(409,'A price or stock level changed. Review your bag and try again.');
    items.push({id:v.id,product:v.product,name:v.name,color:v.color,size:v.size,price:v.price,qty:line.qty});
    await q('update astre.variants set stock=stock-$1 where id=$2',[line.qty,line.id]);
  }
  await q('update astre.products set revision=revision+1 where id=any($1::text[])',[Array.from(new Set(items.map(i=>i.product)))]);
  const total=items.reduce((sum,v)=>sum+v.price*v.qty,fee);
  await q(`insert into astre.orders(id,request_hash,customer,phone,address,zone,items,delivery,total)
    values($1,$2,$3,$4,$5,$6,$7::text::jsonb,$8,$9)`,[b.key,hash,customer,phone,address,b.zone,JSON.stringify(items),fee,total]);
  return {id:b.key,total};
}
async function orderUpdate(q,b) {
  requireValue(uuid.test(b.id),'Check order reference.');
  const [o]=await q('select * from astre.orders where id=$1 for update',[b.id]);
  if(!o) fail(404,'Order not found.');
  const next={Placed:['Confirmed','Cancelled'],Confirmed:['Shipped','Cancelled'],Shipped:['Delivered'],Delivered:[],Cancelled:[]};
  if(o.status!==b.status && !next[o.status].includes(b.status)) fail(409,'Refresh the order to see its available actions.');
  if(o.status!==b.status && b.status==='Cancelled') {
    await q('select id from astre.products where id=any($1::text[]) order by id for update',[o.items.map(i=>i.product)]);
    for(const i of o.items) await q('update astre.variants set stock=stock+$1 where id=$2',[i.qty,i.id]);
    await q('update astre.products set revision=revision+1 where id=any($1::text[])',[o.items.map(i=>i.product)]);
  }
  const paid=o.paid || b.paid===true;
  requireValue(!paid || b.status==='Delivered','Record payment after delivery.');
  await q('update astre.orders set status=$1,paid=$2 where id=$3',[b.status,paid,o.id]);
  return {ok:true};
}
async function upload(q,b) {
  requireValue(typeof b.data==='string' && b.data.length<=2800000,'Choose an image under 2 MB.');
  const bytes=Buffer.from(b.data,'base64');
  const mime=bytes.subarray(0,3).equals(Buffer.from([255,216,255])) ? 'image/jpeg' :
    bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')) ? 'image/png' :
    bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP' ? 'image/webp' : '';
  requireValue(mime && bytes.length<=2000000,'Choose a JPG, PNG or WebP under 2 MB.');
  const id=randomUUID();
  await q('insert into astre.photos(id,mime,data) values($1,$2,decode($3,\'base64\'))',[id,mime,b.data]);
  return {path:'/api/store?action=photo&id='+id};
}
export async function handle(req,res,db,config) {
  const url=new URL(req.url,'http://localhost'), action=url.searchParams.get('action'), query=db.query;
  try {
    if(req.method==='GET' && action==='photo') {
      const id=url.searchParams.get('id');
      if(!uuid.test(id)) fail(404,'Missing photo.');
      const [row]=await query('select mime,data from astre.photos where id=$1',[id]);
      if(!row) fail(404,'Missing photo.');
      res.writeHead(200,{'Content-Type':row.mime,'Cache-Control':'public,max-age=31536000,immutable','X-Content-Type-Options':'nosniff'});
      return res.end(Buffer.from(row.data));
    }
    if(req.method==='GET' && action==='cover') {
      const [row] = await query("select media->'hero'->0 as cover from astre.settings where id=1");
      res.writeHead(200, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'public,max-age=0,must-revalidate','Vercel-CDN-Cache-Control':'public,s-maxage=10'});
      return res.end(JSON.stringify(row?.cover || null));
    }
    if(req.method==='GET' && action==='catalog') return reply(res,200,{...await catalog(query,false),demo:!config.live});
    const b=req.method==='POST' ? await readBody(req) : {};
    const ip=config.live ? String(req.headers['x-vercel-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0] : 'local';
    if(req.method==='POST' && action==='checkout') {
      await limit(query,'order:'+digest(ip),40);
      return reply(res,200,await db.transaction(q=>checkout(q,b)));
    }
    if (config.live && (typeof config.password !== 'string' || config.password.length < 14)) {
      fail(503,'Admin access needs a production password of at least 14 characters.');
    }
    if(req.method==='POST' && action==='login') {
      await limit(query,'login:'+digest(ip),15);
      if(typeof b.password!=='string' || !timingSafeEqual(Buffer.from(digest(b.password)),Buffer.from(digest(config.password)))) fail(401,'Incorrect password.');
      const token=randomBytes(32).toString('hex');
      await query("delete from astre.sessions where expires<now()");
      await query("insert into astre.sessions values($1,now()+interval '8 hours')",[digest(token)]);
      res.setHeader('Set-Cookie',cookie(token,28800,config.live));
      return reply(res,200,{ok:true});
    }
    const sessionCookie=tokenFrom(req);
    if(!sessionCookie) fail(401,'Sign in to manage ASTRE.');
    const token=digest(sessionCookie);
    const [session]=await query('select 1 from astre.sessions where token=$1 and expires>now()',[token]);
    if(!session) fail(401,'Sign in to manage ASTRE.');
    if(req.method==='GET' && action==='studio') return reply(res,200,{...await catalog(query,true),demo:!config.live});
    if(req.method==='GET' && action==='orders') return reply(res,200,{orders:await query('select id,customer,phone,address,zone,items,delivery,total,status,paid,created_at from astre.orders order by created_at desc')});
    if(req.method==='GET' && action==='admin') return reply(res,200,{...await catalog(query,true),
      orders:await query('select id,customer,phone,address,zone,items,delivery,total,status,paid,created_at from astre.orders order by created_at desc'),demo:!config.live});
    if(req.method!=='POST') fail(405,'Use an available store action.');
    let result;
    if(action==='logout') {
      await query('delete from astre.sessions where token=$1',[token]);
      res.setHeader('Set-Cookie',cookie('',0,config.live)); result={ok:true};
    } else if(action==='product') result=await db.transaction(q=>saveProduct(q,b));
    else if(action==='order') result=await db.transaction(q=>orderUpdate(q,b));
    else if(action==='upload') result=await upload(query,b);
    else if(action==='media') {
      const media = {};
      for (const section of ['hero','editorial','winter','polo']) {
        const list = b.media?.[section];
        requireValue(Array.isArray(list) && list.length <= (section==='editorial' ? 1 : 12),'Check the number of photos.');
        media[section] = list.map(photo => ({
          image: imagePath(photo?.image), caption: string(photo?.caption,120,'photo caption',true)
        }));
      }
      const revision = number(b.revision,2147483647,'photo revision');
      const rows = await query('update astre.settings set media=$1::jsonb, media_revision=media_revision+1 where id=1 and media_revision=$2 returning media_revision',
        [JSON.stringify(media),revision]);
      if (!rows.length) fail(409,'Photos changed in another session. Reload before editing again.');
      result = {revision:rows[0].media_revision};
    }
    else if(action==='settings') {
      await query('update astre.settings set inside_fee=$1,outside_fee=$2 where id=1',
        [number(b.inside_fee,10000,'Dhaka delivery fee'),number(b.outside_fee,10000,'delivery fee')]); result={ok:true};
    } else fail(404,'Unknown action.');
    reply(res,200,result);
  } catch(error) {
    if(!error.status) console.error('Store operation failed',action,error.code || error.name);
    reply(res,error.status || 500,{error:error.status ? error.message : 'Unable to complete this action. Please try again.'});
  }
}

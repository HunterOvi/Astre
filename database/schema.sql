-- Run the entire file in the Supabase SQL Editor. Safe to rerun.
begin;
create schema if not exists astre;
revoke all on schema astre from public;
create table if not exists astre.products (
 id text primary key, name text not null, description text not null default '',
 category text not null, collection text not null, chart text not null default '',
 price integer not null check(price between 0 and 1000000), published boolean not null default false,
 image text not null, extra text not null default '', revision integer not null default 1,
 created_at timestamptz not null default now(), check(not published or price > 0)
);
create table if not exists astre.variants (
 id text primary key, product text references astre.products(id) not null,
 color text not null, size text not null, stock integer not null check(stock>=0),
 image text not null, unique(product,color,size)
);
create table if not exists astre.settings (
 id integer primary key check(id=1), inside_fee integer check(inside_fee>=0),
 outside_fee integer check(outside_fee>=0)
);
insert into astre.settings(id) values(1) on conflict do nothing;
create table if not exists astre.orders (
 id uuid primary key, request_hash text not null, customer text not null, phone text not null,
 address text not null, zone text not null, items jsonb not null, delivery integer not null,
 total integer not null, status text not null default 'Placed', paid boolean not null default false,
 created_at timestamptz not null default now()
);
create table if not exists astre.sessions (token text primary key, expires timestamptz not null);
create table if not exists astre.attempts (key text primary key, since timestamptz not null, count integer not null);
create table if not exists astre.photos (id uuid primary key, mime text not null, data bytea not null);
insert into astre.products(id,name,description,category,collection,price,image,extra)
values
 ('crewneck','Cable-knit Crewneck','A round neckline, ribbed cuffs and rows of braided cable knit.','Crewnecks','Winter Collection',0,'/assets/cream.webp',''),
 ('quarter-zip','Cable-knit Quarter-zip','A stand collar with a short zip and a textured cable-knit body.','Quarter-zips','Winter Collection',0,'/assets/olive.webp','/assets/winter-look.webp'),
 ('polo','The Signature Polo','A black textured polo with fine contrasting trim at the collar and sleeves.','Polos','Signature Polos',0,'/assets/polo.webp','/assets/polo-look.webp')
 on conflict do nothing;
insert into astre.variants(id,product,color,size,stock,image)
select p || '-' || lower(c) || '-' || s,p,c,s,0,img
from (values ('crewneck','Cream','/assets/cream.webp'),('crewneck','Charcoal','/assets/charcoal.webp'),
 ('crewneck','Black','/assets/black.webp'),('quarter-zip','Olive','/assets/olive.webp'),
 ('quarter-zip','Navy','/assets/navy.webp'),('polo','Black','/assets/polo.webp')) a(p,c,img)
cross join (values ('S'),('M'),('L'),('XL')) b(s)
on conflict do nothing;
commit;
alter table astre.settings add column if not exists media jsonb not null default '{"hero":[{"image":"/assets/winter-desktop.webp","caption":"The olive quarter-zip"},{"image":"/assets/winter-look-small.webp","caption":"The quarter-zip, indoors"}],"editorial":[{"image":"/assets/polo-small.webp","caption":"ASTRE black Signature Polo campaign"}],"winter":[{"image":"/assets/winter-look-small.webp","caption":"Winter layers"}],"polo":[{"image":"/assets/polo-look.webp","caption":"Signature Polos"}]}'::jsonb,
  add column if not exists media_revision integer not null default 0;

'use strict';
const h=escapeHtml, page=$('#page');
let store, activeColor='',activeSize='',altView=false, confirmation;
let filters={term:'',category:'',collection:''}, lastRoute='',toastTimer;
function readSaved(key, fallback) { try{return JSON.parse(localStorage.getItem(key)) ?? fallback;}catch{return fallback;} }
let bag=readSaved('astre-bag-v1',[]);
if(!Array.isArray(bag)) bag=[];
function saveBag() {
  localStorage.setItem('astre-bag-v1',JSON.stringify(bag));
  localStorage.removeItem('astre-checkout-v1');
  countBag();
}
function countBag(){ $('#bag-count').textContent=bag.reduce((n,i)=>n+i.qty,0); }
function toast(text){ $('#toast').textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').textContent='',2600); }
function colors(p){return [...new Set(p.variants.map(v=>v.color))].sort((a,b)=>Number(p.variants.find(v=>v.color===b)?.image===p.image)-Number(p.variants.find(v=>v.color===a)?.image===p.image));}
const tone={cream:'#dfd4b9',charcoal:'#5d5a55',black:'#222421',olive:'#666d49',navy:'#282d37',white:'#fafafa',blue:'#566e87',brown:'#815e45',red:'#9b4643'};
function card(p){
  const cs=colors(p), current=cs[0], href='#product/'+encodeURIComponent(p.id);
  return `<article class="card" data-card="${h(p.id)}"><a class="card-image" href="${href}"><img src="${h(previewPhoto(p.image))}" decoding="async" loading="lazy" alt="${h(p.name)}"></a><div class="card-info"><p class="meta">${h(p.category)}</p><h3><a href="${href}">${h(p.name)}</a></h3><p class="price">${money(p.price)}</p><div class="swatches">${cs.map(c=>tone[c.toLowerCase()] ? `<button class="swatch" style="--sw:${tone[c.toLowerCase()]}" data-swatch="${h(c)}" aria-label="${h(c)}" title="${h(c)}" aria-pressed="${c===current}"></button>` : `<button class="choice" data-swatch="${h(c)}" aria-pressed="${c===current}">${h(c)}</button>`).join('')}</div></div></article>`;
}
let campaignTimer;
function home(){
  const media = store?.settings.media;
  const slides = media?.hero || [];
  const feature = media?.editorial[0];
  const originals = {
    '/assets/winter-desktop.webp': '/assets/winter-campaign.jpg',
    '/assets/winter-look-small.webp': '/assets/winter-look.webp'
  };
  const firstCover = document.getElementById('initial-cover');
  const preservePreview = slides.length && firstCover?.querySelector('img')?.getAttribute('src') === (originals[slides[0].image] || slides[0].image);
  const pictures = slides.map(({image,caption},i) => `<img class="campaign-slide" aria-hidden="${i!==0}"
    ${i === 0 ? 'src' : 'data-src'}="${h(originals[image] || image)}" alt="${h(caption || 'Campaign photo')}"
    fetchpriority="${i===0?'high':'low'}">`).join('');
  page.innerHTML=`<section class="hero"><div class="hero-copy"><span class="kicker">The winter collection</span><h1>Winter, <br><em>in detail.</em></h1><p>Cable-knit textures, stand collars and the polo that started ASTRE.</p><a href="#shop/winter" class="btn">Explore winter knitwear</a></div>${slides.length ? `<figure class="hero-visual">${pictures}<figcaption><span id="slide-title">${h(slides[0].caption)}</span>${slides.length>1?'<button id="next-look" aria-label="Show next campaign photo"></button>':''}</figcaption></figure>` : media ? '' : '<figure class="hero-visual" aria-hidden="true"></figure>'}</section>
    <section class="wrap section"><div class="section-head"><div><p class="kicker">ASTRE selections</p><h2>Shop the Collection</h2></div><a class="underline" href="#shop">View all pieces</a></div><div class="grid" id="home-catalog">${store?.products.slice(0,6).map(card).join('') || (store ? '<p>The collection will be available soon.</p>' : catalogError ? '<p>The collection is temporarily unavailable.</p>' : '<p>Loading the collection…</p>')}</div></section>
    <section class="editorial">${feature ? `<img src="${h(feature.image)}" alt="${h(feature.caption)}" loading="lazy">` : ''}<div><p class="kicker">Signature Polos</p><h2>The original polo.</h2><p>ASTRE began with the polo. See the textured black style that opened our first collection.</p><a class="underline" href="#lookbook/polo">View the campaign</a></div></section>`;
  if (preservePreview) {
    const figure = page.querySelector('.hero-visual');
    figure.style.backgroundImage = firstCover.style.backgroundImage;
    figure.style.backgroundSize = 'cover';
    figure.style.backgroundPosition = '50% 58%';
  }
  if (slides.length < 2) return;
  let current = 0;
  const images = page.querySelectorAll('.campaign-slide');
  const prepareNext = () => {
    const next = images[(current + 1) % slides.length];
    if (!next.src && next.isConnected) next.src = next.dataset.src;
  };
  if (images[0].complete) prepareNext();
  else images[0].addEventListener('load',prepareNext,{once:true});
  const paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function nextPhoto() {
    const next = (current + 1) % slides.length;
    if (!images[next].src) images[next].src = images[next].dataset.src;
    if (!images[next].complete || !images[next].naturalWidth) return;
    images[current].setAttribute('aria-hidden','true');
    images[next].setAttribute('aria-hidden','false');
    $('#slide-title').textContent = slides[next].caption;
    current = next;
    prepareNext();
  }
  function schedule() {
    clearInterval(campaignTimer);
    if (!paused) campaignTimer = setInterval(() => { if (!document.hidden) nextPhoto(); }, 6000);
  }
  $('#next-look').onclick = () => { nextPhoto(); schedule(); };
  schedule();
}
function option(value,cur){return `<option value="${h(value)}" ${value===cur?'selected':''}>${h(value)}</option>`;}
function shop(route){
  if(route!==lastRoute)filters={term:'',category:'',collection:route==='shop/winter'?'Winter Collection':route==='shop/polos'?'Signature Polos':''};
  const distinct=f=>[...new Set([...store.products.map(p=>p[f]),...(filters[f]?[filters[f]]:[])])].sort();
  page.innerHTML=`<section class="wrap section"><p class="kicker">The collections</p><h1 class="page-title">Shop ASTRE</h1><div class="filters">
    <label class="field">Search<input id="term" type="search" placeholder="Search knitwear, polos…" value="${h(filters.term)}"></label>
    <label class="field">Category<select id="category"><option value="">All categories</option>${distinct('category').map(v=>option(v,filters.category)).join('')}</select></label>
    <label class="field">Collection<select id="collection"><option value="">All collections</option>${distinct('collection').map(v=>option(v,filters.collection)).join('')}</select></label></div><div class="grid" id="results"></div></section>`;
  function refresh(){
    const ps=store.products.filter(p=>(!filters.category||p.category===filters.category)&&(!filters.collection||p.collection===filters.collection)&&
      [p.name,p.category,p.collection,...colors(p)].join(' ').toLowerCase().includes(filters.term.toLowerCase()));
    $('#results').innerHTML=ps.map(card).join('') || '<p>No pieces match this selection.</p>';
  }
  for(const key of Object.keys(filters)) $('#'+key).oninput=e=>{filters[key]=e.target.value;refresh();};
  refresh();
}
function lookbook(polo){
  const entries = [['winter','Winter layers','Browse winter knitwear','#shop/winter'],['polo','Signature Polos','Browse polos','#shop/polos']];
  const cards = entries.flatMap(([key,title,label,href]) => (store?.settings.media[key] || []).map((photo,i) =>
    `<article class="look-entry" ${key==='polo' && !i?'id="polo-campaign"':''}><img class="look-photo" src="${h(photo.image)}" alt="${h(photo.caption || title)}" loading="lazy"><h2>${h(photo.caption || title)}</h2><a class="underline" href="${href}">${label}</a></article>`));
  page.innerHTML=`<section class="wrap section stack"><p class="kicker">ASTRE campaigns</p><h1 class="page-title">The lookbook</h1><div class="layout">${cards.join('') || (store?'New campaigns coming soon.':'Loading campaigns…')}</div></section>`;
  if(polo) requestAnimationFrame(()=>$('#polo-campaign')?.scrollIntoView());
}
function product(id,initialColor){
  const p=store.products.find(x=>x.id===id);
  if(!p)return empty('Piece unavailable','Browse the current collection.','#shop','Shop ASTRE');
  const cs=colors(p);
  if(!cs.includes(activeColor))activeColor=cs.includes(initialColor)?initialColor:cs[0];
  const variants=p.variants.filter(v=>v.color===activeColor),selected=variants.find(v=>v.size===activeSize);
  const img=variants[0]?.image||p.image;
  const displayedPhoto = altView && p.extra ? p.extra : img;
  const preview = previewPhoto(displayedPhoto);
  page.innerHTML=`<section class="wrap section"><a class="back" href="#shop">Back to shop</a><div class="layout"><div><img class="product-photo" src="${h(displayedPhoto)}" fetchpriority="high" ${preview!==displayedPhoto ? `srcset="${h(preview)} 480w, ${h(displayedPhoto)} ${displayedPhoto.endsWith("/olive.webp")?1086:displayedPhoto.endsWith("/polo.webp")?1085:1199}w" sizes="(max-width:760px) 92vw, 46vw"` : ''} alt="${h(p.name)}"><div class="thumbs">${[img,p.extra].filter(Boolean).map((v,i)=>`<button data-preview="${i}" aria-label="${i?'View campaign photo':'View product photo'}" aria-pressed="${Boolean(i)===altView}"><img src="${h(previewPhoto(v))}" alt=""></button>`).join('')}</div></div>
    <div class="product-info"><span class="kicker">${h(p.collection)}</span><h1>${h(p.name)}</h1><p class="price">${money(p.price)}</p><p>${h(p.description)}</p>
    <div><p class="meta">Color</p><div class="sizes">${cs.map(c=>`<button class="choice" data-color="${h(c)}" aria-pressed="${c===activeColor}">${h(c)}</button>`).join('')}</div></div>
    <div><p class="meta">Size</p><div class="sizes">${variants.map(v=>`<button class="choice" data-size="${h(v.size)}" aria-pressed="${v.size===activeSize}" ${v.stock===0?'disabled':''}>${h(v.size)}${v.stock===0?' · sold out':''}</button>`).join('')}</div></div>
    <button class="btn" id="add" ${!selected?.stock?'disabled':''}>${selected?.stock?'Add to bag':'Choose an available size'}</button>
    ${p.chart?`<details><summary>Size guide</summary><p>${h(p.chart)}</p></details>`:''}
    <p class="small muted">Cash on delivery. Your delivery charge is shown at checkout.</p></div></div></section>`;
  for(const b of page.querySelectorAll('[data-color]'))b.onclick=()=>{activeColor=b.dataset.color;activeSize='';altView=false;product(id);};
  for(const b of page.querySelectorAll('[data-size]'))b.onclick=()=>{activeSize=b.dataset.size;product(id);};
  for(const b of page.querySelectorAll('[data-preview]'))b.onclick=()=>{altView=b.dataset.preview==='1';product(id);};
  $('#add').onclick=()=>{const line=bag.find(i=>i.id===selected.id);if((line?.qty||0)>=Math.min(20,selected.stock))return toast('You have reached the available quantity.');
    if(line)line.qty++;else bag.push({id:selected.id,qty:1});saveBag();toast('Added to your bag');};
}
function empty(title,desc,href,label){page.innerHTML=`<section class="wrap section empty"><h1 class="page-title">${h(title)}</h1><p>${h(desc)}</p><a class="btn" href="${href}">${h(label)}</a></section>`;}
function bagLines(){return bag.map(i=>{
  const p=store.products.find(p=>p.variants.some(v=>v.id===i.id));
  return {i,p,v:p?.variants.find(v=>v.id===i.id)};
});}
function valid(lines){return lines.length && lines.every(({i,v})=>v && i.qty<=v.stock && i.qty>0);}
function subtotal(lines){return lines.reduce((n,{i,p})=>n+i.qty*(p?.price||0),0);}
function cart(){
  if(!bag.length)return empty('Your bag is empty','Explore the winter collection to find your first piece.','#shop','Browse the collection');
  const lines=bagLines();
  page.innerHTML=`<section class="wrap section stack"><p class="kicker">ASTRE</p><h1 class="page-title">Your bag</h1><div class="layout"><div>${lines.map(({i,p,v})=>`<article class="cart-item">${v?`<img src="${h(previewPhoto(v.image))}" alt="">`:'<span></span>'}<div><strong>${h(p?.name||'Unavailable piece')}</strong><p class="small">${v?h(v.color)+' / '+h(v.size):'Remove to continue'}</p>${v&&v.stock<i.qty?`<p class="error">Available quantity: ${v.stock}</p>`:''}<div class="actions qty"><button data-minus="${h(i.id)}" aria-label="Decrease quantity">−</button><span>${i.qty}</span><button data-plus="${h(i.id)}" aria-label="Increase quantity" ${!v||i.qty>=Math.min(v.stock,20)?'disabled':''}>+</button><button class="underline" data-remove="${h(i.id)}">Remove</button></div></div><strong>${money((p?.price||0)*i.qty)}</strong></article>`).join('')}</div>
    <aside class="order-box stack"><h3>Bag summary</h3><div class="summary-line"><span>Subtotal</span><strong>${money(subtotal(lines))}</strong></div><small>Delivery is calculated at checkout.</small>${valid(lines)?'<a class="btn" href="#checkout">Continue to checkout</a>':'<p class="error">Update your bag to continue.</p>'}</aside></div></section>`;
  for(const b of page.querySelectorAll('[data-minus],[data-plus],[data-remove]')) b.onclick=()=>{const id=b.dataset.minus||b.dataset.plus||b.dataset.remove;const line=bag.find(i=>i.id===id);
    if(b.dataset.remove)line.qty=0;else line.qty+=b.dataset.plus?1:-1;bag=bag.filter(i=>i.qty>0);saveBag();cart();};
}
function checkoutPage(){
  const lines=bagLines();if(!valid(lines))return cart();
  const s=store.settings;if(s.inside_fee===null || s.outside_fee===null)return empty('Checkout opens soon','Delivery charges are being updated. Your bag is saved.','#bag','Back to bag');
  page.innerHTML=`<section class="wrap section stack"><a class="back" href="#bag">Back to bag</a><h1 class="page-title">Checkout</h1>${store.demo?'<p class="notice">Local preview · Sample prices and delivery fees. Use test customer details.</p>':''}
  <form id="checkout-form" class="layout"><div class="stack"><label class="field">Full name<input required name="name" autocomplete="name" maxlength="100"></label><label class="field">Mobile number<input required name="phone" type="tel" autocomplete="tel" placeholder="01XXXXXXXXX" maxlength="24"></label>
  <label class="field">Delivery address<textarea required name="address" autocomplete="street-address" maxlength="600" placeholder="House, road, area, district"></textarea></label><label class="field">Delivery area<select name="zone"><option value="inside">Inside Dhaka</option><option value="outside">Outside Dhaka</option></select></label></div>
  <aside class="order-box stack"><h3>Order summary</h3>${lines.map(({i,p,v})=>`<div class="summary-line"><span>${h(p.name)} × ${i.qty}<br><small>${h(v.color)} / ${h(v.size)}</small></span><span>${money(i.qty*p.price)}</span></div>`).join('')}<div class="summary-line"><span>Delivery</span><span id="fee"></span></div><div class="summary-line total"><span>Total on delivery</span><span id="order-total"></span></div><p class="small">Payment method · Cash on delivery</p><button class="btn" type="submit">${store.demo?'Place test order':'Place order'}</button><p role="alert" class="error"></p></aside></form></section>`;
  const form=$('#checkout-form');
  function totals(){const fee=s[form.elements.zone.value+'_fee'];$('#fee').textContent=money(fee);$('#order-total').textContent=money(fee+subtotal(lines));}
  form.elements.zone.onchange=totals;totals();
  form.onsubmit=async e=>{e.preventDefault();const btn=form.querySelector('button');btn.disabled=true;
    const data=Object.fromEntries(new FormData(form));data.delivery=s[data.zone+'_fee'];data.items=lines.map(({i,p})=>({id:i.id,qty:i.qty,price:p.price}));
    // Keep only a fingerprint and retry key on the device, never delivery details.
    try {
      const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data)));
      const fingerprint=Array.from(new Uint8Array(bytes)).join('.');
      const prior=readSaved('astre-checkout-v1',{});const key=prior.fingerprint===fingerprint ? prior.key : crypto.randomUUID();
      localStorage.setItem('astre-checkout-v1',JSON.stringify({fingerprint,key}));
      confirmation=await api('checkout',{...data,key});bag=[];saveBag();location.hash='complete';
      api('catalog').then(data=>{store=data;}).catch(()=>{});
    }catch(err){form.querySelector('.error').textContent=err.message+(err.status===409?' Refresh this page to load current stock and prices.':'');}
    finally{btn.disabled=false;}
  };
}
function route(){
  clearInterval(campaignTimer);
  const r=location.hash.slice(1)||'home';let parts;
  try{parts=r.split('/').map(decodeURIComponent);}catch{parts=['home'];}
  if(r!==lastRoute){activeColor='';activeSize='';altView=false;}
  if(!store && ['shop','product','bag','checkout'].includes(parts[0])) {
    if(catalogError) empty('Collection temporarily unavailable','Please reload the page to try again.','#home','Back to the campaign');
    else page.innerHTML='<section class="wrap section" role="status">Loading the collection…</section>';
  }
  else if(parts[0]==='shop')shop(r);
  else if(parts[0]==='product')product(parts[1],parts[2]);
  else if(parts[0]==='bag')cart();
  else if(parts[0]==='checkout')checkoutPage();
  else if(parts[0]==='lookbook')lookbook(parts[1]==='polo');
  else if(parts[0]==='complete'&&confirmation)empty(store.demo?'Test order saved':'Order received','Reference '+confirmation.id+' · Total on delivery '+money(confirmation.total),'#shop','Back to the collection');
  else home();
  const section = parts[0] === 'product' ? 'shop' : parts[0];
  document.querySelectorAll('.mast nav a').forEach(link => {
    if (link.hash === '#' + section) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  lastRoute=r;window.scrollTo(0,0);countBag();
}
page.addEventListener('click',e=>{
  const button=e.target.closest('[data-swatch]');if(!button)return;
  const cardEl=button.closest('[data-card]'),p=store.products.find(p=>p.id===cardEl.dataset.card),c=button.dataset.swatch;
  cardEl.querySelector('img').src=previewPhoto(p.variants.find(v=>v.color===c).image);
  cardEl.querySelector('img').alt=p.name+' in '+c;
  cardEl.querySelectorAll('a').forEach(a=>a.href='#product/'+encodeURIComponent(p.id)+'/'+encodeURIComponent(c));
  cardEl.querySelectorAll('[data-swatch]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
});
$('#share-store').onclick = async () => {
  const publicSection = /^#(?:shop|product|lookbook)(?:\/|$)/;
  const url = 'https://astreofficial.store/' + (publicSection.test(location.hash) ? location.hash : '');
  if (navigator.share) {
    try {
      await navigator.share({title:'ASTRE | Fashion with Details', url});
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('ASTRE link copied');
  } catch {
    window.prompt('Copy this ASTRE link to share', url);
  }
};
let catalogError = false;
window.addEventListener('hashchange',route);
if ((!location.hash || location.hash === '#home') && $('#initial-cover')) countBag();
else route();
(async()=>{
  try {
    const earlyResponse = await window.astreCatalogRequest;
    store=earlyResponse?.ok ? await earlyResponse.json() : await api('catalog');
    delete window.astreCatalogRequest;
    $('#mode').textContent=store.demo?'Local preview · Sample catalog':'Fashion with Details';
    route();
  } catch {
    catalogError=true;
    if ($('#initial-cover')) home();
    const grid=$('#home-catalog');
    if(grid) grid.textContent='The collection is temporarily unavailable.';
    else if(lastRoute.startsWith('lookbook')) empty('Campaigns unavailable','Please refresh to try again.','#home','Back to home');
    else route();
  }
})();

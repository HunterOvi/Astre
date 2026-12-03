'use strict';
const h=escapeHtml, root=$('#admin'), message=$('#message');
let state, view='Products', draft;
function say(text,error=false){message.textContent=text;message.className=error?'error':'notice';if(!text)message.className='';}
async function load(){
  try{state=await api('studio');$('#logout').hidden=false;render();}
  catch(e){if(e.status===401){login();return;}say(e.message,true);}
}
function login(){state=null;$('#logout').hidden=true;root.innerHTML=`<form id="login" class="login panel stack"><p class="kicker">ASTRE studio</p><h1 class="page-title">Store admin</h1><label class="field">Admin password<input type="password" name="password" required autocomplete="current-password"></label><button class="btn">Sign in</button></form>`;
  $('#login').onsubmit=async e=>{e.preventDefault();const btn=e.target.querySelector('button');btn.disabled=true;try{await api('login',{password:e.target.password.value});say('');await load();}catch(err){say(err.message,true);}finally{btn.disabled=false;}};}
$('#logout').onclick=async()=>{try{await api('logout',{});say('');login();}catch(e){say(e.message,true);}};
function render(){
  root.innerHTML=`<p class="kicker">${state.demo?'Local preview · Test data':'ASTRE studio'}</p><h1 class="page-title">Store admin</h1><nav class="actions admin-nav" aria-label="Admin sections">${['Products','Photos','Orders','Delivery'].map(n=>`<button class="choice ${view===n?'active':''}" data-tab="${n}">${n}</button>`).join('')}</nav><section id="workspace"></section>`;
  root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{view=b.dataset.tab;say('');render();});
  if(view==='Products')products();else if(view==='Photos') photos();else if(view==='Orders')orders();else delivery();
}
const space=()=>$('#workspace');
function products(){
  space().innerHTML=`<div class="section-head"><h2>Products & inventory</h2><button class="btn" id="new">Add product</button></div>${state.products.map(p=>`<article class="row admin-row"><div><strong>${h(p.name)}</strong><p class="small muted">${h(p.collection)} · ${p.published?'Published':'Draft'} · ${money(p.price)} · ${p.variants.reduce((n,v)=>n+v.stock,0)} units</p></div><button class="underline" data-edit="${h(p.id)}">Edit</button></article>`).join('')}`;
  $('#new').onclick=()=>edit({revision:0,name:'',description:'',category:'',collection:'',chart:'',price:0,image:'',extra:'',published:false,variants:[{color:'',size:'',stock:0,image:''}]});
  space().querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>edit(structuredClone(state.products.find(p=>p.id===b.dataset.edit))));
}
function field(label,name,value,extra=''){return `<label class="field">${label}<input name="${name}" value="${h(value)}" ${extra}></label>`;}
const uploadInput=(key,label)=>`<label class="field">${label}<input type="file" data-upload="${key}" accept="image/jpeg,image/png,image/webp"></label>`;
function row(v,index){
  return `<div class="variant" data-variant="${index}">${field('Color','color',v.color,'required maxlength="40" '+(v.id?'readonly':''))}${field('Size','size',v.size,'required maxlength="20" '+(v.id?'readonly':''))}${field('Stock','stock',v.stock,'type="number" required min="0" max="100000"')}${uploadInput(index,'Color photo (optional)')}${v.image?`<img width="45" loading="lazy" src="${h(previewPhoto(v.image))}" alt="Variant photo"><button type="button" class="underline" data-clear="${index}">Use main photo</button>`:''}${!v.id?`<button type="button" class="underline" data-drop="${index}">Remove row</button>`:''}</div>`;
}
function sync(form){
  for(const k of ['name','description','category','collection','chart'])draft[k]=form.elements.namedItem(k).value;
  draft.price=Number(form.elements.price.value);draft.published=form.elements.published.checked;
  form.querySelectorAll('[data-variant]').forEach(el=>{
    const v=draft.variants[Number(el.dataset.variant)];for(const k of ['color','size','stock']){const val=el.querySelector('[name='+k+']').value;v[k]=k==='stock'?Number(val):val;}
  });
}
function edit(p){
  draft=p;
  const lists=key=>[...new Set(state.products.map(p=>p[key]))].map(x=>`<option value="${h(x)}"></option>`).join('');
  space().innerHTML=`<form id="editor" class="panel stack"><div class="section-head"><h2>${p.id?'Edit product':'New product'}</h2><button type="button" class="underline" id="cancel">Back to list</button></div>
    <div class="admin-grid">${field('Product name','name',p.name,'required maxlength="120"')}${field('Price in taka','price',p.price,'type="number" min="0" max="1000000" required')}${field('Category','category',p.category,'list="categories" required maxlength="60"')}<datalist id="categories">${lists('category')}</datalist>${field('Collection','collection',p.collection,'list="collections" required maxlength="60"')}<datalist id="collections">${lists('collection')}</datalist></div>
    <label class="field">Description<textarea name="description" maxlength="2000">${h(p.description)}</textarea></label><label class="field">Size guide and measurements<textarea name="chart" maxlength="2000" placeholder="Include units, e.g. inches, and explain how you measure.">${h(p.chart)}</textarea></label>
    <div class="admin-grid"><div>${uploadInput('image','Main product photo')}${p.image?`<img width="85" loading="lazy" src="${h(previewPhoto(p.image))}" alt="Current main photo">`:''}</div><div>${uploadInput('extra','Second photo (optional)')}${p.extra?`<img width="85" loading="lazy" src="${h(previewPhoto(p.extra))}" alt="Current second photo"><button type="button" class="underline" data-clear="extra">Remove second photo</button>`:''}</div></div>
    <p class="small muted">JPG, PNG or WebP, up to 2 MB per photo. Each color and size has its own stock. A variant uses the main photo until you choose a color photo.</p>
    <h3>Sizes, colors & stock</h3><div>${p.variants.map(row).join('')}</div><button type="button" class="btn light" id="variant-add">Add a size or color</button>
    <label><input type="checkbox" name="published" ${p.published?'checked':''}> Publish in the store</label><button class="btn">Save product</button></form>`;
  const form=$('#editor');
  $('#cancel').onclick=()=>{say('');products();};
  form.querySelectorAll('[data-clear]').forEach(button => button.onclick = () => {
    sync(form);
    if (button.dataset.clear === 'extra') p.extra = '';
    else p.variants[Number(button.dataset.clear)].image = '';
    edit(p);
  });
  $('#variant-add').onclick=()=>{sync(form);p.variants.push({color:'',size:'',stock:0,image:''});edit(p);};
  form.querySelectorAll('[data-drop]').forEach(b=>b.onclick=()=>{sync(form);p.variants.splice(Number(b.dataset.drop),1);edit(p);});
  form.querySelectorAll('[data-upload]').forEach(input=>input.onchange=async()=>{
    const file=input.files[0];if(!file)return;
    if(file.size>2000000){say('Choose a file under 2 MB.',true);return;}
    sync(form); const key=input.dataset.upload;
    const controls=[...form.elements];controls.forEach(el=>el.disabled=true);
    try{
      const result=await uploadPhoto(file);
      if(key==='image'||key==='extra')p[key]=result.path;else p.variants[Number(key)].image=result.path;
      if(form.isConnected){edit(p);say('Photo uploaded. Save the product to apply it.');}
    }catch(e){say(e.message||'Upload failed.',true);controls.forEach(el=>el.disabled=false);}
  });
  form.onsubmit=async e=>{e.preventDefault();sync(form);const btn=form.querySelector('button:not([type])');btn.disabled=true;
    try{await api('product',{product:draft});await load();say('Product saved.');}catch(err){say(err.message,true);}finally{btn.disabled=false;}};
}
async function uploadPhoto(file) {
  if (file.size > 2000000) throw new Error('Choose a file under 2 MB.');
  const data = await new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(new Error('Could not read this photo.'));
    reader.readAsDataURL(file);
  });
  return api('upload',{data});
}
function photos() {
  const media = structuredClone(state.settings.media);
  const revision = state.settings.media_revision;
  const labels = {hero:'Homepage slideshow',editorial:'Homepage polo feature',winter:'Winter lookbook',polo:'Polo lookbook'};
  function draw() {
    const sections = Object.entries(labels).map(([key,label]) => {
      const list = media[key];
      const rows = list.map((photo,i) => `<div class="stack" data-index="${i}">
        <img loading="lazy" src="${h(previewPhoto(photo.image))}" alt="${h(photo.caption)}">
        <label class="field">Caption or photo description<input data-caption maxlength="120" value="${h(photo.caption)}"></label>
        ${uploadInput('replace','Replace photo')}
        <div class="actions">${key==='editorial'?'':`<button type="button" class="choice" data-action="up" ${i===0?'disabled':''}>Move up</button><button type="button" class="choice" data-action="down" ${i===list.length-1?'disabled':''}>Move down</button>`}
        <button type="button" class="underline" data-action="remove">Remove photo</button></div></div>`).join('');
      return `<fieldset data-section="${key}" class="stack"><legend>${label}</legend>${rows || '<p>No photos in this section.</p>'}${list.length<(key==='editorial'?1:12)?uploadInput('add','Add photo'):''}</fieldset>`;
    }).join('');
    space().innerHTML = `<form class="panel stack media-editor"><h2>Website photos</h2><p>Upload JPG, PNG or WebP up to 2 MB. The first slideshow photo appears first. Save to publish your changes.</p>${sections}<button class="btn">Save photos</button></form>`;
    const form = space().querySelector('form');
    function item(el) {
      const list = media[el.closest('fieldset').dataset.section];
      const index = Number(el.closest('[data-index]')?.dataset.index);
      return {list,index};
    }
    form.oninput = event => {
      if (event.target.hasAttribute('data-caption')) {
        const {list,index} = item(event.target);
        list[index].caption = event.target.value;
      }
    };
    form.onclick = event => {
      const button = event.target.closest('[data-action]');
      if (!button) return;
      const {list,index} = item(button);
      if (button.dataset.action==='remove') list.splice(index,1);
      else {
        const dest = index + (button.dataset.action==='up'?-1:1);
        list.splice(dest,0,list.splice(index,1)[0]);
      }
      draw();
    };
    form.onchange = async event => {
      const input = event.target;
      if (!input.files?.length) return;
      const {list,index} = item(input);
      const file = input.files[0];
      form.inert = true;
      say('Uploading photo…');
      try {
        const result = await uploadPhoto(file);
        if (!form.isConnected) return;
        if (input.dataset.upload==='replace') list[index].image = result.path;
        else list.push({image:result.path,caption:''});
        draw();
        say('Photo uploaded. Select Save photos to publish.');
      } catch (err) { say(err.message,true); input.value=''; }
      finally { form.inert=false; }
    };
    form.onsubmit = async event => {
      event.preventDefault();
      if (form.inert) return;
      form.inert = true;
      try {
        await api('media',{media,revision});
        await load();
        say('Website photos saved.');
      } catch (err) {say(err.message,true);}
      finally {form.inert=false;}
    };
  }
  draw();
}
async function orders(){
  const target = space();
  target.innerHTML='<p role="status">Loading orders…</p>';
  try {
    const data = await api('orders');
    if (!target.isConnected || view!=='Orders') return;
    state.orders=data.orders;
  } catch(err) {
    if (target.isConnected) {target.innerHTML='<button class="btn light">Retry orders</button>'; target.querySelector('button').onclick=orders; say(err.message,true);}
    return;
  }
  const actions={Placed:['Confirmed','Cancelled'],Confirmed:['Shipped','Cancelled'],Shipped:['Delivered'],Delivered:[],Cancelled:[]};
  space().innerHTML=`<div class="section-head"><h2>Orders</h2><button class="underline" id="refresh">Refresh</button></div><div class="stack">${state.orders.map(o=>`<article class="panel stack"><div class="row"><strong>${h(o.customer)}</strong><strong>${money(o.total)}</strong></div><p class="small">${h(o.id)} · ${h(new Date(o.created_at).toLocaleString())}</p><p>${h(o.phone)}<br>${h(o.address)} · ${o.zone==='inside'?'Inside':'Outside'} Dhaka</p><div>${o.items.map(i=>`<p>${h(i.name)} · ${h(i.color)} / ${h(i.size)} × ${i.qty} — ${money(i.price*i.qty)}</p>`).join('')}<p>Delivery · ${money(o.delivery)}</p></div><strong>${h(o.status)} · COD ${o.paid?'paid':'unpaid'}</strong><div class="actions">${actions[o.status].map(s=>`<button class="choice" data-order="${h(o.id)}" data-status="${s}">${s==='Cancelled'?'Cancel and restock':'Mark '+s.toLowerCase()}</button>`).join('')}${o.status==='Delivered'&&!o.paid?`<button class="btn" data-order="${o.id}" data-status="Delivered" data-paid="yes">Record cash collected</button>`:''}</div></article>`).join('')||'<p>No orders yet.</p>'}</div>`;
  $('#refresh').onclick=orders;
  space().querySelectorAll('[data-order]').forEach(b=>b.onclick=async()=>{if(b.dataset.status==='Cancelled'&&!confirm('Cancel this order and return its stock?'))return;
    b.disabled=true;try{await api('order',{id:b.dataset.order,status:b.dataset.status,paid:!!b.dataset.paid});await load();say('Order updated.');}catch(err){say(err.message,true);}finally{b.disabled=false;}});
}
function delivery(){
  const s=state.settings;
  space().innerHTML=`<form id="delivery" class="panel stack"><h2>Delivery charges</h2><p>Set the cash-on-delivery fee for each area in taka. Enter 0 for free delivery.</p><div class="admin-grid">${field('Inside Dhaka','inside',s.inside_fee??'','type="number" min="0" max="10000" required')}${field('Outside Dhaka','outside',s.outside_fee??'','type="number" min="0" max="10000" required')}</div><button class="btn">Save delivery fees</button></form>`;
  $('#delivery').onsubmit=async e=>{e.preventDefault();try{await api('settings',{inside_fee:Number(e.target.inside.value),outside_fee:Number(e.target.outside.value)});await load();say('Delivery fees saved.');}catch(err){say(err.message,true);}};
}
load();

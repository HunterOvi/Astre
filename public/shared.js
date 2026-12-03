'use strict';
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const money = value => '৳' + Number(value).toLocaleString('en-BD');
const $ = selector => document.querySelector(selector);
async function api(action, body) {
  const response = await fetch('/api/store?action='+action, body === undefined ? {cache:'no-store'} :
    {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  let data;
  try { data=await response.json(); } catch { throw new Error('The store server is unavailable. Open the address printed by Start-ASTRE.'); }
  if(!response.ok) throw Object.assign(new Error(data.error || 'Request failed.'),{status:response.status});
  return data;
}

// Custom uploads keep their original URL. Built-in product photos have compact previews.
function previewPhoto(path) {
  return /^\/assets\/(black|charcoal|cream|navy|olive|polo)\.webp$/.test(path)
    ? path.replace('.webp','-thumb.webp') : path;
}

const fs = require('fs');
const path = require('path');

const SUPABASE_URL = 'https://kuvaxkdhfxzznzidaugv.supabase.co';
const SUPABASE_KEY = 'sb_publishable_PiB7aj8bDrfwAjAyDz2I9g_5t9wdtTk';
const SITE = 'https://orriahomedecor.com';

function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
function money(value) {
  return Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}
function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}
async function rest(pathname) {
  const response = await fetch(SUPABASE_URL + '/rest/v1/' + pathname, {
    headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY }
  });
  if (!response.ok) throw new Error('Product lookup failed: ' + response.status);
  return response.json();
}
function setMeta(html, selector, tag) {
  const re = new RegExp('<meta\\s+[^>]*' + selector + '[^>]*>', 'i');
  return re.test(html) ? html.replace(re, tag) : html.replace('</head>', tag + '\\n</head>');
}
function replacePageClass(html, page, visible) {
  const re = new RegExp('(<div\\b[^>]*data-page=["\\']' + page + '["\\'][^>]*class=["\\'])([^"\\']*)(["\\'])', 'i');
  return html.replace(re, (all, before, classes, after) => {
    let list = classes.split(/\\s+/).filter(Boolean).filter((x) => x !== 'hidden' && x !== 'flex');
    if (visible) list.unshift('flex'); else list.unshift('hidden');
    return before + Array.from(new Set(list)).join(' ') + after;
  });
}
module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end('Method not allowed');
  const slug = String((req.query && req.query.slug) || '').trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return res.status(404).end('Product not found');
  try {
    const rows = await rest('products?select=id,name,slug,description,price,mrp,stock,image_url,active&slug=eq.' +
      encodeURIComponent(slug) + '&active=eq.true&limit=1');
    const product = rows && rows[0];
    if (!product) {
      res.status(404).setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.end('<!doctype html><html><head><meta name="robots" content="noindex"><title>Product not found | Orria Home Decor</title></head><body><h1>Product not found</h1><a href="/">Return to Orria</a></body></html>');
    }
    const images = await rest('product_images?select=image_url,sort_order&product_id=eq.' +
      encodeURIComponent(product.id) + '&order=sort_order.asc').catch(() => []);
    const image = (images[0] && images[0].image_url) || product.image_url || '';
    const name = String(product.name || 'Handcrafted home décor');
    const title = name + ' | Orria Home Decor';
    const description = String(product.seo_description || product.description ||
      ('Shop ' + name + ' at Orria Home Decor. Discover handcrafted home décor and thoughtful gifts.')).slice(0, 300);
    const canonical = SITE + '/products/' + encodeURIComponent(product.slug);
    const price = Number(product.price || 0);
    const available = Number(product.stock || 0) > 0;
    const productJson = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name,
      description,
      sku: String(product.sku || product.id),
      image: image ? [image] : undefined,
      brand: { '@type': 'Brand', name: 'Orria Home Decor' },
      offers: {
        '@type': 'Offer',
        url: canonical,
        priceCurrency: 'INR',
        price: price.toFixed(2),
        availability: available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        itemCondition: 'https://schema.org/NewCondition'
      }
    };
    const breadcrumbJson = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: 'Shop', item: SITE + '/#\/shop' },
        { '@type': 'ListItem', position: 3, name, item: canonical }
      ]
    };
    let html = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
    html = html.replace(/<title>[\\s\\S]*?<\\/title>/i, '<title>' + esc(title) + '</title>');
    html = html.replace(/<meta\\s+name=["']description["'][^>]*>/i, '<meta name="description" content="' + esc(description) + '">');
    html = html.replace(/<link\\s+rel=["']canonical["'][^>]*>/i, '<link rel="canonical" href="' + esc(canonical) + '">');
    html = setMeta(html, 'property=["']og:title["']', '<meta property="og:title" content="' + esc(title) + '">');
    html = setMeta(html, 'property=["']og:description["']', '<meta property="og:description" content="' + esc(description) + '">');
    html = setMeta(html, 'property=["']og:url["']', '<meta property="og:url" content="' + esc(canonical) + '">');
    html = setMeta(html, 'property=["']og:type["']', '<meta property="og:type" content="product">');
    html = setMeta(html, 'property=["']og:image["']', '<meta property="og:image" content="' + esc(image) + '">');
    html = setMeta(html, 'name=["']twitter:title["']', '<meta name="twitter:title" content="' + esc(title) + '">');
    html = setMeta(html, 'name=["']twitter:description["']', '<meta name="twitter:description" content="' + esc(description) + '">');
    html = setMeta(html, 'name=["']twitter:image["']', '<meta name="twitter:image" content="' + esc(image) + '">');
    html = replacePageClass(html, 'home', false);
    html = replacePageClass(html, 'product', true);
    const start = html.indexOf('data-page="product"');
    const next = html.indexOf('<div data-page=', start + 20);
    if (start >= 0 && next > start) {
      let section = html.slice(start, next);
      section = section.replace(/(<img\\b[^>]*id=["']main-product-image["'][^>]*?)src=["'][^"']*["']/i,
        '$1src="' + esc(image) + '"');
      section = section.replace(/(<img\\b[^>]*id=["']main-product-image["'][^>]*?)alt=["'][^"']*["']/i,
        '$1alt="' + esc(name) + '"');
      section = section.replace(/(<h1\\b[^>]*>)[\\s\\S]*?(<\\/h1>)/i, '$1' + esc(name) + '$2');
      section = section.replace(/(<h1\\b[^>]*>[\\s\\S]*?<\\/h1>\\s*<p\\b[^>]*>)[\\s\\S]*?(<\\/p>)/i,
        '$1' + esc(description) + '$2');
      section = section.replace(/(<span\\s+id=["']product-price["'][^>]*>)[\\s\\S]*?(<\\/span>)/i,
        '$1₹' + money(price) + '$2');
      section = section.replace(/SKU:\\s*[^<]*/i, 'SKU: ' + esc(product.sku || String(product.id).slice(0, 8).toUpperCase()));
      html = html.slice(0, start) + section + html.slice(next);
    }
    const scripts = '<script type="application/ld+json">' +
      JSON.stringify(productJson).replace(/</g, '\\u003c') +
      '</script><script type="application/ld+json">' + JSON.stringify(breadcrumbJson).replace(/</g, '\\u003c') + '</script>';
    html = html.replace('</head>', scripts + '\\n</head>');
    res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    return res.end(html);
  } catch (error) {
    console.error('ORRIA SEO product page error', error);
    return res.status(500).end('Unable to load product');
  }
};

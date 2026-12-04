const SUPABASE_URL = 'https://kuvaxkdhfxzznzidaugv.supabase.co';
const SUPABASE_KEY = 'sb_publishable_PiB7aj8bDrfwAjAyDz2I9g_5t9wdtTk';
const SITE = 'https://orriahomedecor.com';

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end('Method not allowed');
  try {
    const response = await fetch(SUPABASE_URL + '/rest/v1/products?select=slug,updated_at&active=eq.true&slug=not.is.null&order=updated_at.desc', {
      headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY }
    });
    if (!response.ok) throw new Error('Sitemap product query failed: ' + response.status);
    const products = await response.json();
    const urls = [
      { loc: SITE + '/', priority: '1.0', changefreq: 'weekly' },
      { loc: SITE + '/#\/shop', priority: '0.8', changefreq: 'daily' }
    ];
    for (const p of products || []) {
      if (p.slug) urls.push({
        loc: SITE + '/products/' + encodeURIComponent(p.slug),
        lastmod: p.updated_at ? new Date(p.updated_at).toISOString().slice(0, 10) : undefined,
        priority: '0.8',
        changefreq: 'weekly'
      });
    }
    const xml = '<?xml version="1.0" encoding="UTF-8"?>' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      urls.map((u) => '<url><loc>' + u.loc.replace(/&/g, '&amp;') + '</loc>' +
        (u.lastmod ? '<lastmod>' + u.lastmod + '</lastmod>' : '') +
        '<changefreq>' + u.changefreq + '</changefreq><priority>' + u.priority + '</priority></url>').join('') +
      '</urlset>';
    res.status(200).setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    return res.end(xml);
  } catch (error) {
    console.error('ORRIA sitemap error', error);
    res.status(500).setHeader('Content-Type', 'application/xml; charset=utf-8');
    return res.end('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>');
  }
};

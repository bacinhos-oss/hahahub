// Members only: the catalog is private, so Google gets only the public pages.
module.exports = async function handler(req, res) {
  const urls = [
    '  <url><loc>https://hahahub.art/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>',
  ];
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`);
};

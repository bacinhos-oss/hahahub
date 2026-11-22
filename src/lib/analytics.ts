// Google Analytics 4 helpers. gtag is loaded in index.html with Consent Mode,
// so nothing here sets cookies before the visitor accepts them.

const PAGE_TITLES: Record<string, string> = {
  landing: 'Home', discovery: 'Show Catalogue', admin: 'Admin', login: 'Log in / Sign up',
  subscription: 'My Hub', about: 'Mission', privacy: 'Privacy Policy', terms: 'Terms',
  upload: 'Showload', pricing: 'Pricing', faq: 'FAQ', producer: 'Producer Profile', wire: 'LaffWire',
};

const gtag = (...args: any[]) => {
  const g = (window as any).gtag;
  if (typeof g === 'function') { try { g(...args); } catch { /* never break the site */ } }
};

/** One page view per in-app page. The site uses #hash pages, which GA does not count by itself. */
export const trackPage = (page: string, extra: Record<string, any> = {}) => {
  const path = '/' + (page === 'landing' ? '' : page);
  gtag('event', 'page_view', {
    page_title: PAGE_TITLES[page] || page,
    page_location: window.location.origin + path + window.location.search, // keeps utm_ campaign tags
    page_path: path,
    ...extra,
  });
};

/** A named action (show viewed, inquiry sent, signup …). */
export const track = (name: string, params: Record<string, any> = {}) => gtag('event', name, params);

/** Who is browsing: a member or a visitor. Admin visits are marked internal so GA can filter them out. */
export const setVisitor = (opts: { member: boolean; internal?: boolean; tier?: string }) => {
  gtag('set', 'user_properties', { member: opts.member ? 'yes' : 'no', member_tier: opts.tier || (opts.member ? 'member' : 'visitor') });
  if (opts.internal) {
    try { localStorage.setItem('hh_internal', '1'); } catch { /* private mode */ }
    gtag('set', { traffic_type: 'internal' });
  }
};

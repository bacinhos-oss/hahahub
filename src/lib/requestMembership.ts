import { Page } from '../types';

// Opens the log-in page on the "Request membership" tab (not "Log in").
export const requestMembership = (onNavigate: (page: Page) => void) => {
  try { sessionStorage.setItem('hh_request', '1'); } catch { /* private mode */ }
  onNavigate('login');
};

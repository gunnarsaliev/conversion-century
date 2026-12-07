// Google Consent Mode v2, driven by the cookie banner (vanilla-cookieconsent).
//
// 1. CONSENT_DEFAULT_SCRIPT runs inline in <head>, before GTM loads, and sets
//    every storage type to denied in the EEA/UK/CH and granted elsewhere. A returning visitor's saved choice (the
//    banner's `cc_cookie`) is applied straight away, so tags on page load
//    don't wait for the banner, which first fetches its texts from the CMS.
// 2. When the visitor answers or later changes their choice, the banner calls
//    updateConsent().
//
// GA4 and Google Ads tags read Consent Mode by themselves. Other tags in the
// GTM container need "Additional consent checks" set to the matching type.

type Category = 'analytics' | 'marketing' | 'preferences'

// Banner category → Consent Mode types it grants.
const TYPES: Record<Category, string[]> = {
  analytics: ['analytics_storage'],
  marketing: ['ad_storage', 'ad_user_data', 'ad_personalization'],
  preferences: ['functionality_storage', 'personalization_storage'],
}

type ConsentState = Record<string, 'denied' | 'granted'>

function consentState(accepted: string[]): ConsentState {
  const state: ConsentState = {}
  for (const [category, types] of Object.entries(TYPES)) {
    for (const type of types) {
      state[type] = accepted.includes(category) ? 'granted' : 'denied'
    }
  }
  return state
}

// Opt-in regions (EEA, UK, Switzerland): everything starts denied until the
// visitor answers the banner. Everywhere else starts granted; the banner still
// shows there, and refusing sends a denied update. A region-specific default
// takes precedence over the general one, whichever is set first.
const OPT_IN_REGIONS = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU',
  'IS', 'IE', 'IT', 'LV', 'LI', 'LT', 'LU', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO',
  'SK', 'SI', 'ES', 'SE', 'GB', 'CH',
]
const ALL_CATEGORIES = Object.keys(TYPES)

const DEFAULT_OPT_IN = JSON.stringify({
  ...consentState([]),
  security_storage: 'granted',
  region: OPT_IN_REGIONS,
  // How long tags wait for the saved answer before firing as denied.
  wait_for_update: 500,
})
const DEFAULT_ELSEWHERE = JSON.stringify({
  ...consentState(ALL_CATEGORIES),
  security_storage: 'granted',
  wait_for_update: 500,
})
const TYPES_JSON = JSON.stringify(TYPES)

// Plain ES5 so it runs as written in every browser. `gtag` must push
// `arguments`, not an array: that's what GTM's consent API expects.
export const CONSENT_DEFAULT_SCRIPT = `
window.dataLayer = window.dataLayer || [];
window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
gtag('consent', 'default', ${DEFAULT_OPT_IN});
gtag('consent', 'default', ${DEFAULT_ELSEWHERE});
gtag('set', 'ads_data_redaction', true);
// Without ad_storage, keep the ad click ID (gclid) in the URL across page
// views instead of a cookie, so Google Ads conversions can still be credited.
gtag('set', 'url_passthrough', true);
try {
  var match = document.cookie.match(/(?:^|; )cc_cookie=([^;]*)/);
  if (match) {
    var saved = JSON.parse(decodeURIComponent(match[1]));
    var types = ${TYPES_JSON};
    var update = {};
    var categories = saved.categories || [];
    for (var category in types) {
      for (var i = 0; i < types[category].length; i++) {
        update[types[category][i]] = categories.indexOf(category) > -1 ? 'granted' : 'denied';
      }
    }
    gtag('consent', 'update', update);
  }
} catch (e) {}
`

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
  }
}

export function updateConsent(accepted: string[]) {
  if (typeof window === 'undefined' || !window.gtag) return
  window.gtag('consent', 'update', consentState(accepted))
  // Lets GTM triggers react to the answer (e.g. a Custom Event trigger on
  // "consent_update"), without a page reload.
  window.dataLayer?.push({ event: 'consent_update' })
}

// The site chrome (navbar, footer) for page-not-found, without (site)'s
// loading.tsx: that Suspense boundary would make notFound() stream under a
// 200 status, even when prerendered.
export { default } from '../(site)/layout'

import { notFound } from 'next/navigation'

// src/proxy.ts rewrites URLs that match no page here (see
// src/lib/seo/known-routes.ts). It calls notFound() with nothing to await and
// sits outside (site)'s loading.tsx, so it's prerendered per locale as a 404
// and served with a real 404 status. A notFound() inside a streamed page
// ([...rest], unknown slugs) can't change the status from 200 any more
// (Cache Components streams the shell first).
export default function PageNotFound() {
  notFound()
}

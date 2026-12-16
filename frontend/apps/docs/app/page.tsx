import { redirect } from 'next/navigation';

/** Portal root → docs home (backend/docs/index.md renders at /docs). */
export default function HomePage() {
  redirect('/docs');
}

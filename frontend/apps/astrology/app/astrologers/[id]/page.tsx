import { redirect } from 'next/navigation';

// Individual astrologer profiles live on NASVEN Consult.
export default function AstrologerDetailRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return params.then(({ id }) =>
    redirect(`https://consult.astro.nasven.com/astrologers/${encodeURIComponent(id)}`)
  );
}

export const BASE_URL = 'https://vartalekh.in';

export function getAbsoluteUrl(path: string) {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${BASE_URL}${cleanPath}`;
}

export function generateOrganizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'VartaLekh',
    url: BASE_URL,
    logo: `${BASE_URL}/favicon.ico`,
    // No sameAs: social handles are admin-configured settings
    // (settings.social_links, rendered in the footer) — never hardcode
    // unverified profile URLs here.
  };
}

export function generateArticleSchema(post: any) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    image: post.cover_image_url || `${BASE_URL}/og-image.png`,
    author: {
      '@type': 'Person',
      name: post.author_name,
      url: `${BASE_URL}/author/${post.author_id}`
    },
    publisher: {
      '@type': 'Organization',
      name: 'VartaLekh',
      logo: {
        '@type': 'ImageObject',
        url: `${BASE_URL}/favicon.ico`
      }
    },
    datePublished: post.published_at || post.updated_at,
    dateModified: post.updated_at || post.published_at,
    description: (post.content || '').replace(/<[^>]*>/g, '').substring(0, 160) + '...'
  };
}

export function generatePersonSchema(author: any) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: author.name,
    url: `${BASE_URL}/author/${author.id}`,
    jobTitle: 'Author'
  };
}

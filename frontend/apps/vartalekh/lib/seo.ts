import { htmlToPlainText } from './utils';

export const BASE_URL = 'https://vartalekh.in';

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
    description: htmlToPlainText(post.content || '').substring(0, 160) + '...'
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

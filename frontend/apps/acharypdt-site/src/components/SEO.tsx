import React from 'react';
import { Helmet } from 'react-helmet-async';

interface SEOProps {
  title: string;
  description: string;
  keywords?: string;
  canonicalPath?: string;
  image?: string;
  type?: string;
  robots?: string;
}

export default function SEO({
  title,
  description,
  keywords = 'आचार्य पंडित धीरेन्द्र त्रिपाठी, खगोलीय गणितज्ञ, वैदिक ज्योतिषी, ज्योतिषीय गणना, नव संस्कृतम्, Nava Sanskritam, Astronomical Mathematics, Vedic Astrology',
  canonicalPath = '/',
  image = 'https://images.unsplash.com/photo-1506318137071-a8e063b4bcd0?auto=format&fit=crop&q=80&w=1200',
  type = 'website',
  robots = 'index, follow'
}: SEOProps) {
  const siteUrl = 'https://acharypdt.com';
  const url = `${siteUrl}${canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`}`;

  return (
    <Helmet>
      {/* Primary Meta Tags */}
      <title>{title}</title>
      <meta name="title" content={title} />
      <meta name="description" content={description} />
      <meta name="keywords" content={keywords} />
      <link rel="canonical" href={url} />

      {/* Open Graph / Facebook */}
      <meta property="og:type" content={type} />
      <meta property="og:url" content={url} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={image} />
      <meta property="og:locale" content="hi_IN" />

      {/* Twitter */}
      <meta property="twitter:card" content="summary_large_image" />
      <meta property="twitter:url" content={url} />
      <meta property="twitter:title" content={title} />
      <meta property="twitter:description" content={description} />
      <meta property="twitter:image" content={image} />
      
      {/* Other good defaults */}
      <meta name="robots" content={robots} />
      <meta name="author" content="नवसंगणक मल्टीवेंचर्स" />
    </Helmet>
  );
}

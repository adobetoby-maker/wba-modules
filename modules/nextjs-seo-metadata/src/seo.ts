import type { Metadata } from 'next'

// {YOUR_DOMAIN} — Replace with your production domain, e.g. 'https://yourdomain.com'
const BASE_URL = 'https://YOUR_DOMAIN'

export function generatePageMetadata(
  title: string,
  description: string,
  path: string,
  imageId?: string
): Metadata {
  const image = imageId
    ? imageId.startsWith('/')
      ? `${BASE_URL}${imageId}`
      : `https://images.unsplash.com/${imageId}?w=1200&q=80`
    : undefined

  return {
    title: `${title} | {SITE_NAME}`, // {SITE_NAME} — replace with your site name
    description,
    openGraph: {
      title,
      description,
      url: `${BASE_URL}${path}`,
      ...(image ? { images: [{ url: image }] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
    alternates: { canonical: `${BASE_URL}${path}` },
  }
}

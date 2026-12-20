import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center p-6 text-center">
      <h1 className="mb-4 text-6xl font-bold text-accent">404</h1>
      <h2 className="mb-2 text-2xl font-semibold text-foreground">पृष्ठ उपलब्ध नहीं है (Page Not Found)</h2>
      <p className="mb-6 max-w-md text-muted">
        यह पृष्ठ ज्योतिष पंचांग या कुण्डली तंत्र में उपलब्ध नहीं है। कृपया मुख्य पृष्ठ पर लौटें।
      </p>
      <Link
        href="/"
        className="rounded-lg bg-accent px-6 py-2.5 font-medium text-accent-contrast transition-opacity hover:opacity-90"
      >
        मुख्य पृष्ठ पर जाएँ
      </Link>
    </div>
  );
}

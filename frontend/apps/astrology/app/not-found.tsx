import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6 text-center">
      <h1 className="text-6xl font-bold text-amber-400 mb-4">404</h1>
      <h2 className="text-2xl font-semibold mb-2">पृष्ठ उपलब्ध नहीं है (Page Not Found)</h2>
      <p className="text-slate-400 max-w-md mb-6">
        यह पृष्ठ ज्योतिष पंचांग या कुण्डली तंत्र में उपलब्ध नहीं है। कृपया मुख्य पृष्ठ पर लौटें।
      </p>
      <Link
        href="/"
        className="px-6 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-medium transition-colors"
      >
        मुख्य पृष्ठ पर जाएँ
      </Link>
    </div>
  );
}


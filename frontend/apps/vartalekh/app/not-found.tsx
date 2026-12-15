import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#fafafa] px-4 text-center">
      <h2 className="text-6xl font-black text-gray-900 font-space uppercase tracking-tighter mb-4">
        404 <span className="text-purple-600">Not Found</span>
      </h2>
      <p className="text-sm font-bold tracking-widest uppercase text-gray-500 mb-3">
        यह पृष्ठ नहीं मिला
      </p>
      <p className="text-sm text-gray-500 max-w-md mb-8 leading-relaxed">
        लेख प्रकाशित नहीं हुआ होगा, या पता (URL) बदला हो सकता है।
        खोज से लेख ढूँढें या मुखपृष्ठ से आगे बढ़ें।
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/blog"
          className="px-6 py-3 border-2 border-black text-sm font-black uppercase tracking-widest text-white bg-black hover:bg-purple-600 hover:border-purple-600 transition-colors"
        >
          लेख खोजें
        </Link>
        <Link
          href="/"
          className="px-6 py-3 border-2 border-black text-sm font-black uppercase tracking-widest text-gray-900 bg-white hover:bg-gray-100 transition-colors"
        >
          मुखपृष्ठ
        </Link>
      </div>
    </div>
  );
}

import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#fafafa] px-4">
      <h2 className="text-6xl font-black text-gray-900 font-space uppercase tracking-tighter mb-4">
        404 <span className="text-purple-600">Not Found</span>
      </h2>
      <p className="text-sm font-bold tracking-widest uppercase text-gray-500 mb-8">
        The page you are looking for does not exist.
      </p>
      <Link 
        href="/"
        className="px-6 py-3 border-2 border-black text-sm font-black uppercase tracking-widest text-white bg-black hover:bg-purple-600 hover:border-purple-600 transition-colors"
      >
        Return Home
      </Link>
    </div>
  );
}

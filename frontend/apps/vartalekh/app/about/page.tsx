import Link from 'next/link';
import Footer from '@/components/Footer';

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      <header className="border-b border-line sticky top-0 bg-surface/80 backdrop-blur-md z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold tracking-tight font-space">
            <Link href="/">Varta<span className="text-purple-600">Lekh</span></Link>
          </h1>
          <nav className="hidden md:flex gap-6 font-medium text-sm text-text-soft">
            <Link href="/" className="hover:text-purple-600 transition-colors">Home</Link>
            <Link href="/dashboard" className="hover:text-purple-600 transition-colors">Dashboard</Link>
          </nav>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <h1 className="text-4xl font-bold tracking-tight font-space mb-8">About Us</h1>
        <div className="prose prose-lg text-text-soft">
          <p>
            Welcome to VartaLekh, your number one source for all things related to modern publishing, technology, education, and current affairs. We&apos;re dedicated to giving you the very best of curated articles, with a focus on quality, reliability, and unique perspectives.
          </p>
          <p>
            Founded with a passion to bring clear and engaging content to the world, VartaLekh has come a long way from its beginnings. When we first started out, our passion for modern content delivery drove us to start our own platform.
          </p>
          <p>
            We hope you enjoy our articles as much as we enjoy offering them to you. If you have any questions or comments, please don&apos;t hesitate to contact us.
          </p>
          <p className="mt-8 font-semibold">
            Sincerely,<br />
            The VartaLekh Team
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}

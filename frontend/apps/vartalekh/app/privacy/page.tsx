import Link from 'next/link';
import Footer from '@/components/Footer';

export default function PrivacyPage() {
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
        <h1 className="text-4xl font-bold tracking-tight font-space mb-8">Privacy Policy</h1>
        <div className="prose prose-lg text-text-soft">
          <p>Last updated: April 2026</p>
          <h2>1. Introduction</h2>
          <p>
            Welcome to VartaLekh. We respect your privacy and are committed to protecting your personal data.
            This privacy policy will inform you as to how we look after your personal data when you visit our website.
          </p>

          <h2>2. Data We Collect</h2>
          <p>
            We may collect, use, store and transfer different kinds of personal data about you. We use Google Analytics and other similar tracking technologies to track the activity on our Service and hold certain information.
          </p>

          <h2>3. Cookies</h2>
          <p>
            Cookies are files with small amount of data which may include an anonymous unique identifier. We use cookies and similar tracking technologies to track the activity on our Service.
          </p>

          <h2>4. Use of Data</h2>
          <p>
            We use the collected data for various purposes, including providing and maintaining the Service, notifying you about changes to our Service, and providing customer care and support.
          </p>

          <h2>5. Contact Us</h2>
          <p>
            If you have any questions about this Privacy Policy, please contact us at privacy@vartalekh.in.
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}

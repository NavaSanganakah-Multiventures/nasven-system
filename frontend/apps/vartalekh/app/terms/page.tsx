import Link from 'next/link';
import Footer from '@/components/Footer';

export default function TermsPage() {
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
        <h1 className="text-4xl font-bold tracking-tight font-space mb-8">Terms of Service</h1>
        <div className="prose prose-lg text-text-soft">
          <p>Last updated: April 2026</p>

          <h2>1. Terms</h2>
          <p>
            By accessing the website at <a href="https://vartalekh.in">vartalekh.in</a>, you are agreeing to be bound by these terms of service, all applicable laws and regulations, and agree that you are responsible for compliance with any applicable local laws.
          </p>

          <h2>2. Use License</h2>
          <p>
            Permission is granted to temporarily download one copy of the materials (information or software) on VartaLekh&apos;s website for personal, non-commercial transitory viewing only.
          </p>

          <h2>3. Disclaimer</h2>
          <p>
            The materials on VartaLekh&apos;s website are provided on an &apos;as is&apos; basis. VartaLekh makes no warranties, expressed or implied, and hereby disclaims and negates all other warranties including, without limitation, implied warranties or conditions of merchantability, fitness for a particular purpose, or non-infringement of intellectual property or other violation of rights.
          </p>

          <h2>4. Limitations</h2>
          <p>
            In no event shall VartaLekh or its suppliers be liable for any damages (including, without limitation, damages for loss of data or profit, or due to business interruption) arising out of the use or inability to use the materials on VartaLekh&apos;s website.
          </p>

          <h2>5. Accuracy of materials</h2>
          <p>
            The materials appearing on VartaLekh&apos;s website could include technical, typographical, or photographic errors. VartaLekh does not warrant that any of the materials on its website are accurate, complete or current.
          </p>

          <h2>6. Contact Us</h2>
          <p>
            If you have any questions about these Terms, please contact us at legal@vartalekh.in.
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}

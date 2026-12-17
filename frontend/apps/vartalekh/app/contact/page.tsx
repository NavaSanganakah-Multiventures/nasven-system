import Link from 'next/link';
import Footer from '@/components/Footer';
import { getSettings } from '@/lib/site-data';

export default async function ContactPage() {
  // Contact email comes from the admin-configured site settings
  // (GET /settings -> contact_email), same source as the footer mailto.
  // There is no contact-form backend endpoint, so this page is honest
  // mailto-only rather than a form that silently discards messages.
  const settings = await getSettings();
  const contactEmail = settings?.contact_email || 'admin@vartalekh.in';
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
        <h1 className="text-4xl font-bold tracking-tight font-space mb-8">Contact Us</h1>
        <p className="text-lg text-text-soft mb-12">
          Have a question, feedback, or want to collaborate with us? We&apos;d love to hear from you. Drop us a line using the details below.
        </p>

        <div className="bg-surface rounded-2xl border border-line p-8 shadow-sm">
          <h2 className="text-2xl font-bold font-space mb-6">Get in Touch</h2>
          <div className="space-y-4">
            <p className="text-text-soft">
              <strong className="text-foreground block">Email:</strong>
              <a href={`mailto:${contactEmail}`} className="font-bold text-purple-600 hover:text-purple-800 hover:underline">
                {contactEmail}
              </a>
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

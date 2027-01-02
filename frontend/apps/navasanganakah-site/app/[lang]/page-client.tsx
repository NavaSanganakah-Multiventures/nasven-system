'use client';

import { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Code2, 
  Cpu, 
  Smartphone,
  Rocket,
  Globe, 
  Cloud,
  ChevronRight, 
  Zap, 
  Award,
  Mail, 
  MapPin, 
  Clock, 
  Phone, 
  Twitter, 
  Instagram, 
  Facebook,
  Building2,
  ShieldCheck,
  CheckCircle2,
  MessageSquare,
  Copy,
  Check,
  ExternalLink
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollToTop } from "@/components/scroll-to-top";
import { LanguageSwitcher } from "@/components/language-switcher";

/** Mandatory compliance copy — VERBATIM, do not paraphrase (canonical source:
 *  frontend/apps/nasven-site/lib/disclaimers.ts; see Rule 20). */
const GLOBAL_FOOTER_DISCLAIMER = 'DISCLAIMER: Nasven is a digital research and educational initiative of NavaSanganakah Multiventures (OPC) Private Limited. All tools, algorithms, courses, and content provided on this platform are intended strictly for educational, cultural, historical, and scientific research purposes. We approach Vedic literature and astrological frameworks purely as computational astronomy, data modeling, and a science of statistical probabilities. Nasven does not make deterministic predictions, guarantee specific life outcomes, or offer medical, legal, financial, or psychological advice.';
const RESEARCH_OUTPUT_NOTICE = 'RESEARCH OUTPUT NOTICE: This computational output is generated using mathematical algorithms based on classical astronomical parameters and statistical probability models. It represents theoretical correlations for academic and self-reflective study only and should not be treated as a certainty or a substitute for professional advice.';

export function PageClient({ lang, dict }: { lang: 'en' | 'hi', dict: any }) {
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactOrganization, setContactOrganization] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactStatus, setContactStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [contactError, setContactError] = useState('');
  const [codeCopied, setCodeCopied] = useState(false);

  // The program body is from the NVC interpreter regression test.
  // Source: nava-sanskritam@97662b4ccfbf589b0c3a86a6c1c03bfc99d6a419:nvc/tests/test_function.ns
  const sampleNsCode = `विधिः योग(क, ख) {
    फलम् क + ख;
}
वद(योग(५, १०));`;

  const handleCopyCode = () => {
    navigator.clipboard.writeText(sampleNsCode);
    setCodeCopied(true);
    setTimeout(() => setCodeCopied(false), 2000);
  };

  const handleContactSubmit = async () => {
    if (!contactName.trim() || !contactEmail.trim() || !contactMessage.trim()) return;

    setContactStatus('loading');
    setContactError('');

    try {
      const apiBase = process.env.NEXT_PUBLIC_API_BASE || 'https://api.nasven.com';
      const res = await fetch(`${apiBase}/api/v1/public/inquiry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: contactName.trim(),
          email: contactEmail.trim(),
          organization: contactOrganization.trim().slice(0, 150),
          subject: 'Website contact — navasanganakah.com',
          message: contactMessage.trim(),
        }),
      });
      const data = await res.json().catch(() => null) as {
        success?: boolean;
        data?: { id?: string };
        error?: { message?: string } | string;
      } | null;

      if (res.ok && data?.success === true && Boolean(data?.data?.id)) {
        setContactStatus('success');
        setContactName('');
        setContactEmail('');
        setContactOrganization('');
        setContactMessage('');
        setTimeout(() => setContactStatus('idle'), 3500);
      } else {
        setContactError(
          (typeof data?.error === 'object' ? data?.error?.message : data?.error) || dict.contact.err_msg || ''
        );
        setContactStatus('error');
      }
    } catch (err) {
      console.error('Error submitting contact form:', err);
      setContactStatus('error');
      setTimeout(() => setContactStatus('idle'), 3500);
    }
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden selection:bg-primary/20 selection:text-primary">
      {/* Top Corporate Legal Announcement Bar */}
      <div className="bg-gradient-to-r from-amber-600/20 via-primary/20 to-amber-600/20 border-b border-primary/20 text-xs py-2 px-4 text-center">
        <div className="max-w-7xl mx-auto flex items-center justify-center flex-wrap gap-2 text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
            <Building2 className="w-3.5 h-3.5 text-primary" />
            <strong className="tracking-wide">NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED</strong>
          </span>
          <span className="hidden md:inline">•</span>
          <span className="hidden md:inline text-amber-400/90 font-medium">Govt. of India (MCA) Registered Entity</span>
          <span className="hidden md:inline">•</span>
          <a 
            href="tel:+919669509950" 
            className="inline-flex items-center gap-1 text-primary hover:underline font-semibold"
          >
            <Phone className="w-3 h-3" />
            +91 96695 09950 (India)
          </a>
        </div>
      </div>

      {/* Navigation */}
      <nav className="sticky top-0 w-full z-50 glass border-b border-line backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-gradient-to-br from-amber-500 to-amber-700 rounded-xl flex items-center justify-center font-serif font-black text-xl text-accent-contrast shadow-[0_0_25px] shadow-primary/40 border border-amber-300/40">
              NS
            </div>
            <div className="flex flex-col">
              <span className="font-serif font-bold text-lg sm:text-xl tracking-tight leading-tight">
                NavaSanganakah
              </span>
              <span className="text-[10px] tracking-wider uppercase text-primary font-medium">
                Multiventures (OPC) Pvt Ltd
              </span>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-8 text-sm font-medium text-muted-foreground">
            <a href="#about" className="hover:text-primary transition-colors">{dict.nav.about}</a>
            <a href="#services" className="hover:text-primary transition-colors">{dict.nav.services}</a>
            <a href="#nava-sanskritam" className="hover:text-primary transition-colors">{dict.nav.ns}</a>
            <a href="#corporate" className="hover:text-primary transition-colors">Corporate Info</a>
            <a href="#contact" className="hover:text-primary transition-colors">{dict.nav.contact}</a>
          </div>

          <div className="flex items-center gap-3">
            <LanguageSwitcher currentLang={lang} />
            <a 
              href="https://wa.me/919669509950" 
              target="_blank" 
              rel="noopener noreferrer"
              className="hidden sm:inline-flex"
            >
              <Button variant="outline" size="sm" className="gap-2 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 hover:text-emerald-300">
                <MessageSquare className="w-4 h-4" />
                WhatsApp
              </Button>
            </a>
            <Button 
              variant="default" 
              className="font-semibold shadow-lg shadow-primary/20"
              onClick={() => scrollToSection('contact')}
            >
              {dict.nav.contact}
            </Button>
          </div>
        </div>
      </nav>

      <main>
      {/* Hero Section */}
      <section className="relative pt-24 pb-20 px-6 lg:pt-36 lg:pb-32 overflow-hidden">
        {/* Ambient Gradient Glows */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-gradient-to-tr from-amber-500/20 via-primary/20 to-orange-500/10 rounded-full blur-[140px] opacity-70 pointer-events-none" />
        <div className="absolute top-1/2 right-10 w-[400px] h-[400px] bg-amber-600/15 rounded-full blur-[120px] pointer-events-none" />

        <div className="max-w-7xl mx-auto relative z-10 text-center">
          <motion.div
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          >
            {/* Legal Status Verified Badge */}
            <div className="inline-flex items-center gap-2 mb-8 px-4 py-2 rounded-full border border-primary/30 bg-primary/10 backdrop-blur-md shadow-[0_0_20px] shadow-primary/15">
              <ShieldCheck className="w-4 h-4 text-primary" />
              <span className="text-xs sm:text-sm font-semibold tracking-wide text-foreground">
                NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED
              </span>
              <span className="text-xs bg-primary/20 text-primary font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                Startup India
              </span>
            </div>

            <h1 className="font-serif text-4xl sm:text-6xl md:text-7xl lg:text-8xl font-black tracking-tight mb-6 leading-[1.1]">
              {dict.hero.title} <br className="hidden sm:block" />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-primary to-orange-300">
                {dict.hero.subtitle}
              </span>
            </h1>

            <p className="max-w-3xl mx-auto text-lg md:text-xl text-muted-foreground mb-10 leading-relaxed font-normal">
              {dict.hero.description}
            </p>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 max-w-xl mx-auto">
              <Button 
                size="lg" 
                className="w-full sm:w-auto h-14 px-8 text-base font-semibold group bg-gradient-to-r from-amber-500 to-primary hover:from-amber-600 hover:to-primary/90 text-accent-contrast shadow-xl shadow-primary/25"
                onClick={() => scrollToSection('corporate')}
              >
                {dict.hero.cta_explore}
                <ChevronRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Button>
              <a 
                href="https://wa.me/919669509950" 
                target="_blank" 
                rel="noopener noreferrer" 
                className="w-full sm:w-auto"
              >
                <Button 
                  size="lg" 
                  variant="outline" 
                  className="w-full h-14 px-8 text-base font-medium glass border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 hover:text-emerald-300 gap-2"
                >
                  <MessageSquare className="w-5 h-5" />
                  WhatsApp (+91 96695 09950)
                </Button>
              </a>
              <Button 
                size="lg" 
                variant="outline" 
                className="w-full sm:w-auto h-14 px-8 text-base glass border-line-strong hover:border-line-strong" 
                onClick={() => scrollToSection('contact')}
              >
                {dict.hero.cta_contact}
              </Button>
            </div>
          </motion.div>
        </div>

        {/* Floating Trust Metrics */}
        <div className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-5xl mx-auto px-4 sm:px-6">
          {dict.stats.items.map((stat: { label: string; value: string }, i: number) => {
            const statIcons = [Award, Code2, Cpu, Building2];
            const IconComponent = statIcons[i] ?? Award;
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 + i * 0.1 }}
                className="glass p-6 rounded-2xl border border-line hover:border-primary/40 transition-all text-center relative overflow-hidden group shadow-lg"
              >
                <div className="absolute top-2 right-2 opacity-10 group-hover:opacity-20 transition-opacity">
                  <IconComponent className="w-12 h-12 text-primary" />
                </div>
                <div className="font-serif text-2xl md:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-primary mb-2">
                  {stat.value}
                </div>
                <div className="text-xs md:text-sm font-medium text-muted-foreground">{stat.label}</div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Corporate Identity & Trust Section */}
      <section id="corporate" className="py-16 px-6 border-y border-line bg-muted/20 relative">
        <span id="about" className="absolute -top-24" aria-hidden="true" />
        <div className="max-w-7xl mx-auto">
          <div className="glass p-8 md:p-12 rounded-3xl border border-amber-500/20 relative overflow-hidden bg-gradient-to-br from-background/80 via-background/60 to-amber-950/20 shadow-2xl">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-amber-500 text-accent-contrast font-bold">
                    Official Corporate Registry
                  </Badge>
                  <Badge className="bg-emerald-500 text-accent-contrast font-bold">
                    DPIIT Startup India Recognized
                  </Badge>
                  <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 font-semibold">
                    CIN: U62011MP2026OPC087708
                  </span>
                  <span className="text-xs text-muted-foreground">Ministry of Corporate Affairs (MCA), India</span>
                </div>
                <h2 className="font-serif text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-foreground">
                  NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED
                </h2>
                <p className="text-muted-foreground text-sm md:text-base leading-relaxed">
                  Registered One Person Company (OPC) under the Companies Act, 2013, and a DPIIT-recognized startup under Startup India. We build deterministic computation engines and AI products — Vedic ephemeris, Paninian parsing and sovereign AI infrastructure — from our registered office in Madhya Pradesh, India.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                    <Award className="w-3.5 h-3.5" /> Cert. No. DIPP291795
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-primary/10 text-primary border border-primary/20">
                    Valid Upto: 15 Oct 2036
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-primary/10 text-primary border border-primary/20">
                    Industry: IT Services
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-primary/10 text-primary border border-primary/20">
                    Sector: Product Development (Deep-Tech &amp; AI)
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 pt-2">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-semibold text-foreground">CIN Registered</p>
                      <p className="text-muted-foreground font-mono">U62011MP2026OPC087708</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-semibold text-foreground">Incorporation Date</p>
                      <p className="text-muted-foreground">16 October 2026</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-semibold text-foreground">Registered Office</p>
                      <p className="text-muted-foreground">Biaora, Rajgarh (M.P.)</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-semibold text-foreground">DPIIT Startup Recognition</p>
                      <p className="text-muted-foreground font-mono">DIPP291795</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-4 flex flex-col gap-3">
                <a 
                  href="tel:+919669509950" 
                  className="w-full"
                >
                  <Button className="w-full h-12 bg-amber-500 hover:bg-amber-600 text-accent-contrast font-bold gap-2">
                    <Phone className="w-4 h-4" />
                    Call Helpline (+91 96695 09950)
                  </Button>
                </a>
                <a 
                  href="https://wa.me/919669509950" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="w-full"
                >
                  <Button variant="outline" className="w-full h-12 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 gap-2">
                    <MessageSquare className="w-4 h-4" />
                    WhatsApp Business Chat
                  </Button>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Products Section — what we actually run in production */}
      <section id="products" className="py-24 px-6 relative">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <Badge variant="outline" className="mb-4 py-1.5 px-4 border-primary/30 text-primary">
              {dict.products.badge}
            </Badge>
            <h2 className="font-serif text-4xl md:text-5xl font-bold mb-6">{dict.products.title}</h2>
            <p className="text-lg text-muted-foreground max-w-3xl mx-auto">
              {dict.products.description}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {dict.products.items.map((product: any) => (
              <a
                key={product.name}
                href={product.href}
                target="_blank"
                rel="noopener noreferrer"
                className="glass border border-line rounded-2xl p-6 hover:border-primary/50 transition-all hover:-translate-y-1 group block"
              >
                <div className="flex items-center justify-between gap-3 mb-3">
                  <h3 className="font-serif text-xl font-bold">{product.name}</h3>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                      product.status === 'LIVE'
                        ? 'border-emerald-500/40 text-emerald-400'
                        : 'border-amber-500/40 text-amber-400'
                    }`}
                  >
                    {product.status}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">{product.tagline}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-xs text-primary group-hover:gap-2 transition-all">
                  {product.href.replace('https://', '')}
                  <ExternalLink className="w-3 h-3" />
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* About/Services Section */}
      <section id="services" className="py-24 px-6 relative">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-20">
            <Badge variant="outline" className="mb-4 py-1.5 px-4 border-primary/30 text-primary">
              Core Capabilities
            </Badge>
            <h2 className="font-serif text-4xl md:text-5xl font-bold mb-6">{dict.about.title}</h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              {dict.about.description}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <Card className="glass border-line hover:border-primary/50 transition-all hover:-translate-y-1 group">
              <CardHeader>
                <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <Code2 className="w-7 h-7 text-primary" />
                </div>
                <div className="flex items-center justify-between">
                  <CardTitle className="font-serif text-2xl">{dict.about.cards.software.title}</CardTitle>
                  <Badge variant="secondary" className="text-[10px]">O(n) · Deterministic</Badge>
                </div>
                <CardDescription className="text-base mt-2">
                  {dict.about.cards.software.description}
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="glass border-line hover:border-primary/50 transition-all hover:-translate-y-1 group">
              <CardHeader>
                <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <Cpu className="w-7 h-7 text-primary" />
                </div>
                <div className="flex items-center justify-between">
                  <CardTitle className="font-serif text-2xl">{dict.about.cards.ai.title}</CardTitle>
                  <Badge variant="secondary" className="text-[10px]">Zero-Hallucination</Badge>
                </div>
                <CardDescription className="text-base mt-2">
                  {dict.about.cards.ai.description}
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="glass border-line hover:border-primary/50 transition-all hover:-translate-y-1 group">
              <CardHeader>
                <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <Smartphone className="w-7 h-7 text-primary" />
                </div>
                <div className="flex items-center justify-between">
                  <CardTitle className="font-serif text-2xl">{dict.about.cards.web.title}</CardTitle>
                  <Badge variant="secondary" className="text-[10px]">Real-Time Kernels</Badge>
                </div>
                <CardDescription className="text-base mt-2">
                  {dict.about.cards.web.description}
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="glass border-line hover:border-primary/50 transition-all hover:-translate-y-1 group">
              <CardHeader>
                <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <Cloud className="w-7 h-7 text-primary" />
                </div>
                <div className="flex items-center justify-between">
                  <CardTitle className="font-serif text-2xl">{dict.about.cards.cloud.title}</CardTitle>
                  <Badge variant="secondary" className="text-[10px]">Node 22 · FastAPI</Badge>
                </div>
                <CardDescription className="text-base mt-2">
                  {dict.about.cards.cloud.description}
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="glass border-line hover:border-primary/50 transition-all hover:-translate-y-1 group">
              <CardHeader>
                <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <Rocket className="w-7 h-7 text-primary" />
                </div>
                <div className="flex items-center justify-between">
                  <CardTitle className="font-serif text-2xl">{dict.about.cards.product.title}</CardTitle>
                  <Badge variant="secondary" className="text-[10px]">7 Ayanamsas</Badge>
                </div>
                <CardDescription className="text-base mt-2">
                  {dict.about.cards.product.description}
                </CardDescription>
              </CardHeader>
            </Card>

            <Card className="glass border-line hover:border-primary/50 transition-all hover:-translate-y-1 group">
              <CardHeader>
                <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <Globe className="w-7 h-7 text-primary" />
                </div>
                <div className="flex items-center justify-between">
                  <CardTitle className="font-serif text-2xl">{dict.about.cards.ns.title}</CardTitle>
                  <Badge className="bg-primary/20 text-primary border border-primary/30 text-[10px]">Flagship Language</Badge>
                </div>
                <CardDescription className="text-base mt-2">
                  {dict.about.cards.ns.description}
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </section>

      {/* Nava Sanskritam Showcase */}
      <section id="nava-sanskritam" className="py-24 px-6 border-y border-line relative overflow-hidden bg-gradient-to-b from-amber-950/10 via-background to-background">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <motion.div
            initial={{ opacity: 0, x: -40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
          >
            <Badge className="bg-gradient-to-r from-amber-500 to-primary text-accent-contrast font-bold mb-6">
              {dict.ns.badge}
            </Badge>
            <h2 className="font-serif text-4xl md:text-6xl font-bold mb-8">
              {dict.ns.title} <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-amber-200">
                {dict.ns.subtitle}
              </span>
            </h2>
            <p className="text-lg text-muted-foreground mb-8 leading-relaxed">
              {dict.ns.description}
            </p>
            <ul className="space-y-4 mb-10">
              {dict.ns.list.map((item: string, i: number) => (
                <li key={i} className="flex items-start gap-3">
                  <div className="mt-1 w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                    <Zap className="w-3 h-3 text-primary" />
                  </div>
                  <span className="text-foreground/90">{item}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-4">
              <Button size="lg" className="bg-primary text-accent-contrast font-bold" onClick={() => scrollToSection('corporate')}>
                {dict.ns.cta}
              </Button>
              <Button variant="outline" size="lg" className="glass border-line" onClick={handleCopyCode}>
                {codeCopied ? (
                  <>
                    <Check className="w-4 h-4 mr-2 text-emerald-400" />
                    Copied to Clipboard
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 mr-2 text-primary" />
                    Copy Code Snippet
                  </>
                )}
              </Button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="relative"
          >
            <div className="absolute inset-0 bg-primary/20 blur-3xl rounded-full" />
            <div className="relative glass rounded-2xl border border-line-strong font-mono text-sm overflow-hidden shadow-2xl">
              <div className="flex items-center justify-between px-6 py-4 border-b border-line bg-background/40">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-500/80" />
                  <div className="w-3 h-3 rounded-full bg-yellow-500/80" />
                  <div className="w-3 h-3 rounded-full bg-green-500/80" />
                  <span className="ml-3 text-xs text-muted-foreground">main.ns</span>
                </div>
                <button 
                  onClick={handleCopyCode}
                  className="text-xs text-muted-foreground hover:text-primary transition-colors flex items-center gap-1"
                >
                  {codeCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{codeCopied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="p-6 text-primary overflow-x-auto leading-relaxed bg-background/60">
                <code>{sampleNsCode}</code>
              </pre>
              <div className="px-6 py-3 border-t border-line text-xs text-muted-foreground">
                <span>{lang === 'hi' ? 'अपेक्षित फल: 15' : 'Expected output: 15'}</span>
                {' · '}
                <a
                  href="https://github.com/NavaSanganakah-Multiventures/nava-sanskritam/blob/97662b4ccfbf589b0c3a86a6c1c03bfc99d6a419/nvc/tests/test_function.ns"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline hover:text-primary"
                >
                  {lang === 'hi' ? 'मूल इंटरप्रेटर परीक्षण' : 'Original interpreter test'}
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  <span className="sr-only">{lang === 'hi' ? ' (नए टैब में खुलता है)' : ' (opens in a new tab)'}</span>
                </a>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Live Platform CTA Section */}
      <section id="ai-demo" className="py-24 px-6 bg-muted/30">
        <div className="max-w-3xl mx-auto text-center">
          <Badge variant="outline" className="mb-4 py-1.5 px-4 border-primary/30 text-primary">
            {lang === 'hi' ? 'लाइव प्लेटफ़ॉर्म — अभी आज़माएँ' : 'Live Platform — Try It Now'}
          </Badge>
          <h2 className="font-serif text-4xl font-bold mb-4">
            {lang === 'hi' ? 'लाइव गणना प्लेटफ़ॉर्म' : 'Live Computational Platform'}
          </h2>
          <p className="text-muted-foreground mb-10">
            {lang === 'hi'
              ? 'हमारे निर्धारणात्मक खगोलीय गणना और पंचांग/कुंडली टूल्स लाइव प्रोडक्शन में उपलब्ध हैं। उन्नत AI और रिपोर्ट सुविधाएँ क्रमिक रूप से जोड़ी जा रही हैं।'
              : 'Our deterministic astronomical computation, panchang, and kundli tools are live in production. Enhanced AI and deep-report capabilities are being rolled out progressively.'}
          </p>

          <div className="glass p-8 rounded-3xl border border-line text-center shadow-2xl">
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <a
                href="https://astrology.nasven.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center justify-center rounded-lg bg-primary px-8 text-sm font-semibold text-accent-contrast transition-colors hover:bg-primary/90"
              >
                {lang === 'hi' ? 'Nasven Astrology खोलें' : 'Open Nasven Astrology'}
                <ExternalLink className="ml-2 h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href="https://nasven.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center justify-center rounded-lg border border-line bg-background px-8 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
              >
                {lang === 'hi' ? 'NASVEN प्लेटफ़ॉर्म देखें' : 'Explore NASVEN Platform'}
                <ExternalLink className="ml-2 h-4 w-4" aria-hidden="true" />
              </a>
            </div>
            <p className="mt-5 text-xs text-muted-foreground">
              {lang === 'hi'
                ? 'Nasven SSO द्वारा सुरक्षित — कोई पब्लिक अनऑथेंटिकेटेड डेमो नहीं।'
                : 'Secured by Nasven SSO — authenticated production workspace.'}
            </p>
          </div>
          <p className="mt-4 text-center text-[11px] leading-relaxed text-muted-foreground/80">
            {RESEARCH_OUTPUT_NOTICE}
          </p>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-24 px-6 relative">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-16">
          <div>
            <Badge variant="outline" className="mb-4 py-1.5 px-4 border-primary/30 text-primary">
              Direct Contact & Headquarters
            </Badge>
            <h2 className="font-serif text-4xl md:text-5xl font-bold mb-8">
              {dict.contact.title} <br /> {dict.contact.subtitle}
            </h2>
            <p className="text-lg text-muted-foreground mb-10">
              {dict.contact.description}
            </p>
            
            <div className="space-y-6">
              {/* Corporate Legal Registration Card */}
              <div className="glass p-5 rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/10 via-background/60 to-amber-500/10 space-y-3">
                <div className="flex items-center gap-2 text-primary">
                  <ShieldCheck className="w-5 h-5 text-amber-500" />
                  <span className="text-xs uppercase tracking-wider font-semibold">
                    {dict.contact.legal_entity_label}
                  </span>
                </div>
                <div className="space-y-1.5">
                  <p className="font-serif font-bold text-lg text-foreground">
                    NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono bg-primary/15 text-primary border border-primary/20">
                      <strong>CIN:</strong> U62011MP2026OPC087708
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-amber-500/15 text-amber-400 border border-amber-500/20">
                      <strong>{dict.contact.incorp_date_label || "Incorporated"}:</strong> {dict.contact.incorp_date_val || "16 Oct 2026"}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
                      <CheckCircle2 className="w-3 h-3" /> MCA Govt. of India
                    </span>
                  </div>
                </div>
              </div>

              {/* DPIIT Startup India Recognition Card */}
              <div className="glass p-5 rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 via-background/60 to-primary/10 space-y-3">
                <div className="flex items-center gap-2 text-emerald-400">
                  <Award className="w-5 h-5" />
                  <span className="text-xs uppercase tracking-wider font-semibold">
                    {dict.contact.dpiit_label}
                  </span>
                </div>
                <div className="space-y-1.5">
                  <p className="font-serif font-bold text-lg text-foreground">
                    {dict.contact.dpiit_val}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                      <strong>{dict.contact.valid_upto_label}:</strong> {dict.contact.valid_upto_val}
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs bg-primary/15 text-primary border border-primary/20">
                      IT Services • Product Development
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
                      <CheckCircle2 className="w-3 h-3" /> DPIIT Govt. of India
                    </span>
                  </div>
                </div>
              </div>

              {/* Primary Mobile (India) */}
              <div className="glass p-4 rounded-2xl border border-primary/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-primary shrink-0">
                    <Phone className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wider text-primary font-semibold">
                      {dict.contact.phone_label || "Official Mobile / WhatsApp (India)"}
                    </p>
                    <a href="tel:+919669509950" className="text-xl font-bold hover:text-primary transition-colors">
                      +91 96695 09950
                    </a>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <a href="tel:+919669509950">
                    <Button size="sm" className="bg-primary text-accent-contrast font-semibold">
                      Call Now
                    </Button>
                  </a>
                  <a href="https://wa.me/919669509950" target="_blank" rel="noopener noreferrer">
                    <Button size="sm" variant="outline" className="border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10">
                      WhatsApp
                    </Button>
                  </a>
                </div>
              </div>

              {/* Email */}
              <div className="flex items-center gap-4 p-2">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
                  <Mail className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{dict.contact.email_label}</p>
                  <a href="mailto:info@navasanganakah.com" className="font-medium hover:text-primary transition-colors text-base">
                    info@navasanganakah.com
                  </a>
                </div>
              </div>

              {/* Address */}
              <div className="flex items-start gap-4 p-2">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0 mt-1">
                  <MapPin className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{dict.contact.address_label}</p>
                  <p className="font-medium">{dict.contact.address_val || "C/O Dheerendra Tripathi, Ward No. 02, Gindorhaat, Biaora, Rajgarh - 465677, Madhya Pradesh, India"}</p>
                  <a 
                    href="https://www.google.com/maps/search/?api=1&query=Ward+No.+02%2C+Gindorhaat%2C+Biaora%2C+Rajgarh+465677%2C+Madhya+Pradesh" 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="text-sm text-primary hover:underline inline-flex items-center gap-1 mt-1"
                  >
                    <span>{lang === 'hi' ? 'मैप पर दिशा-निर्देश देखें' : 'Get Directions on Map'}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              {/* Working Hours */}
              <div className="flex items-center gap-4 p-2">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
                  <Clock className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{dict.contact.hours_label}</p>
                  <p className="font-medium">All days: 9:00 AM to 4:00 PM (IST)</p>
                </div>
              </div>

              {/* Founder Representative */}
              <div className="mt-8 p-6 bg-gradient-to-r from-amber-500/10 to-primary/5 rounded-2xl border border-primary/20">
                <p className="text-xs uppercase tracking-wider text-muted-foreground mb-1">{dict.contact.rep_label}</p>
                <p className="font-serif text-xl font-bold text-primary">Acharya Pandit Dheerendra Tripathi</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Founder & Director, NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED
                </p>
              </div>
            </div>
          </div>

          {/* Contact Form */}
          <Card className="glass border-line shadow-2xl">
            <CardHeader>
              <CardTitle className="text-2xl font-serif">{dict.contact.form_title}</CardTitle>
              <CardDescription>{dict.contact.form_desc}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">{dict.contact.name_label}</label>
                  <Input 
                    placeholder={dict.contact.name_placeholder}
                    className="bg-background/50 h-11" 
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    autoComplete="name"
                    maxLength={120}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">{dict.contact.email_form_label}</label>
                  <Input 
                    type="email"
                    placeholder={dict.contact.email_placeholder}
                    className="bg-background/50 h-11" 
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    autoComplete="email"
                    maxLength={254}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label htmlFor="contact-organization" className="text-sm font-medium">
                  {lang === 'hi' ? 'संस्था / कंपनी (वैकल्पिक)' : 'Organization (optional)'}
                </label>
                <Input
                  id="contact-organization"
                  placeholder={lang === 'hi' ? 'कंपनी या संस्था का नाम' : 'Company or institution name'}
                  className="bg-background/50 h-11"
                  value={contactOrganization}
                  onChange={(e) => setContactOrganization(e.target.value)}
                  autoComplete="organization"
                  maxLength={150}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">{dict.contact.msg_label}</label>
                <Textarea 
                  placeholder={dict.contact.msg_placeholder}
                  className="bg-background/50 min-h-[140px]" 
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  maxLength={5000}
                />
              </div>
              <Button 
                onClick={handleContactSubmit}
                disabled={contactStatus === 'loading' || !contactName.trim() || !contactEmail.trim() || !contactMessage.trim()}
                className="w-full h-12 text-base font-semibold bg-gradient-to-r from-amber-500 to-primary text-accent-contrast"
              >
                {contactStatus === 'loading' ? dict.contact.btn_sending : contactStatus === 'success' ? dict.contact.btn_success : dict.contact.btn_send}
              </Button>
              {contactStatus === 'error' && (
                <p className="text-sm text-red-500 mt-2 text-center" role="alert">
                  {contactError || dict.contact.err_msg}
                </p>
              )}
              <p className="text-center text-[11px] text-muted-foreground/80">
                {lang === 'hi' ? 'भेजकर आप हमारी ' : 'By submitting, you agree to our '}
                <a href={`/${lang}/legal/privacy`} className="text-primary underline underline-offset-4 hover:no-underline">
                  {lang === 'hi' ? 'गोपनीयता नीति' : 'Privacy Policy'}
                </a>
                {lang === 'hi' ? ' से सहमत होते हैं।' : '.'}
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      </main>

      {/* Footer */}
      <footer className="py-16 px-6 border-t border-line bg-background/60 relative">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-8 pb-8 border-b border-line">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center font-serif font-bold text-accent-contrast shadow-[0_0_20px] shadow-primary/30">
                NS
              </div>
              <div>
                <span className="font-serif font-bold text-lg block">NAVASANGANAKAH</span>
                <span className="text-xs text-muted-foreground">MULTIVENTURES (OPC) PRIVATE LIMITED</span>
              </div>
            </div>
            
            <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs">
              <span className="px-3 py-1 rounded-full bg-foreground/5 border border-line font-mono text-muted-foreground">
                CIN: <span className="text-primary font-semibold">U62011MP2026OPC087708</span>
              </span>
              <span className="px-3 py-1 rounded-full bg-foreground/5 border border-line text-muted-foreground">
                {dict.footer.incorp_date || "Inc. Date: 16 October 2026"}
              </span>
              <span className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-medium">
                MCA Govt. of India Registered
              </span>
              <span className="px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 font-medium">
                {dict.footer.startup_note || "DPIIT Recognized Startup | Cert. No. DIPP291795"}
              </span>
            </div>

            <div className="flex items-center gap-6 text-muted-foreground">
              <a href="https://twitter.com/navasanganakah" target="_blank" rel="noopener noreferrer" aria-label="Twitter" className="hover:text-primary transition-colors"><Twitter className="w-5 h-5" /></a>
              <a href="https://instagram.com/navasanganakah" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="hover:text-primary transition-colors"><Instagram className="w-5 h-5" /></a>
              <a href="https://facebook.com/navasanganakah" target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="hover:text-primary transition-colors"><Facebook className="w-5 h-5" /></a>
            </div>

            <div className="text-sm font-semibold text-primary">
              <a href="tel:+919669509950" className="hover:underline flex items-center gap-1.5">
                <Phone className="w-4 h-4" />
                <span>+91 96695 09950 (Official Helpline)</span>
              </a>
            </div>
          </div>

          <nav
            aria-label={dict.footer.legal_heading || 'Legal'}
            className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pb-8 border-b border-line text-xs text-muted-foreground"
          >
            {[
              ['terms', dict.footer.legal_terms || 'Terms of Use'],
              ['privacy', dict.footer.legal_privacy || 'Privacy Policy'],
              ['refund', dict.footer.legal_refund || 'Refund & Cancellation'],
              ['shipping', dict.footer.legal_shipping || 'Digital Delivery'],
              ['contact', dict.footer.legal_contact || 'Contact Us'],
              ['app-privacy', dict.footer.legal_app_privacy || 'App Privacy Policy'],
            ].map(([slug, label]) => (
              <a
                key={slug}
                href={`/${lang}/legal/${slug}`}
                className="hover:text-primary transition-colors"
              >
                {label}
              </a>
            ))}
          </nav>

          <div className="border-b border-line pb-8">
            <p className="mx-auto max-w-4xl text-center text-[11px] leading-relaxed text-muted-foreground">
              {GLOBAL_FOOTER_DISCLAIMER}
            </p>
            <p className="mt-3 text-center text-xs">
              <a href="mailto:info@navasanganakah.com" className="text-primary hover:underline">
                info@navasanganakah.com
              </a>
            </p>
          </div>

          <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-muted-foreground text-center md:text-left">
            <div>
              <p>
                © {new Date().getFullYear()} NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED. All rights reserved.
              </p>
              <p className="mt-1 text-muted-foreground/80">
                {dict.footer.registered_office || "Registered Office: C/O Dheerendra Tripathi, Ward No. 02, Gindorhaat, Biaora, Rajgarh - 465677, Madhya Pradesh, India"}
              </p>
            </div>
            <p className="text-muted-foreground/80">
              {dict.footer.legal_note || "Incorporated under Companies Act, 2013 | Ministry of Corporate Affairs, Govt. of India."}
            </p>
          </div>
        </div>
      </footer>
      <ScrollToTop />
    </div>
  );
}

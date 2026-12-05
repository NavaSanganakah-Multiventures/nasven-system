import React from 'react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Star, Moon, Sun, Calculator, Book, Mail, Menu, X, Phone, Compass, Zap, Shield, Globe, Sparkles, MessageSquare, Send, Code, ExternalLink, Facebook, Instagram, Linkedin, Twitter, Calendar, Clock, User, Lock, Settings, Trash2, CheckCircle, ArrowRight } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";



export const TheCoderSection = () => {
  return (
    <section id="coder" className="py-32 bg-black text-white relative overflow-hidden border-t border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-20">
          <h2 className="text-sm uppercase tracking-[0.4em] text-gray-500 mb-4 font-semibold">The Coder</h2>
          <h3 className="text-4xl md:text-5xl font-serif leading-tight">
            Cloud Architecture & <span className="italic text-gray-400">Edge Engineering</span>
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          <div className="p-8 glass-dark rounded-[2rem] border border-white/10 hover:bg-white/5 transition-colors">
            <div className="w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center mb-6 text-white">
              <Zap size={24} />
            </div>
            <h4 className="text-xl font-bold mb-4">Serverless Edge Computing</h4>
            <p className="text-gray-400 font-light leading-relaxed">
              Absolute reliance on the Cloudflare ecosystem. Mastering Workers, D1 relational databases, R2 storage, KV, and Durable Objects for zero-latency global deployment.
            </p>
          </div>

          <div className="p-8 glass-dark rounded-[2rem] border border-white/10 hover:bg-white/5 transition-colors">
            <div className="w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center mb-6 text-white">
              <Code size={24} />
            </div>
            <h4 className="text-xl font-bold mb-4">100% Self-Reliant Architecture</h4>
            <p className="text-gray-400 font-light leading-relaxed">
              A strict philosophy: zero dependence on restrictive third-party SaaS tools. Engineering custom, scalable solutions utilizing the Next.js Framework and robust backend patterns.
            </p>
          </div>

          <div className="p-8 glass-dark rounded-[2rem] border border-white/10 hover:bg-white/5 transition-colors">
            <div className="w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center mb-6 text-white">
              <Globe size={24} />
            </div>
            <h4 className="text-xl font-bold mb-4">Nava Studio & Nava Sanskritam</h4>
            <p className="text-gray-400 font-light leading-relaxed">
              Creator of the 'Nava Studio' Electron application pipeline and 'Nava Sanskritam' (.ns), a revolutionary Sanskrit Programming Language utilizing profound Panini linguistic logic.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export const TheHackerSection = () => {
  return (
    <section id="hacker" className="py-32 bg-zinc-950 text-white relative overflow-hidden border-t border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-20 text-right">
          <h2 className="text-sm uppercase tracking-[0.4em] text-gray-500 mb-4 font-semibold">The Hacker</h2>
          <h3 className="text-4xl md:text-5xl font-serif leading-tight">
            Security Research & <span className="italic text-gray-400">Cyber Defense</span>
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          <div className="space-y-8">
            <div className="p-8 glass-dark rounded-[2rem] border border-white/10 hover:bg-white/5 transition-colors">
              <h4 className="text-xl font-bold mb-4 flex items-center gap-3">
                <Shield className="text-gold" size={24} /> Penetration Testing & Bug Hunting
              </h4>
              <p className="text-gray-400 font-light leading-relaxed">
                Active security researcher on HackerOne (handle: acharyapdt). Identifying critical business logic vulnerabilities, executing advanced system auditing, and reverse engineering complex architectures.
              </p>
            </div>
            <div className="p-8 glass-dark rounded-[2rem] border border-white/10 hover:bg-white/5 transition-colors">
              <h4 className="text-xl font-bold mb-4 flex items-center gap-3">
                <Lock className="text-gold" size={24} /> FinTech & System Protection
              </h4>
              <p className="text-gray-400 font-light leading-relaxed">
                Deep commitment to protecting modern FinTech portals and automated systems from complex threat vectors. Ensuring zero-trust paradigms across all network layers.
              </p>
            </div>
          </div>

          <div className="relative h-full min-h-[400px] rounded-[3rem] glass-dark border border-white/10 overflow-hidden group p-8 flex flex-col justify-center">
            <div className="absolute inset-0 bg-[linear-gradient(45deg,transparent_25%,rgba(255,255,255,0.05)_50%,transparent_75%)] bg-[length:20px_20px] pointer-events-none"></div>
            <h4 className="text-3xl font-mono text-green-500 mb-6 flex items-center gap-3">
              <span className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></span>
              System.Auditing_Active
            </h4>
            <div className="font-mono text-sm text-gray-500 space-y-2">
              <p>{`> Initializing vulnerability scanner...`}</p>
              <p>{`> Analyzing Database Architecture (D1, R2, KV)...`}</p>
              <p>{`> Logic Vulnerability Assessment: IN PROGRESS`}</p>
              <p>{`> Intercepting edge traffic patterns...`}</p>
              <p className="text-green-500">{`> Zero-trust architecture verified.`}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const SynthesisSection = () => {
  return (
    <section className="py-32 bg-black text-white relative overflow-hidden border-t border-white/5">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.02),transparent)] blur-3xl pointer-events-none"></div>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
        <h2 className="text-sm uppercase tracking-[0.4em] text-gray-500 mb-8 font-semibold">The Synthesis</h2>
        <h3 className="text-4xl md:text-5xl lg:text-6xl font-serif mb-12 leading-tight">
          Vedic Math meets <br />
          <span className="italic text-gray-400 font-light">Modern Infrastructure</span>
        </h3>
        <p className="text-xl text-gray-400 font-light leading-relaxed max-w-4xl mx-auto">
          A deep understanding of astronomical mathematics, Sanskrit syntax, and cosmic logic directly fuels my capability to write hyper-optimized code and predict system vulnerabilities.
          <br /><br />
          As a Polymath, the precision required to track planetary movements is the same precision applied to engineering scalable Next.js applications and conducting rigorous Logic Vulnerability Assessments.
        </p>
      </div>
    </section>
  );
};

export const Navbar = () => {
  const [isOpen, setIsOpen] = React.useState(false);

  return (
    <nav className="fixed w-full z-50 bg-black/20 backdrop-blur-xl border-b border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          <div className="flex items-center">
            <Link to="/" className="text-white font-serif text-2xl tracking-[0.2em] font-medium">ACHARYA <span className="text-gray-500 font-light">PDT</span></Link>
          </div>
          <div className="hidden md:block">
            <div className="ml-10 flex items-center space-x-10">
              <Link to="/" className="text-xs uppercase tracking-[0.3em] text-gray-400 hover:text-white transition-all duration-300">होम</Link>
              <Link to="/about" className="text-xs uppercase tracking-[0.3em] text-gray-400 hover:text-white transition-all duration-300">परिचय</Link>
              <a href="/#coder" className="text-xs uppercase tracking-[0.3em] text-gray-400 hover:text-white transition-all duration-300">The Coder</a>
              <a href="/#hacker" className="text-xs uppercase tracking-[0.3em] text-gray-400 hover:text-white transition-all duration-300">The Hacker</a>
              <Link to="/services" className="text-xs uppercase tracking-[0.3em] text-gray-400 hover:text-white transition-all duration-300">सेवाएँ</Link>
              <Link to="/booking" className="text-xs uppercase tracking-[0.3em] text-gray-400 hover:text-white transition-all duration-300">अपॉइंटमेंट</Link>
              <Link to="/nava-sanskritam" className="text-xs uppercase tracking-[0.3em] text-gold hover:text-white transition-all duration-300">नव संस्कृतम्</Link>
              <Link to="/contact" className="px-6 py-2 border border-white/10 rounded-full text-xs uppercase tracking-[0.3em] text-gray-400 hover:text-white hover:border-white/30 transition-all duration-300">संपर्क</Link>
            </div>
          </div>
          <div className="md:hidden">
            <button onClick={() => setIsOpen(!isOpen)} className="text-gray-400 hover:text-white focus:outline-none">
              {isOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>
      </div>
      {isOpen && (
        <div className="md:hidden bg-black/90 backdrop-blur-lg">
          <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
            <Link to="/" onClick={() => setIsOpen(false)} className="text-gray-300 hover:text-white block px-3 py-2 text-base font-medium">होम</Link>
            <Link to="/about" onClick={() => setIsOpen(false)} className="text-gray-300 hover:text-white block px-3 py-2 text-base font-medium">परिचय</Link>
            <Link to="/services" onClick={() => setIsOpen(false)} className="text-gray-300 hover:text-white block px-3 py-2 text-base font-medium">सेवाएँ</Link>
            <Link to="/booking" onClick={() => setIsOpen(false)} className="text-gray-300 hover:text-white block px-3 py-2 text-base font-medium">अपॉइंटमेंट</Link>
            <Link to="/nava-sanskritam" onClick={() => setIsOpen(false)} className="text-gold hover:text-white block px-3 py-2 text-base font-medium">नव संस्कृतम्</Link>
            <Link to="/contact" onClick={() => setIsOpen(false)} className="text-gray-300 hover:text-white block px-3 py-2 text-base font-medium">संपर्क</Link>
          </div>
        </div>
      )}
    </nav>
  );
};

export const Hero = () => {
  return (
    <section id="home" className="relative min-h-screen flex items-center justify-center overflow-hidden bg-black">
      {/* Immersive Background */}
      <div className="absolute inset-0 z-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(20,20,40,0.8),transparent)] opacity-70"></div>
        <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1534796636912-3b95b3ab5986?auto=format&fit=crop&q=80&w=2000')] bg-cover bg-center opacity-30 mix-blend-screen scale-110"></div>
        
        {/* Layered Atmospheric Glows */}
        <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-blue-900/10 blur-[120px] rounded-full animate-pulse"></div>
        <div className="absolute bottom-1/4 right-1/4 w-[600px] h-[600px] bg-purple-900/10 blur-[150px] rounded-full animate-pulse [animation-delay:2s]"></div>

        {/* Animated Starfield Effect */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {[...Array(40)].map((_, i) => (
            <motion.div
              key={i}
              className="absolute w-[1px] h-[1px] bg-white rounded-full"
              initial={{ 
                x: Math.random() * 100 + "%", 
                y: Math.random() * 100 + "%",
                opacity: Math.random() * 0.5
              }}
              animate={{ 
                opacity: [0.1, 0.8, 0.1],
                scale: [1, 1.5, 1]
              }}
              transition={{ 
                duration: 2 + Math.random() * 5, 
                repeat: Infinity,
                delay: Math.random() * 5
              }}
            />
          ))}
        </div>
      </div>

      <div className="relative z-10 text-center px-4 max-w-6xl mt-20">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1] }}
        >
          <span className="inline-block text-[10px] uppercase tracking-[0.5em] text-gray-500 mb-6 font-semibold">
            Polymath | Serverless Edge Computing | Bug Hunting
          </span>
          <h1 className="text-4xl sm:text-5xl md:text-7xl lg:text-8xl font-serif text-white mb-8 tracking-[-0.02em] leading-[1.1] text-gradient">
            Acharya Pandit <br />
            <span className="italic font-light text-gray-400">Dheerendra</span> Tripathi
          </h1>
          <h2 className="text-2xl md:text-3xl text-gold font-light mb-8 max-w-4xl mx-auto leading-relaxed tracking-wide">
            Full-Stack Cloud Architect & Security Researcher
          </h2>
          <p className="text-lg md:text-xl text-gray-500 font-light mb-16 max-w-3xl mx-auto leading-relaxed tracking-wide">
            Engineering 100% self-reliant, zero-trust serverless systems at the edge. Bridging ancient Vedic wisdom with cutting-edge Database Architecture (D1, R2, KV) and logic vulnerability assessment.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-8">
            <motion.a 
              href="#coder"
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
              className="px-10 py-4 bg-white text-black rounded-full font-medium transition-all hover:shadow-[0_0_30px_rgba(255,255,255,0.2)]"
            >
              The Coder
            </motion.a>
            <motion.a 
              href="#hacker"
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
              className="px-10 py-4 border border-white/20 bg-transparent text-white rounded-full font-medium transition-all hover:bg-white/10"
            >
              The Hacker
            </motion.a>
          </div>
        </motion.div>
      </div>

      {/* Scroll Indicator */}
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2 }}
        className="absolute bottom-10 left-1/2 -translate-x-1/2"
      >
        <div className="w-px h-16 bg-gradient-to-b from-white/50 to-transparent"></div>
      </motion.div>
    </section>
  );
};

export const About = () => {
  return (
    <section id="about" className="py-32 bg-black text-white relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-24 items-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
            className="relative aspect-[4/5] md:aspect-square"
          >
            {/* Oval Mask Image */}
            <div className="absolute inset-0 rounded-[10rem] overflow-hidden border border-white/10 group">
              <img 
                src="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEAAkGBwgHBgkIBwgKCgkLDRYPDQwMDRsUFRAWIB0iIiAdHx8kKDQsJCYxJx8fLT0tMTU3Ojo6Iys/RD84QzQ5OjcBCgoKDQwNGg8PGjclHyU3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3N//AABEIAOEA4QMBIgACEQEDEQH/xAAcAAACAgMBAQAAAAAAAAAAAAAFBgMEAAECBwj/xABMEAABAgQDBAYGBgcHAwMFAAACAQMABBESBRMhBiIxQRQjMlFhcRVCUoGRoTNicrHB0QckQ1OS4fAWNDVUgqLxJnOydIPCRGNllKP/xAAaAQACAwEBAAAAAAAAAAAAAAADBAECBQAG/8QAMxEAAgIBBAECBAMHBQEAAAAAAQIAAxEEEiExQRNRBSIyYXGBoRQzQpGxweEjJFLR8BX/2gAMAwEAAhEDEQA/AFbH5KT6TMtMD1XEbeS90LYyP1oYHEvZIs20S7RW148/jzjaYS0DIlMTmWJdm4USvzjM04sCYBnrdeNKrKtnJAxmAOgfW/2xr0Zf+3IYbMP2caxAyalcTbJ0fV0Vfv0XzjTeADnWuzhDaVrlzCpTv1VaQxi6IZ0Iir6LL/Ml8o36LL/NFDpMbIk1Mkx6RH2h6tKqi8OcRTuzQyMyLExiO8QoY9QqpRff36RU+tJD6H3iimFu/wCZL+GNjhhf5koaxwCWMP8AGpb2d5umvxiNzCRlzHKnBfIittFtU48FTXWBu9ijJjFNWjucIvmCmMPLJG50d72qV+6IZyQJ0xvdtt/d0RNVrXh/Wkei+icEwkmQn3RJwhtEXdUVVpVUTl3QLx7AuhGJC6Iyzzlo3Cu5+cZ6fENz49+uO40ml0TnaAfsfeI64aX7+NJhrv7/AP2w" 
                alt="Acharya Pandit Dheerendra Tripathi" 
                className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-1000 scale-110 group-hover:scale-100"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
            </div>
            {/* Decorative Elements */}
            <div className="absolute -bottom-10 -right-10 w-64 h-64 bg-white/5 blur-[100px] rounded-full animate-pulse"></div>
            <div className="absolute -top-10 -left-10 w-64 h-64 bg-white/5 blur-[100px] rounded-full animate-pulse [animation-delay:1s]"></div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
          >
            <span className="text-[10px] uppercase tracking-[0.5em] text-gray-500 mb-8 block font-semibold">
              विरासत और दृष्टि
            </span>
            <h2 className="text-5xl md:text-6xl font-serif mb-10 leading-[1.1] text-gradient">
              परंपरा और <br />
              <span className="italic font-light text-gray-400">आधुनिकता</span> का संगम
            </h2>
            <div className="space-y-8 text-gray-400 text-lg font-light leading-relaxed">
              <p>
                आचार्य पंडित धीरेन्द्र त्रिपाठी एक प्रतिष्ठित खगोलीय गणितज्ञ, ज्योतिषी और नवाचारक हैं। वे "नव संस्कृतम्" (.ns) प्रोग्रामिंग भाषा के जनक हैं, जो पाणिनी अष्टाध्यायी के नियमों पर आधारित विश्व की पहली संस्कृत प्रोग्रामिंग भाषा है।
              </p>
              <p>
                उनका लक्ष्य संस्कृत की वैज्ञानिकता को आधुनिक संगणक विज्ञान (Computer Science) के साथ जोड़कर भारत को तकनीकी क्षेत्र में पुनः विश्व गुरु बनाना है।
              </p>
              <p>
                5+ वर्षों के अनुभव के साथ, उन्होंने ज्योतिष को केवल भविष्यवाणियों तक सीमित न रखकर, इसे खगोलीय पिंडों के गणितीय विश्लेषण के रूप में स्थापित किया है।
              </p>
            </div>
            
            <div className="mt-16 grid grid-cols-2 gap-12 border-t border-white/5 pt-12">
              <div className="group">
                <div className="text-4xl font-serif mb-2 text-white group-hover:text-gold transition-colors">5+</div>
                <div className="text-[10px] uppercase tracking-[0.2em] text-gray-500 font-semibold">अनुसंधान के वर्ष</div>
              </div>
              <div className="group">
                <div className="text-4xl font-serif mb-2 text-white group-hover:text-gold transition-colors">1000+</div>
                <div className="text-[10px] uppercase tracking-[0.2em] text-gray-500 font-semibold">मार्गदर्शित जीवन</div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export const Testimonials = () => {
  const testimonials = [
    {
      text: "आचार्य जी का ज्योतिष के प्रति गणितीय दृष्टिकोण अद्वितीय है। उनकी भविष्यवाणियां सटीक और तर्क पर आधारित होती हैं।",
      author: "डॉ. राजेश कुमार",
      role: "वैज्ञानिक"
    },
    {
      text: "यज्ञ आश्रम में मुझे जो मार्गदर्शन मिला, उसने मुझे अपने करियर के एक बहुत ही कठिन दौर को स्पष्टता और शांति के साथ पार करने में मदद की।",
      author: "स्नेहा शर्मा",
      role: "उद्यमी"
    },
    {
      text: "पारंपरिक ज्ञान और आधुनिक समझ का एक आदर्श मिश्रण। खगोलीय गणित के क्षेत्र में वास्तव में एक दूरदर्शी।",
      author: "अमित पटेल",
      role: "वित्तीय विश्लेषक"
    }
  ];

  return (
    <section className="py-32 bg-zinc-950 text-white relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-20">
          <span className="text-xs uppercase tracking-[0.3em] text-gray-500 mb-4 block">Testimonials</span>
          <h2 className="text-5xl font-serif italic text-gray-400">Voices of the Guided</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {testimonials.map((t, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="p-10 rounded-3xl bg-zinc-900/30 border border-white/5 backdrop-blur-sm flex flex-col justify-between"
            >
              <p className="text-gray-400 text-lg italic leading-relaxed mb-8">"{t.text}"</p>
              <div>
                <p className="text-white font-medium">{t.author}</p>
                <p className="text-gray-500 text-xs uppercase tracking-widest mt-1">{t.role}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export const Services = () => {
  const services = [
    {
      title: "खगोलीय गणित",
      desc: "ग्रहों की स्थिति का सटीक गणितीय विश्लेषण और उनके प्रभाव का अध्ययन।",
      icon: <Calculator className="w-8 h-8" />,
      size: "lg"
    },
    {
      title: "वैदिक ज्योतिष",
      desc: "प्राचीन ऋषियों द्वारा प्रतिपादित सिद्धांतों के आधार पर जीवन का मार्गदर्शन।",
      icon: <Star className="w-8 h-8" />,
      size: "sm"
    },
    {
      title: "कुंडली विश्लेषण",
      desc: "आपके जन्म के समय ब्रह्मांडीय ऊर्जा के मानचित्र का विस्तृत अध्ययन।",
      icon: <Moon className="w-8 h-8" />,
      size: "sm"
    },
    {
      title: "वास्तु शास्त्र",
      desc: "आपके रहने और कार्य करने के स्थान में ऊर्जा का संतुलन बनाना।",
      icon: <Compass className="w-8 h-8" />,
      size: "md"
    },
    {
      title: "मुहूर्त चयन",
      desc: "महत्वपूर्ण कार्यों के लिए सबसे शुभ समय का वैज्ञानिक निर्धारण।",
      icon: <Sun className="w-8 h-8" />,
      size: "md"
    }
  ];

  return (
    <section id="services" className="py-32 bg-black text-white relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-24">
          <span className="text-[10px] uppercase tracking-[0.5em] text-gray-500 mb-6 block font-semibold">हमारी विशेषताएँ</span>
          <h2 className="text-5xl md:text-6xl font-serif text-gradient">ब्रह्मांडीय <span className="italic font-light text-gray-400">सेवाएँ</span></h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {services.map((service, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.1, ease: [0.16, 1, 0.3, 1] }}
              className={`group relative p-10 rounded-[3rem] glass-dark hover:bg-white/5 transition-all duration-700 ${
                service.size === 'lg' ? 'md:col-span-2 md:row-span-2' : ''
              } ${service.size === 'md' ? 'md:col-span-2' : ''}`}
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-white/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
              <div className="mb-10 p-5 w-fit rounded-2xl bg-white/5 text-white group-hover:scale-110 group-hover:bg-white group-hover:text-black transition-all duration-500">
                {service.icon}
              </div>
              <h3 className={`font-serif mb-4 group-hover:text-gold transition-colors ${service.size === 'lg' ? 'text-4xl' : 'text-2xl'}`}>{service.title}</h3>
              <p className="text-gray-500 leading-relaxed font-light text-lg">
                {service.desc}
              </p>
              <div className="mt-10 flex items-center gap-3 text-[10px] uppercase tracking-[0.3em] text-gray-600 group-hover:text-white transition-all duration-500">
                विस्तार से जानें <span className="group-hover:translate-x-2 transition-transform duration-500">→</span>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export const AstrologyInsight = () => {
  const [birthDate, setBirthDate] = React.useState('');
  const [insight, setInsight] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  const getInsight = async () => {
    if (!birthDate) return;
    setLoading(true);
    setInsight('');
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `As Acharya Pandit Dheerendra Tripathi, an Astronomical Mathematician and Astrologer, provide a brief, mathematically grounded astrological insight for someone born on ${birthDate}. Focus on cosmic alignments and planetary influence. Keep it professional, spiritual, and insightful. Max 150 words. Answer in Hindi.`,
      });
      
      setInsight(response.text || 'सितारे अभी मौन हैं। कृपया बाद में पुनः प्रयास करें।');
    } catch (error) {
      console.error('Gemini Error:', error);
      setInsight('ब्रह्मांडीय संपर्क बाधित हो गया। कृपया सुनिश्चित करें कि आपके जन्म विवरण सही हैं।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="py-32 bg-zinc-950 text-white relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.02),transparent)] blur-3xl"></div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="max-w-4xl mx-auto text-center">
          <span className="text-[10px] uppercase tracking-[0.5em] text-gray-500 mb-8 block font-semibold">त्वरित मार्गदर्शन</span>
          <h2 className="text-5xl md:text-6xl font-serif mb-10 leading-tight text-gradient">त्वरित <span className="italic font-light text-gray-400">ब्रह्मांडीय अंतर्दृष्टि</span></h2>
          <p className="text-gray-400 text-lg mb-16 font-light leading-relaxed max-w-2xl mx-auto">
            आचार्य जी से संक्षिप्त गणितीय ज्योतिष अंतर्दृष्टि प्राप्त करने के लिए अपनी जन्म तिथि दर्ज करें।
          </p>
          
          <div className="flex flex-col sm:flex-row gap-6 justify-center mb-16">
            <input 
              type="date" 
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="bg-zinc-900/50 border border-white/10 rounded-2xl px-8 py-5 focus:outline-none focus:border-white/30 transition-all text-white backdrop-blur-xl"
            />
            <button 
              onClick={getInsight}
              disabled={loading || !birthDate}
              className="bg-white text-black px-12 py-5 rounded-2xl font-semibold hover:shadow-[0_0_30px_rgba(255,255,255,0.2)] transition-all flex items-center justify-center gap-3 disabled:opacity-50"
            >
              {loading ? 'गणना हो रही है...' : <><Sparkles size={20} /> अंतर्दृष्टि प्राप्त करें</>}
            </button>
          </div>

          {insight && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-12 rounded-[3rem] glass-dark border border-white/10 relative overflow-hidden group text-left"
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-gold to-transparent opacity-50"></div>
              <div className="flex items-center gap-4 mb-8">
                <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center">
                  <Star className="w-6 h-6 text-gold" />
                </div>
                <span className="text-[10px] uppercase tracking-[0.3em] text-gray-500 font-semibold">आचार्य की अंतर्दृष्टि</span>
              </div>
              <p className="text-gray-300 text-xl leading-relaxed font-light italic">
                "{insight}"
              </p>
            </motion.div>
          )}
        </div>
      </div>
    </section>
  );
};

export const Contact = () => {
  const [formData, setFormData] = React.useState({ name: '', email: '', message: '' });
  const [errors, setErrors] = React.useState({ name: '', email: '', message: '' });
  const [status, setStatus] = React.useState('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const validateField = (name: string, value: string) => {
    let error = '';
    if (name === 'name') {
      if (!value.trim()) error = 'नाम आवश्यक है';
      else if (value.trim().length < 2) error = 'नाम कम से कम 2 अक्षरों का होना चाहिए';
    } else if (name === 'email') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!value.trim()) error = 'ईमेल आवश्यक है';
      else if (!emailRegex.test(value)) error = 'कृपया एक मान्य ईमेल पता दर्ज करें';
    } else if (name === 'message') {
      if (!value.trim()) error = 'संदेश आवश्यक है';
      else if (value.trim().length < 10) error = 'संदेश कम से कम 10 अक्षरों का होना चाहिए';
    }
    return error;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    const error = validateField(name, value);
    setErrors(prev => ({ ...prev, [name]: error }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const newErrors = {
      name: validateField('name', formData.name),
      email: validateField('email', formData.email),
      message: validateField('message', formData.message),
    };
    setErrors(newErrors);

    if (Object.values(newErrors).some(err => err !== '')) {
      setStatus('कृपया सबमिट करने से पहले त्रुटियों को ठीक करें।');
      return;
    }

    setIsSubmitting(true);
    setStatus('भेजा जा रहा है...');
    try {
      // Mock API call
      await new Promise(resolve => setTimeout(resolve, 1500));
      setStatus('संदेश सफलतापूर्वक भेजा गया!');
      setFormData({ name: '', email: '', message: '' });
      setErrors({ name: '', email: '', message: '' });
    } catch (error) {
      setStatus('संदेश भेजने में विफल।');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="contact" className="py-32 bg-black text-white relative overflow-hidden">
      <div className="absolute bottom-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent"></div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-24">
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
          >
            <span className="text-[10px] uppercase tracking-[0.5em] text-gray-500 mb-8 block font-semibold">संपर्क करें</span>
            <h2 className="text-5xl md:text-6xl font-serif mb-10 leading-tight text-gradient">ब्रह्मांडीय <br /><span className="italic font-light text-gray-400">संवाद शुरू करें</span></h2>
            <p className="text-gray-400 text-lg font-light leading-relaxed mb-16 max-w-md">
              आचार्य जी से व्यक्तिगत परामर्श या किसी भी खगोलीय जिज्ञासा के लिए नीचे दिए गए फॉर्म के माध्यम से संपर्क करें।
            </p>
            <div className="space-y-10">
              <div className="flex items-center gap-8 group">
                <div className="w-16 h-16 rounded-full glass-dark flex items-center justify-center group-hover:bg-white group-hover:text-black transition-all duration-500">
                  <Phone size={24} />
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-gray-500 font-semibold mb-1">फ़ोन</p>
                  <a href="tel:+919669509952" className="text-xl font-serif hover:text-gold transition-colors">+91 96695 09952</a>
                </div>
              </div>
              <div className="flex items-center gap-8 group">
                <div className="w-16 h-16 rounded-full glass-dark flex items-center justify-center group-hover:bg-white group-hover:text-black transition-all duration-500">
                  <Mail size={24} />
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-gray-500 font-semibold mb-1">ईमेल</p>
                  <a href="mailto:info@acharypdt.com" className="text-xl font-serif hover:text-gold transition-colors">info@acharypdt.com</a>
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: 50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-2 p-12 rounded-[3rem] glass-dark border border-white/10"
          >
            <form onSubmit={handleSubmit} className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-[0.2em] text-gray-500 font-semibold ml-4">आपका नाम</label>
                  <input 
                    type="text" 
                    name="name"
                    placeholder="नाम दर्ज करें"
                    value={formData.name}
                    onChange={handleChange}
                    className={`w-full bg-zinc-900/50 border ${errors.name ? 'border-red-500/50' : 'border-white/10'} rounded-2xl px-8 py-5 focus:outline-none focus:border-white/30 transition-all text-white`}
                  />
                  {errors.name && <p className="text-red-500 text-[10px] uppercase tracking-widest ml-4">{errors.name}</p>}
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-[0.2em] text-gray-500 font-semibold ml-4">ईमेल पता</label>
                  <input 
                    type="email" 
                    name="email"
                    placeholder="email@example.com"
                    value={formData.email}
                    onChange={handleChange}
                    className={`w-full bg-zinc-900/50 border ${errors.email ? 'border-red-500/50' : 'border-white/10'} rounded-2xl px-8 py-5 focus:outline-none focus:border-white/30 transition-all text-white`}
                  />
                  {errors.email && <p className="text-red-500 text-[10px] uppercase tracking-widest ml-4">{errors.email}</p>}
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] uppercase tracking-[0.2em] text-gray-500 font-semibold ml-4">आपका संदेश</label>
                <textarea 
                  name="message"
                  rows={4} 
                  placeholder="अपना संदेश यहाँ लिखें..."
                  value={formData.message}
                  onChange={handleChange}
                  className={`w-full bg-zinc-900/50 border ${errors.message ? 'border-red-500/50' : 'border-white/10'} rounded-2xl px-8 py-5 focus:outline-none focus:border-white/30 transition-all text-white resize-none`}
                ></textarea>
                {errors.message && <p className="text-red-500 text-[10px] uppercase tracking-widest ml-4">{errors.message}</p>}
              </div>
              <button 
                type="submit" 
                disabled={isSubmitting}
                className="w-full bg-white text-black py-6 rounded-2xl font-semibold hover:shadow-[0_0_30px_rgba(255,255,255,0.2)] transition-all uppercase tracking-[0.2em] text-xs disabled:opacity-50"
              >
                {isSubmitting ? 'भेजा जा रहा है...' : 'संदेश भेजें'}
              </button>
              {status && (
                <p className={`text-center text-[10px] uppercase tracking-widest mt-4 font-semibold ${status.includes('सफलतापूर्वक') ? 'text-emerald-500' : 'text-gray-500'}`}>
                  {status}
                </p>
              )}
            </form>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export const NavaSanskritamPreview = () => {
  return (
    <section className="py-32 bg-zinc-950 text-white relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent"></div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-24 items-center">
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
          >
            <span className="text-[10px] uppercase tracking-[0.5em] text-gray-500 mb-8 block font-semibold flex items-center gap-2">
              भारतीय तकनीक की नई क्रांति! <span className="text-red-500 text-lg">🚩</span>
            </span>
            <h2 className="text-5xl md:text-6xl font-serif mb-10 leading-tight text-gradient">नव संस्कृतम्</h2>
            <p className="text-gray-400 text-lg font-light leading-relaxed mb-12">
              अब कोडिंग होगी हमारी मातृभाषा में! आधुनिक कंप्यूटर विज्ञान और महर्षि पाणिनि के प्राचीन व्याकरण का एक बेजोड़ संगम।
            </p>
            <div className="space-y-4 mb-12">
              <div className="flex items-center gap-4 text-gray-300">
                <div className="w-2 h-2 rounded-full bg-gold"></div>
                <p className="font-serif italic">विश्व की पहली संस्कृत प्रोग्रामिंग भाषा</p>
              </div>
              <div className="flex items-center gap-4 text-gray-300">
                <div className="w-2 h-2 rounded-full bg-gold"></div>
                <p className="font-serif italic">शक्तिशाली 'नवा इंजन' द्वारा संचालित</p>
              </div>
            </div>
            <Link 
              to="/nava-sanskritam" 
              className="inline-flex items-center gap-4 px-10 py-5 bg-white text-black rounded-2xl font-serif text-lg hover:bg-gold transition-all group"
            >
              विस्तृत जानकारी
              <ArrowRight size={20} className="group-hover:translate-x-2 transition-transform" />
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
            className="relative p-10 rounded-[3rem] glass-dark overflow-hidden group"
          >
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-white/20 to-transparent"></div>
            <div className="flex items-center gap-2 mb-8">
              <div className="w-3 h-3 rounded-full bg-red-500/50"></div>
              <div className="w-3 h-3 rounded-full bg-yellow-500/50"></div>
              <div className="w-3 h-3 rounded-full bg-green-500/50"></div>
              <span className="ml-4 text-[10px] uppercase tracking-widest text-gray-600 font-mono">hello_world.ns</span>
            </div>
            <pre className="font-mono text-sm text-gray-300 leading-relaxed overflow-x-auto">
              <code>{`नित्य क = "चलाओ"; // बटनम् नाम

दर्शनम् मुख्यपटल {
    मंजूषा (रंग: "नीलवर्णः") {
        पाठः (नाम: "🚩 नमस्ते नव्या!");
        बटनम् (नाम: क, रंग: "रक्तवर्णः");
    }
}`}</code>
            </pre>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export const NavaSanskritam = () => {
  return (
    <section className="py-32 bg-black text-white relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent"></div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-24 items-center">
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
          >
            <span className="text-[10px] uppercase tracking-[0.5em] text-gray-500 mb-8 block font-semibold flex items-center gap-2">
              भारतीय तकनीक की नई क्रांति! <span className="text-red-500 text-lg">🚩</span>
            </span>
            <h2 className="text-5xl md:text-6xl font-serif mb-10 leading-tight text-gradient">नव संस्कृतम्</h2>
            <p className="text-gray-400 text-lg font-light leading-relaxed mb-12">
              अब कोडिंग होगी हमारी मातृभाषा में! हमें गर्व है 'नव संस्कृतम्' (Nava Sanskritam) को प्रस्तुत करते हुए, जो आधुनिक कंप्यूटर विज्ञान और महर्षि पाणिनि के प्राचीन व्याकरण का एक बेजोड़ संगम है।
            </p>
            <div className="space-y-6">
              <div className="flex items-start gap-6 p-6 rounded-3xl glass-dark group hover:bg-white/5 transition-all duration-500">
                <div className="p-3 rounded-xl bg-white/5 text-white group-hover:scale-110 transition-transform">
                  <Code className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-serif text-xl mb-2">.ns एक्सटेंशन</h4>
                  <p className="text-gray-500 text-sm leading-relaxed">अब आपकी कोड फाइल्स को मिलेगी एक नई पहचान - .ns के साथ।</p>
                </div>
              </div>
              <div className="flex items-start gap-6 p-6 rounded-3xl glass-dark group hover:bg-white/5 transition-all duration-500">
                <div className="p-3 rounded-xl bg-white/5 text-white group-hover:scale-110 transition-transform">
                  <Zap className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-serif text-xl mb-2">शक्तिशाली 'नवा इंजन'</h4>
                  <p className="text-gray-500 text-sm leading-relaxed">सुपर-फास्ट परफॉरमेंस और एक साथ कई काम (Parallel Execution) करने की क्षमता।</p>
                </div>
              </div>
              <div className="flex items-start gap-6 p-6 rounded-3xl glass-dark group hover:bg-white/5 transition-all duration-500">
                <div className="p-3 rounded-xl bg-white/5 text-white group-hover:scale-110 transition-transform">
                  <Book className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-serif text-xl mb-2">संस्कृत लॉजिक</h4>
                  <p className="text-gray-500 text-sm leading-relaxed">'अस्ति', 'विधिः' और 'आह्वानम्' जैसे शब्दों के साथ प्रोग्रामिंग अब और भी गहरी और सटीक।</p>
                </div>
              </div>
            </div>
            <div className="mt-10 pt-8 border-t border-white/10">
               <p className="text-gray-400 font-serif text-lg">संस्थापक: <span className="text-white">आचार्य पंडित धीरेन्द्र त्रिपाठी</span></p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
            className="relative p-10 rounded-[3rem] glass-dark overflow-hidden group flex flex-col h-full"
          >
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-white/20 to-transparent"></div>
            <div className="flex items-center gap-2 mb-8">
              <div className="w-3 h-3 rounded-full bg-red-500/50"></div>
              <div className="w-3 h-3 rounded-full bg-yellow-500/50"></div>
              <div className="w-3 h-3 rounded-full bg-green-500/50"></div>
              <span className="ml-4 text-[10px] uppercase tracking-widest text-gray-600 font-mono">example.ns</span>
            </div>
            <pre className="font-mono text-sm text-gray-300 leading-relaxed overflow-x-auto">
              <code>{`// नव-संस्कृतम् उदाहरणम् (Nava Engine v2.5)
नित्य क = "चलाओ"; // बटनम् नाम

दर्शनम् मुख्यपटल {
    मंजूषा (रंग: "नीलवर्णः") {
        चित्त्रम् (स्रोतस: "https://via.placeholder.com/300x150");
        पाठः (नाम: "🚩 नमस्ते नव्या-क्रीडाङ्गणतः!");
        प्रविष्टिः (नाम: "नाम लिखतु...");
        बटनम् (नाम: क, रंग: "रक्तवर्णः");
    }
}

अस्ति क = १०;
वद("परिणामः:", क);`}</code>
            </pre>
            <div className="mt-12 pt-8 border-t border-white/5">
              <p className="text-[10px] text-gray-500 uppercase tracking-[0.3em] font-semibold mb-6">भाषा की विशेषताएं</p>
              <div className="flex flex-wrap gap-3">
                {['दर्शनम् (UI)', 'मंजूषा (Box)', 'चित्त्रम् (Image)', 'बटनम् (Button)'].map((tag) => (
                  <span key={tag} className="px-5 py-2.5 rounded-full bg-white/5 border border-white/10 text-[10px] text-gray-400 uppercase tracking-widest hover:text-white hover:border-white/30 transition-all cursor-default">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
            <div className="mt-12 flex flex-col gap-4">
              <a 
                href="https://sanskritam.navasanganakah.com" 
                target="_blank" 
                rel="noopener noreferrer"
                className="inline-flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors group/link"
              >
                <div>
                  <div className="text-xs text-gray-500 uppercase tracking-widest mb-1">आधिकारिक वेबसाइट</div>
                  <div className="text-white font-serif">sanskritam.navasanganakah.com</div>
                </div>
                <ExternalLink size={16} className="text-gray-500 group-hover/link:text-white transition-colors" />
              </a>
              <a 
                href="https://sanskritam.navasanganakah.com/docs" 
                target="_blank" 
                rel="noopener noreferrer"
                className="inline-flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors group/link"
              >
                <div>
                  <div className="text-xs text-gray-500 uppercase tracking-widest mb-1">डिटेल गाइड (Docs)</div>
                  <div className="text-white font-serif">sanskritam.navasanganakah.com/docs</div>
                </div>
                <ExternalLink size={16} className="text-gray-500 group-hover/link:text-white transition-colors" />
              </a>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export const Chatbot = () => {
  const [isOpen, setIsOpen] = React.useState(false);
  const [messages, setMessages] = React.useState<{ role: 'user' | 'bot', text: string }[]>([
    { role: 'bot', text: 'नमस्ते! मैं आचार्य जी का डिजिटल सहायक हूँ। मैं आपकी कैसे मदद कर सकता हूँ?' }
  ]);
  const [input, setInput] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    const userMsg = input.trim();
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setInput('');
    setLoading(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      const result = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `You are the digital assistant of Acharya Pandit Dheerendra Tripathi, an Astronomical Mathematician and Astrologer. 
        He has also created a new programming language called "Nava Sanskritam" (.ns) based on Panini's Astadhyayi rules.
        Answer the user's question in Hindi. Be professional, spiritual, and insightful.
        User question: ${userMsg}`,
      });
      const botResponse = result.text || 'क्षमा करें, ब्रह्मांडीय संपर्क में कुछ बाधा आई है।';
      setMessages(prev => [...prev, { role: 'bot', text: botResponse }]);
    } catch (error) {
      console.error('Chatbot Error:', error);
      setMessages(prev => [...prev, { role: 'bot', text: 'क्षमा करें, ब्रह्मांडीय संपर्क में कुछ बाधा आई है। कृपया पुनः प्रयास करें।' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-8 right-8 z-[60] w-16 h-16 bg-white text-black rounded-full shadow-[0_0_30px_rgba(255,255,255,0.3)] flex items-center justify-center hover:scale-110 active:scale-95 transition-all group"
      >
        {isOpen ? <X size={24} /> : <MessageSquare size={24} className="group-hover:rotate-12 transition-transform" />}
        <div className="absolute -top-1 -right-1 w-4 h-4 bg-gold rounded-full border-2 border-black animate-pulse"></div>
      </button>

      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.9, filter: 'blur(10px)' }}
          animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
          className="fixed bottom-28 right-8 z-[60] w-[380px] md:w-[420px] h-[600px] glass-dark border border-white/10 rounded-[3rem] shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex flex-col overflow-hidden"
        >
          <div className="p-8 border-b border-white/5 bg-white/5 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center relative">
                <Sparkles className="w-6 h-6 text-white" />
                <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-emerald-500 rounded-full border-2 border-zinc-900"></div>
              </div>
              <div>
                <h4 className="font-serif text-white text-lg">आचार्य सहायक</h4>
                <p className="text-[10px] text-emerald-500 uppercase tracking-widest font-semibold">ब्रह्मांडीय एआई सक्रिय</p>
              </div>
            </div>
            <button onClick={() => setIsOpen(false)} className="text-gray-500 hover:text-white transition-colors">
              <X size={20} />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-8 space-y-6 scrollbar-hide bg-gradient-to-b from-transparent to-white/[0.02]">
            {messages.map((msg, i) => (
              <motion.div 
                initial={{ opacity: 0, x: msg.role === 'user' ? 20 : -20 }}
                animate={{ opacity: 1, x: 0 }}
                key={i} 
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-[85%] p-5 rounded-[2rem] text-sm leading-relaxed ${
                  msg.role === 'user' 
                    ? 'bg-white text-black rounded-tr-none shadow-xl' 
                    : 'bg-zinc-800/50 text-gray-300 rounded-tl-none border border-white/5 backdrop-blur-md'
                }`}>
                  {msg.text}
                </div>
              </motion.div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-zinc-800/50 p-5 rounded-[2rem] rounded-tl-none border border-white/5 backdrop-blur-md">
                  <div className="flex gap-1.5">
                    <div className="w-2 h-2 bg-white/40 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-white/40 rounded-full animate-bounce [animation-delay:0.2s]"></div>
                    <div className="w-2 h-2 bg-white/40 rounded-full animate-bounce [animation-delay:0.4s]"></div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="p-6 border-t border-white/5 bg-black/40 backdrop-blur-xl">
            <div className="relative group">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                placeholder="आचार्य जी से कुछ पूछें..."
                className="w-full bg-zinc-900/80 border border-white/10 rounded-2xl px-8 py-5 pr-16 text-sm text-white focus:outline-none focus:border-white/30 transition-all placeholder:text-gray-600"
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || loading}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-white text-black flex items-center justify-center hover:bg-gold transition-all disabled:opacity-30 disabled:hover:bg-white"
              >
                <Send size={18} />
              </button>
            </div>
            <p className="text-[9px] text-center text-gray-600 mt-4 uppercase tracking-widest">Powered by Gemini AI • Acharya Digital</p>
          </div>
        </motion.div>
      )}
    </>
  );
};

export const BookingCalendar = () => {
  const [slots, setSlots] = React.useState<any[]>([]);
  const [selectedSlot, setSelectedSlot] = React.useState<any>(null);
  const [formData, setFormData] = React.useState({ name: '', email: '', phone: '', purpose: '' });
  const [status, setStatus] = React.useState<{ type: 'success' | 'error', msg: string } | null>(null);
  const [loading, setLoading] = React.useState(false);

  const fetchSlots = async () => {
    try {
      const res = await fetch('/api/slots');
      const data = await res.json();
      setSlots(data);
    } catch (err) {
      console.error('Error fetching slots:', err);
    }
  };

  React.useEffect(() => {
    fetchSlots();
  }, []);

  const handleBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot) return;
    setLoading(true);
    setStatus(null);

    try {
      const res = await fetch('/api/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slot_id: selectedSlot.id, ...formData }),
      });
      const data = await res.json();
      if (data.success) {
        setStatus({ type: 'success', msg: 'अपॉइंटमेंट सफलतापूर्वक बुक हो गया है!' });
        setFormData({ name: '', email: '', phone: '', purpose: '' });
        setSelectedSlot(null);
        fetchSlots();
      } else {
        setStatus({ type: 'error', msg: data.message });
      }
    } catch (err) {
      setStatus({ type: 'error', msg: 'बुकिंग में त्रुटि हुई। कृपया पुनः प्रयास करें।' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="booking" className="py-32 bg-black text-white relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-24">
          <span className="text-[10px] uppercase tracking-[0.5em] text-gray-500 mb-6 block font-semibold">परामर्श समय</span>
          <h2 className="text-5xl md:text-6xl font-serif text-gradient">अपॉइंटमेंट <span className="italic font-light text-gray-400">बुकिंग</span></h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
          {/* Slots Selection */}
          <div className="space-y-8">
            <h3 className="text-2xl font-serif flex items-center gap-4">
              <Calendar className="text-gold" /> उपलब्ध समय स्लॉट
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {slots.length > 0 ? slots.map((slot) => (
                <button
                  key={slot.id}
                  onClick={() => setSelectedSlot(slot)}
                  className={`p-6 rounded-2xl border transition-all duration-300 text-left group ${
                    selectedSlot?.id === slot.id 
                      ? 'bg-white text-black border-white' 
                      : 'bg-white/5 border-white/10 hover:border-white/30'
                  }`}
                >
                  <div className={`text-[10px] uppercase tracking-widest mb-2 ${selectedSlot?.id === slot.id ? 'text-gray-600' : 'text-gray-500'}`}>
                    {slot.date}
                  </div>
                  <div className="text-lg font-serif flex items-center gap-2">
                    <Clock size={14} /> {slot.time}
                  </div>
                </button>
              )) : (
                <p className="text-gray-500 col-span-full py-10 text-center glass-dark rounded-3xl">वर्तमान में कोई स्लॉट उपलब्ध नहीं है।</p>
              )}
            </div>
          </div>

          {/* Booking Form */}
          <div className={`glass-dark p-10 rounded-[3rem] border border-white/10 transition-all duration-500 ${!selectedSlot ? 'opacity-50 pointer-events-none grayscale' : ''}`}>
            <h3 className="text-2xl font-serif mb-8 flex items-center gap-4">
              <User className="text-gold" /> विवरण भरें
            </h3>
            <form onSubmit={handleBooking} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <input
                  type="text"
                  placeholder="आपका नाम"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-sm focus:outline-none focus:border-white/30"
                />
                <input
                  type="email"
                  placeholder="ईमेल"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-sm focus:outline-none focus:border-white/30"
                />
              </div>
              <input
                type="tel"
                placeholder="फ़ोन नंबर"
                required
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-sm focus:outline-none focus:border-white/30"
              />
              <textarea
                placeholder="परामर्श का उद्देश्य"
                rows={4}
                value={formData.purpose}
                onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-sm focus:outline-none focus:border-white/30"
              ></textarea>
              
              {status && (
                <div className={`p-4 rounded-xl text-sm ${status.type === 'success' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>
                  {status.msg}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-5 bg-white text-black rounded-2xl font-serif text-lg hover:bg-gold transition-all disabled:opacity-50"
              >
                {loading ? 'प्रक्रिया जारी है...' : 'बुकिंग की पुष्टि करें'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};

import SEO from './SEO';

export const AdminPanel = () => {
  const [isLoggedIn, setIsLoggedIn] = React.useState(false);
  const [otpSent, setOtpSent] = React.useState(false);
  const [otp, setOtp] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [token, setToken] = React.useState('');
  const [slots, setSlots] = React.useState<any[]>([]);
  const [bookings, setBookings] = React.useState<any[]>([]);
  const [newSlot, setNewSlot] = React.useState({ date: '', time: '' });
  const [error, setError] = React.useState('');

  const requestOtp = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/request-otp', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setOtpSent(true);
      } else {
        setError(data.message || 'OTP भेजने में विफल');
      }
    } catch (err) {
      setError('सर्वर त्रुटि');
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ otp }),
      });
      const data = await res.json();
      if (data.success) {
        setToken(data.token);
        setIsLoggedIn(true);
        fetchAdminData(data.token);
      } else {
        setError(data.message || 'गलत OTP');
      }
    } catch (err) {
      setError('सत्यापन त्रुटि');
    } finally {
      setLoading(false);
    }
  };

  const fetchAdminData = async (authToken: string) => {
    const headers = { 'Authorization': `Bearer ${authToken}` };
    const [slotsRes, bookingsRes] = await Promise.all([
      fetch('/api/admin/slots', { headers }),
      fetch('/api/admin/bookings', { headers })
    ]);
    setSlots(await slotsRes.json());
    setBookings(await bookingsRes.json());
  };

  const addSlot = async () => {
    if (!newSlot.date || !newSlot.time) return;
    await fetch('/api/admin/slots', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(newSlot),
    });
    setNewSlot({ date: '', time: '' });
    fetchAdminData(token);
  };

  const deleteSlot = async (id: number) => {
    await fetch(`/api/admin/slots/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    fetchAdminData(token);
  };

  const deleteBooking = async (id: number, slotId: number) => {
    await fetch(`/api/admin/bookings/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    fetchAdminData(token);
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-4">
        <SEO 
          title="एडमिन लॉगिन | आचार्य पंडित धीरेन्द्र त्रिपाठी"
          description="आचार्य पंडित धीरेन्द्र त्रिपाठी आधिकारिक एडमिन लॉगिन."
          robots="noindex, nofollow"
        />
        <div className="max-w-md w-full glass-dark p-12 rounded-[3rem] border border-white/10">
          <div className="text-center mb-10">
            <Lock className="mx-auto text-gold mb-6" size={48} />
            <h2 className="text-3xl font-serif">एडमिन लॉगिन</h2>
            <p className="text-gray-400 text-sm mt-2">WhatsApp OTP द्वारा सुरक्षित लॉगिन</p>
          </div>
          
          {!otpSent ? (
            <div className="space-y-6">
              <button 
                onClick={requestOtp} 
                disabled={loading}
                className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-serif hover:bg-emerald-500 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? 'OTP भेजा जा रहा है...' : 'WhatsApp पर OTP प्राप्त करें'}
              </button>
              {error && <p className="text-red-500 text-sm text-center">{error}</p>}
            </div>
          ) : (
            <form onSubmit={verifyOtp} className="space-y-6">
              <input
                type="text"
                placeholder="6-अंकीय OTP दर्ज करें"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                maxLength={6}
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:outline-none focus:border-white/30 text-center tracking-[0.5em] text-xl"
              />
              {error && <p className="text-red-500 text-sm text-center">{error}</p>}
              <button 
                type="submit" 
                disabled={loading || otp.length !== 6}
                className="w-full py-4 bg-white text-black rounded-2xl font-serif hover:bg-gold transition-all disabled:opacity-50"
              >
                {loading ? 'सत्यापन हो रहा है...' : 'प्रवेश करें'}
              </button>
              <button 
                type="button"
                onClick={() => setOtpSent(false)}
                className="w-full text-gray-500 text-sm hover:text-white transition-colors"
              >
                वापस जाएँ
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white p-8 md:p-16">
      <SEO 
        title="एडमिन डैशबोर्ड | आचार्य पंडित धीरेन्द्र त्रिपाठी"
        description="आचार्य पंडित धीरेन्द्र त्रिपाठी आधिकारिक एडमिन डैशबोर्ड."
        robots="noindex, nofollow"
      />
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-12">
          <h1 className="text-4xl font-serif flex items-center gap-4">
            <Settings className="text-gold" /> एडमिन डैशबोर्ड
          </h1>
          <button onClick={() => setIsLoggedIn(false)} className="text-gray-500 hover:text-white text-xs uppercase tracking-widest">लॉगआउट</button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="glass-dark p-6 rounded-3xl border border-white/10 flex items-center gap-6">
            <div className="w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center text-gold">
              <Calendar size={24} />
            </div>
            <div>
              <p className="text-3xl font-serif">{slots.length}</p>
              <p className="text-[10px] uppercase tracking-widest text-gray-500">कुल स्लॉट</p>
            </div>
          </div>
          <div className="glass-dark p-6 rounded-3xl border border-white/10 flex items-center gap-6">
            <div className="w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center text-emerald-500">
              <CheckCircle size={24} />
            </div>
            <div>
              <p className="text-3xl font-serif">{slots.filter(s => s.is_booked).length}</p>
              <p className="text-[10px] uppercase tracking-widest text-gray-500">बुक किए गए स्लॉट</p>
            </div>
          </div>
          <div className="glass-dark p-6 rounded-3xl border border-white/10 flex items-center gap-6">
            <div className="w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center text-blue-500">
              <User size={24} />
            </div>
            <div>
              <p className="text-3xl font-serif">{bookings.length}</p>
              <p className="text-[10px] uppercase tracking-widest text-gray-500">कुल बुकिंग</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          {/* Manage Slots */}
          <div className="lg:col-span-1 space-y-8">
            <div className="glass-dark p-8 rounded-[2.5rem] border border-white/10">
              <h3 className="text-xl font-serif mb-6">नया स्लॉट जोड़ें</h3>
              <div className="space-y-4">
                <input
                  type="date"
                  value={newSlot.date}
                  onChange={(e) => setNewSlot({ ...newSlot, date: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm"
                />
                <input
                  type="time"
                  value={newSlot.time}
                  onChange={(e) => setNewSlot({ ...newSlot, time: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm"
                />
                <button onClick={addSlot} className="w-full py-3 bg-gold text-black rounded-xl font-bold text-xs uppercase tracking-widest">स्लॉट जोड़ें</button>
              </div>
            </div>

            <div className="glass-dark p-8 rounded-[2.5rem] border border-white/10">
              <h3 className="text-xl font-serif mb-6">सभी स्लॉट</h3>
              <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
                {slots.map((slot) => (
                  <div key={slot.id} className="flex items-center justify-between p-4 bg-white/5 rounded-xl border border-white/5">
                    <div>
                      <p className="text-xs text-gray-500">{slot.date}</p>
                      <p className="font-serif">{slot.time}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      {slot.is_booked ? <CheckCircle size={14} className="text-emerald-500" /> : null}
                      <button onClick={() => deleteSlot(slot.id)} className="text-gray-600 hover:text-red-500 transition-colors">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recent Bookings */}
          <div className="lg:col-span-2">
            <div className="glass-dark p-10 rounded-[3rem] border border-white/10">
              <h3 className="text-2xl font-serif mb-8">हालिया बुकिंग</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-[10px] uppercase tracking-widest text-gray-500 border-b border-white/5">
                      <th className="pb-6 px-4">दिनांक/समय</th>
                      <th className="pb-6 px-4">नाम</th>
                      <th className="pb-6 px-4">संपर्क</th>
                      <th className="pb-6 px-4">उद्देश्य</th>
                      <th className="pb-6 px-4">कार्रवाई</th>
                    </tr>
                  </thead>
                  <tbody className="text-sm">
                    {bookings.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-gray-500">अभी तक कोई बुकिंग नहीं है।</td>
                      </tr>
                    ) : bookings.map((b) => (
                      <tr key={b.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                        <td className="py-6 px-4">
                          <p className="font-serif">{b.date}</p>
                          <p className="text-xs text-gray-500">{b.time}</p>
                        </td>
                        <td className="py-6 px-4 font-medium">{b.name}</td>
                        <td className="py-6 px-4">
                          <p>{b.phone}</p>
                          <p className="text-xs text-gray-500">{b.email}</p>
                        </td>
                        <td className="py-6 px-4 text-gray-400 max-w-xs truncate">{b.purpose}</td>
                        <td className="py-6 px-4">
                          <button onClick={() => deleteBooking(b.id, b.slot_id)} className="text-gray-600 hover:text-red-500 transition-colors" title="बुकिंग रद्द करें">
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const Footer = () => {
  return (
    <footer className="py-24 bg-black border-t border-white/5 text-white relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-px bg-gradient-to-r from-transparent via-white/10 to-transparent"></div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-16 mb-24">
          <div className="md:col-span-2">
            <span className="text-3xl font-serif tracking-wider text-gradient block mb-6">आचार्य पंडित धीरेन्द्र त्रिपाठी</span>
            <p className="text-gray-500 text-lg font-light leading-relaxed max-w-md">
              प्राचीन वैदिक ज्ञान और आधुनिक गणितीय सटीकता के बीच एक पवित्र सेतु। नवसंगणक मल्टीवेंचर्स की एक प्रतिष्ठित इकाई।
            </p>
          </div>
          <div>
            <h4 className="text-[10px] uppercase tracking-[0.3em] text-gray-400 font-bold mb-8">शीघ्र संपर्क</h4>
            <div className="space-y-4 text-gray-500">
              <a href="tel:+919669509952" className="flex items-center gap-3 hover:text-white transition-colors group">
                <Phone size={14} className="group-hover:text-gold transition-colors" />
                <span>+91 96695 09952</span>
              </a>
              <a href="mailto:info@acharypdt.com" className="flex items-center gap-3 hover:text-white transition-colors group">
                <Mail size={14} className="group-hover:text-gold transition-colors" />
                <span>info@acharypdt.com</span>
              </a>
            </div>
          </div>
          <div>
            <h4 className="text-[10px] uppercase tracking-[0.3em] text-gray-400 font-bold mb-8">सामाजिक उपस्थिति</h4>
            <div className="flex gap-4">
              {[
                { icon: <Facebook size={16} />, label: 'Facebook', url: 'https://facebook.com/acharypdt' },
                { icon: <Twitter size={16} />, label: 'Twitter', url: 'https://twitter.com/acharypdt' },
                { icon: <Instagram size={16} />, label: 'Instagram', url: 'https://instagram.com/acharypdt' },
                { icon: <Linkedin size={16} />, label: 'LinkedIn', url: 'https://linkedin.com/in/acharypdt' }
              ].map((social, i) => (
                <a 
                  key={i} 
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={social.label}
                  className="w-10 h-10 rounded-xl glass-dark flex items-center justify-center hover:bg-white hover:text-black transition-all cursor-pointer group"
                >
                  <div className="group-hover:scale-110 transition-transform">
                    {social.icon}
                  </div>
                </a>
              ))}
            </div>
          </div>
        </div>
        <div className="pt-12 border-t border-white/5 flex flex-col md:grid md:grid-cols-3 items-center gap-8 text-[10px] uppercase tracking-[0.2em] text-gray-600 font-semibold">
          <p className="md:text-left">© 2026 यज्ञ आश्रम। सर्वाधिकार सुरक्षित।</p>
          <div className="flex justify-center gap-8">
            <a href="#" className="hover:text-white transition-colors">गोपनीयता</a>
            <a href="#" className="hover:text-white transition-colors">शर्तें</a>
          </div>
          <p className="md:text-right">Designed with <span className="text-red-900">♥</span> for the Cosmic Soul</p>
        </div>
      </div>
    </footer>
  );
};

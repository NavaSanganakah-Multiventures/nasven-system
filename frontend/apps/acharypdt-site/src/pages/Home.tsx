import React, { useState, useEffect } from 'react';
import SEO from '../components/SEO';
import { motion, AnimatePresence } from 'motion/react';
import { Link, useLocation } from 'react-router-dom';
import { X, Code } from 'lucide-react';
import { Hero, Testimonials, NavaSanskritamPreview, TheCoderSection, TheHackerSection, SynthesisSection } from '../components/SiteComponents';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';

const astronomicalData = [
  { name: 'Jan', value: 400 },
  { name: 'Feb', value: 300 },
  { name: 'Mar', value: 600 },
  { name: 'Apr', value: 800 },
  { name: 'May', value: 500 },
  { name: 'Jun', value: 700 },
  { name: 'Jul', value: 900 },
];

export default function Home() {
  const [showPopup, setShowPopup] = useState(false);
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const element = document.getElementById(location.hash.substring(1));
      if (element) {
        setTimeout(() => {
          element.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      }
    }
  }, [location]);

  useEffect(() => {
    const timer = setTimeout(() => setShowPopup(true), 1500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      <SEO 
        title="Acharya Pandit Dheerendra Tripathi | Full-Stack Cloud Architect & Security Researcher"
        description="Acharya Pandit Dheerendra Tripathi - Elite Coder, Full-Stack Cloud Architect, Security Researcher, and Polymath bridging ancient Vedic math with Serverless Edge Computing and Database Architecture."
        canonicalPath="/"
      />

      <main>
        <Hero />
        
        <SynthesisSection />
        <TheCoderSection />
        <TheHackerSection />

        <NavaSanskritamPreview />

        {/* Astronomical Data Visualization Section */}
        <section className="py-32 bg-black relative overflow-hidden">
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:40px_40px]"></div>
          
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-24 items-center">
              <motion.div
                initial={{ opacity: 0, x: -50 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
              >
                <span className="text-[10px] uppercase tracking-[0.5em] text-gray-500 mb-8 block font-semibold">गणितीय आधार</span>
                <h2 className="text-5xl md:text-6xl font-serif mb-10 leading-tight text-gradient">खगोलीय <br /><span className="italic font-light text-gray-400">सटीकता</span></h2>
                <p className="text-gray-400 text-lg font-light leading-relaxed mb-16 max-w-md">
                  हमारी गणनाएँ ग्रहों की गति के उन्नत गणितीय मॉडल पर आधारित हैं। हम वैज्ञानिक सटीकता के साथ ब्रह्मांडीय ऊर्जा में सूक्ष्म बदलावों को ट्रैक करते हैं।
                </p>
                <div className="grid grid-cols-2 gap-8">
                  <div className="p-10 rounded-[2.5rem] glass-dark border border-white/5 group hover:bg-white/5 transition-all duration-500">
                    <div className="text-4xl font-serif mb-3 text-white group-hover:scale-110 transition-transform origin-left">99.9%</div>
                    <div className="text-[10px] uppercase tracking-[0.2em] text-gray-500 font-bold">गणना सटीकता</div>
                  </div>
                  <div className="p-10 rounded-[2.5rem] glass-dark border border-white/5 group hover:bg-white/5 transition-all duration-500">
                    <div className="text-4xl font-serif mb-3 text-white group-hover:scale-110 transition-transform origin-left">रीयल-टाइम</div>
                    <div className="text-[10px] uppercase tracking-[0.2em] text-gray-500 font-bold">ब्रह्मांडीय ट्रैकिंग</div>
                  </div>
                </div>
              </motion.div>
              
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
                className="h-[500px] min-h-[500px] w-full min-w-0 glass-dark rounded-[3rem] p-12 border border-white/10 shadow-2xl overflow-hidden group"
              >
                <div className="w-full h-full min-w-0 min-h-0 relative">
                  <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.02),transparent)] pointer-events-none"></div>
                  <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                    <AreaChart data={astronomicalData}>
                      <defs>
                        <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#fff" stopOpacity={0.15}/>
                          <stop offset="95%" stopColor="#fff" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                      <XAxis 
                        dataKey="name" 
                        stroke="#444" 
                        fontSize={10} 
                        tickLine={false} 
                        axisLine={false} 
                        dy={15}
                        className="uppercase tracking-widest font-bold"
                      />
                      <YAxis 
                        stroke="#444" 
                        fontSize={10} 
                        tickLine={false} 
                        axisLine={false} 
                        dx={-15}
                        className="font-bold"
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'rgba(10, 10, 10, 0.9)', 
                          border: '1px solid rgba(255, 255, 255, 0.1)', 
                          borderRadius: '24px',
                          padding: '16px 24px',
                          color: '#fff',
                          backdropFilter: 'blur(20px)',
                          boxShadow: '0 20px 40px rgba(0,0,0,0.5)'
                        }}
                        itemStyle={{ color: '#fff', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.1em' }}
                        cursor={{ stroke: '#ffffff20', strokeWidth: 1 }}
                      />
                      <Area 
                        type="monotone" 
                        dataKey="value" 
                        stroke="#fff" 
                        strokeWidth={3} 
                        fillOpacity={1} 
                        fill="url(#colorValue)" 
                        animationDuration={2000}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        <Testimonials />
      </main>

      {/* Popup Modal for Nava Sanskritam */}
      <AnimatePresence>
        {showPopup && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="relative w-full max-w-lg glass-dark border border-white/20 rounded-[2rem] p-8 overflow-hidden"
            >
              <button 
                onClick={() => setShowPopup(false)} 
                className="absolute top-6 right-6 text-gray-400 hover:text-white transition-colors"
              >
                <X size={24} />
              </button>
              <div className="mb-6 inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white/10 text-gold">
                <Code size={32} />
              </div>
              <h3 className="text-3xl font-serif mb-4 text-white">नव संस्कृतम्: भारतीय तकनीक की नई क्रांति! 🚩</h3>
              <p className="text-gray-400 mb-8 leading-relaxed">
                अब कोडिंग होगी हमारी मातृभाषा में! आधुनिक कंप्यूटर विज्ञान और महर्षि पाणिनि के प्राचीन व्याकरण का एक बेजोड़ संगम।
              </p>
              <div className="flex gap-4">
                <Link 
                  to="/nava-sanskritam" 
                  className="flex-1 py-4 bg-white text-black text-center rounded-xl font-bold hover:bg-gold transition-colors"
                >
                  अधिक जानें
                </Link>
                <button 
                  onClick={() => setShowPopup(false)} 
                  className="flex-1 py-4 bg-white/5 text-white text-center rounded-xl font-bold hover:bg-white/10 transition-colors border border-white/10"
                >
                  बाद में
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

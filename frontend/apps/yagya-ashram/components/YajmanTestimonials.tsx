'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Devotee Testimonials & Faith Experiences
 * Displays published testimonial records returned by the API, without unverified static fallback or assumed five-star ratings.
 */

import React, { useState, useEffect, useRef } from 'react';
import { MessageSquareQuote, Star, MessageCircle } from 'lucide-react';
import { fetchYagyaTestimonials, type ApiTestimonial } from '../lib/api';

const LEGACY_TESTIMONIAL_REGEX =
  /(असाध्य रोग|गंभीर व्याधि|अकाल मृत्यु|चमत्कार|डॉक्टरों के आश्चर्य|गंभीर स्वास्थ्य|ऋण[- ]?मुक्ति|अप्रत्याशित लाभ|मुकदमे|दारिद्रय|तत्काल मुक्ति|संतान सुख|आरोग्य एवं दीर्घायु|बंद पड़े मार्ग)/;

export function YajmanTestimonials() {
  const [result, setResult] = useState<ApiTestimonial[] | null | 'error'>(null);
  const [attempt, setAttempt] = useState(0);
  const statusRef = useRef<HTMLDivElement>(null);
  const testimonials = Array.isArray(result) ? result : [];

  useEffect(() => {
    let active = true;
    fetchYagyaTestimonials()
      .then((data) => {
        if (active) {
          // Preserve original published attribution; omit legacy claims rather than
          // replacing the author's words with a static quotation.
          setResult(data.filter((t) => !LEGACY_TESTIMONIAL_REGEX.test(
            [t.yagya_name, t.quote, t.impact].join(' ')
          )));
        }
      })
      .catch(() => { if (active) setResult('error'); });
    return () => { active = false; };
  }, [attempt]);

  const handleRetry = () => {
    // Move focus before the retry button is removed; the status remains mounted
    // through loading and the next success/error response.
    statusRef.current?.focus({ preventScroll: true });
    setResult(null);
    setAttempt((n) => n + 1);
  };

  const handleShareExperience = () => {
    const text = encodeURIComponent('नमस्ते आचार्य जी, मैं यज्ञ आश्रम डिजिटल पोर्टल से जुड़े अपने स्वाध्याय व अनुभव साझा करना चाहता हूँ...');
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <section id="testimonials" className="py-20 bg-background relative border-t border-line">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
            <MessageSquareQuote className="w-3.5 h-3.5 text-amber-400" />
            <span>श्रद्धा एवं अनुभव</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-foreground tracking-wide">
            यजमान अनुभव एवं पावन संस्मरण
          </h2>
          <p className="text-xs sm:text-sm text-soft">
            वैदिक स्वाध्याय एवं अग्निहोत्र से जुड़े प्रकाशित व्यक्तिगत अनुभव।
            ये स्वतंत्र वैज्ञानिक प्रमाण अथवा किसी फल की सुनिश्चितता नहीं हैं।
          </p>
        </div>

        <div ref={statusRef} tabIndex={-1} role="status" aria-live="polite" aria-atomic="true"
          className="mb-6 rounded text-center text-sm text-soft focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-400">
          {result === null ? 'प्रकाशित अनुभव प्राप्त किए जा रहे हैं…' :
            result === 'error' ? 'प्रकाशित अनुभव प्राप्त नहीं हो सके। कृपया पुनः प्रयास करें।' :
            testimonials.length === 0 ? 'इस समय प्रदर्शित करने के लिए अनुभव उपलब्ध नहीं हैं।' : `${testimonials.length} प्रकाशित अनुभव`}
        </div>
        {result === 'error' && (
          <div className="mb-6 text-center">
            <button type="button" className="px-4 py-2 rounded-xl border border-line-strong text-sm text-soft hover:text-foreground"
              onClick={handleRetry}>
              पुनः प्रयास करें
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
          {testimonials.map((t) => (
            <div
              key={t.id}
              className="rounded-2xl bg-surface border border-line hover:border-amber-500/30 p-6 flex flex-col justify-between transition group"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-1 text-amber-400">
                    {Number.isInteger(t.rating) && t.rating >= 1 && t.rating <= 5 && (
                      <span className="inline-flex items-center gap-1" role="img" aria-label={`रेटिंग: 5 में से ${t.rating}`}>
                        {Array.from({ length: t.rating }, (_, i) => (
                          <Star key={i} aria-hidden="true" className="w-4 h-4 fill-amber-400 text-amber-400" />
                        ))}
                        <span className="text-xs" aria-hidden="true">{t.rating}/5</span>
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-mono text-ok bg-ok-soft px-2.5 py-1 rounded-full border border-ok-border">
                    {t.impact}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-foreground leading-relaxed font-sans mb-6 italic">
                  “{t.quote}”
                </p>
              </div>

              <div className="pt-4 border-t border-line flex items-center justify-between">
                <div>
                  <h3 className="font-serif text-sm font-bold text-amber-300">{t.name}</h3>
                  <p className="text-[11px] text-muted">{t.location}</p>
                </div>
                <span className="text-[11px] font-serif text-orange-400/90 font-medium">
                  {t.yagya_name}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="text-center">
          <button
            onClick={handleShareExperience}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-surface border border-amber-500/30 hover:border-amber-500/60 text-amber-300 text-xs font-bold transition cursor-pointer hover:bg-surface-2"
          >
            <MessageCircle className="w-4 h-4 text-ok" />
            <span>आप भी अपना अनुभव साझा करें (WhatsApp)</span>
          </button>
        </div>
      </div>
    </section>
  );
}

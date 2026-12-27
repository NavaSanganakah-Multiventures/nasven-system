"use client";
import { vartalekhFetch, buildLoginUrl, storageUpload, AI_REQUEST_TIMEOUT_MS } from '@/lib/api-client';
import { fetchMe } from '@/lib/auth';
import { EditorSkeleton } from '@/components/Skeleton';

import { Suspense, useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Sparkles, Send, FileText, Loader2, Upload, Wand2, X as CloseIcon } from 'lucide-react';
import 'react-quill-new/dist/quill.snow.css';

const ReactQuill = dynamic(() => import('react-quill-new'), { ssr: false });

import DashboardSidebar from '@/components/DashboardSidebar';
import { slugify } from '@/lib/utils';


// Honest AI failure mapping (backend contract in ai.controller.ts):
// 501 AI_NOT_AVAILABLE / AI_IMAGE_NOT_AVAILABLE -> the "not available yet"
// message (unchanged, never faked success); 502 AI_GENERATION_FAILED ->
// transient failure; other statuses surface the server's own message.
// Network failures never reach here — catch sites use AI_NETWORK_ERROR so
// a connectivity problem is never misreported as "AI unavailable".
function aiFailureMessage(status: number, bodyText: string, unavailable: string): string {
  if (status === 501) return unavailable;
  let serverMsg = '';
  try {
    const parsed = JSON.parse(bodyText);
    if (typeof parsed?.error === 'string') serverMsg = parsed.error;
    else if (parsed?.error?.message) serverMsg = parsed.error.message;
  } catch {
    /* non-JSON body */
  }
  if (serverMsg === 'AI_GENERATION_FAILED' || status === 502) {
    return 'AI सेवा अस्थायी रूप से विफल हुई। कृपया थोड़ी देर बाद पुनः प्रयास करें या स्वयं लिखें।';
  }
  if (serverMsg && serverMsg !== 'AI_NOT_AVAILABLE' && serverMsg !== 'AI_IMAGE_NOT_AVAILABLE') {
    return `AI अनुरोध विफल हुआ: ${serverMsg}`;
  }
  return `AI अनुरोध विफल हुआ (स्थिति ${status})। कृपया पुनः प्रयास करें या स्वयं लिखें।`;
}

const AI_NETWORK_ERROR = 'नेटवर्क त्रुटि — सर्वर से संपर्क नहीं हो सका। कृपया कनेक्शन जाँचकर पुनः प्रयास करें।';

// Comma-separated tags input -> string[] for create/update payloads.
function parseTagsInput(input: string): string[] {
  return input.split(',').map((t) => t.trim()).filter(Boolean);
}

// Loaded post tags may be plain strings or {name}/{slug} objects.
function tagsToInputValue(tags: unknown): string {
  if (!Array.isArray(tags)) return '';
  return tags
    .map((t: any) => (typeof t === 'string' ? t : t?.name || t?.slug || ''))
    .filter(Boolean)
    .join(', ');
}

// ISO datetime -> value for <input type="datetime-local"> (local time, no TZ suffix).
function toLocalDateTimeValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

export default function WriteDashboard() {
  return (
    <Suspense fallback={<EditorSkeleton label="एडिटर लोड हो रहा है…" />}>
      <WriteDashboardClient />
    </Suspense>
  );
}

function WriteDashboardClient() {
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [content, setContent] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [categories, setCategories] = useState<any[]>([]);
  const [message, setMessage] = useState('');
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Publisher onboarding: username must be set before manual publish.
  // null = still checking (no banner flash), false = not set yet.
  const [usernameReady, setUsernameReady] = useState<boolean | null>(null);
  const [publisherName, setPublisherName] = useState('');
  const [savingPublisherName, setSavingPublisherName] = useState(false);
  const [publisherNameMsg, setPublisherNameMsg] = useState('');
  const [publisherNameSaved, setPublisherNameSaved] = useState(false);
  
  // AI State
  const [aiPrompt, setAiPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);
  
  // Image State
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  
  // SEO & FAQ State
  const [seoScore, setSeoScore] = useState(0);
  const [clarificationReason, setClarificationReason] = useState('');
  const [metaData, setMetaData] = useState<any>({ title: '', description: '', keywords: '' });
  const [faqs, setFaqs] = useState<any[]>([]);
  const [isOptimizing, setIsOptimizing] = useState(false);
  
  // Save State
  const [postId, setPostId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);

  // Publish action: 'submit' keeps today's flow (superadmin publishes,
  // everyone else goes to Pending Review); 'draft' saves a plain draft;
  // 'scheduled' sends status "Scheduled" + scheduled_at (future only).
  const [publishAction, setPublishAction] = useState<'submit' | 'draft' | 'scheduled'>('submit');
  const [scheduledAt, setScheduledAt] = useState('');

  // Tags: comma-separated input. Sent to create/autosave/submit ONLY after
  // the author actually edits it (tagsDirty), so loading a post never
  // rewrites its tags implicitly.
  const [tagsInput, setTagsInput] = useState('');
  const [tagsDirty, setTagsDirty] = useState(false);

  const router = useRouter();
  const searchParams = useSearchParams();
  const queryId = searchParams.get('id');

  // For debounced auto-save
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    
    const fetchData = async () => {
      try {
        const meRes = await fetchMe();
        if (meRes.success && meRes.data?.user) {
          const userData: any = meRes.data.user;
          setUser(userData);
          const uname = typeof userData.username === 'string' ? userData.username.trim() : '';
          setUsernameReady(Boolean(uname));
          if (uname) setPublisherName(uname);
        } else {
          router.push(buildLoginUrl(window.location.pathname));
          return;
        }

        const catRes = await vartalekhFetch('/categories');
        if (catRes.ok) {
          const catData = await catRes.json();
          setCategories(catData);
        }

        // Fetch Post Data if editing
        if (queryId) {
          setPostId(queryId);
          const postRes = await vartalekhFetch(`/posts/${queryId}`, {
            headers: {}
          });
          if (postRes.ok) {
            const post = await postRes.json();
            setTitle(post.title);
            setSlug(post.slug);
            setContent(post.content);
            setCategoryId(post.category_id);
            setCoverImageUrl(post.cover_image_url || '');
            setSeoScore(post.seo_score || 0);
            setTagsInput(tagsToInputValue(post.tags));
            setTagsDirty(false);
            if (post.status === 'Needs Clarification') {
              setClarificationReason(post.ai_review_reason || 'समीक्षा में कमी मिली है।');
              setPublishAction('submit');
            }
            if (post.status === 'Scheduled' && post.scheduled_at) {
              setPublishAction('scheduled');
              setScheduledAt(toLocalDateTimeValue(post.scheduled_at));
            }
            if (post.meta_data) { try { setMetaData(typeof post.meta_data === 'string' ? JSON.parse(post.meta_data) : post.meta_data); } catch {} }
            if (post.faqs) { try { setFaqs(typeof post.faqs === 'string' ? JSON.parse(post.faqs) : post.faqs); } catch {} }
          } else {
            // Never leave a blank editor behind a failed load: saving from it
            // would overwrite the stored post with empty fields.
            setMessage('यह लेख लोड नहीं हो सका (अनुमति या नेटवर्क समस्या)। खाली संपादक से सहेजने पर मौजूदा लेख बदल सकता है — पेज रीफ़्रेश करें।');
          }
        }
      } catch (e) {
        setMessage('लेख लोड करते समय नेटवर्क त्रुटि हुई। पेज रीफ़्रेश करके फिर कोशिश करें।');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [queryId, router]);

  const handleSavePublisherName = async () => {
    const username = publisherName.trim().toLowerCase();
    if (username.length < 3) {
      setPublisherNameMsg('Publisher नाम कम से कम 3 अक्षरों का होना चाहिए।');
      return;
    }
    setSavingPublisherName(true);
    setPublisherNameMsg('');
    try {
      const res = await vartalekhFetch('/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username })
      });
      if (res.ok) {
        setPublisherName(username);
        setUsernameReady(true);
        setPublisherNameSaved(true);
        setPublisherNameMsg('');
      } else if (res.status === 409) {
        setPublisherNameMsg('ये नाम पहले से लिया जा चुका है। कृपया दूसरा नाम चुनें।');
      } else {
        const err: any = await res.json().catch(() => null);
        const errText = typeof err?.error === 'string' ? err.error : err?.error?.message;
        setPublisherNameMsg(errText || 'नाम सहेजा नहीं जा सका। कृपया पुनः प्रयास करें।');
      }
    } catch {
      setPublisherNameMsg('नाम सहेजा नहीं जा सका। कृपया पुनः प्रयास करें।');
    } finally {
      setSavingPublisherName(false);
    }
  };

  const autoSave = useCallback(async (currentData: any) => {
    if (!currentData.title && !currentData.content) return;
    setIsSaving(true);

    try {
      if (postId) {
        // Update existing post. Status is intentionally omitted: autosave
        // must never change publication state (backend treats a missing
        // status as unchanged). Status changes happen only through the
        // explicit Submit/Publish button.
        await vartalekhFetch(`/posts/${postId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(currentData)
        });
      } else {
        // Create initial draft. If the author explicitly picked Scheduled
        // (currentData carries status+scheduled_at), that wins over Draft.
        const res = await vartalekhFetch('/posts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'Draft', ...currentData })
        });
        if (res.ok) {
          const data = await res.json();
          // We need the ID back from POST if we want to continue updating it
          // Updating the POST route to return ID might be needed if it doesn't
          const createdId = data.id || data.post?.id; if (createdId) setPostId(createdId);
        }
      }
      setLastSaved(new Date());
    } catch (e) {
      console.error("Auto-save failed", e);
    } finally {
      setIsSaving(false);
    }
  }, [postId]);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    
    timerRef.current = setTimeout(() => {
      if (title || content) {
        const payload: Record<string, any> = {
          title, slug, content,
          category_id: categoryId,
          cover_image_url: coverImageUrl,
          seo_score: seoScore,
          meta_data: JSON.stringify(metaData),
          faqs: JSON.stringify(faqs)
        };
        // Tags go out only when the author edited the tags field.
        if (tagsDirty) payload.tags = parseTagsInput(tagsInput);
        // Scheduled publishing: autosave sends status/scheduled_at ONLY
        // when the author actually picked Scheduled with a valid future
        // datetime. Otherwise both fields are omitted, so autosave never
        // changes publication state (backend treats missing as unchanged).
        if (publishAction === 'scheduled' && scheduledAt) {
          const when = new Date(scheduledAt);
          if (!Number.isNaN(when.getTime()) && when.getTime() > Date.now()) {
            payload.status = 'Scheduled';
            payload.scheduled_at = when.toISOString();
          }
        }
        autoSave(payload);
      }
    }, 3000); // 3 second debounce

    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [title, slug, content, categoryId, coverImageUrl, seoScore, metaData, faqs, autoSave, tagsInput, tagsDirty, publishAction, scheduledAt]);

  const handleGenerateAI = async () => {
    if (!aiPrompt) return;
    setIsGenerating(true);
    
    try {
      const res = await vartalekhFetch('/ai/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ prompt: aiPrompt })
      }, { timeoutMs: AI_REQUEST_TIMEOUT_MS });
      
      if (res.ok) {
        const rawText = await res.text();
        try {
          const data = JSON.parse(rawText);
          if (!data.title && !data.content) {
            alert("The AI returned content in an unexpected format. Please try again or refine your prompt.");
            return;
          }
          if (data.title) setTitle(data.title);
          if (data.slug) setSlug(data.slug);
          if (data.content) setContent(data.content);
          
          if (data.category) {
            const match = categories.find(c => c.name.toLowerCase().includes(data.category.toLowerCase()));
            if (match) {
              setCategoryId(match.id);
            } else if (categories.length > 0) {
              // Fallback to first category if AI suggests something non-existent
              setCategoryId(categories[0].id);
            }
          } else if (categories.length > 0 && !categoryId) {
            setCategoryId(categories[0].id);
          }
          setShowAiModal(false);
          setAiPrompt('');
        } catch (parseError) {
          alert("The AI returned content in an unexpected format. Please try again or refine your prompt.");
        }
      } else {
        // 501 {error:'AI_NOT_AVAILABLE'} when no provider is configured:
        // show a graceful message, never crash the editor. Other statuses
        // (502 generation failed, 4xx, ...) get their own honest message.
        const bodyText = await res.text().catch(() => '');
        alert(aiFailureMessage(res.status, bodyText, "AI लेख अभी उपलब्ध नहीं है। कृपया बाद में पुनः प्रयास करें या स्वयं लिखें।"));
      }
    } catch (error) {
      alert(AI_NETWORK_ERROR);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      // Central storage: POST /api/v1/storage/upload (multipart `file`).
      const url = await storageUpload(file);
      setCoverImageUrl(url);
    } catch (error) {
      alert(error instanceof Error ? `अपलोड विफल: ${error.message}` : "इमेज अपलोड में त्रुटि हुई।");
    } finally {
      setIsUploading(false);
    }
  };

  const handleGenerateImage = async () => {
    if (!title) {
      alert("Please enter a title first to generate a relevant image.");
      return;
    }

    setIsGeneratingImage(true);

    try {
      const res = await vartalekhFetch('/ai/image-generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ prompt: `Professional editorial cover image for an article titled: ${title}. High quality, realistic, journalistic style.` })
      }, { timeoutMs: AI_REQUEST_TIMEOUT_MS });

      if (res.ok) {
        const data = await res.json();
        if (data.url) {
          setCoverImageUrl(data.url);
        } else {
          setMessage('AI इमेज का उत्तर अपेक्षित प्रारूप में नहीं आया। कृपया मैन्युअल रूप से अपलोड करें।');
        }
      } else {
        // Backend returns 501 when AI image generation is unavailable:
        // tell the author instead of crashing the editor.
        const bodyText = await res.text().catch(() => '');
        setMessage(aiFailureMessage(res.status, bodyText, 'AI इमेज अभी उपलब्ध नहीं है। कृपया मैन्युअल रूप से अपलोड करें।'));
      }
    } catch (error) {
      setMessage(`${AI_NETWORK_ERROR} कृपया मैन्युअल रूप से अपलोड करें।`);
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const handleOptimizeSEO = async () => {
    if (!content) return;
    setIsOptimizing(true);
    try {
      const res = await vartalekhFetch('/ai/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content, type: 'seo' })
      }, { timeoutMs: AI_REQUEST_TIMEOUT_MS });
      if (res.ok) {
        const data = await res.json();
        // Never fabricate a score: a missing/0 score from the provider
        // stays 0 instead of being masked as a passing 85.
        setSeoScore(typeof data.score === 'number' ? data.score : 0);
        setMetaData({
          title: data.metaTitle || title,
          description: data.metaDescription || '',
          keywords: data.keywords || ''
        });
      } else {
        // 501 AI_NOT_AVAILABLE: graceful message, editor stays usable.
        const bodyText = await res.text().catch(() => '');
        setMessage(aiFailureMessage(res.status, bodyText, 'AI SEO विश्लेषण अभी उपलब्ध नहीं है।'));
      }
    } catch (e) { setMessage(AI_NETWORK_ERROR); } finally { setIsOptimizing(false); }
  };

  const handleGenerateFAQs = async () => {
    if (!content) return;
    setIsOptimizing(true);
    try {
      const res = await vartalekhFetch('/ai/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content, type: 'faqs' })
      }, { timeoutMs: AI_REQUEST_TIMEOUT_MS });
      if (res.ok) {
        const data = await res.json();
        setFaqs(data.faqs || []);
      } else {
        const bodyText = await res.text().catch(() => '');
        setMessage(aiFailureMessage(res.status, bodyText, 'AI FAQ अभी उपलब्ध नहीं है।'));
      }
    } catch (e) { setMessage(AI_NETWORK_ERROR); } finally { setIsOptimizing(false); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Scheduled publishing needs a valid future datetime before anything is sent.
    let scheduledIso: string | null = null;
    if (publishAction === 'scheduled') {
      const when = scheduledAt ? new Date(scheduledAt) : null;
      if (!when || Number.isNaN(when.getTime())) {
        setMessage('Error: Scheduled प्रकाशन के लिए तिथि/समय चुनें।');
        return;
      }
      if (when.getTime() <= Date.now()) {
        setMessage('Error: Scheduled समय भविष्य का होना चाहिए।');
        return;
      }
      scheduledIso = when.toISOString();
    }

    setMessage('Submitting...');

    try {
      const url = postId ? `/posts/${postId}` : '/posts';
      const method = postId ? 'PUT' : 'POST';

      const payload: Record<string, any> = {
        title, slug, content,
        category_id: categoryId,
        cover_image_url: coverImageUrl,
        seo_score: seoScore,
        meta_data: JSON.stringify(metaData),
        faqs: JSON.stringify(faqs),
        status: publishAction === 'draft'
          ? 'Draft'
          : publishAction === 'scheduled'
            ? 'Scheduled'
          // Regular authors submit for review; the backend queues the AI
          // review for every submission that resolves to Pending Review.
            : user?.isSuperAdmin ? 'Published' : 'Pending Review'
      };
      if (scheduledIso) payload.scheduled_at = scheduledIso;
      if (tagsDirty) payload.tags = parseTagsInput(tagsInput);

      const res = await vartalekhFetch(url, {
        method: method,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      
      if (res.ok) {
        const resultData: any = await res.json().catch(() => null);
        const resultStatus = resultData?.status || resultData?.post?.status;
        if (resultStatus === 'Scheduled') {
          setMessage('लेख निर्धारित समय पर प्रकाशित होगा। Redirecting...');
        } else if (resultStatus === 'Draft') {
          setMessage('ड्राफ़्ट सहेजा गया। Redirecting...');
        } else if (resultStatus === 'Pending Review') {
          setMessage('पोस्ट समीक्षा के लिए भेजी गई है। Admin के approve करने तक यह Pending Review रहेगी। Redirecting...');
        } else if (resultStatus === 'Published') {
          setMessage('Post published successfully! Redirecting...');
        } else if (user?.isSuperAdmin) {
          setMessage('Post published successfully! Redirecting...');
        } else {
          setMessage('पोस्ट समीक्षा के लिए भेजी गई है। Admin के approve करने तक यह Pending Review रहेगी। Redirecting...');
        }
        
        // Clear state
        setTitle(''); setSlug(''); setContent(''); setCategoryId('');
        setPostId(null);
        setPublishAction('submit'); setScheduledAt('');
        setTagsInput(''); setTagsDirty(false);
        
        // Redirect after short delay
        setTimeout(() => {
          router.push('/dashboard/posts');
        }, 1500);
      } else {
        const text = await res.text();
        let errorMsg = 'Submission failed.';
        try {
          const errData = JSON.parse(text);
          errorMsg = errData.error || errorMsg;
        } catch(e) {
          errorMsg = text;
        }
        setMessage(`Error: ${errorMsg}`);
      }
    } catch (error) {
      setMessage('An unexpected error occurred during submission.');
    }
  };

  if (loading) return <EditorSkeleton label="एडिटर लोड हो रहा है…" />;

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-background text-foreground font-sans selection:bg-purple-200">
      <DashboardSidebar user={user} />

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="h-16 border-b border-line flex items-center justify-between px-8 bg-surface/80 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <h2 className="text-sm font-bold tracking-tight text-foreground">Editorial Workspace</h2>
            {isSaving && (
              <span className="flex items-center gap-1.5 text-[10px] bg-amber-50 text-amber-600 px-2 py-0.5 rounded-full font-bold animate-pulse">
                <Loader2 size={10} className="animate-spin" />
                Auto-saving...
              </span>
            )}
            {!isSaving && lastSaved && (
              <span className="text-[10px] text-muted font-medium italic">
                Saved at {lastSaved.toLocaleTimeString()}
              </span>
            )}
          </div>
          <Link href="/" className="text-sm font-semibold text-purple-600 hover:text-purple-800 transition-colors">View Live Site &rarr;</Link>
        </header>

        <div className="flex-1 overflow-y-auto p-8 md:p-12">
          <div className="max-w-4xl mx-auto">
            {usernameReady === false && (
              <div className="mb-8 bg-surface border border-purple-200 rounded-2xl p-6 shadow-sm">
                <p className="font-bold text-foreground mb-1">लिखने से पहले अपना publisher नाम (@username) तय करें — यही आपकी पहचान होगी</p>
                <p className="text-sm text-muted mb-4">3–30 अक्षर, केवल छोटे अक्षर, अंक, _ और -।</p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={publisherName}
                    onChange={(e) => setPublisherName(e.target.value.toLowerCase().replace(/[@\s]+/g, ''))}
                    maxLength={30}
                    placeholder="e.g. jules_architect"
                    className="flex-1 bg-surface border border-line-strong rounded-xl px-4 py-2.5 text-foreground focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors font-medium text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleSavePublisherName}
                    disabled={savingPublisherName || !publisherName.trim()}
                    className="inline-flex items-center justify-center gap-2 bg-foreground text-accent-contrast px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-purple-600 transition-colors disabled:opacity-50"
                  >
                    {savingPublisherName ? 'सहेजा जा रहा है…' : 'नाम सहेजें'}
                  </button>
                </div>
                {publisherNameMsg && <p className="mt-3 text-sm text-red-600 font-medium">{publisherNameMsg}</p>}
              </div>
            )}
            {usernameReady && publisherNameSaved && (
              <div className="mb-8 p-4 rounded-xl border bg-green-50 text-green-800 border-green-200 text-sm font-medium">
                Publisher नाम सहेजा गया — अब आप अपना लेख प्रकाशित कर सकते हैं।
              </div>
            )}
            <div className="flex items-center justify-between mb-8 border-b border-line pb-4">
              <div>
                <h3 className="text-3xl font-bold tracking-tight font-space">Draft Editor</h3>
              </div>
              <button 
                onClick={() => setShowAiModal(true)}
                className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-accent-contrast px-5 py-2.5 rounded-xl font-bold text-sm transition-colors shadow-sm hover:shadow-md"
              >
                <Sparkles size={16} />
                Generate with AI
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-8 bg-surface p-8 rounded-2xl border border-surface-2 shadow-sm">
              {clarificationReason && (
                <div className="p-4 rounded-xl bg-orange-50 border border-orange-200 text-sm text-orange-800">
                  <span className="font-bold">AI समीक्षा — सुधार आवश्यक:</span> {clarificationReason}
                  <span className="block text-xs mt-1 text-orange-600">सुधार करके फिर Publish भेजें — AI पुनः जाँच करेगा।</span>
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-text-soft">Article Title</label>
                  <input 
                    required 
                    type="text" 
                    value={title} 
                    onChange={e => {
                      setTitle(e.target.value);
                      if (!slug) setSlug(slugify(e.target.value));
                    }} 
                    className="w-full bg-surface border border-line-strong rounded-xl px-4 py-3 text-foreground focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors font-medium sm:text-sm"
                    placeholder="Enter Title..."
                  />
                </div>
                
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-text-soft">URL Slug</label>
                  <input 
                    required 
                    type="text" 
                    value={slug} 
                    onChange={e => setSlug(e.target.value)} 
                    className="w-full bg-background border border-line-strong rounded-xl px-4 py-3 text-foreground focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors font-mono text-sm"
                    placeholder="article-url-slug"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-text-soft">Category</label>
                <select 
                  required 
                  value={categoryId} 
                  onChange={e => setCategoryId(e.target.value)} 
                  className="w-full bg-surface border border-line-strong rounded-xl px-4 py-3 text-foreground focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors font-medium text-sm"
                >
                  <option value="" disabled>Select Category</option>
                  {categories.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-text-soft">Tags / टैग</label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={e => { setTagsInput(e.target.value); setTagsDirty(true); }}
                  placeholder="technology, india, स्वास्थ्य"
                  className="w-full bg-surface border border-line-strong rounded-xl px-4 py-3 text-foreground focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors font-medium sm:text-sm"
                />
                <p className="text-xs text-muted">अल्पविराम (comma) से अलग करके कई टैग लिख सकते हैं।</p>
              </div>

              {/* Featured Image Section */}
              <div className="space-y-4">
                <label className="text-sm font-semibold text-text-soft block">Featured Cover Image</label>
                
                {coverImageUrl ? (
                  <div className="relative rounded-2xl overflow-hidden border border-line group aspect-video bg-surface-2">
                    <Image src={coverImageUrl} alt="Cover Preview" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" unoptimized />
                    <div className="absolute inset-0 bg-foreground/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4">
                      <button 
                        type="button"
                        onClick={() => setCoverImageUrl('')}
                        className="bg-red-500 text-accent-contrast p-2 rounded-full hover:bg-red-600 transition-colors"
                      >
                        <CloseIcon size={20} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className="flex flex-col items-center justify-center gap-3 p-8 border-2 border-dashed border-line rounded-2xl hover:border-purple-400 hover:bg-purple-50/30 transition-all cursor-pointer group">
                      <div className="p-3 bg-background rounded-xl text-muted group-hover:text-purple-600 group-hover:bg-purple-50 transition-colors">
                        {isUploading ? <Loader2 className="animate-spin" size={24} /> : <Upload size={24} />}
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-bold text-text-soft">Upload Manually</p>
                        <p className="text-xs text-muted mt-1">PNG, JPG up to 5MB</p>
                      </div>
                      <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} disabled={isUploading || isGeneratingImage} />
                    </label>

                    <button
                      type="button"
                      onClick={handleGenerateImage}
                      disabled={isUploading || isGeneratingImage || !title}
                      className="flex flex-col items-center justify-center gap-3 p-8 border-2 border-dashed border-line rounded-2xl hover:border-indigo-400 hover:bg-indigo-50/30 transition-all group disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <div className="p-3 bg-background rounded-xl text-muted group-hover:text-indigo-600 group-hover:bg-indigo-50 transition-colors">
                        {isGeneratingImage ? <Loader2 className="animate-spin" size={24} /> : <Wand2 size={24} />}
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-bold text-text-soft text-left">Magic Generate</p>
                        <p className="text-xs text-muted mt-1">AI-powered illustration</p>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-text-soft flex justify-between">
                  <span>Content Body</span>
                </label>
                <div className="bg-surface text-foreground border border-line-strong rounded-xl overflow-hidden">
                  <ReactQuill 
                    theme="snow" 
                    value={content} 
                    onChange={setContent} 
                    className="font-medium [&_.ql-toolbar]:border-x-0 [&_.ql-toolbar]:border-t-0 [&_.ql-toolbar]:border-line [&_.ql-toolbar]:bg-background [&_.ql-container]:border-0 [&_.ql-editor]:min-h-80 [&_.ql-editor]:max-h-[60vh] [&_.ql-editor]:overflow-y-auto"
                    modules={{
                      toolbar: [
                        [{ 'header': [1, 2, 3, false] }],
                        ['bold', 'italic', 'underline', 'strike', 'blockquote'],
                        [{'list': 'ordered'}, {'list': 'bullet'}],
                        ['link', 'image'],
                        ['clean']
                      ],
                    }}
                  />
                </div>
              </div>

              {/* SEO & FAQ Enhanced Section */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-8 border-t border-surface-2">
                {/* SEO Optimization */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                      <Sparkles size={16} className="text-amber-500" />
                      SEO Analysis
                    </h4>
                    <button 
                      type="button"
                      onClick={handleOptimizeSEO}
                      disabled={isOptimizing || !content}
                      className="text-[10px] font-bold text-purple-600 hover:text-purple-800 uppercase tracking-widest disabled:opacity-50"
                    >
                      {isOptimizing ? 'Analyzing...' : 'Auto-Optimize'}
                    </button>
                  </div>

                  <div className="bg-background rounded-2xl p-6 border border-surface-2 space-y-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-muted uppercase tracking-widest">SEO Score</span>
                      <span className={`text-lg font-black ${seoScore > 80 ? 'text-green-600' : seoScore > 50 ? 'text-amber-600' : 'text-red-500'}`}>
                        {seoScore}%
                      </span>
                    </div>
                    <div className="w-full bg-line h-2 rounded-full overflow-hidden">
                      <div className="bg-purple-600 h-full transition-all duration-1000" style={{ width: `${seoScore}%` }}></div>
                    </div>

                    <div className="space-y-3 pt-2">
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-muted uppercase tracking-widest">Meta Title</span>
                        <input 
                          type="text" 
                          value={metaData.title}
                          onChange={e => setMetaData({...metaData, title: e.target.value})}
                          placeholder="Optimized meta title..."
                          className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-xs font-medium focus:ring-1 focus:ring-purple-500 outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-muted uppercase tracking-widest">Meta Description</span>
                        <textarea 
                          rows={2}
                          value={metaData.description}
                          onChange={e => setMetaData({...metaData, description: e.target.value})}
                          placeholder="SEO meta description..."
                          className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-xs font-medium focus:ring-1 focus:ring-purple-500 outline-none resize-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* FAQ Generation */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                      <FileText size={16} className="text-blue-500" />
                      Article FAQs
                    </h4>
                    <button 
                      type="button"
                      onClick={handleGenerateFAQs}
                      disabled={isOptimizing || !content}
                      className="text-[10px] font-bold text-purple-600 hover:text-purple-800 uppercase tracking-widest disabled:opacity-50"
                    >
                      {isOptimizing ? 'Generating...' : 'Auto-Generate'}
                    </button>
                  </div>

                  <div className="bg-background rounded-2xl p-6 border border-surface-2 space-y-4 min-h-[200px]">
                    {faqs.length > 0 ? (
                      <div className="space-y-4">
                        {faqs.map((faq, idx) => (
                          <div key={idx} className="bg-surface p-3 rounded-xl border border-surface-2 shadow-sm">
                            <p className="text-[11px] font-bold text-foreground mb-1">Q: {faq.question}</p>
                            <p className="text-[10px] text-muted leading-relaxed italic">{faq.answer}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-8 text-center text-muted">
                        <p className="text-[10px] font-bold uppercase tracking-widest mb-2">No FAQs Yet</p>
                        <p className="text-[9px] leading-relaxed">Click auto-generate to create structured FAQs from your content.</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-8 border-t border-surface-2 space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-text-soft">Publish Action / प्रकाशन विकल्प</label>
                  <select
                    value={publishAction}
                    onChange={e => setPublishAction(e.target.value as 'submit' | 'draft' | 'scheduled')}
                    className="w-full bg-surface border border-line-strong rounded-xl px-4 py-3 text-foreground focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors font-medium text-sm"
                  >
                    <option value="submit">{user?.isSuperAdmin ? 'Publish Now / अभी प्रकाशित करें' : 'Submit for Review / समीक्षा के लिए भेजें'}</option>
                    <option value="draft">Save as Draft / ड्राफ़्ट सहेजें</option>
                    <option value="scheduled">Scheduled / निर्धारित समय पर प्रकाशित करें</option>
                  </select>
                </div>

                {publishAction === 'scheduled' && (
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-text-soft">Scheduled date &amp; time / प्रकाशन तिथि-समय</label>
                    <input
                      required
                      type="datetime-local"
                      value={scheduledAt}
                      onChange={e => setScheduledAt(e.target.value)}
                      className="w-full bg-surface border border-line-strong rounded-xl px-4 py-3 text-foreground focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors font-medium sm:text-sm"
                    />
                    <p className="text-xs text-muted">लेख केवल भविष्य के चुने गए समय पर प्रकाशित होगा।</p>
                  </div>
                )}
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  disabled={publishAction !== 'draft' && !usernameReady}
                  className="w-full flex items-center justify-center gap-2 bg-foreground text-accent-contrast py-3 px-4 rounded-xl hover:bg-purple-600 font-bold text-sm transition-colors shadow-sm hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Send size={18} />
                  {publishAction === 'draft'
                    ? 'Save as Draft'
                    : publishAction === 'scheduled'
                      ? 'Schedule Article'
                      : user?.isSuperAdmin ? 'Publish Now' : 'Submit for Review'}
                </button>
                {publishAction !== 'draft' && !usernameReady && (
                  <p className="mt-3 text-center text-xs text-muted">पहले ऊपर अपना publisher नाम तय करें, फिर लेख प्रकाशित करें।</p>
                )}
              </div>
            </form>
            
            {message && (
              <div className={`mt-8 p-4 rounded-xl text-sm font-medium border ${message.includes('Error') ? 'bg-red-50 text-red-800 border-red-200' : 'bg-green-50 text-green-800 border-green-200'}`}>
                <p className="text-center">{message}</p>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* AI Modal */}
      {showAiModal && (
        <div className="fixed inset-0 bg-foreground/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-surface rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden border border-surface-2">
            <div className="p-6 border-b border-surface-2 flex justify-between items-center bg-background">
              <h3 className="text-xl font-bold tracking-tight font-space flex items-center gap-2 text-foreground">
                <Sparkles className="text-purple-600" />
                VartaAI <span className="text-[10px] bg-purple-100 text-purple-600 px-2 py-0.5 rounded-full uppercase tracking-widest font-black">Hindi Editorial Grade</span>
              </h3>
              <button onClick={() => setShowAiModal(false)} className="text-muted hover:text-text-soft transition-colors">
                ✕
              </button>
            </div>
            <div className="p-8 space-y-6">
              <p className="text-sm font-medium text-muted">Describe the Hindi article you want to write. Our AI will generate a professional-grade, long-form draft with automated titles and SEO slugs.</p>
              <textarea 
                rows={5}
                value={aiPrompt}
                onChange={e => setAiPrompt(e.target.value)}
                placeholder="उदाहण: आधुनिक जीवनशैली में आयुर्वेद के लाभों पर एक विस्‍तृत लेख लिखें..."
                className="w-full bg-background border border-line-strong rounded-xl px-4 py-3 text-foreground focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors resize-none font-medium sm:text-sm"
              />
              <button 
                onClick={handleGenerateAI}
                disabled={isGenerating || !aiPrompt}
                className="w-full flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-accent-contrast py-3 px-4 rounded-xl font-bold text-sm transition-colors shadow-sm"
              >
                {isGenerating ? <Loader2 className="animate-spin" size={18} /> : <Sparkles size={18} />}
                {isGenerating ? 'GENERATING DRAFT...' : 'GENERATE CONTENT'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

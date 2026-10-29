'use client';

import React, { useState } from 'react';
import {
  Video,
  Users,
  Hand,
  Send,
  CheckCircle2,
  BarChart2,
  MessageSquare,
  HelpCircle,
  Sparkles,
  Radio,
  Smile,
} from 'lucide-react';
import { LiveSession } from '@/lib/lmsData';
import confetti from 'canvas-confetti';

interface LiveVedikaViewProps {
  sessions: LiveSession[];
}

export const LiveVedikaView: React.FC<LiveVedikaViewProps> = ({ sessions }) => {
  const currentLive = sessions.find((s) => s.isLive) || sessions[0];
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [selectedPollOption, setSelectedPollOption] = useState<number | null>(null);
  const [pollVoted, setPollVoted] = useState(false);
  const [pollData, setPollData] = useState(currentLive.activePoll);

  const [chatMessages, setChatMessages] = useState([
    {
      id: 'm1',
      sender: 'आचार्य पं. धीरेन्द्र त्रिपाठी',
      role: 'acharya',
      text: 'सर्वेभ्यो नमः! आज के सत्र में हम अयनचलन और ध्रुव तारे के वेध पर चर्चा करेंगे।',
      time: '19:30',
    },
    {
      id: 'm2',
      sender: 'चिन्मय शर्मा',
      role: 'student',
      text: 'प्रणाम आचार्य जी! क्या आधुनिक 25,920 वर्ष और सूर्य सिद्धान्त के 24,000 वर्ष का अन्तर अयनांश विक्षोभ से है?',
      time: '19:32',
    },
    {
      id: 'm3',
      sender: 'अन्वेषक राहुल',
      role: 'student',
      text: 'ऑडियो और वीडियो अत्यंत स्पष्ट आ रहे हैं।',
      time: '19:33',
    },
  ]);
  const [newChatText, setNewChatText] = useState('');

  const handleVote = (optionId: number) => {
    if (pollVoted || !pollData) return;
    setSelectedPollOption(optionId);
    setPollVoted(true);

    const updatedOptions = pollData.options.map((opt) =>
      opt.id === optionId ? { ...opt, votes: opt.votes + 1 } : opt
    );
    setPollData({
      ...pollData,
      options: updatedOptions,
      totalVotes: pollData.totalVotes + 1,
    });

    confetti({
      particleCount: 30,
      spread: 50,
      origin: { y: 0.8 },
    });
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChatText.trim()) return;

    setChatMessages((prev) => [
      ...prev,
      {
        id: `m_${Date.now()}`,
        sender: 'आदित्य नारायण शर्मा (आप)',
        role: 'student',
        text: newChatText,
        time: new Date().toLocaleTimeString('hi-IN', { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setNewChatText('');
  };

  return (
    <div className="space-y-6">
      {/* Top Header Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between p-6 rounded-2xl bg-gradient-to-r from-slate-900/90 via-slate-900/60 to-amber-950/20 border border-slate-800">
        <div>
          <div className="flex items-center space-x-2">
            <span className="flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
              <span>LIVE VEDIKA</span>
            </span>
            <span className="text-xs text-slate-400">WebRTC Real-Time Classroom</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100 mt-2 font-serif">
            {currentLive.title}
          </h1>
          <p className="text-xs text-slate-400 mt-1">{currentLive.topic}</p>
        </div>

        <div className="mt-4 md:mt-0 flex items-center space-x-3">
          <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300">
            <Users className="w-4 h-4 text-sky-400" />
            <span className="font-semibold">{currentLive.attendeesCount}</span>
            <span className="text-slate-500">उपस्थित</span>
          </div>

          <button
            onClick={() => setIsHandRaised(!isHandRaised)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center space-x-2 transition cursor-pointer ${
              isHandRaised
                ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/30'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
            }`}
          >
            <Hand className={`w-4 h-4 ${isHandRaised ? 'animate-bounce' : ''}`} />
            <span>{isHandRaised ? 'हाथ उठाया गया (कतार: 2)' : 'हाथ उठाएं (Raise Hand)'}</span>
          </button>
        </div>
      </div>

      {/* Main Studio Grid: Video Left, Interactive Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Live Video Canvas */}
        <div className="lg:col-span-2 space-y-4">
          <div className="relative aspect-video w-full rounded-2xl bg-black border border-slate-800 overflow-hidden flex flex-col justify-between p-4 shadow-2xl">
            {/* Live Indicator Overlay */}
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center space-x-2 px-3 py-1 rounded-md bg-black/70 backdrop-blur-md text-amber-400 border border-amber-500/30">
                <Radio className="w-3.5 h-3.5 text-rose-500 animate-pulse" />
                <span>लाइव व्याख्यान कक्ष • {currentLive.acharya}</span>
              </span>
              <span className="px-2.5 py-1 rounded bg-black/60 text-slate-300 text-[11px] font-mono">
                Ultra-Low Latency (48ms)
              </span>
            </div>

            {/* Simulated Live Visual Stream */}
            <div className="text-center my-auto p-6">
              <div className="w-20 h-20 rounded-full bg-amber-500/10 border-2 border-amber-500/40 flex items-center justify-center mx-auto mb-4 animate-pulse">
                <Video className="w-10 h-10 text-amber-400" />
              </div>
              <h3 className="text-base sm:text-lg font-semibold text-slate-200 font-serif">
                {currentLive.acharya} जी का सजीव व्याख्यान प्रसारित हो रहा है
              </h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto mt-2">
                &ldquo;सूर्य सिद्धान्त के मध्यमाधिकार एवं अयनचलन सूत्रों का प्रत्यक्ष गणितीय विश्लेषण...&rdquo;
              </p>
            </div>

            {/* Stream Footer */}
            <div className="flex items-center justify-between text-xs text-slate-400 pt-3 border-t border-slate-800/80 bg-black/40 -mx-4 -mb-4 px-4 py-2">
              <div className="flex items-center space-x-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                <span>WebRTC Secure Link (Live Vedika AppSail & VPS Engine)</span>
              </div>
              <span>गुणवत्ता: 1080p 60fps</span>
            </div>
          </div>

          {/* Interactive Live Instant Poll Widget */}
          {pollData && (
            <div className="p-5 rounded-2xl bg-slate-900/60 border border-amber-500/30 shadow-lg shadow-amber-500/5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-amber-400 flex items-center space-x-1.5">
                  <BarChart2 className="w-4 h-4" />
                  <span>लाइव त्वरित मतदान (Live Poll in Session)</span>
                </span>
                <span className="text-[11px] text-slate-400 font-mono">
                  कुल मत: {pollData.totalVotes}
                </span>
              </div>

              <h4 className="text-sm font-semibold text-slate-100 mb-4">{pollData.question}</h4>

              <div className="space-y-2.5">
                {pollData.options.map((opt) => {
                  const percent = Math.round((opt.votes / pollData.totalVotes) * 100) || 0;
                  const isSelected = selectedPollOption === opt.id;

                  return (
                    <button
                      key={opt.id}
                      onClick={() => handleVote(opt.id)}
                      disabled={pollVoted}
                      className={`relative w-full text-left p-3 rounded-xl border text-xs transition cursor-pointer overflow-hidden ${
                        isSelected
                          ? 'border-amber-500 bg-amber-500/10 text-amber-200 font-semibold'
                          : 'border-slate-800 hover:border-slate-700 bg-slate-950/60 text-slate-300'
                      }`}
                    >
                      {/* Animated Percentage Fill Bar */}
                      {pollVoted && (
                        <div
                          className="absolute inset-y-0 left-0 bg-amber-500/20 transition-all duration-700 -z-0"
                          style={{ width: `${percent}%` }}
                        />
                      )}

                      <div className="relative z-10 flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <span className="w-5 h-5 rounded-full border border-slate-700 flex items-center justify-center text-[10px] text-slate-400">
                            {opt.id}
                          </span>
                          <span>{opt.text}</span>
                        </div>
                        {pollVoted && (
                          <span className="text-xs font-mono font-bold text-amber-300">
                            {percent}% ({opt.votes})
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {pollVoted && (
                <p className="mt-3 text-[11px] text-emerald-400 flex items-center space-x-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>आपका मत दर्ज कर लिया गया है। आचार्य जी शीघ्र विश्लेषण करेंगे।</span>
                </p>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Live Chat & Doubts Stream */}
        <div className="flex flex-col h-[580px] rounded-2xl bg-slate-900/60 border border-slate-800 overflow-hidden">
          {/* Chat Header */}
          <div className="px-4 py-3 border-b border-slate-800 bg-slate-950/40 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200 flex items-center space-x-1.5">
              <MessageSquare className="w-4 h-4 text-sky-400" />
              <span>सजीव विचार-विमर्श (Live Chat)</span>
            </span>
            <span className="text-[10px] text-slate-500">नियम: केवल विषय-सम्बन्धित प्रश्न</span>
          </div>

          {/* Chat Messages Log */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3.5">
            {chatMessages.map((msg) => {
              const isAcharya = msg.role === 'acharya';
              return (
                <div
                  key={msg.id}
                  className={`p-3 rounded-xl text-xs space-y-1 ${
                    isAcharya
                      ? 'bg-amber-500/10 border border-amber-500/25 text-amber-200'
                      : 'bg-slate-950/60 border border-slate-800 text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold flex items-center space-x-1">
                      <span>{msg.sender}</span>
                      {isAcharya && (
                        <span className="px-1.5 py-0.2 rounded bg-amber-500 text-slate-950 font-bold text-[9px]">
                          आचार्य
                        </span>
                      )}
                    </span>
                    <span className="text-[10px] text-slate-500">{msg.time}</span>
                  </div>
                  <p className="leading-relaxed">{msg.text}</p>
                </div>
              );
            })}
          </div>

          {/* Chat Input Box */}
          <form onSubmit={handleSendChat} className="p-3 border-t border-slate-800 bg-slate-950/60">
            <div className="flex items-center space-x-2">
              <input
                type="text"
                value={newChatText}
                onChange={(e) => setNewChatText(e.target.value)}
                placeholder="आचार्य जी से प्रश्न पूछें अथवा विचार साझा करें..."
                className="flex-1 py-2 px-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/40"
              />
              <button
                type="submit"
                className="p-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 transition cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

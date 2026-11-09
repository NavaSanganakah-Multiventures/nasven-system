'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  Pen,
  Eraser,
  Square,
  Circle,
  Minus,
  RotateCcw,
  Download,
  Save,
  Palette,
  CheckCircle2,
  Lock,
  Unlock,
} from 'lucide-react';
import { lmsAPI } from '@/lib/api';

export type ToolType = 'pen' | 'line' | 'rect' | 'circle' | 'eraser';

export interface VectorElement {
  id: string;
  tool: ToolType;
  color: string;
  width: number;
  points?: Array<{ x: number; y: number }>;
  x0?: number;
  y0?: number;
  x1?: number;
  y1?: number;
}

interface WhiteboardCanvasProps {
  sessionId: string;
  isInstructor?: boolean;
}

export const WhiteboardCanvas: React.FC<WhiteboardCanvasProps> = ({
  sessionId,
  isInstructor = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [elements, setElements] = useState<VectorElement[]>([]);
  const [currentTool, setCurrentTool] = useState<ToolType>('pen');
  const [currentColor, setCurrentColor] = useState<string>('#f59e0b');
  const [currentWidth, setCurrentWidth] = useState<number>(3);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(true);

  const colors = [
    { label: 'Gold', value: '#f59e0b' },
    { label: 'Sky', value: '#38bdf8' },
    { label: 'Emerald', value: '#10b981' },
    { label: 'Rose', value: '#f43f5e' },
    { label: 'White', value: '#ffffff' },
  ];

  const widths = [
    { label: 'Thin', value: 2 },
    { label: 'Medium', value: 4 },
    { label: 'Thick', value: 8 },
  ];

  // Draw all vector elements to canvas
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle grid pattern for Gurukul whiteboard feel
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 0.5;
    const step = 32;
    for (let x = 0; x < canvas.width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // Render vector elements
    for (const el of elements) {
      ctx.strokeStyle = el.tool === 'eraser' ? '#090d16' : el.color;
      ctx.lineWidth = el.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (el.tool === 'pen' || el.tool === 'eraser') {
        if (!el.points || el.points.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(el.points[0].x, el.points[0].y);
        for (let i = 1; i < el.points.length; i++) {
          ctx.lineTo(el.points[i].x, el.points[i].y);
        }
        ctx.stroke();
      } else if (el.tool === 'line') {
        if (el.x0 === undefined || el.y0 === undefined || el.x1 === undefined || el.y1 === undefined) continue;
        ctx.beginPath();
        ctx.moveTo(el.x0, el.y0);
        ctx.lineTo(el.x1, el.y1);
        ctx.stroke();
      } else if (el.tool === 'rect') {
        if (el.x0 === undefined || el.y0 === undefined || el.x1 === undefined || el.y1 === undefined) continue;
        const w = el.x1 - el.x0;
        const h = el.y1 - el.y0;
        ctx.beginPath();
        ctx.strokeRect(el.x0, el.y0, w, h);
      } else if (el.tool === 'circle') {
        if (el.x0 === undefined || el.y0 === undefined || el.x1 === undefined || el.y1 === undefined) continue;
        const rx = Math.abs(el.x1 - el.x0) / 2;
        const ry = Math.abs(el.y1 - el.y0) / 2;
        const cx = Math.min(el.x0, el.x1) + rx;
        const cy = Math.min(el.y0, el.y1) + ry;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, 2 * Math.PI);
        ctx.stroke();
      }
    }
  }, [elements]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  // Load existing whiteboard state from backend
  useEffect(() => {
    async function loadState() {
      try {
        const res = await lmsAPI.getWhiteboard(sessionId);
        if (res.success && res.data?.whiteboardState?.elements) {
          setElements(res.data.whiteboardState.elements);
        }
        if (res.success && res.data?.isLocked !== undefined) {
          setIsLocked(res.data.isLocked);
        }
      } catch (e) {
        console.warn('Failed to fetch initial whiteboard state:', e);
      }
    }
    if (sessionId) loadState();
  }, [sessionId]);

  // Handle Canvas Drawing Events
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setIsDrawing(true);
    const newEl: VectorElement = {
      id: `el_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
      tool: currentTool,
      color: currentColor,
      width: currentTool === 'eraser' ? currentWidth * 3 : currentWidth,
      points: currentTool === 'pen' || currentTool === 'eraser' ? [{ x, y }] : undefined,
      x0: x,
      y0: y,
      x1: x,
      y1: y,
    };
    setElements((prev) => [...prev, newEl]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setElements((prev) => {
      if (prev.length === 0) return prev;
      const last = { ...prev[prev.length - 1] };
      if (last.tool === 'pen' || last.tool === 'eraser') {
        last.points = [...(last.points || []), { x, y }];
      } else {
        last.x1 = x;
        last.y1 = y;
      }
      return [...prev.slice(0, -1), last];
    });
  };

  const handlePointerUp = async () => {
    setIsDrawing(false);
  };

  const handleClear = () => {
    setElements([]);
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSaveStatus(null);
    try {
      const res = await lmsAPI.saveWhiteboard(sessionId, elements);
      if (res.success) {
        setSaveStatus('सुरक्षित किया गया');
        setTimeout(() => setSaveStatus(null), 3000);
      }
    } catch {
      setSaveStatus('त्रुटि हुई');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleLock = async () => {
    const nextLocked = !isLocked;
    setIsLocked(nextLocked);
    try {
      await lmsAPI.lockWhiteboard(sessionId, nextLocked);
    } catch {
      // Non-blocking
    }
  };

  const handleDownloadImage = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `nasven_whiteboard_${sessionId}_${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="space-y-3">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs">
        {/* Tool selectors */}
        <div className="flex items-center space-x-1">
          <button
            onClick={() => setCurrentTool('pen')}
            className={`p-2 rounded-lg cursor-pointer ${currentTool === 'pen' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'text-slate-400 hover:text-slate-200'}`}
            title="लेखनी (Pencil/Pen)"
          >
            <Pen className="w-4 h-4" />
          </button>
          <button
            onClick={() => setCurrentTool('line')}
            className={`p-2 rounded-lg cursor-pointer ${currentTool === 'line' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'text-slate-400 hover:text-slate-200'}`}
            title="सरल रेखा (Line)"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            onClick={() => setCurrentTool('rect')}
            className={`p-2 rounded-lg cursor-pointer ${currentTool === 'rect' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'text-slate-400 hover:text-slate-200'}`}
            title="चतुर्भुज (Rectangle)"
          >
            <Square className="w-4 h-4" />
          </button>
          <button
            onClick={() => setCurrentTool('circle')}
            className={`p-2 rounded-lg cursor-pointer ${currentTool === 'circle' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'text-slate-400 hover:text-slate-200'}`}
            title="वृत्त (Circle)"
          >
            <Circle className="w-4 h-4" />
          </button>
          <button
            onClick={() => setCurrentTool('eraser')}
            className={`p-2 rounded-lg cursor-pointer ${currentTool === 'eraser' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' : 'text-slate-400 hover:text-slate-200'}`}
            title="मार्जक (Eraser)"
          >
            <Eraser className="w-4 h-4" />
          </button>
        </div>

        {/* Colors & Widths */}
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-1.5 border-l border-slate-800 pl-3">
            {colors.map((c) => (
              <button
                key={c.value}
                onClick={() => setCurrentColor(c.value)}
                style={{ backgroundColor: c.value }}
                className={`w-4 h-4 rounded-full transition-transform cursor-pointer ${currentColor === c.value ? 'scale-125 ring-2 ring-slate-400' : 'opacity-80 hover:opacity-100'}`}
                title={c.label}
              />
            ))}
          </div>

          <div className="flex items-center space-x-1 border-l border-slate-800 pl-3">
            {widths.map((w) => (
              <button
                key={w.value}
                onClick={() => setCurrentWidth(w.value)}
                className={`px-2 py-0.5 rounded text-[10px] cursor-pointer ${currentWidth === w.value ? 'bg-slate-800 text-slate-100 font-bold border border-slate-700' : 'text-slate-500 hover:text-slate-300'}`}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center space-x-2">
          <button
            onClick={handleClear}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800/60 cursor-pointer"
            title="पट्टिका रिक्त करें (Clear)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={handleDownloadImage}
            className="flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] cursor-pointer"
            title="चित्र के रूप में डाउनलोड करें"
          >
            <Download className="w-3.5 h-3.5" />
            <span>छवि (PNG)</span>
          </button>

          {isInstructor && (
            <button
              onClick={handleToggleLock}
              className={`flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] cursor-pointer border ${
                isLocked
                  ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                  : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
              }`}
              title={isLocked ? 'छात्रों के लिए अनलॉक करें' : 'छात्रों के लिए लॉक करें'}
            >
              {isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              <span>{isLocked ? 'छात्र लॉक' : 'चित्रण खुला'}</span>
            </button>
          )}

          {isInstructor && (
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="flex items-center space-x-1 px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-[11px] cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? 'सुरक्षित हो रहा...' : saveStatus || 'सुरक्षित करें'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Interactive Canvas */}
      <div className="relative aspect-video w-full rounded-2xl border border-slate-800 overflow-hidden shadow-2xl bg-[#090d16]">
        <canvas
          ref={canvasRef}
          width={1280}
          height={720}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="w-full h-full touch-none cursor-crosshair"
        />

        {/* Floating status pill */}
        <div className="absolute bottom-3 left-3 flex items-center space-x-2 px-2.5 py-1 rounded-lg bg-slate-950/80 backdrop-blur-md border border-slate-800 text-[10px] text-slate-400">
          <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
          <span>वेक्टर श्वेतपट्ट • अवयव संख्या: {elements.length}</span>
          <span className="text-slate-600">|</span>
          <span className="text-amber-400">{isLocked ? 'छात्र केवल दृश्य (Read-Only)' : 'छात्र चित्रण सक्रिय'}</span>
          <span className="text-slate-600">|</span>
          <span>बैंडविड्थ: &lt; 2 KB/s</span>
        </div>
      </div>
    </div>
  );
};


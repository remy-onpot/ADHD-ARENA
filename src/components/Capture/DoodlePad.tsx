'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import { 
  Pencil, 
  Eraser, 
  Trash2, 
  Download, 
  Undo,
  Redo,
  Maximize2,
  Minimize2,
  Minus,
  Plus
} from 'lucide-react';

// ============================================
// Types
// ============================================

interface DoodlePadProps {
  className?: string;
}

type Tool = 'pencil' | 'eraser';

interface Point {
  x: number;
  y: number;
}

interface Stroke {
  points: Point[];
  color: string;
  width: number;
  tool: Tool;
}

// ============================================
// Color Palette - Curated
// ============================================

const COLORS = [
  '#ffffff', // White
  '#ef4444', // Red
  '#f97316', // Orange
  '#eab308', // Yellow
  '#22c55e', // Green
  '#06b6d4', // Cyan
  '#3b82f6', // Blue
  '#8b5cf6', // Purple
  '#ec4899', // Pink
];

const BRUSH_SIZES = [2, 4, 8, 12, 20];

// ============================================
// DoodlePad Component
// ============================================

export default function DoodlePad({ className = '' }: DoodlePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Drawing state
  const [isDrawing, setIsDrawing] = useState(false);
  const [tool, setTool] = useState<Tool>('pencil');
  const [color, setColor] = useState('#3b82f6');
  const [brushSize, setBrushSize] = useState(4);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [currentStroke, setCurrentStroke] = useState<Stroke | null>(null);
  const [history, setHistory] = useState<Stroke[][]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Initialize canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size with device pixel ratio for sharp rendering
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    
    ctx.scale(dpr, dpr);
    
    // Set initial canvas style
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    // Fill with dark background
    ctx.fillStyle = 'rgba(18, 18, 26, 0.3)';
    ctx.fillRect(0, 0, rect.width, rect.height);
  }, [isFullscreen]);

  // Draw stroke
  const drawStroke = useCallback((ctx: CanvasRenderingContext2D, stroke: Stroke) => {
    if (stroke.points.length < 2) return;

    ctx.beginPath();
    ctx.strokeStyle = stroke.tool === 'eraser' ? '#12121a' : stroke.color;
    ctx.lineWidth = stroke.width;
    ctx.globalCompositeOperation = 'source-over';

    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);

    // Use quadratic curves for smoother lines
    for (let i = 1; i < stroke.points.length - 1; i++) {
      const midX = (stroke.points[i].x + stroke.points[i + 1].x) / 2;
      const midY = (stroke.points[i].y + stroke.points[i + 1].y) / 2;
      ctx.quadraticCurveTo(
        stroke.points[i].x,
        stroke.points[i].y,
        midX,
        midY
      );
    }

    // Draw last segment
    if (stroke.points.length > 1) {
      const last = stroke.points[stroke.points.length - 1];
      ctx.lineTo(last.x, last.y);
    }

    ctx.stroke();
  }, []);

  // Redraw all strokes
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    
    // Clear canvas
    ctx.clearRect(0, 0, rect.width, rect.height);
    ctx.fillStyle = 'rgba(18, 18, 26, 0.3)';
    ctx.fillRect(0, 0, rect.width, rect.height);

    // Draw all strokes
    strokes.forEach((stroke) => {
      drawStroke(ctx, stroke);
    });

    // Draw current stroke
    if (currentStroke) {
      drawStroke(ctx, currentStroke);
    }
  }, [currentStroke, drawStroke, strokes]);

  // Redraw when strokes change
  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas]);

  // Get mouse/touch position relative to canvas
  const getPoint = (e: React.MouseEvent | React.TouchEvent): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };

    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;

    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = (e as React.MouseEvent).clientX;
      clientY = (e as React.MouseEvent).clientY;
    }

    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  };

  // Start drawing
  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const point = getPoint(e);
    
    setIsDrawing(true);
    setCurrentStroke({
      points: [point],
      color,
      width: brushSize,
      tool,
    });
  };

  // Draw
  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !currentStroke) return;
    e.preventDefault();

    const point = getPoint(e);
    setCurrentStroke({
      ...currentStroke,
      points: [...currentStroke.points, point],
    });
  };

  // Stop drawing
  const stopDrawing = () => {
    if (!isDrawing || !currentStroke) return;

    setIsDrawing(false);
    
    // Save to history before adding new stroke
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push([...strokes]);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);

    // Add current stroke to strokes
    setStrokes([...strokes, currentStroke]);
    setCurrentStroke(null);
  };

  // Clear canvas
  const clearCanvas = () => {
    // Save to history
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push([...strokes]);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);

    setStrokes([]);
    setCurrentStroke(null);
  };

  // Undo
  const undo = () => {
    if (historyIndex > 0) {
      setHistoryIndex(historyIndex - 1);
      setStrokes([...history[historyIndex - 1]]);
    } else if (historyIndex === 0) {
      setHistoryIndex(-1);
      setStrokes([]);
    }
  };

  // Redo
  const redo = () => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex(historyIndex + 1);
      setStrokes([...history[historyIndex + 1]]);
    }
  };

  // Download canvas as image
  const downloadImage = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const link = document.createElement('a');
    link.download = `doodle-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  // Toggle fullscreen
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  // Handle fullscreen change
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  return (
    <div 
      ref={containerRef}
      className={`
        flex flex-col bg-[var(--surface-1)] border border-[var(--surface-3)] rounded-xl overflow-hidden
        ${className}
      `}
    >
      {/* Toolbar - Simplified */}
      <div className="flex items-center justify-between p-2 border-b border-[var(--surface-3)] bg-[var(--surface-2)]">
        {/* Left: Tools */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => setTool('pencil')}
            className={`
              p-2 rounded-lg transition-all
              ${tool === 'pencil' 
                ? 'bg-indigo-600 text-white' 
                : 'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)] hover:bg-[var(--surface-3)]'
              }
            `}
            title="Pencil"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            onClick={() => setTool('eraser')}
            className={`
              p-2 rounded-lg transition-all
              ${tool === 'eraser' 
                ? 'bg-indigo-600 text-white' 
                : 'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)] hover:bg-[var(--surface-3)]'
              }
            `}
            title="Eraser"
          >
            <Eraser className="w-4 h-4" />
          </button>
        </div>

        {/* Center: Brush Size */}
        <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--surface-3)]">
          <button
            onClick={() => setBrushSize(Math.max(2, brushSize - 2))}
            className="p-1 text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
          >
            <Minus className="w-3 h-3" />
          </button>
          <div className="flex items-center gap-0.5">
            {BRUSH_SIZES.map((size) => (
              <button
                key={size}
                onClick={() => setBrushSize(size)}
                className={`
                  w-5 h-5 rounded flex items-center justify-center transition-all
                  ${brushSize === size ? 'bg-indigo-600' : 'hover:bg-[var(--surface-4)]'}
                `}
                title={`${size}px`}
              >
                <div
                  className={`rounded-full ${brushSize === size ? 'bg-white' : 'bg-[var(--text-muted)]'}`}
                  style={{ width: Math.min(size, 10), height: Math.min(size, 10) }}
                />
              </button>
            ))}
          </div>
          <button
            onClick={() => setBrushSize(Math.min(20, brushSize + 2))}
            className="p-1 text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1">
          <button
            onClick={undo}
            disabled={historyIndex < 0}
            className="
              p-2 rounded-lg text-[var(--text-tertiary)] 
              hover:text-[var(--text-secondary)] hover:bg-[var(--surface-3)]
              disabled:opacity-30 disabled:cursor-not-allowed
              transition-all
            "
            title="Undo"
          >
            <Undo className="w-4 h-4" />
          </button>
          <button
            onClick={redo}
            disabled={historyIndex >= history.length - 1}
            className="
              p-2 rounded-lg text-[var(--text-tertiary)] 
              hover:text-[var(--text-secondary)] hover:bg-[var(--surface-3)]
              disabled:opacity-30 disabled:cursor-not-allowed
              transition-all
            "
            title="Redo"
          >
            <Redo className="w-4 h-4" />
          </button>
          <div className="w-px h-5 bg-[var(--surface-3)] mx-1" />
          <button
            onClick={clearCanvas}
            className="
              p-2 rounded-lg text-rose-400 
              hover:text-rose-300 hover:bg-rose-500/10
              transition-all
            "
            title="Clear"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            onClick={downloadImage}
            className="
              p-2 rounded-lg text-emerald-400 
              hover:text-emerald-300 hover:bg-emerald-500/10
              transition-all
            "
            title="Download"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            onClick={toggleFullscreen}
            className="
              p-2 rounded-lg text-[var(--text-tertiary)] 
              hover:text-[var(--text-secondary)] hover:bg-[var(--surface-3)]
              transition-all
            "
            title="Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Color Palette - Compact Row */}
      <div className="flex items-center justify-center gap-1 px-2 py-2 border-b border-[var(--surface-3)] bg-[var(--surface-2)]">
        {COLORS.map((c) => (
          <button
            key={c}
            onClick={() => {
              setColor(c);
              setTool('pencil');
            }}
            className={`
              w-6 h-6 rounded-lg border-2 transition-all
              ${color === c && tool === 'pencil'
                ? 'border-white scale-110 shadow-lg'
                : 'border-transparent hover:scale-105'
              }
            `}
            style={{ backgroundColor: c }}
            title={`Color: ${c}`}
          />
        ))}
      </div>

      {/* Canvas */}
      <div className="flex-1 relative bg-[var(--surface-0)]">
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="
            absolute inset-0 w-full h-full
            cursor-crosshair touch-none
          "
          style={{ 
            backgroundImage: `
              linear-gradient(rgba(51, 65, 85, 0.2) 1px, transparent 1px),
              linear-gradient(90deg, rgba(51, 65, 85, 0.2) 1px, transparent 1px)
            `,
            backgroundSize: '20px 20px'
          }}
        />
      </div>

      {/* Status Bar - Minimal */}
      <div className="flex items-center justify-between px-4 py-2 border-t border-[var(--surface-3)] bg-[var(--surface-2)] text-xs text-[var(--text-muted)]">
        <div className="flex items-center gap-4">
          <span className="capitalize">{tool}</span>
          <span>{brushSize}px</span>
          <span>{strokes.length} strokes</span>
        </div>
        <div 
          className="w-4 h-4 rounded border border-[var(--surface-3)]"
          style={{ backgroundColor: tool === 'eraser' ? '#12121a' : color }}
        />
      </div>
    </div>
  );
}

import { useEffect, useRef, useState, useCallback } from 'react';
import { Camera, CameraOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { DetectionData, OrigamiShape } from '@/hooks/useFactorySimulation';

type DetectionOut = {
  class: string;
  confidence: number;
  box: number[];
};

interface VisionPanelProps {
  detection: DetectionData;
  emergencyStop: boolean;
  cameraOn: boolean;
  onToggleCamera: () => void;
  onShapeDetected?: (shape: OrigamiShape, confidence: number) => void;
}

export function VisionPanel({
  detection,
  emergencyStop,
  cameraOn,
  onToggleCamera,
  onShapeDetected,
}: VisionPanelProps) {
  const canvasRef  = useRef<HTMLCanvasElement>(null);
  const videoRef   = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const streamRef  = useRef<MediaStream | null>(null);

  const [cameraError, setCameraError]     = useState<string | null>(null);
  const [backendStatus, setBackendStatus] = useState<'checking' | 'ready' | 'error'>('checking');
  const [detectionHistory, setDetectionHistory] = useState<
    { target: string; time: string; confidence: number }[]
  >([]);
  const [currentDetections, setCurrentDetections] = useState<DetectionOut[]>([]);

  const isPredictingRef = useRef(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const lastPredictTime = useRef(0);
  const predictRafRef   = useRef<number>(0);
  const drawRafRef      = useRef<number>(0);

  // ✅ FIX: Warna untuk Star, Circle, Rectangle (bukan Square!)
  const colorMap: Record<string, string> = {
    star:      '#f59e0b', // kuning
    circle:    '#10b981', // hijau
    square:    '#3b82f6', // biru
    
    rectangle: '#3b82f6', // fallback
  };

  // Track detection history
  useEffect(() => {
    if (detection.target !== 'None') {
      const now = new Date().toLocaleTimeString('en-US', { hour12: false });
      setDetectionHistory((prev) => {
        const newEntry = { target: detection.target, time: now, confidence: detection.confidence };
        return [newEntry, ...prev].slice(0, 5);
      });
    }
  }, [detection.target, detection.confidence]);

  // --- PREDICTION LOOP ---
  const predict = useCallback(async () => {
    const video = videoRef.current;

    if (!video || !video.videoWidth || !cameraOn) {
      predictRafRef.current = requestAnimationFrame(predict);
      return;
    }

    const now = performance.now();
    if (now - lastPredictTime.current < 333 || isPredictingRef.current) {
      predictRafRef.current = requestAnimationFrame(predict);
      return;
    }

    lastPredictTime.current   = now;
    isPredictingRef.current   = true;
    setIsAnalyzing(true);

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width  = 640;
    tempCanvas.height = 640;
    tempCanvas.getContext('2d')!.drawImage(video, 0, 0, 640, 640);
    const imageDataUrl = tempCanvas.toDataURL('image/jpeg', 0.8);

    const controller = new AbortController();
    const timeoutId  = setTimeout(() => controller.abort(), 2000);

    try {
      const response = await fetch('/api/predict', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ image: imageDataUrl }),
        signal:  controller.signal,
      });

      if (response.ok) {
        const data = await response.json();
        setCurrentDetections(data.detections || []);
        setBackendStatus('ready');

        const top = data.top;
        if (top && top.confidence > 50 && onShapeDetected) {
          // Capitalize first letter: 'circle' -> 'Circle' to match OrigamiShape type
          const shapeName = (top.class.charAt(0).toUpperCase() + top.class.slice(1)) as OrigamiShape;
          onShapeDetected(shapeName, top.confidence);
        }
      } else {
        console.warn(`Backend responded with status: ${response.status}`);
      }
    } catch (error: unknown) {
      if (error instanceof Error && error.name === 'AbortError') {
        console.warn('Prediction timed out');
      } else {
        console.error('Prediction error:', error);
      }
    } finally {
      clearTimeout(timeoutId);
      isPredictingRef.current = false;
      setIsAnalyzing(false);
      predictRafRef.current = requestAnimationFrame(predict);
    }
  }, [cameraOn, onShapeDetected]);

  // --- CAMERA MANAGEMENT ---
  useEffect(() => {
    if (cameraOn) {
      navigator.mediaDevices
        .getUserMedia({ video: { width: 640, height: 480 } })
        .then((stream) => {
          streamRef.current = stream;
          if (videoRef.current) videoRef.current.srcObject = stream;
          setCameraError(null);
        })
        .catch((err) => {
          console.error('Camera access denied:', err);
          setCameraError('Camera not available. Check permissions.');
          onToggleCamera();
        });
    } else {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setCurrentDetections([]);
    }
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      cancelAnimationFrame(predictRafRef.current);
    };
  }, [cameraOn]);

  useEffect(() => {
    if (cameraOn) {
      const timer = setTimeout(() => {
        predictRafRef.current = requestAnimationFrame(predict);
      }, 500);
      return () => {
        clearTimeout(timer);
        cancelAnimationFrame(predictRafRef.current);
      };
    } else {
      cancelAnimationFrame(predictRafRef.current);
    }
  }, [cameraOn, predict]);

  // --- OVERLAY DRAWING ---
  const drawOverlay = useCallback(() => {
    const canvas = overlayRef.current;
    if (!canvas || !cameraOn) {
      drawRafRef.current = requestAnimationFrame(drawOverlay);
      return;
    }

    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10) {
      drawRafRef.current = requestAnimationFrame(drawOverlay);
      return;
    }

    const ctx = canvas.getContext('2d')!;
    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width  = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    const scaleX = rect.width  / 640;
    const scaleY = rect.height / 640;

    currentDetections.forEach((det) => {
      const [x1, y1, x2, y2] = det.box;
      // ✅ FIX: colorMap sekarang include Rectangle
      const color = colorMap[det.class] || '#ffffff';

      ctx.strokeStyle = color;
      ctx.lineWidth   = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(x1 * scaleX, y1 * scaleY, (x2 - x1) * scaleX, (y2 - y1) * scaleY);
      ctx.setLineDash([]);

      const label    = `${det.class} ${det.confidence.toFixed(0)}%`;
      ctx.font       = 'bold 13px monospace';
      const textWidth = ctx.measureText(label).width;
      const labelY   = y1 * scaleY - 20;

      ctx.fillStyle = color;
      ctx.fillRect(x1 * scaleX, labelY, textWidth + 10, 20);
      ctx.fillStyle    = '#000000';
      ctx.textBaseline = 'top';
      ctx.fillText(label, x1 * scaleX + 5, labelY + 4);
    });

    drawRafRef.current = requestAnimationFrame(drawOverlay);
  }, [cameraOn, currentDetections]);

  useEffect(() => {
    drawRafRef.current = requestAnimationFrame(drawOverlay);
    return () => cancelAnimationFrame(drawRafRef.current);
  }, [drawOverlay]);

  // --- BACKEND HEALTH CHECK ---
  useEffect(() => {
    const check = async () => {
      try {
        const res = await fetch('/api/health');
        setBackendStatus(res.ok ? 'ready' : 'error');
      } catch {
        setBackendStatus('error');
      }
    };
    const interval = setInterval(check, 5000);
    check();
    return () => clearInterval(interval);
  }, []);

  // --- FALLBACK CANVAS (Camera OFF) ---
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || cameraOn) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width  = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = '#1a1d23';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(100, 116, 139, 0.15)';
    ctx.lineWidth   = 1;
    for (let x = 0; x < w; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    if (emergencyStop) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.1)';
      ctx.fillRect(0, 0, w, h);
      ctx.font      = '24px monospace';
      ctx.fillStyle = '#ef4444';
      ctx.textAlign = 'center';
      ctx.fillText('SYSTEM HALTED', w / 2, h / 2);
      return;
    }

    const cx = w / 2;
    const cy = h / 2;
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth   = 2;

    // ✅ FIX: simulasi pakai Rectangle bukan Square
    if (detection.target === 'star') {
      drawStar(ctx, cx, cy, 50, 5);
    } else if (detection.target === 'square') {
      ctx.strokeRect(cx - 50, cy - 35, 100, 70);
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, 45, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = '#10b981';
    ctx.lineWidth   = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(cx - 65, cy - 65, 130, 130);
    ctx.setLineDash([]);
  }, [detection, emergencyStop, cameraOn]);

  // --- RENDER ---
  return (
    <div className="flex h-full flex-col rounded-xl border border-white/10 bg-black/20 backdrop-blur-xl overflow-hidden">
      <div className="flex items-center justify-between border-b border-border px-4 py-2">
        <h2 className="text-sm font-medium">Vision Control System</h2>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${
              backendStatus === 'ready'    ? 'bg-green-400 animate-pulse' :
              backendStatus === 'error'    ? 'bg-red-400' :
                                             'bg-yellow-400 animate-pulse'
            }`} />
            <span className="text-[10px] font-mono text-muted-foreground uppercase">
              {backendStatus === 'ready' ? 'Backend OK' :
               backendStatus === 'error' ? 'Backend ERR' : 'Checking...'}
            </span>
          </div>
          <Button
            variant={cameraOn ? 'default' : 'outline'}
            size="sm"
            onClick={onToggleCamera}
            disabled={false}
            className={`gap-1.5 ${cameraOn ? 'bg-green-500 hover:bg-green-600 text-white' : ''}`}
          >
            {cameraOn
              ? <><CameraOff className="h-3.5 w-3.5" /> Stop Feed</>
              : <><Camera    className="h-3.5 w-3.5" /> Start Feed</>}
          </Button>
        </div>
      </div>

      <div className="relative flex-1 bg-black overflow-hidden">
        {cameraOn ? (
          <div className="relative h-full w-full">
            <video
              ref={videoRef} autoPlay playsInline muted
              className="absolute inset-0 w-full h-full object-cover z-0"
            />
            <canvas
              ref={overlayRef}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
              className="pointer-events-none z-10"
            />
            {isAnalyzing && (
              <div className="absolute top-3 left-3 flex items-center gap-2 bg-black/60 px-2.5 py-1 rounded-full border border-white/10 z-20">
                <div className="h-2 w-2 bg-green-400 rounded-full animate-pulse" />
                <span className="text-[10px] text-white font-mono tracking-wider">ANALYZING</span>
              </div>
            )}
            {backendStatus === 'error' && (
              <div className="absolute top-0 inset-x-0 flex items-center justify-center bg-red-600/90 py-1 z-20">
                <span className="text-white text-xs font-mono">
                  ⚠ Backend offline — run: uvicorn server:app --port 8000
                </span>
              </div>
            )}
          </div>
        ) : (
          <canvas ref={canvasRef} className="h-full w-full" />
        )}

        {cameraError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-30">
            <CameraOff className="h-8 w-8 text-red-400 mb-2" />
            <p className="text-sm text-red-400">{cameraError}</p>
            <p className="text-xs text-gray-400 mt-1">Grant camera permissions and try again</p>
          </div>
        )}

        {/* Status overlay bottom-left */}
        <div className="absolute bottom-3 left-3 flex flex-col gap-1 rounded bg-black/70 px-3 py-2 font-mono text-[10px] text-white backdrop-blur-md border border-white/10 z-10">
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">STATUS:</span>
            <span className={cameraOn ? 'text-green-400' : 'text-red-400'}>
              {cameraOn ? 'ONLINE' : 'OFFLINE'}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">TARGET:</span>
            <span className="text-blue-400">{detection.target}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-gray-400">CONF:</span>
            <span className="text-green-400">{detection.confidence.toFixed(1)}%</span>
          </div>
        </div>

        {/* Detection history bottom-right */}
        <div className="absolute bottom-3 right-3 w-44 flex flex-col gap-1 rounded bg-black/70 px-3 py-2 font-mono text-[10px] text-white backdrop-blur-md border border-white/10 max-h-32 overflow-y-auto z-10">
          <span className="text-[10px] font-semibold text-gray-400 border-b border-white/10 pb-1 mb-1">
            DETECTION LOG
          </span>
          {detectionHistory.length === 0 ? (
            <span className="text-gray-500 italic">No detections yet</span>
          ) : (
            detectionHistory.map((item, index) => (
              <div key={index} className="flex items-center gap-1">
                {/* ✅ FIX: icon untuk Rectangle */}
                <span>
                  {item.target === 'star'      ? '★' :
                   item.target === 'square' ? '■' : '●'}
                </span>
                <span className="text-blue-400">{item.target}</span>
                <span className="text-green-400">{item.confidence.toFixed(0)}%</span>
                <span className="ml-auto text-gray-500">{item.time}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, points: number) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? r : r * 0.4;
    const angle  = (Math.PI / points) * i - Math.PI / 2;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
}
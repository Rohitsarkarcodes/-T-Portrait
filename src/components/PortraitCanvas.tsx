import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Upload } from 'lucide-react';
import { PointerState, PortraitSettings } from '../types/portrait';
import {
  buildUnderlayCanvas,
  extractPortraitText,
  renderHighResSnapshot,
  renderPortraitFrame,
  SampledGrid,
  sampleSourceGrid,
} from '../utils/asciiEngine';

export interface PortraitCanvasHandle {
  replayReveal: () => void;
  exportPng: () => void;
  copyAsciiText: () => Promise<boolean>;
}

interface PortraitCanvasProps {
  imageSrc: string;
  webcamActive: boolean;
  webcamStream: MediaStream | null;
  isPlaying: boolean;
  settings: PortraitSettings;
  leftInsetPx: number;
  revealTrigger: number;
  onImageDrop: (file: File) => void;
}

export const PortraitCanvas = forwardRef<PortraitCanvasHandle, PortraitCanvasProps>(
  function PortraitCanvas(
    {
      imageSrc,
      webcamActive,
      webcamStream,
      isPlaying,
      settings,
      leftInsetPx,
      revealTrigger,
      onImageDrop,
    },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const underlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const imageRef = useRef<HTMLImageElement | null>(null);
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const cachedGridRef = useRef<SampledGrid | null>(null);
    const gridDirtyRef = useRef<boolean>(true);
    const underlayDirtyRef = useRef<boolean>(true);

    const [isDragging, setIsDragging] = useState(false);
    const [imageError, setImageError] = useState(false);
    const [reducedMotion, setReducedMotion] = useState(false);

    const timeSecRef = useRef(0);
    const lastFrameTsRef = useRef<number | null>(null);
    const revealStartTsRef = useRef<number | null>(null);
    const revealProgressRef = useRef(0);
    const settingsRef = useRef(settings);
    const isPlayingRef = useRef(isPlaying);
    const webcamActiveRef = useRef(webcamActive);
    const leftInsetRef = useRef(leftInsetPx);

    const pointerRef = useRef<PointerState>({
      x: 0,
      y: 0,
      targetX: 0,
      targetY: 0,
      active: false,
      strength: 0,
      speed: 0,
    });

    settingsRef.current = settings;
    isPlayingRef.current = isPlaying;
    webcamActiveRef.current = webcamActive;

    useEffect(() => {
      if (leftInsetRef.current !== leftInsetPx) {
        leftInsetRef.current = leftInsetPx;
        gridDirtyRef.current = true;
      }
    }, [leftInsetPx]);

    useEffect(() => {
      gridDirtyRef.current = true;
    }, [settings.cellSize]);

    useEffect(() => {
      underlayDirtyRef.current = true;
    }, [
      settings.tint,
      settings.contrast,
      settings.brightness,
      settings.gamma,
      settings.clarity,
    ]);

    useEffect(() => {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      setReducedMotion(mq.matches);
      if (mq.matches) {
        revealProgressRef.current = 1;
      }
      const handleChange = (e: MediaQueryListEvent) => {
        setReducedMotion(e.matches);
      };
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }, []);

    const triggerReveal = useCallback(() => {
      revealStartTsRef.current = performance.now();
      revealProgressRef.current = 0;
    }, []);

    useEffect(() => {
      if (revealTrigger > 0) {
        triggerReveal();
      }
    }, [revealTrigger, triggerReveal]);

    // Load portrait image source
    useEffect(() => {
      if (webcamActive) return;

      let cancelled = false;
      setImageError(false);

      const img = new Image();
      if (imageSrc.startsWith('http://') || imageSrc.startsWith('https://')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        if (cancelled) return;
        imageRef.current = img;
        gridDirtyRef.current = true;
        underlayDirtyRef.current = true;
        if (!reducedMotion) {
          triggerReveal();
        } else {
          revealProgressRef.current = 1;
        }
      };
      img.onerror = () => {
        if (cancelled) return;
        setImageError(true);
      };
      img.src = imageSrc;

      return () => {
        cancelled = true;
      };
    }, [imageSrc, webcamActive, reducedMotion, triggerReveal]);

    // Attach webcam stream to hidden <video>
    useEffect(() => {
      const video = videoRef.current;
      if (!video) return;

      if (webcamActive && webcamStream) {
        video.srcObject = webcamStream;
        video
          .play()
          .then(() => {
            gridDirtyRef.current = true;
            underlayDirtyRef.current = true;
            if (!reducedMotion) {
              triggerReveal();
            } else {
              revealProgressRef.current = 1;
            }
          })
          .catch(() => {
            // Autoplay fallback handled gracefully
          });
      } else {
        video.srcObject = null;
        gridDirtyRef.current = true;
        underlayDirtyRef.current = true;
      }
    }, [webcamActive, webcamStream, reducedMotion, triggerReveal]);

    useImperativeHandle(
      ref,
      () => ({
        replayReveal: () => {
          triggerReveal();
        },
        exportPng: () => {
          const activeSource = webcamActiveRef.current
            ? videoRef.current
            : imageRef.current;
          if (!activeSource) return;

          const snapCanvas = renderHighResSnapshot({
            source: activeSource,
            settings: settingsRef.current,
            mirrorHorizontal: webcamActiveRef.current,
            timeSec: timeSecRef.current,
          });
          if (!snapCanvas) return;

          const fileName = `portrait-${settingsRef.current.mode}.png`;
          const triggerDownload = (href: string, revokeAfter: boolean) => {
            const link = document.createElement('a');
            link.download = fileName;
            link.href = href;
            link.style.display = 'none';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            if (revokeAfter) {
              window.setTimeout(() => URL.revokeObjectURL(href), 1000);
            }
          };

          if (snapCanvas.toBlob) {
            snapCanvas.toBlob((blob) => {
              if (blob) {
                triggerDownload(URL.createObjectURL(blob), true);
              } else {
                triggerDownload(snapCanvas.toDataURL('image/png'), false);
              }
            }, 'image/png');
          } else {
            triggerDownload(snapCanvas.toDataURL('image/png'), false);
          }
        },
        copyAsciiText: async () => {
          const grid = cachedGridRef.current;
          if (!grid) return false;
          const text = extractPortraitText(grid, settingsRef.current);
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              await navigator.clipboard.writeText(text);
              return true;
            }
          } catch {
            // Fall through to execCommand fallback
          }

          try {
            const textarea = document.createElement('textarea');
            textarea.value = text;
            textarea.setAttribute('readonly', '');
            textarea.style.position = 'fixed';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.select();
            const ok = document.execCommand('copy');
            document.body.removeChild(textarea);
            return ok;
          } catch {
            return false;
          }
        },
      }),
      [triggerReveal]
    );

    // Main 60fps requestAnimationFrame loop
    useEffect(() => {
      if (!sampleCanvasRef.current) {
        sampleCanvasRef.current = document.createElement('canvas');
      }
      if (!underlayCanvasRef.current) {
        underlayCanvasRef.current = document.createElement('canvas');
      }

      let rafId = 0;

      const resizeCanvas = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = window.innerWidth;
        const h = window.innerHeight;
        if (
          canvas.width !== Math.round(w * dpr) ||
          canvas.height !== Math.round(h * dpr)
        ) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
          canvas.style.width = `${w}px`;
          canvas.style.height = `${h}px`;
          gridDirtyRef.current = true;
        }
      };

      resizeCanvas();
      window.addEventListener('resize', resizeCanvas);

      const tick = (now: number) => {
        const canvas = canvasRef.current;
        const sampleCanvas = sampleCanvasRef.current;
        const underlayCanvas = underlayCanvasRef.current;
        if (!canvas || !sampleCanvas || !underlayCanvas) {
          rafId = requestAnimationFrame(tick);
          return;
        }

        const dt =
          lastFrameTsRef.current !== null
            ? Math.min(0.05, (now - lastFrameTsRef.current) / 1000)
            : 0.016;
        lastFrameTsRef.current = now;

        if (isPlayingRef.current) {
          timeSecRef.current += dt;
        }

        // Graceful 5.2s slow raindrop descent from top to bottom
        if (revealProgressRef.current < 1) {
          if (revealStartTsRef.current === null) {
            revealStartTsRef.current = now;
          }
          const elapsed = (now - revealStartTsRef.current) / 5200;
          const clamped = Math.min(1, Math.max(0, elapsed));
          const sineEase = 0.5 - 0.5 * Math.cos(clamped * Math.PI);
          revealProgressRef.current = clamped * 0.4 + sineEase * 0.6;
        }

        // Smooth pointer spring & strength decay
        const p = pointerRef.current;
        const lerpFactor = Math.min(1, dt * 16);
        p.x += (p.targetX - p.x) * lerpFactor;
        p.y += (p.targetY - p.y) * lerpFactor;
        const targetStrength = p.active ? 1 : 0;
        p.strength += (targetStrength - p.strength) * Math.min(1, dt * 8);

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const vw = window.innerWidth;
        const vh = window.innerHeight;

        const usingWebcam = webcamActiveRef.current;
        const activeSource = usingWebcam ? videoRef.current : imageRef.current;

        if (activeSource) {
          const videoReady =
            !(activeSource instanceof HTMLVideoElement) ||
            activeSource.readyState >= 2;

          if (
            videoReady &&
            (usingWebcam || gridDirtyRef.current || !cachedGridRef.current)
          ) {
            const sampled = sampleSourceGrid(
              activeSource,
              sampleCanvas,
              vw,
              vh,
              settingsRef.current.cellSize,
              usingWebcam,
              leftInsetRef.current
            );
            if (sampled) {
              cachedGridRef.current = sampled;
              gridDirtyRef.current = false;
            }
          }

          if (
            videoReady &&
            settingsRef.current.clarity > 0.01 &&
            (usingWebcam || underlayDirtyRef.current)
          ) {
            buildUnderlayCanvas({
              source: activeSource,
              underlayCanvas,
              tint: settingsRef.current.tint,
              mirrorHorizontal: usingWebcam,
              contrast: settingsRef.current.contrast,
              brightness: settingsRef.current.brightness,
              gamma: settingsRef.current.gamma,
            });
            underlayDirtyRef.current = false;
          }
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          if (cachedGridRef.current) {
            renderPortraitFrame({
              ctx,
              grid: cachedGridRef.current,
              underlayCanvas,
              viewportWidth: vw,
              viewportHeight: vh,
              settings: settingsRef.current,
              timeSec: timeSecRef.current,
              revealProgress: revealProgressRef.current,
              pointer: p,
              reducedMotion,
            });
          } else {
            ctx.fillStyle = '#050505';
            ctx.fillRect(0, 0, vw, vh);
          }

          ctx.restore();
        }

        rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resizeCanvas);
      };
    }, [reducedMotion]);

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const p = pointerRef.current;
      if (!p.active) {
        p.x = e.clientX;
        p.y = e.clientY;
      }
      p.targetX = e.clientX;
      p.targetY = e.clientY;
      p.active = true;
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const p = pointerRef.current;
      p.x = e.clientX;
      p.y = e.clientY;
      p.targetX = e.clientX;
      p.targetY = e.clientY;
      p.active = true;
    };

    const handlePointerLeave = () => {
      pointerRef.current.active = false;
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (!isDragging) setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.currentTarget.contains(e.relatedTarget as Node)) return;
      setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);

      const file = e.dataTransfer.files?.[0];
      if (file && file.type.startsWith('image/')) {
        onImageDrop(file);
      }
    };

    return (
      <div
        className="relative w-full h-full bg-[#050505] select-none"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerLeave}
          onPointerLeave={handlePointerLeave}
          onPointerCancel={handlePointerLeave}
          className="block w-full h-full touch-none cursor-crosshair"
          aria-label="Interactive Living ASCII Portrait Canvas"
        />

        <video
          ref={videoRef}
          playsInline
          muted
          className="hidden"
          aria-hidden="true"
        />

        {imageError && !webcamActive && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
            <div className="border border-white/10 bg-[#0B0B0D]/90 backdrop-blur-xl rounded-2xl px-6 py-5 text-center max-w-sm">
              <p className="text-sm font-medium text-zinc-200">
                Unable to load portrait image
              </p>
              <p className="text-xs text-zinc-400 mt-1">
                Try dropping another image file onto the stage.
              </p>
            </div>
          </div>
        )}

        {isDragging && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/75 backdrop-blur-md transition-opacity duration-150">
            <div className="border border-white/25 bg-[#0E0E11]/90 rounded-2xl px-8 py-7 flex flex-col items-center gap-3 shadow-2xl">
              <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center text-white">
                <Upload className="w-5 h-5" />
              </div>
              <p className="text-sm font-medium text-white">
                Drop portrait image to synthesize
              </p>
              <p className="text-xs text-zinc-400">
                Supports PNG, JPG, and WebP
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }
);

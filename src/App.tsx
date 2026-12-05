import { useCallback, useEffect, useRef, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { ControlDrawer } from './components/ControlDrawer';
import {
  PortraitCanvas,
  PortraitCanvasHandle,
} from './components/PortraitCanvas';
import { PortraitSettings } from './types/portrait';
import { DEFAULT_PORTRAIT_SRC, DEFAULT_SETTINGS } from './utils/asciiEngine';

export default function App() {
  const canvasHandleRef = useRef<PortraitCanvasHandle | null>(null);
  const customObjectUrlRef = useRef<string | null>(null);
  const webcamStreamRef = useRef<MediaStream | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const [imageSrc, setImageSrc] = useState<string>(DEFAULT_PORTRAIT_SRC);
  const [isCustomSource, setIsCustomSource] = useState<boolean>(false);
  const [settings, setSettings] = useState<PortraitSettings>(DEFAULT_SETTINGS);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [revealTrigger, setRevealTrigger] = useState<number>(0);

  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [drawerOpen, setDrawerOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  const [webcamActive, setWebcamActive] = useState<boolean>(false);
  const [webcamLoading, setWebcamLoading] = useState<boolean>(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const [webcamStream, setWebcamStream] = useState<MediaStream | null>(null);

  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const stopWebcam = useCallback(() => {
    if (webcamStreamRef.current) {
      webcamStreamRef.current.getTracks().forEach((track) => track.stop());
      webcamStreamRef.current = null;
    }
    setWebcamStream(null);
    setWebcamActive(false);
  }, []);

  useEffect(() => {
    return () => {
      if (webcamStreamRef.current) {
        webcamStreamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (customObjectUrlRef.current) {
        URL.revokeObjectURL(customObjectUrlRef.current);
      }
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleToggleWebcam = useCallback(async () => {
    if (webcamActive) {
      stopWebcam();
      setWebcamError(null);
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setWebcamError('Camera access is not supported in this browser.');
      return;
    }

    setWebcamLoading(true);
    setWebcamError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      webcamStreamRef.current = stream;
      setWebcamStream(stream);
      setWebcamActive(true);
    } catch (err) {
      const message =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Camera permission was denied. Allow camera access in your browser settings to use Live Webcam.'
          : 'Unable to access camera. Check that a webcam is connected and available.';
      setWebcamError(message);
      stopWebcam();
    } finally {
      setWebcamLoading(false);
    }
  }, [webcamActive, stopWebcam]);

  const handleRestoreDefault = useCallback(() => {
    stopWebcam();
    setWebcamError(null);
    if (customObjectUrlRef.current) {
      URL.revokeObjectURL(customObjectUrlRef.current);
      customObjectUrlRef.current = null;
    }
    setIsCustomSource(false);
    setImageSrc(DEFAULT_PORTRAIT_SRC);
  }, [stopWebcam]);

  const handleUploadFile = useCallback(
    (file: File) => {
      stopWebcam();
      setWebcamError(null);
      if (customObjectUrlRef.current) {
        URL.revokeObjectURL(customObjectUrlRef.current);
      }
      const nextUrl = URL.createObjectURL(file);
      customObjectUrlRef.current = nextUrl;
      setIsCustomSource(true);
      setImageSrc(nextUrl);
    },
    [stopWebcam]
  );

  const handleUpdateSettings = useCallback((patch: Partial<PortraitSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
  }, []);

  const handleReplayReveal = useCallback(() => {
    setRevealTrigger((n) => n + 1);
  }, []);

  const handleDownloadPng = useCallback(() => {
    canvasHandleRef.current?.exportPng();
  }, []);

  const handleCopyAscii = useCallback(async () => {
    const ok = await canvasHandleRef.current?.copyAsciiText();
    if (ok) {
      setCopied(true);
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'BUTTON')
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      } else if (e.key === 'r' || e.key === 'R') {
        handleReplayReveal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleReplayReveal]);

  const leftInsetPx = isDesktop && drawerOpen ? 352 : 0;

  return (
    <div className="relative w-screen h-dvh overflow-hidden bg-[#050505] text-[#F4F4F5]">
      {/* Minimalist Top Floating HUD */}
      <header className="fixed top-0 inset-x-0 z-20 pointer-events-none px-4 sm:px-5 py-3.5 flex items-center justify-between md:justify-start gap-4">
        <button
          type="button"
          onClick={() => setDrawerOpen((prev) => !prev)}
          aria-expanded={drawerOpen}
          className="pointer-events-auto min-h-[38px] px-3.5 py-2 rounded-lg bg-[#0B0B0E]/85 hover:bg-[#141418]/95 backdrop-blur-xl border border-white/10 text-xs font-medium text-zinc-100 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-300" />
          <span>{drawerOpen ? 'Hide Controls' : 'Show Controls'}</span>
        </button>

        <h1 className="pointer-events-auto text-[15px] font-semibold tracking-wide text-zinc-100 whitespace-nowrap shrink-0">
          ㅂ 日 い Σ T い
        </h1>
      </header>

      {/* Interactive 60fps Canvas Stage */}
      <main className="w-full h-full">
        <PortraitCanvas
          ref={canvasHandleRef}
          imageSrc={imageSrc}
          webcamActive={webcamActive}
          webcamStream={webcamStream}
          isPlaying={isPlaying}
          settings={settings}
          leftInsetPx={leftInsetPx}
          revealTrigger={revealTrigger}
          onImageDrop={handleUploadFile}
        />
      </main>

      {/* Collapsible Glassmorphic Control Drawer */}
      <ControlDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onResetSettings={handleResetSettings}
        isCustomSource={isCustomSource}
        onRestoreDefault={handleRestoreDefault}
        onUploadFile={handleUploadFile}
        webcamActive={webcamActive}
        webcamLoading={webcamLoading}
        webcamError={webcamError}
        onToggleWebcam={handleToggleWebcam}
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying((prev) => !prev)}
        onReplayReveal={handleReplayReveal}
        onDownloadPng={handleDownloadPng}
        onCopyAscii={handleCopyAscii}
        copied={copied}
      />
    </div>
  );
}

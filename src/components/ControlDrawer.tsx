import React, { useRef } from 'react';
import {
  Camera,
  CameraOff,
  Check,
  Copy,
  Download,
  Pause,
  Play,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import {
  ColorTintId,
  PortraitSettings,
  RenderMode,
} from '../types/portrait';
import {
  COLOR_TINTS,
  DEFAULT_CUSTOM_NUMBERS,
  DEFAULT_CUSTOM_TEXT,
} from '../utils/asciiEngine';
import { sanitizePatternInput } from '../utils/security';

interface ControlDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  settings: PortraitSettings;
  onUpdateSettings: (patch: Partial<PortraitSettings>) => void;
  onResetSettings: () => void;
  isCustomSource: boolean;
  onRestoreDefault: () => void;
  onUploadFile: (file: File) => void;
  uploadError: string | null;
  webcamActive: boolean;
  webcamLoading: boolean;
  webcamError: string | null;
  onToggleWebcam: () => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onReplayReveal: () => void;
  onDownloadPng: () => void;
  onCopyAscii: () => void;
  copied: boolean;
}

const RENDER_MODES: { id: RenderMode; label: string }[] = [
  { id: 'ascii', label: 'Text & Numbers' },
  { id: 'halftone', label: 'Halftone Dots' },
  { id: 'binary', label: 'Numbers Only' },
  { id: 'blocks', label: 'Minimal Blocks' },
  { id: 'relief3d', label: '3D Relief Box' },
];

const TINT_ORDER: ColorTintId[] = ['white', 'natural', 'amber', 'cyan', 'matrix'];

export function ControlDrawer({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  onResetSettings,
  isCustomSource,
  onRestoreDefault,
  onUploadFile,
  uploadError,
  webcamActive,
  webcamLoading,
  webcamError,
  onToggleWebcam,
  isPlaying,
  onTogglePlay,
  onReplayReveal,
  onDownloadPng,
  onCopyAscii,
  copied,
}: ControlDrawerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
    }
    e.target.value = '';
  };

  const canCopyAscii = settings.mode === 'ascii' || settings.mode === 'binary';
  // Invert cellSize slider so dragging right increases character density (4px .. 18px)
  const densitySliderValue = 22 - settings.cellSize;

  return (
    <aside
      aria-label="Portrait Controls"
      aria-hidden={!isOpen}
      className={`fixed z-20 transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]
        inset-x-3 bottom-3 max-h-[46dvh]
        md:inset-x-auto md:right-auto md:left-5 md:top-[68px] md:bottom-5 md:w-[320px] md:max-h-none
        ${
          isOpen
            ? 'visible opacity-100 translate-y-0 md:translate-x-0 pointer-events-auto'
            : 'invisible opacity-0 translate-y-4 md:translate-y-0 md:-translate-x-6 pointer-events-none'
        }`}
    >
      <div className="h-full max-h-[46dvh] md:max-h-full flex flex-col bg-[#060608]/38 backdrop-blur-md border border-white/15 rounded-2xl shadow-[0_16px_48px_rgba(0,0,0,0.45)] overflow-hidden [text-shadow:0_1px_2px_rgba(0,0,0,0.8)]">
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-white/10 shrink-0">
          <span className="text-sm font-semibold text-zinc-100 tracking-tight">
            Controls
          </span>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/8 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
            aria-label="Collapse controls"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto hud-scroll px-5 py-4 space-y-5">
          {/* Source Input */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-medium text-zinc-400">Source</h2>
              {(isCustomSource || webcamActive) ? (
                <button
                  type="button"
                  onClick={onRestoreDefault}
                  className="text-xs text-zinc-400 hover:text-white transition-colors focus-visible:outline-none focus-visible:underline"
                >
                  Restore Portrait
                </button>
              ) : (
                <span className="text-xs text-zinc-500">
                  Drop image anywhere
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[40px] px-3 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-zinc-100 flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <Upload className="w-3.5 h-3.5 text-zinc-300" />
                <span>Upload Image</span>
              </button>

              <button
                type="button"
                onClick={onToggleWebcam}
                disabled={webcamLoading}
                className={`min-h-[40px] px-3 py-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                  webcamActive
                    ? 'bg-white text-zinc-950 border-white hover:bg-zinc-200'
                    : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-zinc-100'
                } disabled:opacity-50`}
              >
                {webcamActive ? (
                  <>
                    <CameraOff className="w-3.5 h-3.5" />
                    <span>Stop Camera</span>
                  </>
                ) : (
                  <>
                    <Camera className="w-3.5 h-3.5 text-zinc-300" />
                    <span>{webcamLoading ? 'Starting...' : 'Live Webcam'}</span>
                  </>
                )}
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Upload portrait image"
            />

            {uploadError && (
              <p className="text-xs text-amber-300/90 leading-relaxed bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
                {uploadError}
              </p>
            )}

            {webcamError && (
              <p className="text-xs text-amber-300/90 leading-relaxed bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
                {webcamError}
              </p>
            )}
          </section>

          <div className="border-t border-white/8" />

          {/* Render Mode */}
          <section className="space-y-2.5">
            <h2 className="text-xs font-medium text-zinc-400">Render Mode</h2>
            <div className="grid grid-cols-2 gap-1.5">
              {RENDER_MODES.map((m, idx) => {
                const active = settings.mode === m.id;
                const isFullRow = idx === RENDER_MODES.length - 1 && RENDER_MODES.length % 2 === 1;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onUpdateSettings({ mode: m.id })}
                    className={`min-h-[38px] px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                      isFullRow ? 'col-span-2' : ''
                    } ${
                      active
                        ? 'bg-white text-zinc-950'
                        : 'bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09] hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            {(settings.mode === 'ascii' || settings.mode === 'binary') && (
              <div className="pt-1.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="custom-stream-input" className="text-zinc-300">
                    {settings.mode === 'ascii'
                      ? 'Custom Text / Numbers'
                      : 'Custom Numbers'}
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings(
                        settings.mode === 'ascii'
                          ? { customText: DEFAULT_CUSTOM_TEXT }
                          : { customNumbers: DEFAULT_CUSTOM_NUMBERS }
                      )
                    }
                    className="text-[11px] text-zinc-400 hover:text-white transition-colors focus-visible:outline-none focus-visible:underline"
                  >
                    Default
                  </button>
                </div>
                <input
                  id="custom-stream-input"
                  type="text"
                  maxLength={80}
                  value={
                    settings.mode === 'ascii'
                      ? settings.customText
                      : settings.customNumbers
                  }
                  onChange={(e) => {
                    if (settings.mode === 'ascii') {
                      onUpdateSettings({
                        customText: sanitizePatternInput(e.target.value),
                      });
                    } else {
                      const numbersOnly = e.target.value.replace(/[^0-9\s#@<3]/g, '');
                      onUpdateSettings({ customNumbers: numbersOnly });
                    }
                  }}
                  placeholder={
                    settings.mode === 'ascii'
                      ? 'Type any text, numbers, or symbols...'
                      : 'Type custom numbers (e.g. 22 03 5201314)...'
                  }
                  className="w-full min-h-[38px] px-3 py-2 rounded-lg bg-white/[0.06] border border-white/15 focus:border-white/50 text-xs font-mono-tabular text-zinc-100 placeholder:text-zinc-500 focus:outline-none transition-colors"
                />
              </div>
            )}
          </section>

          <div className="border-t border-white/8" />

          {/* Image Tuning */}
          <section className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-medium text-zinc-400">Image Tuning</h2>
              <button
                type="button"
                onClick={onResetSettings}
                className="text-xs text-zinc-400 hover:text-white transition-colors focus-visible:outline-none focus-visible:underline"
              >
                Reset
              </button>
            </div>

            {/* Portrait Clarity */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="slider-clarity" className="text-zinc-300">
                  Portrait Clarity
                </label>
                <span className="font-mono-tabular text-zinc-400">
                  {Math.round(settings.clarity * 100)}%
                </span>
              </div>
              <input
                id="slider-clarity"
                type="range"
                min={0}
                max={0.75}
                step={0.02}
                value={settings.clarity}
                onChange={(e) =>
                  onUpdateSettings({ clarity: parseFloat(e.target.value) })
                }
                className="hud-slider"
              />
            </div>

            {/* Character Density / Scale */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="slider-density" className="text-zinc-300">
                  Character Density
                </label>
                <span className="font-mono-tabular text-zinc-400">
                  {settings.cellSize}px cell
                </span>
              </div>
              <input
                id="slider-density"
                type="range"
                min={4}
                max={18}
                step={1}
                value={densitySliderValue}
                onChange={(e) =>
                  onUpdateSettings({
                    cellSize: 22 - parseInt(e.target.value, 10),
                  })
                }
                className="hud-slider"
              />
            </div>

            {/* Contrast */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="slider-contrast" className="text-zinc-300">
                  Contrast
                </label>
                <span className="font-mono-tabular text-zinc-400">
                  {settings.contrast.toFixed(2)}
                </span>
              </div>
              <input
                id="slider-contrast"
                type="range"
                min={0.5}
                max={2.4}
                step={0.05}
                value={settings.contrast}
                onChange={(e) =>
                  onUpdateSettings({ contrast: parseFloat(e.target.value) })
                }
                className="hud-slider"
              />
            </div>

            {/* Brightness */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="slider-brightness" className="text-zinc-300">
                  Brightness
                </label>
                <span className="font-mono-tabular text-zinc-400">
                  {settings.brightness >= 0 ? '+' : ''}
                  {settings.brightness.toFixed(2)}
                </span>
              </div>
              <input
                id="slider-brightness"
                type="range"
                min={-0.4}
                max={0.4}
                step={0.02}
                value={settings.brightness}
                onChange={(e) =>
                  onUpdateSettings({ brightness: parseFloat(e.target.value) })
                }
                className="hud-slider"
              />
            </div>

            {/* Gamma / Detail */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="slider-gamma" className="text-zinc-300">
                  Gamma / Detail
                </label>
                <span className="font-mono-tabular text-zinc-400">
                  {settings.gamma.toFixed(2)}
                </span>
              </div>
              <input
                id="slider-gamma"
                type="range"
                min={0.4}
                max={2.2}
                step={0.05}
                value={settings.gamma}
                onChange={(e) =>
                  onUpdateSettings({ gamma: parseFloat(e.target.value) })
                }
                className="hud-slider"
              />
            </div>

            {/* Color Tint */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-300">Color Tint</span>
                <span className="text-zinc-400">
                  {COLOR_TINTS[settings.tint].label}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {TINT_ORDER.map((tintId) => {
                  const option = COLOR_TINTS[tintId];
                  const active = settings.tint === tintId;
                  return (
                    <button
                      key={tintId}
                      type="button"
                      onClick={() => onUpdateSettings({ tint: tintId })}
                      aria-label={option.label}
                      title={option.label}
                      className={`h-9 rounded-lg border flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                        active
                          ? 'border-white bg-white/10'
                          : 'border-white/10 bg-white/[0.03] hover:border-white/30'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full"
                        style={
                          tintId === 'natural'
                            ? {
                                background:
                                  'linear-gradient(135deg, #F5B895 0%, #E11D48 50%, #F59E0B 100%)',
                              }
                            : { backgroundColor: option.swatchHex }
                        }
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <div className="border-t border-white/8" />

          {/* Living Motion */}
          <section className="space-y-2.5">
            <h2 className="text-xs font-medium text-zinc-400">
              Motion & Reveal
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onReplayReveal}
                className="min-h-[40px] px-3 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-zinc-100 flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <RotateCcw className="w-3.5 h-3.5 text-zinc-300" />
                <span>Replay Reveal</span>
              </button>

              <button
                type="button"
                onClick={onTogglePlay}
                className="min-h-[40px] px-3 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-zinc-100 flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5 text-zinc-300" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 text-zinc-300" />
                    <span>Play</span>
                  </>
                )}
              </button>
            </div>
          </section>

          <div className="border-t border-white/8" />

          {/* Export */}
          <section className="space-y-2">
            <h2 className="text-xs font-medium text-zinc-400">Export</h2>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onDownloadPng}
                className="min-h-[42px] w-full px-4 py-2 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PNG</span>
              </button>

              {canCopyAscii && (
                <button
                  type="button"
                  onClick={onCopyAscii}
                  className={`min-h-[40px] w-full px-4 py-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
                    copied
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                      : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-zinc-100'
                  }`}
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-zinc-300" />
                      <span>Copy ASCII Text</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </section>
        </div>

        {/* Quiet interaction hint */}
        <div className="px-5 py-2.5 border-t border-white/8 text-[11px] text-zinc-500 shrink-0">
          <span className="truncate block">Move cursor or drag to ripple portrait</span>
        </div>
      </div>
    </aside>
  );
}

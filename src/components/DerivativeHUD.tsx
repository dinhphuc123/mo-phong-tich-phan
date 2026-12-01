import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Code2,
  Pause,
  Play,
  RotateCcw,
  StepForward,
} from 'lucide-react';
import { DerivativeFrameState, DerivativeParams } from '../physics/derivativeProof';
import { DerivativeCameraPreset, DerivProjectedLabel } from '../scene/DerivativeBenchScene';

type DerivDockTab = 'anim' | 'point' | 'view';

interface DerivativeHUDProps {
  frameState: DerivativeFrameState;
  labels: DerivProjectedLabel[];
  params: DerivativeParams;
  isPlaying: boolean;
  speed: number;
  cameraPreset: DerivativeCameraPreset;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onStepStage: () => void;
  onReset: () => void;
  onScrubProgress: (progress: number) => void;
  onChangeSpeed: (speed: number) => void;
  onChangeParams: (next: Partial<DerivativeParams>) => void;
  onSelectCamera: (preset: DerivativeCameraPreset) => void;
  onOpenPythonModal: () => void;
}

export const DerivativeHUD: React.FC<DerivativeHUDProps> = ({
  frameState,
  labels,
  params,
  isPlaying,
  speed,
  cameraPreset,
  isCollapsed,
  onToggleCollapse,
  onTogglePlay,
  onStepStage,
  onReset,
  onScrubProgress,
  onChangeSpeed,
  onChangeParams,
  onSelectCamera,
  onOpenPythonModal,
}) => {
  const [activeTab, setActiveTab] = useState<DerivDockTab>('anim');

  const labelById = Object.fromEntries(labels.map((l) => [l.id, l])) as Record<
    DerivProjectedLabel['id'],
    DerivProjectedLabel | undefined
  >;

  return (
    <>
      {/* Projected 3D Labels */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {labelById.P?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-emerald-300"
            style={{
              left: `${labelById.P.x}px`,
              top: `${labelById.P.y}px`,
              opacity: labelById.P.opacity,
            }}
          >
            P({frameState.x0.toFixed(1)}, {frameState.y0.toFixed(2)})
          </div>
        )}

        {labelById.Q?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-sky-300"
            style={{
              left: `${labelById.Q.x}px`,
              top: `${labelById.Q.y}px`,
              opacity: labelById.Q.opacity,
            }}
          >
            Q
          </div>
        )}

        {labelById.dx?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-sky-300"
            style={{
              left: `${labelById.dx.x}px`,
              top: `${labelById.dx.y}px`,
              opacity: labelById.dx.opacity,
            }}
          >
            Δx = {frameState.dx.toFixed(2)}
          </div>
        )}

        {labelById.dy?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-amber-300"
            style={{
              left: `${labelById.dy.x}px`,
              top: `${labelById.dy.y}px`,
              opacity: labelById.dy.opacity,
            }}
          >
            Δy = {frameState.dy.toFixed(2)}
          </div>
        )}

        {labelById.mDot?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-semibold text-amber-300"
            style={{
              left: `${labelById.mDot.x}px`,
              top: `${labelById.mDot.y}px`,
              opacity: labelById.mDot.opacity,
            }}
          >
            m = {frameState.slope.toFixed(3)}
          </div>
        )}

        {labelById.fPrime?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-red-400"
            style={{
              left: `${labelById.fPrime.x}px`,
              top: `${labelById.fPrime.y}px`,
              opacity: labelById.fPrime.opacity,
            }}
          >
            f&apos;({frameState.x0.toFixed(1)}) = {frameState.exactDerivative.toFixed(1)}
          </div>
        )}
      </div>

      {/* Top-Left Minimal Spec & Live Rate-of-Change Readout */}
      <div className="pointer-events-none fixed top-16 left-5 z-10 max-w-[min(640px,90vw)]">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
          Đạo hàm (Isaac Newton, 1668) — Cát tuyến tiến về Tiếp tuyến
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-300">{frameState.stageLabel}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300 font-mono-tabular">
          <span>
            Δx = <strong className="text-sky-400">{frameState.dx.toFixed(3)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            Δy = <strong className="text-amber-300">{frameState.dy.toFixed(3)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            Δy/Δx ={' '}
            <strong className={frameState.isTangent ? 'text-red-400' : 'text-slate-100'}>
              {frameState.slope.toFixed(3)}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            Giới hạn 2x₀ ={' '}
            <strong className="text-emerald-400">{frameState.exactDerivative.toFixed(2)}</strong>
          </span>
        </div>
      </div>

      {/* Conclusion Highlight Banner */}
      {frameState.conclusionAlpha > 0.05 && (
        <div
          className={`pointer-events-none fixed left-1/2 z-10 -translate-x-1/2 rounded-lg border border-red-500/50 bg-[#0b101b]/95 px-5 py-2 text-center transition-all duration-300 ${
            isCollapsed ? 'bottom-16' : 'bottom-44'
          }`}
          style={{ opacity: frameState.conclusionAlpha }}
        >
          <div className="text-sm sm:text-base font-bold text-red-300 font-mono-tabular">
            f&apos;({frameState.x0.toFixed(1)}) = lim(Δx→0) Δy/Δx = 2({frameState.x0.toFixed(1)}) ={' '}
            {frameState.exactDerivative.toFixed(1)}
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Dock */}
      <div
        className={`fixed bottom-5 left-1/2 z-20 w-[min(920px,94vw)] -translate-x-1/2 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isCollapsed ? 'translate-y-[calc(100%+20px)]' : 'translate-y-0'
        }`}
      >
        <div className="flex justify-center">
          <button
            type="button"
            onClick={onToggleCollapse}
            className="pointer-events-auto flex items-center gap-1.5 rounded-t-lg border border-b-0 border-slate-700/80 bg-[#0b101b]/95 px-3 py-1 text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Phím tắt H"
          >
            {isCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>Hiện điều khiển (H)</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>Ẩn điều khiển (H)</span>
              </>
            )}
          </button>
        </div>

        <div className="pointer-events-auto rounded-xl border border-slate-700/80 bg-[#0b101b]/95 px-4 py-3 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onTogglePlay}
                className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? 'Tạm dừng' : 'Chạy'}</span>
              </button>
              <button
                type="button"
                onClick={onStepStage}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Chuyển sang giai đoạn tiếp theo"
              >
                <StepForward className="h-3.5 w-3.5" />
                <span>Giai đoạn sau</span>
              </button>
              <button
                type="button"
                onClick={onReset}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Đặt lại Δx = 2.5"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Đặt lại</span>
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-0.5 border border-slate-800">
              {(
                [
                  ['anim', 'Hội tụ Δx → 0'],
                  ['point', 'Điểm xét x₀'],
                  ['view', 'Góc nhìn'],
                ] as const
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setActiveTab(tabKey)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tabKey
                      ? 'bg-slate-800 text-sky-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onOpenPythonModal}
              className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>Mã Python & Lý thuyết</span>
            </button>
          </div>

          <div className="pt-3">
            {activeTab === 'anim' && (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-8">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-300">
                      Tiến trình hội tụ (Giai đoạn {frameState.stageIndex}/4 · Δx = {frameState.dx.toFixed(3)})
                    </span>
                    <span className="font-mono-tabular text-sky-400">
                      {Math.round(frameState.progress * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.002}
                    value={frameState.progress}
                    onChange={(e) => onScrubProgress(parseFloat(e.target.value))}
                    className="quantum-slider"
                  />
                </div>

                <div className="sm:col-span-4">
                  <div className="mb-1.5 text-[11px] font-medium text-slate-400">
                    Tốc độ hoạt ảnh
                  </div>
                  <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-0.5 border border-slate-800">
                    {[0.5, 1, 1.5, 2].map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => onChangeSpeed(spd)}
                        className={`flex-1 rounded-md px-2 py-1 text-xs font-mono-tabular font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          speed === spd
                            ? 'bg-slate-800 text-sky-300'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {spd}×
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'point' && (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-9">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-300">Tọa độ điểm cố định P(x₀, x₀²)</span>
                    <span className="font-mono-tabular text-emerald-400">
                      x₀ = {params.x0.toFixed(1)} · f&apos;(x₀) = {(2 * params.x0).toFixed(1)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.3}
                    max={1.6}
                    step={0.1}
                    value={params.x0}
                    onChange={(e) => onChangeParams({ x0: parseFloat(e.target.value) })}
                    className="quantum-slider"
                  />
                </div>
                <div className="sm:col-span-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onChangeParams({ x0: 1.0 })}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-mono-tabular text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Chuẩn x₀ = 1.0
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'view' && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Góc nhìn:</span>
                  {(
                    [
                      ['front', 'Chính diện 2 khung'],
                      ['angled', 'Góc nghiêng 3D'],
                    ] as Array<[DerivativeCameraPreset, string]>
                  ).map(([preset, label]) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onSelectCamera(preset)}
                      className={`rounded-md px-3 py-1 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        cameraPreset === preset
                          ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <span className="text-xs text-slate-400 font-mono-tabular">
                  ((x₀+Δx)² − x₀²) / Δx = 2x₀ + Δx → 2x₀
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {isCollapsed && (
        <button
          type="button"
          onClick={onToggleCollapse}
          className="fixed bottom-4 left-1/2 z-20 -translate-x-1/2 flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0b101b]/95 px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ChevronUp className="h-3.5 w-3.5" />
          <span>Hiện điều khiển (H)</span>
        </button>
      )}
    </>
  );
};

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
import {
  PolyhedronFrameState,
  PolyhedronKind,
} from '../physics/polyhedronEulerProof';
import {
  PolyhedronCameraPreset,
  PolyhedronProjectedLabel,
} from '../scene/PolyhedronEulerBenchScene';

type PolyDockTab = 'anim' | 'shape' | 'view';

interface PolyhedronHUDProps {
  frameState: PolyhedronFrameState;
  labels: PolyhedronProjectedLabel[];
  kind: PolyhedronKind;
  isPlaying: boolean;
  speed: number;
  cameraPreset: PolyhedronCameraPreset;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onStepStage: () => void;
  onReset: () => void;
  onScrubProgress: (progress: number) => void;
  onChangeSpeed: (speed: number) => void;
  onChangeKind: (kind: PolyhedronKind) => void;
  onSelectCamera: (preset: PolyhedronCameraPreset) => void;
  onOpenPythonModal: () => void;
}

export const PolyhedronHUD: React.FC<PolyhedronHUDProps> = ({
  frameState,
  labels,
  kind,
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
  onChangeKind,
  onSelectCamera,
  onOpenPythonModal,
}) => {
  const [activeTab, setActiveTab] = useState<PolyDockTab>('anim');

  const labelById = Object.fromEntries(labels.map((l) => [l.id, l])) as Record<
    PolyhedronProjectedLabel['id'],
    PolyhedronProjectedLabel | undefined
  >;

  return (
    <>
      {/* Projected 3D Labels */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {labelById.f0Lbl?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-rose-300"
            style={{
              left: `${labelById.f0Lbl.x}px`,
              top: `${labelById.f0Lbl.y}px`,
              opacity: labelById.f0Lbl.opacity,
            }}
          >
            Mặt F₀ (khoét bỏ)
          </div>
        )}
        {labelById.minLbl?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-amber-200"
            style={{
              left: `${labelById.minLbl.x}px`,
              top: `${labelById.minLbl.y}px`,
              opacity: labelById.minLbl.opacity,
            }}
          >
            1 đỉnh · 0 cạnh · 1 mặt
          </div>
        )}
        {labelById.barV?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-sky-300"
            style={{ left: `${labelById.barV.x}px`, top: `${labelById.barV.y}px` }}
          >
            {frameState.currentV}
          </div>
        )}
        {labelById.barE?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-orange-300"
            style={{ left: `${labelById.barE.x}px`, top: `${labelById.barE.y}px` }}
          >
            {frameState.currentE}
          </div>
        )}
        {labelById.barF?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-emerald-300"
            style={{ left: `${labelById.barF.x}px`, top: `${labelById.barF.y}px` }}
          >
            {frameState.currentF}
          </div>
        )}
        {labelById.barChi?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-rose-300"
            style={{ left: `${labelById.barChi.x}px`, top: `${labelById.barChi.y}px` }}
          >
            {frameState.currentChi}
          </div>
        )}
        {labelById.chiLine?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-rose-300 whitespace-nowrap"
            style={{ left: `${labelById.chiLine.x}px`, top: `${labelById.chiLine.y}px` }}
          >
            χ = V−E+F = 2
          </div>
        )}
      </div>

      {/* Top-Left Minimal Spec & Live Arithmetic Invariant */}
      <div className="pointer-events-none fixed top-16 left-5 z-10 max-w-[min(780px,92vw)]">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
          Công thức đa diện Euler (1751) — Bất biến Tôpô V − E + F = 2
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-300">{frameState.stageLabel}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-slate-300 font-mono-tabular">
          <span>
            Đỉnh V = <strong className="text-sky-400">{frameState.currentV}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            Cạnh E = <strong className="text-orange-400">{frameState.currentE}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            Mặt F = <strong className="text-emerald-400">{frameState.currentF}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-rose-300 font-bold">
            V − E + F = {frameState.currentV} − {frameState.currentE} + {frameState.currentF} ={' '}
            {frameState.currentChi}
          </span>
        </div>
        {frameState.activeOpDeltaText && (
          <p className="mt-1 text-xs text-amber-300 font-mono-tabular">
            {frameState.activeOpDeltaText}
          </p>
        )}
      </div>

      {/* Conclusion Banner */}
      {frameState.conclusionAlpha > 0.05 && (
        <div
          className={`pointer-events-none fixed left-1/2 z-10 -translate-x-1/2 rounded-lg border border-rose-500/50 bg-[#0b101b]/95 px-5 py-2 text-center transition-all duration-300 ${
            isCollapsed ? 'bottom-16' : 'bottom-44'
          }`}
          style={{ opacity: frameState.conclusionAlpha }}
        >
          <div className="text-sm sm:text-base font-bold text-amber-200 font-mono-tabular">
            Đặc trưng Euler χ = V − E + F = 1 − 0 + 1 = 2 (Bất biến tôpô của đa diện lồi)
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Dock */}
      <div
        className={`fixed bottom-5 left-1/2 z-20 w-[min(940px,94vw)] -translate-x-1/2 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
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
                title="Chuyển sang bước rút gọn tiếp theo"
              >
                <StepForward className="h-3.5 w-3.5" />
                <span>Bước sau</span>
              </button>
              <button
                type="button"
                onClick={onReset}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Đặt lại khối 3D ban đầu"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Đặt lại</span>
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-0.5 border border-slate-800">
              {(
                [
                  ['anim', 'Trải phẳng & Rút gọn'],
                  ['shape', 'Chọn khối đa diện'],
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
              <span>Mã Python &amp; Lý thuyết</span>
            </button>
          </div>

          <div className="pt-3">
            {activeTab === 'anim' && (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-8">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-300">
                      Tiến trình (Giai đoạn {frameState.stageIndex}/4 · Bước{' '}
                      {frameState.completedSteps}/{frameState.model.steps.length})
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

            {activeTab === 'shape' && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      ['cube', 'Lập phương (V=8, E=12, F=6)'],
                      ['octahedron', 'Bát diện đều (V=6, E=12, F=8)'],
                      ['dodecahedron', '12 mặt đều (V=20, E=30, F=12)'],
                    ] as Array<[PolyhedronKind, string]>
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => onChangeKind(k)}
                      className={`rounded-md px-3 py-1.5 text-xs font-mono-tabular font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        kind === k
                          ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <span className="text-xs font-mono-tabular text-slate-400">
                  Mọi khối đều cho χ = V − E + F = 2
                </span>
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
                      ['poly3d', 'Cận cảnh khối đa diện'],
                    ] as Array<[PolyhedronCameraPreset, string]>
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
                  Thao tác A: ΔE=−1, ΔF=−1 · Thao tác B: ΔV=−1, ΔE=−1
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

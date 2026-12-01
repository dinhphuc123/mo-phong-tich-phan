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
import { WaveFrameState, WaveParams, WavePulseKind } from '../physics/waveProof';
import { WaveCameraPreset, WaveProjectedLabel } from '../scene/WaveBenchScene';

type WaveDockTab = 'anim' | 'params' | 'view';

interface WaveHUDProps {
  frameState: WaveFrameState;
  labels: WaveProjectedLabel[];
  params: WaveParams;
  isPlaying: boolean;
  speed: number;
  cameraPreset: WaveCameraPreset;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onStepStage: () => void;
  onReset: () => void;
  onScrubProgress: (progress: number) => void;
  onChangeSpeed: (speed: number) => void;
  onChangeParams: (next: Partial<WaveParams>) => void;
  onSelectCamera: (preset: WaveCameraPreset) => void;
  onOpenPythonModal: () => void;
}

export const WaveHUD: React.FC<WaveHUDProps> = ({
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
  const [activeTab, setActiveTab] = useState<WaveDockTab>('anim');

  const labelById = Object.fromEntries(labels.map((l) => [l.id, l])) as Record<
    WaveProjectedLabel['id'],
    WaveProjectedLabel | undefined
  >;

  return (
    <>
      {/* Projected 3D Labels */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {labelById.xLeft?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-slate-300 whitespace-nowrap"
            style={{ left: `${labelById.xLeft.x}px`, top: `${labelById.xLeft.y}px` }}
          >
            u(0,t) = 0
          </div>
        )}
        {labelById.xRight?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-slate-300 whitespace-nowrap"
            style={{ left: `${labelById.xRight.x}px`, top: `${labelById.xRight.y}px` }}
          >
            u(L,t) = 0
          </div>
        )}
        {labelById.uTotal?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-cyan-200 whitespace-nowrap"
            style={{ left: `${labelById.uTotal.x}px`, top: `${labelById.uTotal.y}px` }}
          >
            u(x,t) = {frameState.centerDisplacement.toFixed(2)}
          </div>
        )}
        {labelById.uRight?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-bold text-orange-300 whitespace-nowrap"
            style={{
              left: `${labelById.uRight.x}px`,
              top: `${labelById.uRight.y}px`,
              opacity: labelById.uRight.opacity,
            }}
          >
            ½f(x − ct)
          </div>
        )}
        {labelById.uLeft?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-bold text-pink-300 whitespace-nowrap"
            style={{
              left: `${labelById.uLeft.x}px`,
              top: `${labelById.uLeft.y}px`,
              opacity: labelById.uLeft.opacity,
            }}
          >
            ½f(x + ct)
          </div>
        )}
        {labelById.timeAxis?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 -rotate-90 font-mono-tabular text-[11px] font-semibold text-amber-200 whitespace-nowrap"
            style={{ left: `${labelById.timeAxis.x}px`, top: `${labelById.timeAxis.y}px` }}
          >
            t = {frameState.time.toFixed(2)} s ↑
          </div>
        )}
      </div>

      {/* Top-Left Minimal Spec & Live PDE Verification */}
      <div className="pointer-events-none fixed top-16 left-5 z-10 max-w-[min(860px,92vw)]">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
          Phương trình Sóng 1D (d’Alembert, 1746) — ∂²u/∂t² = c² ∂²u/∂x²
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-300">{frameState.stageLabel}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-slate-300 font-mono-tabular">
          <span>
            t = <strong className="text-amber-300">{frameState.time.toFixed(2)} s</strong>{' '}
            <span className="text-slate-400">/ {frameState.tMax.toFixed(2)} s</span>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            Tốc độ sóng c = <strong className="text-cyan-300">{frameState.c.toFixed(1)} m/s</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            CFL = <strong className="text-emerald-300">{frameState.cfl.toFixed(2)}</strong> ≤ 1
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            Sai số FDM vs d’Alembert ={' '}
            <strong className="text-sky-300">{frameState.maxFdmError.toExponential(1)}</strong>
          </span>
        </div>
      </div>

      {/* Conclusion Equation Banner */}
      {frameState.conclusionAlpha > 0.05 && (
        <div
          className={`pointer-events-none fixed left-1/2 z-10 -translate-x-1/2 rounded-lg border border-cyan-500/50 bg-[#0b101b]/95 px-5 py-2 text-center transition-all duration-300 ${
            isCollapsed ? 'bottom-16' : 'bottom-44'
          }`}
          style={{ opacity: frameState.conclusionAlpha }}
        >
          <div className="text-sm sm:text-base font-bold text-cyan-200 font-mono-tabular">
            ∂²u/∂t² = c² ∂²u/∂x²  ⇒  u(x,t) = ½[f(x − ct) + f(x + ct)]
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
                title="Chuyển sang giai đoạn tiếp theo"
              >
                <StepForward className="h-3.5 w-3.5" />
                <span>Bước sau</span>
              </button>
              <button
                type="button"
                onClick={onReset}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Chạy lại từ t = 0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Đặt lại</span>
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-0.5 border border-slate-800">
              {(
                [
                  ['anim', 'Truyền sóng & Thời gian'],
                  ['params', 'Tốc độ c & Xung đầu'],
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
                      Tiến trình (Giai đoạn {frameState.stageIndex}/4 · t = {frameState.time.toFixed(2)} s)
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

            {activeTab === 'params' && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-[210px]">
                  <span className="text-xs text-slate-400 whitespace-nowrap">
                    Tốc độ c = <strong className="text-cyan-300 font-mono-tabular">{params.waveSpeed.toFixed(1)}</strong>
                  </span>
                  <input
                    type="range"
                    min={1.5}
                    max={4.0}
                    step={0.5}
                    value={params.waveSpeed}
                    onChange={(e) => onChangeParams({ waveSpeed: parseFloat(e.target.value) })}
                    className="quantum-slider w-28"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-400">Xung ban đầu:</span>
                  {(
                    [
                      ['gaussian', 'Xung Gauss'],
                      ['triangle', 'Gảy tam giác'],
                    ] as Array<[WavePulseKind, string]>
                  ).map(([pk, lbl]) => (
                    <button
                      key={pk}
                      type="button"
                      onClick={() => onChangeParams({ pulseKind: pk })}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        params.pulseKind === pk
                          ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => onChangeParams({ showComponents: !params.showComponents })}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    params.showComponents
                      ? 'border-orange-500/60 bg-orange-500/15 text-orange-300'
                      : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {params.showComponents ? 'Hiện ½f(x∓ct)' : 'Ẩn ½f(x∓ct)'}
                </button>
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
                      ['string', 'Cận cảnh sợi dây'],
                    ] as Array<[WaveCameraPreset, string]>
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
                  u(x,t) = ½f(x−ct) + ½f(x+ct) · Lật pha 180° tại x=0, L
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

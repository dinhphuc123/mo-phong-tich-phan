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
import { EulerFrameState, EulerParams } from '../physics/eulerProof';
import { EulerCameraPreset, EulerProjectedLabel } from '../scene/EulerBenchScene';

type EulerDockTab = 'anim' | 'freq' | 'view';

interface EulerHUDProps {
  frameState: EulerFrameState;
  labels: EulerProjectedLabel[];
  params: EulerParams;
  isPlaying: boolean;
  speed: number;
  cameraPreset: EulerCameraPreset;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onStepStage: () => void;
  onReset: () => void;
  onScrubProgress: (progress: number) => void;
  onChangeSpeed: (speed: number) => void;
  onChangeParams: (next: Partial<EulerParams>) => void;
  onSelectCamera: (preset: EulerCameraPreset) => void;
  onOpenPythonModal: () => void;
}

export const EulerHUD: React.FC<EulerHUDProps> = ({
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
  const [activeTab, setActiveTab] = useState<EulerDockTab>('anim');

  const labelById = Object.fromEntries(labels.map((l) => [l.id, l])) as Record<
    EulerProjectedLabel['id'],
    EulerProjectedLabel | undefined
  >;

  const deg = Math.round(((frameState.theta * 180) / Math.PI) % 360);

  return (
    <>
      {/* Projected 3D Labels */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {labelById.c1?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-slate-200"
            style={{ left: `${labelById.c1.x}px`, top: `${labelById.c1.y}px`, opacity: labelById.c1.opacity }}
          >
            1
          </div>
        )}
        {labelById.ci?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-amber-300"
            style={{ left: `${labelById.ci.x}px`, top: `${labelById.ci.y}px`, opacity: labelById.ci.opacity }}
          >
            i
          </div>
        )}
        {labelById.cm1?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-rose-300"
            style={{ left: `${labelById.cm1.x}px`, top: `${labelById.cm1.y}px`, opacity: labelById.cm1.opacity }}
          >
            −1 (i²)
          </div>
        )}
        {labelById.cmi?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-amber-300"
            style={{ left: `${labelById.cmi.x}px`, top: `${labelById.cmi.y}px`, opacity: labelById.cmi.opacity }}
          >
            −i
          </div>
        )}
        {labelById.zTip?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-amber-200"
            style={{ left: `${labelById.zTip.x}px`, top: `${labelById.zTip.y}px`, opacity: labelById.zTip.opacity }}
          >
            e^(iθ)
          </div>
        )}
        {labelById.cosLbl?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-sky-300"
            style={{ left: `${labelById.cosLbl.x}px`, top: `${labelById.cosLbl.y}px`, opacity: labelById.cosLbl.opacity }}
          >
            cos θ
          </div>
        )}
        {labelById.sinLbl?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-orange-300"
            style={{ left: `${labelById.sinLbl.x}px`, top: `${labelById.sinLbl.y}px`, opacity: labelById.sinLbl.opacity }}
          >
            sin θ
          </div>
        )}
        {labelById.waveSin?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-bold text-orange-300"
            style={{ left: `${labelById.waveSin.x}px`, top: `${labelById.waveSin.y}px`, opacity: labelById.waveSin.opacity }}
          >
            sin θ = {frameState.sinVal.toFixed(2)}
          </div>
        )}
        {labelById.waveCos?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-bold text-sky-300"
            style={{ left: `${labelById.waveCos.x}px`, top: `${labelById.waveCos.y}px`, opacity: labelById.waveCos.opacity }}
          >
            cos θ = {frameState.cosVal.toFixed(2)}
          </div>
        )}
      </div>

      {/* Top-Left Minimal Spec & Complex Phasor Readout */}
      <div className="pointer-events-none fixed top-16 left-5 z-10 max-w-[min(700px,90vw)]">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
          Đơn vị ảo i &amp; Công thức Euler (1750) — Phép quay tạo Sóng
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-300">{frameState.stageLabel}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300 font-mono-tabular">
          <span>
            θ = <strong className="text-amber-300">{deg}° ({frameState.theta.toFixed(2)} rad)</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            Re = cosθ = <strong className="text-sky-400">{frameState.cosVal.toFixed(2)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            Im = sinθ = <strong className="text-orange-400">{frameState.sinVal.toFixed(2)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-emerald-300 font-semibold">{frameState.powerEquation}</span>
        </div>
      </div>

      {/* Euler's Identity / Conclusion Banner */}
      {(frameState.showEulerIdentity || frameState.conclusionAlpha > 0.05) && (
        <div
          className={`pointer-events-none fixed left-1/2 z-10 -translate-x-1/2 rounded-lg border border-sky-500/50 bg-[#0b101b]/95 px-5 py-2 text-center transition-all duration-300 ${
            isCollapsed ? 'bottom-16' : 'bottom-44'
          }`}
          style={{
            opacity: frameState.showEulerIdentity ? 1 : frameState.conclusionAlpha,
          }}
        >
          <div className="text-sm sm:text-base font-bold text-sky-300 font-mono-tabular">
            e^(iθ) = cos θ + i·sin θ · Đồng nhất thức Euler: e^(iπ) + 1 = 0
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
                title="Chuyển sang bước tiếp theo"
              >
                <StepForward className="h-3.5 w-3.5" />
                <span>Bước sau</span>
              </button>
              <button
                type="button"
                onClick={onReset}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Đặt lại về 1 (0°)"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Đặt lại</span>
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-0.5 border border-slate-800">
              {(
                [
                  ['anim', 'Quay 90° & Tạo sóng'],
                  ['freq', 'Tần số góc ω'],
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
                      Tiến trình (Giai đoạn {frameState.stageIndex}/3 · {frameState.phase === 'i-powers' ? 'Phép nhân i' : 'Sóng Euler'})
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

            {activeTab === 'freq' && (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-9">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-300">Hệ số tần số góc ω trong e^(iωt)</span>
                    <span className="font-mono-tabular text-amber-300">
                      ω = {params.omega.toFixed(1)}×
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2.5}
                    step={0.25}
                    value={params.omega}
                    onChange={(e) => onChangeParams({ omega: parseFloat(e.target.value) })}
                    className="quantum-slider"
                  />
                </div>
                <div className="sm:col-span-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onChangeParams({ omega: 1.0 })}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-mono-tabular text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Chuẩn ω = 1.0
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
                    ] as Array<[EulerCameraPreset, string]>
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
                  1 → i → i²=−1 → −i → 1 · e^(iθ) = cosθ + i·sinθ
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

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
  RelativityFrameState,
  RelativityParams,
} from '../physics/relativityProof';
import {
  RelativityCameraPreset,
  RelativityProjectedLabel,
} from '../scene/RelativityBenchScene';

type RelativityDockTab = 'velocity' | 'speed' | 'view';

interface RelativityHUDProps {
  frameState: RelativityFrameState;
  labels: RelativityProjectedLabel[];
  params: RelativityParams;
  isPlaying: boolean;
  speed: number;
  cameraPreset: RelativityCameraPreset;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onStep: () => void;
  onReset: () => void;
  onChangeSpeed: (speed: number) => void;
  onChangeParams: (next: Partial<RelativityParams>) => void;
  onSelectCamera: (preset: RelativityCameraPreset) => void;
  onOpenPythonModal: () => void;
}

export const RelativityHUD: React.FC<RelativityHUDProps> = ({
  frameState,
  labels,
  params,
  isPlaying,
  speed,
  cameraPreset,
  isCollapsed,
  onToggleCollapse,
  onTogglePlay,
  onStep,
  onReset,
  onChangeSpeed,
  onChangeParams,
  onSelectCamera,
  onOpenPythonModal,
}) => {
  const [activeTab, setActiveTab] = useState<RelativityDockTab>('velocity');

  const labelById = Object.fromEntries(labels.map((l) => [l.id, l])) as Record<
    RelativityProjectedLabel['id'],
    RelativityProjectedLabel | undefined
  >;

  return (
    <>
      {/* Projected 3D Labels */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {labelById.restClock?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-sky-300 whitespace-nowrap"
            style={{ left: `${labelById.restClock.x}px`, top: `${labelById.restClock.y}px` }}
          >
            {labelById.restClock.text}
          </div>
        )}
        {labelById.movingClock?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-orange-300 whitespace-nowrap"
            style={{ left: `${labelById.movingClock.x}px`, top: `${labelById.movingClock.y}px` }}
          >
            {labelById.movingClock.text}
          </div>
        )}
        {labelById.triHyp?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-bold text-orange-300 whitespace-nowrap"
            style={{ left: `${labelById.triHyp.x}px`, top: `${labelById.triHyp.y}px` }}
          >
            {labelById.triHyp.text}
          </div>
        )}
        {labelById.triHoriz?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-bold text-emerald-300 whitespace-nowrap"
            style={{ left: `${labelById.triHoriz.x}px`, top: `${labelById.triHoriz.y}px` }}
          >
            {labelById.triHoriz.text}
          </div>
        )}
        {labelById.triVert?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-bold text-sky-300 whitespace-nowrap"
            style={{ left: `${labelById.triVert.x}px`, top: `${labelById.triVert.y}px` }}
          >
            {labelById.triVert.text}
          </div>
        )}
      </div>

      {/* Top-Left Spec & Live Readout */}
      <div className="pointer-events-none fixed top-16 left-5 z-10 max-w-[min(920px,92vw)]">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
          Thuyết Tương đối Hẹp (Einstein, 1905) — Đồng hồ Ánh sáng &amp; E = mc²
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-300 font-mono-tabular">
          <span className="text-sky-300">v/c = {frameState.beta.toFixed(2)}</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className="text-amber-300">γ = {frameState.gamma.toFixed(3)}</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className="text-slate-100">Trái Đất Δt = {frameState.earthTime.toFixed(2)}</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className="text-orange-300">Trên tàu Δt₀ = Δt/γ = {frameState.shipTime.toFixed(2)}</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className="text-emerald-300">E = {frameState.energyRatio.toFixed(3)} m₀c²</span>
        </p>
      </div>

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
                onClick={onStep}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Tiến thêm 1 nhịp ánh sáng"
              >
                <StepForward className="h-3.5 w-3.5" />
                <span>Bước tiếp</span>
              </button>
              <button
                type="button"
                onClick={onReset}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Đặt lại t = 0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Đặt lại</span>
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-0.5 border border-slate-800">
              {(
                [
                  ['velocity', 'Vận tốc v/c & Tam giác'],
                  ['speed', 'Tốc độ mô phỏng'],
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
              <span>Mã Python &amp; Đồ thị E=mc²</span>
            </button>
          </div>

          <div className="pt-3">
            {activeTab === 'velocity' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-400 whitespace-nowrap">
                    Tỷ số v/c ={' '}
                    <strong className="font-mono-tabular text-sky-300">
                      {params.beta.toFixed(2)}c
                    </strong>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={0.96}
                    step={0.02}
                    value={params.beta}
                    onChange={(e) =>
                      onChangeParams({ beta: parseFloat(e.target.value) })
                    }
                    className="quantum-slider w-32"
                  />
                  <div className="flex items-center gap-1">
                    {[0.0, 0.6, 0.8, 0.94].map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => onChangeParams({ beta: b })}
                        className={`rounded-md px-2 py-0.5 text-xs font-mono-tabular border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          Math.abs(params.beta - b) < 0.015
                            ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                            : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {b === 0 ? '0c' : `${b}c`}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={params.showTriangle}
                    onChange={(e) => onChangeParams({ showTriangle: e.target.checked })}
                    className="h-3.5 w-3.5 accent-amber-400 cursor-pointer"
                  />
                  <span>Tam giác Pythagoras (L, vΔt/2, cΔt/2)</span>
                </label>
              </div>
            )}

            {activeTab === 'speed' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Nhịp thời gian:</span>
                  <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-0.5 border border-slate-800">
                    {[0.5, 1, 1.5, 2].map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => onChangeSpeed(spd)}
                        className={`rounded-md px-2.5 py-1 text-xs font-mono-tabular font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
                <span className="text-xs text-slate-400 font-mono-tabular">
                  Tốc độ ánh sáng c bất biến ở cả hai đồng hồ
                </span>
              </div>
            )}

            {activeTab === 'view' && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Góc nhìn:</span>
                  {(
                    [
                      ['3d-iso', 'Phối cảnh 3D'],
                      ['front', 'Mặt trước (Pythagoras)'],
                      ['top', 'Từ trên xuống'],
                    ] as Array<[RelativityCameraPreset, string]>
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
                  γ = 1 / √(1 − β²) · (cΔt/2)² = L² + (vΔt/2)²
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

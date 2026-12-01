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
  IntegratorMethod,
  PotentialPreset,
  QuantumObservables,
  WavepacketParams,
} from '../physics/schrodinger1d';
import { CameraPreset, SceneDisplayOptions } from '../scene/QuantumBenchScene';

type DockTab = 'sim' | 'wave' | 'view';

interface QuantumLabHUDProps {
  observables: QuantumObservables;
  isPlaying: boolean;
  speed: number;
  params: WavepacketParams;
  displayOptions: SceneDisplayOptions;
  cameraPreset: CameraPreset;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onStep: () => void;
  onReset: () => void;
  onChangeSpeed: (speed: number) => void;
  onChangeParams: (next: Partial<WavepacketParams>, resetWave?: boolean) => void;
  onChangeDisplay: (next: Partial<SceneDisplayOptions>) => void;
  onSelectCamera: (preset: CameraPreset) => void;
  onOpenPythonModal: () => void;
}

export const QuantumLabHUD: React.FC<QuantumLabHUDProps> = ({
  observables,
  isPlaying,
  speed,
  params,
  displayOptions,
  cameraPreset,
  isCollapsed,
  onToggleCollapse,
  onTogglePlay,
  onStep,
  onReset,
  onChangeSpeed,
  onChangeParams,
  onChangeDisplay,
  onSelectCamera,
  onOpenPythonModal,
}) => {
  const [activeTab, setActiveTab] = useState<DockTab>('sim');

  return (
    <>
      {/* Top-Left Minimal Title & Live Observables (Zero pill clutter, no backdrop-filter) */}
      <div className="pointer-events-none fixed top-16 left-5 z-10 max-w-[min(640px,90vw)]">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
          Mô phỏng Phương trình Schrödinger 1D
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-400 font-mono-tabular">
          iℏ ∂ψ/∂t = −(ℏ²/2m) ∂²ψ/∂x² + V(x)ψ · ħ = 1, m = 1
        </p>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300 font-mono-tabular">
          <span>
            t = <strong className="text-sky-400 font-semibold">{observables.time.toFixed(2)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            ⟨x⟩ = <strong className="text-slate-100 font-semibold">{observables.meanX >= 0 ? '+' : ''}{observables.meanX.toFixed(2)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            σ(t) = <strong className="text-emerald-400 font-semibold">{observables.sigmaX.toFixed(2)}</strong>
            {params.potential === 'free' && (
              <span className="text-slate-400"> (lý thuyết {observables.analyticSigmaX.toFixed(2)})</span>
            )}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            ∫|ψ|²dx = <strong className="text-slate-100 font-semibold">{observables.norm.toFixed(4)}</strong>
          </span>
        </div>
      </div>

      {/* Unified Collapsible Bottom Control Dock */}
      <div
        className={`fixed bottom-5 left-1/2 z-20 w-[min(920px,94vw)] -translate-x-1/2 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isCollapsed ? 'translate-y-[calc(100%+20px)]' : 'translate-y-0'
        }`}
      >
        {/* Collapse / Expand Handle attached to top edge */}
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

        {/* Dock Body (Solid dark slate rgba, NO backdrop-filter over WebGL) */}
        <div className="pointer-events-auto rounded-xl border border-slate-700/80 bg-[#0b101b]/95 px-4 py-3 shadow-2xl">
          {/* Row 1: Playback + Tabs + Python/Theory Trigger */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-2.5">
            {/* Transport Buttons */}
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
                disabled={isPlaying}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Bước tiếp Δt = 0.08"
              >
                <StepForward className="h-3.5 w-3.5" />
                <span>Bước</span>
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

            {/* Segmented Tab Switcher */}
            <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-0.5 border border-slate-800">
              {(
                [
                  ['sim', 'Mô phỏng'],
                  ['wave', 'Gói sóng'],
                  ['view', 'Góc nhìn 3D'],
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

            {/* Python Code & Physics Explanation Button */}
            <button
              type="button"
              onClick={onOpenPythonModal}
              className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>Mã Python & Lý thuyết</span>
            </button>
          </div>

          {/* Row 2: Active Tab Content */}
          <div className="pt-3">
            {activeTab === 'sim' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                {/* Potential V(x) */}
                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-slate-400">
                    Thế năng V(x)
                  </div>
                  <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-0.5 border border-slate-800">
                    {(
                      [
                        ['free', 'V = 0 (Tự do)'],
                        ['barrier', 'Hàng rào'],
                        ['harmonic', 'Giếng điều hòa'],
                      ] as Array<[PotentialPreset, string]>
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => onChangeParams({ potential: key }, true)}
                        className={`flex-1 rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          params.potential === key
                            ? 'bg-slate-800 text-sky-300'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Numerical Integrator */}
                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-slate-400">
                    Phương pháp giải số
                  </div>
                  <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-0.5 border border-slate-800">
                    {(
                      [
                        ['split-step', 'Split-Step FFT'],
                        ['rk4', 'Runge-Kutta (RK4)'],
                      ] as Array<[IntegratorMethod, string]>
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => onChangeParams({ method: key }, false)}
                        className={`flex-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          params.method === key
                            ? 'bg-slate-800 text-sky-300'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Time Multiplier */}
                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-slate-400">
                    Tốc độ thời gian
                  </div>
                  <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-0.5 border border-slate-800">
                    {[0.5, 1, 2, 3].map((spd) => (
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

            {activeTab === 'wave' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-300">Độ rộng ban đầu σ₀</span>
                    <span className="font-mono-tabular text-sky-400">{params.sigma0.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.6}
                    max={3.0}
                    step={0.05}
                    value={params.sigma0}
                    onChange={(e) => onChangeParams({ sigma0: parseFloat(e.target.value) }, true)}
                    className="quantum-slider"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-300">Số sóng / Xung lượng k₀</span>
                    <span className="font-mono-tabular text-sky-400">
                      {params.k0 >= 0 ? '+' : ''}
                      {params.k0.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-4.5}
                    max={4.5}
                    step={0.1}
                    value={params.k0}
                    onChange={(e) => onChangeParams({ k0: parseFloat(e.target.value) }, true)}
                    className="quantum-slider"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-300">Vị trí khởi tạo x₀</span>
                    <span className="font-mono-tabular text-sky-400">
                      {params.x0 >= 0 ? '+' : ''}
                      {params.x0.toFixed(1)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-18}
                    max={10}
                    step={0.5}
                    value={params.x0}
                    onChange={(e) => onChangeParams({ x0: parseFloat(e.target.value) }, true)}
                    className="quantum-slider"
                  />
                </div>
              </div>
            )}

            {activeTab === 'view' && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                {/* Camera Presets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-slate-400 mr-1">Camera:</span>
                  {(
                    [
                      ['overview', 'Toàn cảnh'],
                      ['side', 'Mặt cắt |ψ|²'],
                      ['helix', 'Xoắn pha 3D'],
                      ['top', 'Từ trên xuống'],
                    ] as Array<[CameraPreset, string]>
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onSelectCamera(key)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        cameraPreset === key
                          ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Layer Visibility Toggles */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['showDensity', '|ψ(x,t)|²'],
                      ['showHelix', 'Xoắn pha 3D'],
                      ['showComponents', 'Re / Im'],
                      ['showDispersionMarkers', 'Thước σ(t)'],
                    ] as Array<[keyof SceneDisplayOptions, string]>
                  ).map(([key, label]) => {
                    const active = displayOptions[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => onChangeDisplay({ [key]: !active })}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                            : 'border-slate-800 bg-slate-900 text-slate-500 hover:text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Collapsed restore button when HUD is hidden */}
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

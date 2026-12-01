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
  NavierStokesObservables,
  NavierStokesParams,
  ObstacleKind,
} from '../physics/navierStokesProof';
import {
  NavierStokesCameraPreset,
  NavierStokesProjectedLabel,
} from '../scene/NavierStokesBenchScene';

type NSDockTab = 'sim' | 'flow' | 'view';

interface NavierStokesHUDProps {
  observables: NavierStokesObservables;
  labels: NavierStokesProjectedLabel[];
  params: NavierStokesParams;
  isPlaying: boolean;
  speed: number;
  cameraPreset: NavierStokesCameraPreset;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onStep: () => void;
  onReset: () => void;
  onChangeSpeed: (speed: number) => void;
  onChangeParams: (next: Partial<NavierStokesParams>, resetSim?: boolean) => void;
  onSelectCamera: (preset: NavierStokesCameraPreset) => void;
  onOpenPythonModal: () => void;
}

export const NavierStokesHUD: React.FC<NavierStokesHUDProps> = ({
  observables,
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
  const [activeTab, setActiveTab] = useState<NSDockTab>('sim');

  const labelById = Object.fromEntries(labels.map((l) => [l.id, l])) as Record<
    NavierStokesProjectedLabel['id'],
    NavierStokesProjectedLabel | undefined
  >;

  return (
    <>
      {/* Projected 3D Annotations */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {labelById.stagnation?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded bg-[#070b14]/80 px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-sky-300 whitespace-nowrap"
            style={{ left: `${labelById.stagnation.x}px`, top: `${labelById.stagnation.y}px` }}
          >
            {labelById.stagnation.text}
          </div>
        )}
        {labelById.topFlank?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded bg-[#070b14]/80 px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-amber-300 whitespace-nowrap"
            style={{ left: `${labelById.topFlank.x}px`, top: `${labelById.topFlank.y}px` }}
          >
            {labelById.topFlank.text}
          </div>
        )}
        {labelById.wakeVortex?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded bg-[#070b14]/80 px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-rose-300 whitespace-nowrap"
            style={{ left: `${labelById.wakeVortex.x}px`, top: `${labelById.wakeVortex.y}px` }}
          >
            {labelById.wakeVortex.text}
          </div>
        )}
      </div>

      {/* Top-Left Live CFD Telemetry & Equation Spec */}
      <div className="pointer-events-none fixed top-16 left-5 z-10 max-w-[min(880px,92vw)]">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
          Phương trình Navier–Stokes (1845) — Con đường xoáy Kármán (LBM D2Q9)
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-300">
          {observables.regimeLabel} ·{' '}
          <span className="font-mono-tabular text-sky-300">
            ρ(∂u/∂t + (u·∇)u) = −∇p + μ∇²u, ∇·u = 0
          </span>
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-slate-300 font-mono-tabular">
          <span>
            Re = <strong className="text-amber-300">{observables.reynolds.toFixed(0)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            t = <strong className="text-sky-300">{observables.steps}</strong>{' '}
            <span className="text-slate-400">(t* = {observables.convectiveTime.toFixed(1)})</span>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            |u|ₘₐₓ / U₀ ={' '}
            <strong className="text-emerald-300">{observables.maxSpeedRatio.toFixed(2)}×</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            Δpₕãₘ ={' '}
            <strong className="text-rose-300">
              {observables.stagnationPressure >= 0 ? '+' : ''}
              {observables.stagnationPressure.toFixed(2)}
            </strong>
          </span>
        </div>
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
                title="Tiến thêm 40 bước LBM"
              >
                <StepForward className="h-3.5 w-3.5" />
                <span>Bước tiếp</span>
              </button>
              <button
                type="button"
                onClick={onReset}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Khởi động lại từ t = 0 để xem quá trình tách lớp biên"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Đặt lại (t=0)</span>
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-0.5 border border-slate-800">
              {(
                [
                  ['sim', 'Mô phỏng & Hiển thị'],
                  ['flow', 'Số Reynolds & Vật cản'],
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
            {activeTab === 'sim' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={params.showVectors}
                      onChange={(e) => onChangeParams({ showVectors: e.target.checked })}
                      className="h-3.5 w-3.5 accent-sky-400 cursor-pointer"
                    />
                    <span>Vector vận tốc (Quiver)</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={params.showTracers}
                      onChange={(e) => onChangeParams({ showTracers: e.target.checked })}
                      className="h-3.5 w-3.5 accent-amber-400 cursor-pointer"
                    />
                    <span>Hạt khói dòng chảy</span>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Tốc độ giải CFD:</span>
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
              </div>
            )}

            {activeTab === 'flow' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-1 min-w-[260px] items-center gap-3">
                  <span className="text-xs text-slate-300 whitespace-nowrap">
                    Số Reynolds Re ={' '}
                    <strong className="font-mono-tabular text-amber-300">
                      {params.reynolds.toFixed(0)}
                    </strong>
                  </span>
                  <input
                    type="range"
                    min={35}
                    max={180}
                    step={5}
                    value={params.reynolds}
                    onChange={(e) => onChangeParams({ reynolds: parseFloat(e.target.value) })}
                    className="quantum-slider flex-1"
                  />
                  <span className="text-[11px] font-mono-tabular text-slate-400 whitespace-nowrap">
                    τ = {observables.tau.toFixed(3)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-400">Vật cản:</span>
                  {(
                    [
                      ['cylinder', 'Trụ tròn (Kármán)'],
                      ['airfoil', 'Biên dạng Cánh (NACA)'],
                    ] as Array<[ObstacleKind, string]>
                  ).map(([obs, label]) => (
                    <button
                      key={obs}
                      type="button"
                      onClick={() => onChangeParams({ obstacle: obs }, true)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        params.obstacle === obs
                          ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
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
                      ['wake', 'Cận cảnh xoáy Kármán'],
                    ] as Array<[NavierStokesCameraPreset, string]>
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
                  Độ xoáy (RdBu_r) · Vận tốc |u| (Inferno) · Tỷ lệ lưới 1:1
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

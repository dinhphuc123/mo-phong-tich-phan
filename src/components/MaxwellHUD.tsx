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
  MaxwellMediumKind,
  MaxwellObservables,
  MaxwellParams,
  MaxwellSourceKind,
} from '../physics/maxwellProof';
import {
  MaxwellCameraPreset,
  MaxwellProjectedLabel,
} from '../scene/MaxwellBenchScene';

type MaxwellDockTab = 'wave' | 'medium' | 'view';

interface MaxwellHUDProps {
  observables: MaxwellObservables;
  labels: MaxwellProjectedLabel[];
  params: MaxwellParams;
  isPlaying: boolean;
  speed: number;
  cameraPreset: MaxwellCameraPreset;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onStep: () => void;
  onReset: () => void;
  onChangeSpeed: (speed: number) => void;
  onChangeParams: (next: Partial<MaxwellParams>, resetSim?: boolean) => void;
  onSelectCamera: (preset: MaxwellCameraPreset) => void;
  onOpenPythonModal: () => void;
}

export const MaxwellHUD: React.FC<MaxwellHUDProps> = ({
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
  const [activeTab, setActiveTab] = useState<MaxwellDockTab>('wave');

  const labelById = Object.fromEntries(labels.map((l) => [l.id, l])) as Record<
    MaxwellProjectedLabel['id'],
    MaxwellProjectedLabel | undefined
  >;

  return (
    <>
      {/* Projected 3D Labels */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {labelById.eVec?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-bold text-sky-300 whitespace-nowrap"
            style={{ left: `${labelById.eVec.x}px`, top: `${labelById.eVec.y}px` }}
          >
            {labelById.eVec.text}
          </div>
        )}
        {labelById.bVec?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-bold text-orange-300 whitespace-nowrap"
            style={{ left: `${labelById.bVec.x}px`, top: `${labelById.bVec.y}px` }}
          >
            {labelById.bVec.text}
          </div>
        )}
        {labelById.sVec?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-emerald-300 whitespace-nowrap"
            style={{ left: `${labelById.sVec.x}px`, top: `${labelById.sVec.y}px` }}
          >
            {labelById.sVec.text}
          </div>
        )}
        {labelById.antenna?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-amber-200 whitespace-nowrap"
            style={{ left: `${labelById.antenna.x}px`, top: `${labelById.antenna.y}px` }}
          >
            {labelById.antenna.text}
          </div>
        )}
        {labelById.dielectric?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-cyan-200 whitespace-nowrap"
            style={{ left: `${labelById.dielectric.x}px`, top: `${labelById.dielectric.y}px` }}
          >
            {labelById.dielectric.text}
          </div>
        )}
      </div>

      {/* Top-Left Minimal Spec & Live Readout */}
      <div className="pointer-events-none fixed top-16 left-5 z-10 max-w-[min(880px,92vw)]">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
          Các phương trình Maxwell (1865) — Sóng Điện từ E ⊥ B &amp; Tốc độ Ánh sáng c
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-300 font-mono-tabular">
          <span className="text-sky-300">∇×E = −∂B/∂t</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className="text-orange-300">∇×B = μ₀ε₀ ∂E/∂t</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">⇒</span>
          <span className="text-amber-300">c = 1/√(μ₀ε₀) ≈ 2.998×10⁸ m/s</span>
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-slate-300 font-mono-tabular">
          <span>
            c·t = <strong className="text-sky-300">{observables.time.toFixed(1)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            Chiết suất n ={' '}
            <strong className="text-cyan-300">{observables.refractiveIndex.toFixed(1)}</strong>{' '}
            <span className="text-slate-400">(v = {observables.waveSpeedRatio.toFixed(2)}c)</span>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            |E|ₘₐₓ = <strong className="text-sky-300">{observables.maxE.toFixed(2)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            Sₘₐₓ = <strong className="text-emerald-300">{observables.maxS.toFixed(2)}</strong>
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
                title="Tiến thêm 8 bước FDTD"
              >
                <StepForward className="h-3.5 w-3.5" />
                <span>Bước tiếp</span>
              </button>
              <button
                type="button"
                onClick={onReset}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Phát lại từ t = 0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Đặt lại</span>
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-0.5 border border-slate-800">
              {(
                [
                  ['wave', 'Sóng & Hiển thị'],
                  ['medium', 'Nguồn & Điện môi'],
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
            {activeTab === 'wave' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={params.showVectors}
                      onChange={(e) => onChangeParams({ showVectors: e.target.checked })}
                      className="h-3.5 w-3.5 accent-sky-400 cursor-pointer"
                    />
                    <span>Vector trực giao E ⊥ B</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={params.showPoynting}
                      onChange={(e) => onChangeParams({ showPoynting: e.target.checked })}
                      className="h-3.5 w-3.5 accent-emerald-400 cursor-pointer"
                    />
                    <span>Thông lượng năng lượng S</span>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Tốc độ truyền sóng:</span>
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

            {activeTab === 'medium' && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-400">Nguồn:</span>
                  {(
                    [
                      ['dipole', 'Anten lưỡng cực'],
                      ['pulse', 'Xung ánh sáng'],
                    ] as Array<[MaxwellSourceKind, string]>
                  ).map(([src, lbl]) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => onChangeParams({ source: src }, true)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        params.source === src
                          ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-400">Môi trường:</span>
                  {(
                    [
                      ['vacuum', 'Chân không (n=1)'],
                      ['dielectric', 'Thủy tinh (n=1.5)'],
                    ] as Array<[MaxwellMediumKind, string]>
                  ).map(([med, lbl]) => (
                    <button
                      key={med}
                      type="button"
                      onClick={() => onChangeParams({ medium: med }, true)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        params.medium === med
                          ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {params.source === 'dipole' && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400 whitespace-nowrap">
                      Tần số ={' '}
                      <strong className="font-mono-tabular text-sky-300">
                        {params.frequency.toFixed(1)}×
                      </strong>
                    </span>
                    <input
                      type="range"
                      min={0.6}
                      max={2.0}
                      step={0.1}
                      value={params.frequency}
                      onChange={(e) =>
                        onChangeParams({ frequency: parseFloat(e.target.value) })
                      }
                      className="quantum-slider w-24"
                    />
                  </div>
                )}
              </div>
            )}

            {activeTab === 'view' && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Góc nhìn:</span>
                  {(
                    [
                      ['3d-em', 'Phối cảnh 3D (E ⊥ B)'],
                      ['side-e', 'Mặt bên (Điện trường E)'],
                      ['top-b', 'Từ trên (Từ trường B)'],
                    ] as Array<[MaxwellCameraPreset, string]>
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
                  Yee FDTD · E (Cyan, Y) ⊥ B (Cam, Z) ⊥ k (X)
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

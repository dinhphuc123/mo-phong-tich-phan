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
  EntropyObservables,
  EntropyParams,
  EntropyScenario,
} from '../physics/entropyProof';
import {
  EntropyCameraPreset,
  EntropyProjectedLabel,
} from '../scene/EntropyBenchScene';

type EntropyDockTab = 'experiment' | 'speed' | 'view';

interface EntropyHUDProps {
  observables: EntropyObservables;
  labels: EntropyProjectedLabel[];
  params: EntropyParams;
  isPlaying: boolean;
  speed: number;
  cameraPreset: EntropyCameraPreset;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onStep: () => void;
  onReset: () => void;
  onChangeSpeed: (speed: number) => void;
  onChangeParams: (next: Partial<EntropyParams>, resetSim?: boolean) => void;
  onSelectCamera: (preset: EntropyCameraPreset) => void;
  onOpenPythonModal: () => void;
}

export const EntropyHUD: React.FC<EntropyHUDProps> = ({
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
  const [activeTab, setActiveTab] = useState<EntropyDockTab>('experiment');

  const labelById = Object.fromEntries(labels.map((l) => [l.id, l])) as Record<
    EntropyProjectedLabel['id'],
    EntropyProjectedLabel | undefined
  >;

  return (
    <>
      {/* Projected 3D Labels */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {labelById.leftChamber?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-sky-300 whitespace-nowrap"
            style={{ left: `${labelById.leftChamber.x}px`, top: `${labelById.leftChamber.y}px` }}
          >
            {labelById.leftChamber.text}
          </div>
        )}
        {labelById.rightChamber?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-emerald-300 whitespace-nowrap"
            style={{ left: `${labelById.rightChamber.x}px`, top: `${labelById.rightChamber.y}px` }}
          >
            {labelById.rightChamber.text}
          </div>
        )}
        {labelById.aperture?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-amber-300 whitespace-nowrap"
            style={{ left: `${labelById.aperture.x}px`, top: `${labelById.aperture.y}px` }}
          >
            {labelById.aperture.text}
          </div>
        )}
      </div>

      {/* Top-Left Clean Spec & Live Readout */}
      <div className="pointer-events-none fixed top-16 left-5 z-10 max-w-[min(920px,92vw)]">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
          Định luật II Nhiệt động lực học (Boltzmann, 1874) — Entropy S = k_B ln Ω
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-300 font-mono-tabular">
          <span className="text-sky-300">n_L = {observables.nL}</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className="text-emerald-300">n_R = {observables.nR}</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className="text-amber-300">Ω = C({observables.nTotal}, {observables.nL}) ≈ {observables.omegaLabel}</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className="text-orange-300">
            S/k_B = {observables.sOverKb.toFixed(2)} / {observables.sMaxOverKb.toFixed(1)}
          </span>
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300 font-mono-tabular">
          <span>
            t = <strong className="text-slate-100">{observables.time.toFixed(2)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            P(tự quay về trái) = <strong className="text-rose-300">{observables.returnProbLabel}</strong>
          </span>
          {params.scenario === 'thermal' && (
            <>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>
                T_L = <strong className="text-rose-300">{observables.tLeft.toFixed(0)} K</strong> · T_R ={' '}
                <strong className="text-sky-300">{observables.tRight.toFixed(0)} K</strong> · η_Carnot ≤{' '}
                <strong className="text-amber-300">{(observables.carnotMaxEff * 100).toFixed(1)}%</strong>
              </span>
            </>
          )}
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
                title="Tiến thêm 1 bước va chạm"
              >
                <StepForward className="h-3.5 w-3.5" />
                <span>Bước tiếp</span>
              </button>
              <button
                type="button"
                onClick={onReset}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Nén hạt về trạng thái đầu t = 0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Đặt lại</span>
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-0.5 border border-slate-800">
              {(
                [
                  ['experiment', 'Thí nghiệm & Khe thông'],
                  ['speed', 'Tốc độ thời gian'],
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
              <span>Mã Python &amp; Đồ thị S(t)</span>
            </button>
          </div>

          <div className="pt-3">
            {activeTab === 'experiment' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-400">Kịch bản:</span>
                  {(
                    [
                      ['expansion', 'Giãn nở tự do (n_L=N → N/2)'],
                      ['thermal', 'Truyền nhiệt Nóng–Lạnh'],
                    ] as Array<[EntropyScenario, string]>
                  ).map(([scen, lbl]) => (
                    <button
                      key={scen}
                      type="button"
                      onClick={() => onChangeParams({ scenario: scen }, true)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        params.scenario === scen
                          ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="text-xs text-slate-400 whitespace-nowrap">
                    Độ mở khe thông ={' '}
                    <strong className="font-mono-tabular text-amber-300">
                      {Math.round(params.apertureSize * 100)}%
                    </strong>
                  </span>
                  <input
                    type="range"
                    min={0.18}
                    max={0.85}
                    step={0.05}
                    value={params.apertureSize}
                    onChange={(e) =>
                      onChangeParams({ apertureSize: parseFloat(e.target.value) })
                    }
                    className="quantum-slider w-28"
                  />
                </div>
              </div>
            )}

            {activeTab === 'speed' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Nhịp mô phỏng:</span>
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
                  N = 120 hạt · Va chạm đàn hồi bảo toàn Σp⃗ &amp; Σ½mv²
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
                      ['front', 'Mặt trước'],
                      ['top', 'Từ trên xuống'],
                    ] as Array<[EntropyCameraPreset, string]>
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
                  Màu hạt theo động năng: Lạnh (Cyan) → Nóng (Đỏ)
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

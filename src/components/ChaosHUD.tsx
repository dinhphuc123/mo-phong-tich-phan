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
  CHAOS_R_MAX,
  CHAOS_R_MIN,
  ChaosFrameState,
  ChaosParams,
} from '../physics/chaosProof';
import { ChaosCameraPreset, ChaosProjectedLabel } from '../scene/ChaosBenchScene';

type ChaosDockTab = 'growth' | 'butterfly' | 'speed' | 'view';

interface ChaosHUDProps {
  frameState: ChaosFrameState;
  labels: ChaosProjectedLabel[];
  params: ChaosParams;
  isPlaying: boolean;
  speed: number;
  cameraPreset: ChaosCameraPreset;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onStep: () => void;
  onReset: () => void;
  onChangeSpeed: (speed: number) => void;
  onChangeParams: (next: Partial<ChaosParams>) => void;
  onSelectCamera: (preset: ChaosCameraPreset) => void;
  onOpenPythonModal: () => void;
}

export const ChaosHUD: React.FC<ChaosHUDProps> = ({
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
  const [activeTab, setActiveTab] = useState<ChaosDockTab>('growth');

  const labelById = Object.fromEntries(labels.map((l) => [l.id, l])) as Record<
    ChaosProjectedLabel['id'],
    ChaosProjectedLabel | undefined
  >;

  return (
    <>
      {/* Projected 3D Labels */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {labelById.cobwebNode?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-teal-300 whitespace-nowrap"
            style={{ left: `${labelById.cobwebNode.x}px`, top: `${labelById.cobwebNode.y}px` }}
          >
            {labelById.cobwebNode.text}
          </div>
        )}
        {labelById.bifurNode?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-bold text-amber-300 whitespace-nowrap"
            style={{ left: `${labelById.bifurNode.x}px`, top: `${labelById.bifurNode.y}px` }}
          >
            {labelById.bifurNode.text}
          </div>
        )}
        {labelById.butterflyNode?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-orange-300 whitespace-nowrap"
            style={{ left: `${labelById.butterflyNode.x}px`, top: `${labelById.butterflyNode.y}px` }}
          >
            {labelById.butterflyNode.text}
          </div>
        )}
      </div>

      {/* Top-Left Spec & Live Readout */}
      <div className="pointer-events-none fixed top-16 left-5 z-10 max-w-[min(960px,92vw)]">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
          Lý thuyết Hỗn loạn &amp; Ánh xạ Logistic (Robert May, 1976) — xₙ₊₁ = r·xₙ(1 − xₙ)
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-300 font-mono-tabular">
          <span className="text-sky-300">r = {frameState.r.toFixed(3)}</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className={frameState.isChaotic ? 'text-rose-300' : 'text-emerald-300'}>
            {frameState.regimeLabel}
          </span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className="text-amber-300">
            λ = {frameState.lyapunov >= 0 ? '+' : ''}
            {frameState.lyapunov.toFixed(3)}
          </span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className="text-slate-400">δ ≈ 4.6692</span>
        </p>
      </div>

      {/* Unified Collapsible Bottom Dock */}
      <div
        className={`fixed bottom-5 left-1/2 z-20 w-[min(960px,94vw)] -translate-x-1/2 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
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
              >
                <StepForward className="h-3.5 w-3.5" />
                <span>Bước tiếp</span>
              </button>
              <button
                type="button"
                onClick={onReset}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Đặt lại</span>
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-0.5 border border-slate-800">
              {(
                [
                  ['growth', 'Tham số r & Nhánh'],
                  ['butterfly', 'Hiệu ứng Cánh bướm'],
                  ['speed', 'Tốc độ'],
                  ['view', 'Góc nhìn'],
                ] as const
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setActiveTab(tabKey)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
              <span>Mã Python &amp; Rẽ nhánh</span>
            </button>
          </div>

          <div className="pt-3">
            {activeTab === 'growth' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-400 whitespace-nowrap">
                    Tốc độ sinh trưởng r ={' '}
                    <strong className="font-mono-tabular text-sky-300">
                      {frameState.r.toFixed(3)}
                    </strong>
                  </span>
                  <input
                    type="range"
                    min={CHAOS_R_MIN}
                    max={CHAOS_R_MAX}
                    step={0.01}
                    value={frameState.r}
                    onChange={(e) =>
                      onChangeParams({
                        r: parseFloat(e.target.value),
                        autoSweep: false,
                      })
                    }
                    className="quantum-slider w-36"
                  />
                  <div className="flex items-center gap-1">
                    {[
                      [2.8, '1 điểm'],
                      [3.2, 'Chu kỳ 2'],
                      [3.5, 'Chu kỳ 4'],
                      [3.83, 'Chu kỳ 3'],
                      [3.95, 'Hỗn loạn'],
                    ].map(([val, lbl]) => (
                      <button
                        key={String(val)}
                        type="button"
                        onClick={() =>
                          onChangeParams({ r: Number(val), autoSweep: false })
                        }
                        className={`rounded-md px-2 py-0.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          !params.autoSweep && Math.abs(frameState.r - Number(val)) < 0.03
                            ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                            : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={params.autoSweep}
                    onChange={(e) => onChangeParams({ autoSweep: e.target.checked })}
                    className="h-3.5 w-3.5 accent-sky-400 cursor-pointer"
                  />
                  <span>Quét r: 2.6 → 4.0</span>
                </label>
              </div>
            )}

            {activeTab === 'butterfly' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={params.showButterfly}
                    onChange={(e) => onChangeParams({ showButterfly: e.target.checked })}
                    className="h-3.5 w-3.5 accent-orange-400 cursor-pointer"
                  />
                  <span>Hiện đường phân kỳ Cánh bướm (x₀ = 0.500000 vs 0.500001)</span>
                </label>
                <span className="text-xs text-slate-300 font-mono-tabular">
                  Tại r = {frameState.butterflyR.toFixed(2)}: sai lệch Δx₀ = 10⁻⁶ phân kỳ tại thế hệ n ≈ {frameState.butterflyDivGen}
                </span>
              </div>
            )}

            {activeTab === 'speed' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Nhịp quét r:</span>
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
                  |f&apos;(x*)| = |2 − r| = {frameState.stabilityDeriv.toFixed(3)} {frameState.stabilityDeriv < 1 ? '(< 1: Ổn định)' : '(≥ 1: Bất ổn)'}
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
                    ] as Array<[ChaosCameraPreset, string]>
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
                  xₙ₊₁ = r·xₙ(1 − xₙ) · r∞ ≈ 3.56995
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

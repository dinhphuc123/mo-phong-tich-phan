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
  BlackScholesFrameState,
  BlackScholesParams,
} from '../physics/blackScholesProof';
import {
  BlackScholesCameraPreset,
  BlackScholesProjectedLabel,
} from '../scene/BlackScholesBenchScene';

type BlackScholesDockTab = 'spot' | 'volatility' | 'speed' | 'view';

interface BlackScholesHUDProps {
  frameState: BlackScholesFrameState;
  labels: BlackScholesProjectedLabel[];
  params: BlackScholesParams;
  isPlaying: boolean;
  speed: number;
  cameraPreset: BlackScholesCameraPreset;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onStep: () => void;
  onReset: () => void;
  onChangeSpeed: (speed: number) => void;
  onChangeParams: (next: Partial<BlackScholesParams>) => void;
  onSelectCamera: (preset: BlackScholesCameraPreset) => void;
  onOpenPythonModal: () => void;
}

export const BlackScholesHUD: React.FC<BlackScholesHUDProps> = ({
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
  const [activeTab, setActiveTab] = useState<BlackScholesDockTab>('spot');

  const labelById = Object.fromEntries(labels.map((l) => [l.id, l])) as Record<
    BlackScholesProjectedLabel['id'],
    BlackScholesProjectedLabel | undefined
  >;

  return (
    <>
      {/* Projected 3D Labels */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {labelById.gbmNode?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-emerald-300 whitespace-nowrap"
            style={{ left: `${labelById.gbmNode.x}px`, top: `${labelById.gbmNode.y}px` }}
          >
            {labelById.gbmNode.text}
          </div>
        )}
        {labelById.optionNode?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-bold text-amber-300 whitespace-nowrap"
            style={{ left: `${labelById.optionNode.x}px`, top: `${labelById.optionNode.y}px` }}
          >
            {labelById.optionNode.text}
          </div>
        )}
        {labelById.deltaNode?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-sky-300 whitespace-nowrap"
            style={{ left: `${labelById.deltaNode.x}px`, top: `${labelById.deltaNode.y}px` }}
          >
            {labelById.deltaNode.text}
          </div>
        )}
      </div>

      {/* Top-Left Spec & Live Quantitative Readout */}
      <div className="pointer-events-none fixed top-16 left-5 z-10 max-w-[min(980px,92vw)]">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
          Phương trình Black–Scholes (1973) — ∂V/∂t + ½σ²S²(∂²V/∂S²) + rS(∂V/∂S) − rV = 0
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-300 font-mono-tabular">
          <span className="text-sky-300">T−t = {frameState.tau.toFixed(3)} yr</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className="text-slate-200">S = {frameState.spot.toFixed(0)}</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className="text-amber-300">C_BS = {frameState.bsPrice.toFixed(2)}</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className="text-emerald-300">MC = {frameState.mcPrice.toFixed(2)}</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className="text-teal-300">FD = {frameState.fdPrice.toFixed(2)}</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className="text-sky-300">Δ = {frameState.delta.toFixed(3)}</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className="text-slate-400">Γ = {frameState.gamma.toFixed(4)}</span>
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
                  ['spot', 'Giá S & Thời gian'],
                  ['volatility', 'Biến động σ & Lãi suất r'],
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
              <span>Mã Python &amp; Black–Scholes</span>
            </button>
          </div>

          <div className="pt-3">
            {activeTab === 'spot' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs text-slate-400 whitespace-nowrap">
                      Giá cổ phiếu S ={' '}
                      <strong className="font-mono-tabular text-sky-300">
                        {frameState.spot.toFixed(0)}
                      </strong>
                    </span>
                    <input
                      type="range"
                      min={65}
                      max={145}
                      step={1}
                      value={frameState.spot}
                      onChange={(e) =>
                        onChangeParams({ spot: parseFloat(e.target.value) })
                      }
                      className="quantum-slider w-32"
                    />
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="text-xs text-slate-400 whitespace-nowrap">
                      Còn lại T−t ={' '}
                      <strong className="font-mono-tabular text-amber-300">
                        {frameState.tau.toFixed(2)} yr
                      </strong>
                    </span>
                    <input
                      type="range"
                      min={0.01}
                      max={1.0}
                      step={0.01}
                      value={frameState.tau}
                      onChange={(e) =>
                        onChangeParams({
                          tau: parseFloat(e.target.value),
                          autoSweep: false,
                        })
                      }
                      className="quantum-slider w-32"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={params.autoSweep}
                    onChange={(e) => onChangeParams({ autoSweep: e.target.checked })}
                    className="h-3.5 w-3.5 accent-sky-400 cursor-pointer"
                  />
                  <span>Tiến tới đáo hạn t: 0 → T</span>
                </label>
              </div>
            )}

            {activeTab === 'volatility' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs text-slate-400 whitespace-nowrap">
                      Độ biến động σ ={' '}
                      <strong className="font-mono-tabular text-emerald-300">
                        {(frameState.sigma * 100).toFixed(0)}%
                      </strong>
                    </span>
                    <input
                      type="range"
                      min={0.1}
                      max={0.55}
                      step={0.01}
                      value={frameState.sigma}
                      onChange={(e) =>
                        onChangeParams({ sigma: parseFloat(e.target.value) })
                      }
                      className="quantum-slider w-32"
                    />
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="text-xs text-slate-400 whitespace-nowrap">
                      Lãi suất r ={' '}
                      <strong className="font-mono-tabular text-sky-300">
                        {(frameState.rate * 100).toFixed(1)}%
                      </strong>
                    </span>
                    <input
                      type="range"
                      min={0.01}
                      max={0.12}
                      step={0.005}
                      value={frameState.rate}
                      onChange={(e) =>
                        onChangeParams({ rate: parseFloat(e.target.value) })
                      }
                      className="quantum-slider w-28"
                    />
                  </div>
                </div>

                <span className="text-xs text-slate-300 font-mono-tabular">
                  Time Value = {frameState.timeValue.toFixed(2)} · Nội tại = {frameState.intrinsic.toFixed(2)}
                </span>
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
                  Π = V − Δ·S ⇒ dΠ = rΠ dt (Triệt tiêu dW_t &amp; μ)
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
                    ] as Array<[BlackScholesCameraPreset, string]>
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
                  K = {frameState.strike.toFixed(0)} · C = S·N(d₁) − K·e^(-rτ)·N(d₂)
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

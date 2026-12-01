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
  CltSourceKind,
  GaussianFrameState,
  GaussianParams,
} from '../physics/gaussianProof';
import {
  GaussianCameraPreset,
  GaussianProjectedLabel,
} from '../scene/GaussianBenchScene';

type GaussDockTab = 'anim' | 'params' | 'view';

interface GaussianHUDProps {
  frameState: GaussianFrameState;
  labels: GaussianProjectedLabel[];
  params: GaussianParams;
  isPlaying: boolean;
  speed: number;
  cameraPreset: GaussianCameraPreset;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onStepStage: () => void;
  onReset: () => void;
  onScrubProgress: (progress: number) => void;
  onChangeSpeed: (speed: number) => void;
  onChangeParams: (next: Partial<GaussianParams>) => void;
  onSelectCamera: (preset: GaussianCameraPreset) => void;
  onOpenPythonModal: () => void;
}

export const GaussianHUD: React.FC<GaussianHUDProps> = ({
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
  const [activeTab, setActiveTab] = useState<GaussDockTab>('anim');

  const labelById = Object.fromEntries(labels.map((l) => [l.id, l])) as Record<
    GaussianProjectedLabel['id'],
    GaussianProjectedLabel | undefined
  >;

  return (
    <>
      {/* Projected 3D Labels */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {labelById.galtonMu?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-amber-300"
            style={{ left: `${labelById.galtonMu.x}px`, top: `${labelById.galtonMu.y}px` }}
          >
            μ = {frameState.theoreticalMean.toFixed(1)}
          </div>
        )}
        {labelById.galtonFit?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-bold text-cyan-300 whitespace-nowrap"
            style={{
              left: `${labelById.galtonFit.x}px`,
              top: `${labelById.galtonFit.y}px`,
              opacity: labelById.galtonFit.opacity,
            }}
          >
            Đường cong Gauss
          </div>
        )}
        {labelById.sig1?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-emerald-300 whitespace-nowrap"
            style={{
              left: `${labelById.sig1.x}px`,
              top: `${labelById.sig1.y}px`,
              opacity: labelById.sig1.opacity,
            }}
          >
            ±1σ · 68.27%
          </div>
        )}
        {labelById.sig2?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-sky-300 whitespace-nowrap"
            style={{
              left: `${labelById.sig2.x}px`,
              top: `${labelById.sig2.y}px`,
              opacity: labelById.sig2.opacity,
            }}
          >
            ±2σ · 95.45%
          </div>
        )}
        {labelById.sig3?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-indigo-300 whitespace-nowrap"
            style={{
              left: `${labelById.sig3.x}px`,
              top: `${labelById.sig3.y}px`,
              opacity: labelById.sig3.opacity,
            }}
          >
            ±3σ · 99.73%
          </div>
        )}
      </div>

      {/* Top-Left Minimal Spec & Live Empirical Statistics */}
      <div className="pointer-events-none fixed top-16 left-5 z-10 max-w-[min(820px,92vw)]">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
          Phân phối chuẩn Gauss (1810) — Bảng Galton &amp; Định lý Giới hạn Trung tâm
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-300">{frameState.stageLabel}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-slate-300 font-mono-tabular">
          <span>
            Số bi ={' '}
            <strong className="text-amber-300">
              {frameState.landedCount}/{frameState.dataset.totalBalls}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            Trung bình x̄ ={' '}
            <strong className="text-cyan-300">{frameState.sampleMean.toFixed(2)}</strong>{' '}
            <span className="text-slate-400">(μ={frameState.theoreticalMean.toFixed(1)})</span>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            Độ lệch chuẩn s ={' '}
            <strong className="text-emerald-300">{frameState.sampleStd.toFixed(2)}</strong>{' '}
            <span className="text-slate-400">(σ={frameState.theoreticalStd.toFixed(2)})</span>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-orange-300 font-semibold">
            CLT: {frameState.cltSampleSizeLabel}
          </span>
        </div>
      </div>

      {/* Conclusion Banner */}
      {frameState.conclusionAlpha > 0.05 && (
        <div
          className={`pointer-events-none fixed left-1/2 z-10 -translate-x-1/2 rounded-lg border border-cyan-500/50 bg-[#0b101b]/95 px-5 py-2 text-center transition-all duration-300 ${
            isCollapsed ? 'bottom-16' : 'bottom-44'
          }`}
          style={{ opacity: frameState.conclusionAlpha }}
        >
          <div className="text-sm sm:text-base font-bold text-cyan-200 font-mono-tabular">
            f(x) = (1 / σ√2π) · exp(−(x − μ)² / 2σ²) · 68.27% (±1σ) · 95.45% (±2σ) · 99.73% (±3σ)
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
                title="Thả lại từ đầu"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Đặt lại</span>
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-0.5 border border-slate-800">
              {(
                [
                  ['anim', 'Thả bi & Hội tụ CLT'],
                  ['params', 'Tầng chốt & Nguồn CLT'],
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
                      Tiến trình (Giai đoạn {frameState.stageIndex}/4 · {frameState.cltSampleSizeLabel})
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
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Số tầng chốt N:</span>
                  {([10, 12, 14] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => onChangeParams({ rows: r })}
                      className={`rounded-md px-3 py-1 text-xs font-mono-tabular font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        params.rows === r
                          ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      N = {r}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Phân phối gốc CLT:</span>
                  {(
                    [
                      ['exponential', 'Phân phối Mũ Exp(1)'],
                      ['uniform', 'Phân phối Đều U(0,1)'],
                    ] as Array<[CltSourceKind, string]>
                  ).map(([src, lbl]) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => onChangeParams({ cltSource: src })}
                      className={`rounded-md px-3 py-1 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        params.cltSource === src
                          ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {lbl}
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
                      ['galton', 'Cận cảnh Bảng Galton'],
                    ] as Array<[GaussianCameraPreset, string]>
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
                  68.27% (±1σ) · 95.45% (±2σ) · 99.73% (±3σ · Six Sigma)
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

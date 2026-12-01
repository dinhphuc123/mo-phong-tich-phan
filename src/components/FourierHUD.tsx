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
  FourierFrameState,
  FourierParams,
  FourierSubMode,
} from '../physics/fourierProof';
import {
  FourierCameraPreset,
  FourierProjectedLabel,
} from '../scene/FourierBenchScene';

type FourierDockTab = 'anim' | 'params' | 'view';

interface FourierHUDProps {
  frameState: FourierFrameState;
  labels: FourierProjectedLabel[];
  params: FourierParams;
  isPlaying: boolean;
  speed: number;
  cameraPreset: FourierCameraPreset;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onStepStage: () => void;
  onReset: () => void;
  onScrubProgress: (progress: number) => void;
  onChangeSpeed: (speed: number) => void;
  onChangeParams: (next: Partial<FourierParams>) => void;
  onSelectCamera: (preset: FourierCameraPreset) => void;
  onOpenPythonModal: () => void;
}

export const FourierHUD: React.FC<FourierHUDProps> = ({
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
  const [activeTab, setActiveTab] = useState<FourierDockTab>('anim');

  const labelById = Object.fromEntries(labels.map((l) => [l.id, l])) as Record<
    FourierProjectedLabel['id'],
    FourierProjectedLabel | undefined
  >;

  return (
    <>
      {/* Projected 3D Labels */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {labelById.epiOrigin?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-sky-300 whitespace-nowrap"
            style={{ left: `${labelById.epiOrigin.x}px`, top: `${labelById.epiOrigin.y}px` }}
          >
            {labelById.epiOrigin.text}
          </div>
        )}
        {labelById.tipPoint?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-bold text-amber-200 whitespace-nowrap"
            style={{ left: `${labelById.tipPoint.x}px`, top: `${labelById.tipPoint.y}px` }}
          >
            {labelById.tipPoint.text}
          </div>
        )}
        {labelById.gibbsHint?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-cyan-200 whitespace-nowrap"
            style={{
              left: `${labelById.gibbsHint.x}px`,
              top: `${labelById.gibbsHint.y}px`,
              opacity: labelById.gibbsHint.opacity,
            }}
          >
            {labelById.gibbsHint.text}
          </div>
        )}
        {(['specPeak1', 'specPeak3', 'specPeak5'] as const).map((id) => {
          const item = labelById[id];
          if (!item?.visible) return null;
          return (
            <div
              key={id}
              className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-bold text-orange-300 whitespace-nowrap"
              style={{
                left: `${item.x}px`,
                top: `${item.y}px`,
                opacity: item.opacity,
              }}
            >
              {item.text}
            </div>
          );
        })}
      </div>

      {/* Top-Left Minimal Spec & Live Fourier Readout */}
      <div className="pointer-events-none fixed top-16 left-5 z-10 max-w-[min(860px,92vw)]">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
          Biến đổi Fourier (1822) — Vòng tròn Epicycles &amp; Phổ Tần số |f̂(ξ)|
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-300">{frameState.stageLabel}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-slate-300 font-mono-tabular">
          <span>
            Số thành phần ={' '}
            <strong className="text-amber-300">N = {frameState.activeTermCount}</strong>{' '}
            <span className="text-slate-400">(K ≤ {frameState.maxOddOrder})</span>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            Biên độ tức thời ={' '}
            <strong className="text-cyan-300">{frameState.tipY.toFixed(3)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-sky-300">{frameState.formulaEquation}</span>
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
            f̂(ξ) = ∫ f(t)e^(−2πiξt) dt   ⇔   f(t) = Σ cₙ e^(inω₀t)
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
                title="Chuyển sang bậc họa âm tiếp theo"
              >
                <StepForward className="h-3.5 w-3.5" />
                <span>Bước sau</span>
              </button>
              <button
                type="button"
                onClick={onReset}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Chạy lại từ đầu"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Đặt lại</span>
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-0.5 border border-slate-800">
              {(
                [
                  ['anim', 'Tổng hợp & Tiến trình'],
                  ['params', 'Họa âm & Phân tích FFT'],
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
                      Tiến trình (Giai đoạn {frameState.stageIndex}/5 · K ≤ {frameState.maxOddOrder})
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
                    Tốc độ quay Epicycles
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
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-400">Chế độ:</span>
                  {(
                    [
                      ['synthesis', 'Tổng hợp Epicycles'],
                      ['analysis', 'Phân tích FFT (Nhiễu)'],
                    ] as Array<[FourierSubMode, string]>
                  ).map(([sm, lbl]) => (
                    <button
                      key={sm}
                      type="button"
                      onClick={() => onChangeParams({ subMode: sm })}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        params.subMode === sm
                          ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {params.subMode === 'synthesis' ? (
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-slate-400 mr-1">Bậc K:</span>
                    {(['auto', 1, 3, 5, 11, 25] as const).map((preset) => (
                      <button
                        key={String(preset)}
                        type="button"
                        onClick={() => onChangeParams({ harmonicPreset: preset })}
                        className={`rounded-md px-2 py-1 text-xs font-mono-tabular font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          params.harmonicPreset === preset
                            ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                            : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {preset === 'auto' ? 'Tự động' : preset}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs text-slate-400 whitespace-nowrap">
                      Nhiễu ngẫu nhiên ={' '}
                      <strong className="text-amber-300 font-mono-tabular">
                        {params.noiseLevel.toFixed(2)}
                      </strong>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={0.6}
                      step={0.05}
                      value={params.noiseLevel}
                      onChange={(e) =>
                        onChangeParams({ noiseLevel: parseFloat(e.target.value) })
                      }
                      className="quantum-slider w-28"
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
                      ['front', 'Chính diện 3 khung'],
                      ['angled', 'Góc nghiêng 3D'],
                      ['epicycles', 'Cận cảnh Epicycles'],
                    ] as Array<[FourierCameraPreset, string]>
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
                  Epicycles (1:1) · Miền Thời gian · Phổ Tần số FFT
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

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
import { LogarithmFrameState, LogarithmParams } from '../physics/logarithmProof';
import { LogProjectedLabel, LogarithmCameraPreset } from '../scene/LogarithmBenchScene';

type LogDockTab = 'anim' | 'nums' | 'view';

interface LogarithmHUDProps {
  frameState: LogarithmFrameState;
  labels: LogProjectedLabel[];
  params: LogarithmParams;
  isPlaying: boolean;
  speed: number;
  cameraPreset: LogarithmCameraPreset;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onStepStage: () => void;
  onReset: () => void;
  onScrubProgress: (progress: number) => void;
  onChangeSpeed: (speed: number) => void;
  onChangeParams: (next: Partial<LogarithmParams>) => void;
  onSelectCamera: (preset: LogarithmCameraPreset) => void;
  onOpenPythonModal: () => void;
}

export const LogarithmHUD: React.FC<LogarithmHUDProps> = ({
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
  const [activeTab, setActiveTab] = useState<LogDockTab>('anim');

  const labelById = Object.fromEntries(labels.map((l) => [l.id, l])) as Record<
    LogProjectedLabel['id'],
    LogProjectedLabel | undefined
  >;

  const prodStr = Number.isInteger(frameState.product)
    ? String(frameState.product)
    : frameState.product.toFixed(2);

  return (
    <>
      {/* Projected 3D Labels */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {labelById.vecX?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-semibold text-sky-300"
            style={{
              left: `${labelById.vecX.x}px`,
              top: `${labelById.vecX.y}px`,
              opacity: labelById.vecX.opacity,
            }}
          >
            log({frameState.x.toFixed(1)})
          </div>
        )}

        {labelById.vecY?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-semibold text-emerald-300"
            style={{
              left: `${labelById.vecY.x}px`,
              top: `${labelById.vecY.y}px`,
              opacity: labelById.vecY.opacity,
            }}
          >
            + log({frameState.y.toFixed(1)})
          </div>
        )}

        {labelById.prodRule?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-sm font-bold text-amber-300"
            style={{
              left: `${labelById.prodRule.x}px`,
              top: `${labelById.prodRule.y}px`,
              opacity: labelById.prodRule.opacity,
            }}
          >
            x·y = {prodStr}
          </div>
        )}

        {labelById.u1?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-sky-300"
            style={{
              left: `${labelById.u1.x}px`,
              top: `${labelById.u1.y}px`,
              opacity: labelById.u1.opacity,
            }}
          >
            u₁ = {frameState.u1.toFixed(2)}
          </div>
        )}

        {labelById.u2?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-emerald-300"
            style={{
              left: `${labelById.u2.x}px`,
              top: `${labelById.u2.y}px`,
              opacity: labelById.u2.opacity,
            }}
          >
            u₂ = {frameState.u2.toFixed(2)}
          </div>
        )}

        {labelById.curveProd?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-amber-300"
            style={{
              left: `${labelById.curveProd.x}px`,
              top: `${labelById.curveProd.y}px`,
              opacity: labelById.curveProd.opacity,
            }}
          >
            2^(u₁+u₂) = {prodStr}
          </div>
        )}
      </div>

      {/* Top-Left Minimal Spec & Algebraic Isomorphism Readout */}
      <div className="pointer-events-none fixed top-16 left-5 z-10 max-w-[min(620px,90vw)]">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
          Logarit (John Napier, 1614) &amp; Thước tính Slide Rule
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-300">{frameState.stageLabel}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300 font-mono-tabular">
          <span>
            x = <strong className="text-sky-400">{frameState.x.toFixed(1)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            y = <strong className="text-emerald-400">{frameState.y.toFixed(1)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            x·y = <strong className="text-amber-300">{prodStr}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            log₂(x) + log₂(y) ={' '}
            <strong className="text-slate-100">
              {frameState.u1.toFixed(2)} + {frameState.u2.toFixed(2)} = {frameState.uSum.toFixed(2)}
            </strong>
          </span>
        </div>
      </div>

      {/* Conclusion Banner */}
      {frameState.conclusionAlpha > 0.05 && (
        <div
          className={`pointer-events-none fixed left-1/2 z-10 -translate-x-1/2 rounded-lg border border-amber-500/50 bg-[#0b101b]/95 px-5 py-2 text-center transition-all duration-300 ${
            isCollapsed ? 'bottom-16' : 'bottom-44'
          }`}
          style={{ opacity: frameState.conclusionAlpha }}
        >
          <div className="text-sm sm:text-base font-bold text-amber-300 font-mono-tabular">
            log({frameState.x.toFixed(1)}) + log({frameState.y.toFixed(1)}) = log({frameState.x.toFixed(1)} ×{' '}
            {frameState.y.toFixed(1)}) = log({prodStr})
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Dock */}
      <div
        className={`fixed bottom-5 left-1/2 z-20 w-[min(920px,94vw)] -translate-x-1/2 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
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
                <span>Giai đoạn sau</span>
              </button>
              <button
                type="button"
                onClick={onReset}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Đặt lại Giai đoạn 1"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Đặt lại</span>
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-0.5 border border-slate-800">
              {(
                [
                  ['anim', 'Tiến trình'],
                  ['nums', 'Số nhân x, y'],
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
              <span>Mã Python & Lý thuyết</span>
            </button>
          </div>

          <div className="pt-3">
            {activeTab === 'anim' && (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-8">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-300">
                      Tiến trình trượt thước (Giai đoạn {frameState.stageIndex}/4)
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

            {activeTab === 'nums' && (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-300">Thừa số thứ nhất x</span>
                    <span className="font-mono-tabular text-sky-400">{params.x.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={1.2}
                    max={3.8}
                    step={0.1}
                    value={params.x}
                    onChange={(e) => onChangeParams({ x: parseFloat(e.target.value) })}
                    className="quantum-slider"
                  />
                </div>

                <div className="sm:col-span-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-300">Thừa số thứ hai y</span>
                    <span className="font-mono-tabular text-emerald-400">{params.y.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={1.2}
                    max={3.8}
                    step={0.1}
                    value={params.y}
                    onChange={(e) => onChangeParams({ y: parseFloat(e.target.value) })}
                    className="quantum-slider"
                  />
                </div>

                <div className="sm:col-span-4 flex items-center gap-1.5 justify-end">
                  <button
                    type="button"
                    onClick={() => onChangeParams({ x: 2.0, y: 3.0 })}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-mono-tabular text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    2 × 3 = 6
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeParams({ x: 2.5, y: 3.2 })}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-mono-tabular text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    2.5 × 3.2 = 8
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
                      ['front', 'Chính diện (Đường cong + Thước)'],
                      ['angled', 'Góc nghiêng 3D'],
                    ] as Array<[LogarithmCameraPreset, string]>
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
                  x = 2^u₁ · y = 2^u₂ ⇒ x·y = 2^(u₁+u₂)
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

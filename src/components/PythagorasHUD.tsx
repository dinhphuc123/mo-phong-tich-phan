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
import { PythagorasFrameState, PythagorasParams } from '../physics/pythagorasProof';
import { ProjectedLabel, PythagorasCameraPreset } from '../scene/PythagorasBenchScene';

type PythagorasDockTab = 'anim' | 'dims' | 'view';

interface PythagorasHUDProps {
  frameState: PythagorasFrameState;
  labels: ProjectedLabel[];
  params: PythagorasParams;
  isPlaying: boolean;
  speed: number;
  cameraPreset: PythagorasCameraPreset;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onStepStage: () => void;
  onReset: () => void;
  onScrubProgress: (progress: number) => void;
  onChangeSpeed: (speed: number) => void;
  onChangeParams: (next: Partial<PythagorasParams>) => void;
  onSelectCamera: (preset: PythagorasCameraPreset) => void;
  onOpenPythonModal: () => void;
}

export const PythagorasHUD: React.FC<PythagorasHUDProps> = ({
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
  const [activeTab, setActiveTab] = useState<PythagorasDockTab>('anim');

  const aSq = (frameState.a * frameState.a).toFixed(frameState.a % 1 === 0 ? 0 : 2);
  const bSq = (frameState.b * frameState.b).toFixed(frameState.b % 1 === 0 ? 0 : 2);
  const cSq = (frameState.c * frameState.c).toFixed(
    Math.abs(frameState.c * frameState.c - Math.round(frameState.c * frameState.c)) < 1e-4 ? 0 : 2,
  );
  const cStr = Number.isInteger(frameState.c) ? String(frameState.c) : frameState.c.toFixed(2);

  const labelById = Object.fromEntries(labels.map((l) => [l.id, l])) as Record<
    ProjectedLabel['id'],
    ProjectedLabel | undefined
  >;

  return (
    <>
      {/* Projected 3D Area & Leg Labels */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {labelById.c2?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 text-center font-mono-tabular transition-opacity duration-150"
            style={{
              left: `${labelById.c2.x}px`,
              top: `${labelById.c2.y}px`,
              opacity: labelById.c2.opacity,
            }}
          >
            <div className="text-xl sm:text-2xl font-bold text-amber-200 drop-shadow">
              c² = {cSq}
            </div>
            <div className="text-xs text-amber-300/90">c = {cStr}</div>
          </div>
        )}

        {labelById.a2?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 text-center font-mono-tabular"
            style={{
              left: `${labelById.a2.x}px`,
              top: `${labelById.a2.y}px`,
              opacity: labelById.a2.opacity,
            }}
          >
            <div className="text-lg sm:text-xl font-bold text-sky-200 drop-shadow">
              a² = {aSq}
            </div>
          </div>
        )}

        {labelById.b2?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 text-center font-mono-tabular"
            style={{
              left: `${labelById.b2.x}px`,
              top: `${labelById.b2.y}px`,
              opacity: labelById.b2.opacity,
            }}
          >
            <div className="text-lg sm:text-xl font-bold text-emerald-200 drop-shadow">
              b² = {bSq}
            </div>
          </div>
        )}

        {labelById.legA?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-semibold text-sky-300"
            style={{
              left: `${labelById.legA.x}px`,
              top: `${labelById.legA.y}px`,
            }}
          >
            a = {frameState.a.toFixed(frameState.a % 1 === 0 ? 0 : 1)}
          </div>
        )}

        {labelById.legB?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-semibold text-emerald-300"
            style={{
              left: `${labelById.legB.x}px`,
              top: `${labelById.legB.y}px`,
            }}
          >
            b = {frameState.b.toFixed(frameState.b % 1 === 0 ? 0 : 1)}
          </div>
        )}
      </div>

      {/* Top-Left Minimal Spec & Live Stage Readout */}
      <div className="pointer-events-none fixed top-16 left-5 z-10 max-w-[min(560px,90vw)]">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
          Chứng minh Định lý Pythagoras (Sắp xếp diện tích)
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-300">
          {frameState.stageLabel}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300 font-mono-tabular">
          <span>
            a = <strong className="text-sky-400">{frameState.a.toFixed(1)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            b = <strong className="text-emerald-400">{frameState.b.toFixed(1)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            c = <strong className="text-amber-300">{cStr}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            a² + b² = <strong className="text-slate-100">{aSq} + {bSq} = {cSq}</strong>
          </span>
        </div>
      </div>

      {/* Conclusion Highlight Banner in Stage 4 (sits cleanly above dock, never covers square) */}
      {frameState.conclusionAlpha > 0.05 && (
        <div
          className={`pointer-events-none fixed left-1/2 z-10 -translate-x-1/2 rounded-lg border border-amber-500/50 bg-[#0b101b]/95 px-5 py-2 text-center transition-all duration-300 ${
            isCollapsed ? 'bottom-16' : 'bottom-44'
          }`}
          style={{ opacity: frameState.conclusionAlpha }}
        >
          <div className="text-sm sm:text-base font-bold text-amber-300 font-mono-tabular">
            a² + b² = c² ({aSq} + {bSq} = {cSq})
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock */}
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
                  ['dims', 'Cạnh a, b'],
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
                      Tiến trình chứng minh (Giai đoạn {frameState.stageIndex}/4)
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

            {activeTab === 'dims' && (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-5">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-300">Cạnh góc vuông a</span>
                    <span className="font-mono-tabular text-sky-400">{params.a.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={1.5}
                    max={6.0}
                    step={0.1}
                    value={params.a}
                    onChange={(e) => onChangeParams({ a: parseFloat(e.target.value) })}
                    className="quantum-slider"
                  />
                </div>

                <div className="sm:col-span-5">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-300">Cạnh góc vuông b</span>
                    <span className="font-mono-tabular text-emerald-400">{params.b.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={1.5}
                    max={6.0}
                    step={0.1}
                    value={params.b}
                    onChange={(e) => onChangeParams({ b: parseFloat(e.target.value) })}
                    className="quantum-slider"
                  />
                </div>

                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onChangeParams({ a: 3, b: 4 })}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-mono-tabular font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Chuẩn 3-4-5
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
                      ['top-2d', 'Chính diện 1:1 (Vuông góc)'],
                      ['angled', 'Góc nghiêng 3D'],
                    ] as Array<[PythagorasCameraPreset, string]>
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
                  Hình vuông bao ngoài: ({params.a.toFixed(1)} + {params.b.toFixed(1)})² = {(params.a + params.b).toFixed(1)}²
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

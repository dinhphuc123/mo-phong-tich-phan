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
import { GravityFrameState, GravityParams } from '../physics/gravityProof';
import { GravityCameraPreset, GravityProjectedLabel } from '../scene/GravityBenchScene';

type GravityDockTab = 'anim' | 'cannon' | 'view';

interface GravityHUDProps {
  frameState: GravityFrameState;
  labels: GravityProjectedLabel[];
  params: GravityParams;
  isPlaying: boolean;
  speed: number;
  cameraPreset: GravityCameraPreset;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onStepStage: () => void;
  onReset: () => void;
  onScrubProgress: (progress: number) => void;
  onChangeSpeed: (speed: number) => void;
  onChangeParams: (next: Partial<GravityParams>) => void;
  onSelectCamera: (preset: GravityCameraPreset) => void;
  onOpenPythonModal: () => void;
}

export const GravityHUD: React.FC<GravityHUDProps> = ({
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
  const [activeTab, setActiveTab] = useState<GravityDockTab>('anim');

  const labelById = Object.fromEntries(labels.map((l) => [l.id, l])) as Record<
    GravityProjectedLabel['id'],
    GravityProjectedLabel | undefined
  >;

  return (
    <>
      {/* Projected 3D Labels */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {labelById.earth?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-bold text-sky-100 drop-shadow"
            style={{
              left: `${labelById.earth.x}px`,
              top: `${labelById.earth.y}px`,
              opacity: labelById.earth.opacity,
            }}
          >
            Trái Đất (1 Rₑ)
          </div>
        )}

        {labelById.cannon?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-slate-200"
            style={{
              left: `${labelById.cannon.x}px`,
              top: `${labelById.cannon.y}px`,
              opacity: labelById.cannon.opacity,
            }}
          >
            Núi phóng (1.12 Rₑ)
          </div>
        )}

        {labelById.velVec?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-emerald-400"
            style={{
              left: `${labelById.velVec.x}px`,
              top: `${labelById.velVec.y}px`,
              opacity: labelById.velVec.opacity,
            }}
          >
            v⃗
          </div>
        )}

        {labelById.forceVec?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-xs font-bold text-red-400"
            style={{
              left: `${labelById.forceVec.x}px`,
              top: `${labelById.forceVec.y}px`,
              opacity: labelById.forceVec.opacity,
            }}
          >
            F⃗g
          </div>
        )}

        {labelById.graphEarth?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-emerald-300"
            style={{
              left: `${labelById.graphEarth.x}px`,
              top: `${labelById.graphEarth.y}px`,
              opacity: labelById.graphEarth.opacity,
            }}
          >
            Mặt đất: 9.81 m/s²
          </div>
        )}

        {labelById.graphMoon?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-rose-300"
            style={{
              left: `${labelById.graphMoon.x}px`,
              top: `${labelById.graphMoon.y}px`,
              opacity: labelById.graphMoon.opacity,
            }}
          >
            Mặt Trăng (60 Rₑ): g/3600
          </div>
        )}

        {labelById.graphProbe?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-bold text-amber-300"
            style={{
              left: `${labelById.graphProbe.x}px`,
              top: `${labelById.graphProbe.y}px`,
              opacity: labelById.graphProbe.opacity,
            }}
          >
            r = {frameState.rEarthRadii.toFixed(2)} Rₑ
          </div>
        )}
      </div>

      {/* Top-Left Minimal Spec & Live Orbital Telemetry */}
      <div className="pointer-events-none fixed top-16 left-5 z-10 max-w-[min(680px,90vw)]">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
          Vạn vật Hấp dẫn (Newton, 1687) — Khẩu đại bác &amp; Định luật 1/r²
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-300">{frameState.stageLabel}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300 font-mono-tabular">
          <span>
            v₀/v₁ = <strong className="text-sky-400">{frameState.ratioV0V1.toFixed(2)}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            r = <strong className="text-amber-300">{frameState.rEarthRadii.toFixed(2)} Rₑ</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            v = <strong className="text-emerald-400">{frameState.speedKmS.toFixed(2)} km/s</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span>
            g(r) = <strong className="text-rose-300">{frameState.gAtR.toFixed(2)} m/s²</strong>
          </span>
        </div>
      </div>

      {/* Conclusion Highlight Banner */}
      {frameState.conclusionAlpha > 0.05 && (
        <div
          className={`pointer-events-none fixed left-1/2 z-10 -translate-x-1/2 rounded-lg border border-amber-500/50 bg-[#0b101b]/95 px-5 py-2 text-center transition-all duration-300 ${
            isCollapsed ? 'bottom-16' : 'bottom-44'
          }`}
          style={{ opacity: frameState.conclusionAlpha }}
        >
          <div className="text-sm sm:text-base font-bold text-amber-300 font-mono-tabular">
            F = G·M·m / r² · a(Mặt Trăng) = g / 60² ≈ 0.00272 m/s²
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
                title="Chuyển sang quỹ đạo tiếp theo"
              >
                <StepForward className="h-3.5 w-3.5" />
                <span>Quỹ đạo sau</span>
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
                  ['anim', '4 Chế độ quỹ đạo'],
                  ['cannon', 'Thử vận tốc v₀'],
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
                      {params.customMode
                        ? `Quỹ đạo thử nghiệm v₀ = ${params.customRatio.toFixed(2)}·v₁`
                        : `Tiến trình 4 quỹ đạo (Giai đoạn ${frameState.stageIndex}/4)`}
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

            {activeTab === 'cannon' && (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-8">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-slate-300">Vận tốc phóng ngang (v₀ / v₁)</span>
                    <span className="font-mono-tabular text-emerald-400">
                      v₀ = {params.customRatio.toFixed(2)}·v₁ (v₂ = 1.41·v₁)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1.55}
                    step={0.01}
                    value={params.customRatio}
                    onChange={(e) =>
                      onChangeParams({
                        customMode: true,
                        customRatio: parseFloat(e.target.value),
                      })
                    }
                    className="quantum-slider"
                  />
                </div>
                <div className="sm:col-span-4 flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChangeParams({ customMode: true, customRatio: 1.0 })}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-mono-tabular text-sky-300 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    v₁ (Tròn)
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeParams({ customMode: true, customRatio: 1.42 })}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-mono-tabular text-purple-300 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    v₂ (Thoát)
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeParams({ customMode: false })}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      !params.customMode
                        ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    4 Quỹ đạo chuẩn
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
                      ['front', 'Toàn cảnh 2 khung'],
                      ['angled', 'Góc nghiêng 3D'],
                      ['cannon', 'Cận cảnh khẩu đại bác'],
                    ] as Array<[GravityCameraPreset, string]>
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
                  d²r⃗/dt² = −(GM/r³)r⃗ · v₂ = √2·v₁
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

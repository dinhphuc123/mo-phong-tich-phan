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
import { ShannonFrameState, ShannonParams } from '../physics/shannonProof';
import {
  ShannonCameraPreset,
  ShannonProjectedLabel,
} from '../scene/ShannonBenchScene';

type ShannonDockTab = 'source' | 'channel' | 'speed' | 'view';

interface ShannonHUDProps {
  frameState: ShannonFrameState;
  labels: ShannonProjectedLabel[];
  params: ShannonParams;
  isPlaying: boolean;
  speed: number;
  cameraPreset: ShannonCameraPreset;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onStep: () => void;
  onReset: () => void;
  onChangeSpeed: (speed: number) => void;
  onChangeParams: (next: Partial<ShannonParams>) => void;
  onSelectCamera: (preset: ShannonCameraPreset) => void;
  onOpenPythonModal: () => void;
}

export const ShannonHUD: React.FC<ShannonHUDProps> = ({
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
  const [activeTab, setActiveTab] = useState<ShannonDockTab>('source');

  const labelById = Object.fromEntries(labels.map((l) => [l.id, l])) as Record<
    ShannonProjectedLabel['id'],
    ShannonProjectedLabel | undefined
  >;

  return (
    <>
      {/* Projected 3D Labels */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {(['symA', 'symB', 'symC', 'symD'] as const).map((id) => {
          const lbl = labelById[id];
          if (!lbl?.visible) return null;
          return (
            <div
              key={id}
              className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-slate-100 whitespace-nowrap"
              style={{ left: `${lbl.x}px`, top: `${lbl.y}px` }}
            >
              {lbl.text}
            </div>
          );
        })}
        {labelById.entropyNode?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-bold text-teal-300 whitespace-nowrap"
            style={{ left: `${labelById.entropyNode.x}px`, top: `${labelById.entropyNode.y}px` }}
          >
            {labelById.entropyNode.text}
          </div>
        )}
        {labelById.channelNode?.visible && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 font-mono-tabular text-[11px] font-semibold text-sky-300 whitespace-nowrap"
            style={{ left: `${labelById.channelNode.x}px`, top: `${labelById.channelNode.y}px` }}
          >
            {labelById.channelNode.text}
          </div>
        )}
      </div>

      {/* Top-Left Spec & Live Readout */}
      <div className="pointer-events-none fixed top-16 left-5 z-10 max-w-[min(960px,92vw)]">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
          Lý thuyết Thông tin &amp; Entropy Shannon (1948) — Nén Huffman &amp; Dung lượng Kênh
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-300 font-mono-tabular">
          <span className="text-teal-300">H(X) = {frameState.entropy.toFixed(3)} bits</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className="text-amber-300">L_avg = {frameState.huffmanAvg.toFixed(3)} bits</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className="text-emerald-300">Nén: {frameState.savingsPct.toFixed(1)}% vs 2-bit</span>
          <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
          <span className="text-sky-300">
            C/B = {frameState.capacityPerHz.toFixed(2)} b/s/Hz (SNR {frameState.snrDb.toFixed(0)} dB)
          </span>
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
                  ['source', 'Phân phối Nguồn (α)'],
                  ['channel', 'Kênh Shannon–Hartley'],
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
              className="flex items-center gap-1.5 rounded-lg border border-teal-500/40 bg-teal-500/10 px-3 py-1.5 text-xs font-semibold text-teal-300 hover:bg-teal-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>Mã Python &amp; Đồ thị H(X)</span>
            </button>
          </div>

          <div className="pt-3">
            {activeTab === 'source' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-400 whitespace-nowrap">
                    Độ ngẫu nhiên α ={' '}
                    <strong className="font-mono-tabular text-teal-300">
                      {frameState.alpha.toFixed(2)}
                    </strong>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={frameState.alpha}
                    onChange={(e) =>
                      onChangeParams({
                        alpha: parseFloat(e.target.value),
                        autoSweep: false,
                      })
                    }
                    className="quantum-slider w-36"
                  />
                  <div className="flex items-center gap-1">
                    {[
                      [0.0, 'Thiên lệch (0.78b)'],
                      [0.5, 'Trung bình'],
                      [1.0, 'Đều (2.00b)'],
                    ].map(([val, lbl]) => (
                      <button
                        key={String(val)}
                        type="button"
                        onClick={() =>
                          onChangeParams({ alpha: Number(val), autoSweep: false })
                        }
                        className={`rounded-md px-2 py-0.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          !params.autoSweep && Math.abs(frameState.alpha - Number(val)) < 0.04
                            ? 'border-teal-500/60 bg-teal-500/15 text-teal-300'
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
                    className="h-3.5 w-3.5 accent-teal-400 cursor-pointer"
                  />
                  <span>Tự động quét H(X): 0.78 → 2.00 bits</span>
                </label>
              </div>
            )}

            {activeTab === 'channel' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-400 whitespace-nowrap">
                    Tỷ số Tín hiệu / Nhiễu SNR ={' '}
                    <strong className="font-mono-tabular text-sky-300">
                      {params.snrDb.toFixed(0)} dB
                    </strong>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={25}
                    step={1}
                    value={params.snrDb}
                    onChange={(e) =>
                      onChangeParams({ snrDb: parseFloat(e.target.value) })
                    }
                    className="quantum-slider w-36"
                  />
                </div>
                <span className="text-xs text-slate-300 font-mono-tabular">
                  Dung lượng kênh C/B = log₂(1 + SNR) = {frameState.capacityPerHz.toFixed(2)} bits/s/Hz
                  {frameState.capacityPerHz >= frameState.huffmanAvg
                    ? ' (Đủ truyền không lỗi)'
                    : ' (Quá tải nhiễu!)'}
                </span>
              </div>
            )}

            {activeTab === 'speed' && (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Nhịp băng chuyền:</span>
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
                  {frameState.sampleChars.slice(0, 15)} → {frameState.sampleHuffmanBits.slice(0, 22)}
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
                    ] as Array<[ShannonCameraPreset, string]>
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
                  H(X) = −Σ P(xᵢ) log₂ P(xᵢ) · H(X) ≤ L_avg &lt; H(X) + 1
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

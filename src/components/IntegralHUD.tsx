import React from 'react';
import {
  AlertTriangle,
  Box,
  Camera,
  Pause,
  Play,
  RotateCcw,
  Sliders,
} from 'lucide-react';
import {
  INTEGRAL_PRESETS,
  IntegralFrameState,
  IntegralFuncKey,
  IntegralMethod,
  IntegralParams,
} from '../physics/integralProof';
import {
  IntegralCameraPreset,
  IntegralProjectedLabel,
} from '../scene/IntegralBenchScene';
import { exprToLatex, MathTex } from './MathTex';

interface IntegralHUDProps {
  frameState: IntegralFrameState;
  labels: IntegralProjectedLabel[];
  params: IntegralParams;
  isPlaying: boolean;
  cameraPreset: IntegralCameraPreset;
  isCollapsed: boolean;
  hideSidebar?: boolean;
  theme: 'dark' | 'light';
  presentationMode: boolean;
  onTogglePlay: () => void;
  onReset: () => void;
  onChangeParams: (next: Partial<IntegralParams>) => void;
  onSelectCamera: (preset: IntegralCameraPreset) => void;
}

export const IntegralHUD: React.FC<IntegralHUDProps> = ({
  frameState,
  labels,
  params,
  isPlaying,
  cameraPreset,
  isCollapsed,
  hideSidebar = false,
  theme,
  presentationMode,
  onTogglePlay,
  onReset,
  onChangeParams,
  onSelectCamera,
}) => {
  const isLight = theme === 'light';
  const labelById = Object.fromEntries(labels.map((l) => [l.id, l])) as Record<
    IntegralProjectedLabel['id'],
    IntegralProjectedLabel | undefined
  >;

  // Convergence accuracy percentage (0..100%)
  const denom = Math.max(0.5, Math.abs(frameState.exactIntegral));
  const accuracyPct = Math.max(
    0,
    Math.min(100, (1 - frameState.absError / denom) * 100),
  );

  // Textbook LaTeX strings for KaTeX
  const fTex = exprToLatex(frameState.funcLabel);
  const gTex = exprToLatex(frameState.gLabel);
  const aStr = frameState.a.toFixed(1);
  const bStr = frameState.b.toFixed(1);

  const mainFormulaTex = frameState.showSolid
    ? frameState.enableG
      ? `V = \\pi \\int_{${aStr}}^{${bStr}} \\left|f^2(x) - g^2(x)\\right|\\,dx`
      : `V = \\pi \\int_{${aStr}}^{${bStr}} \\left[${fTex}\\right]^2 dx`
    : frameState.enableG
      ? `S = \\int_{${aStr}}^{${bStr}} \\left|f(x) - g(x)\\right|\\,dx`
      : `I = \\int_{${aStr}}^{${bStr}} \\left(${fTex}\\right)\\,dx`;

  const riemannTex = `S_{${frameState.n}} = \\sum_{i=1}^{${frameState.n}} ${
    frameState.enableG ? '|f(x_i^*)-g(x_i^*)|' : 'f(x_i^*)'
  }\\Delta x`;

  const panelBg = isLight
    ? 'bg-white/95 border-slate-200 text-slate-900 shadow-lg'
    : 'bg-slate-950/90 border-slate-800 text-slate-100 shadow-2xl';
  const cardBg = isLight
    ? 'bg-slate-50 border-slate-200'
    : 'bg-slate-900/80 border-slate-800/90';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';
  const inputCls = isLight
    ? 'bg-white border-slate-300 text-slate-900 focus:border-sky-500'
    : 'bg-slate-950 border-slate-700 text-slate-100 focus:border-sky-400';

  return (
    <>
      {/* Projected 3D Labels */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {labelById.boundA?.visible && (
          <div
            className={`absolute -translate-x-1/2 -translate-y-1/2 font-mono font-bold ${
              presentationMode ? 'text-sm' : 'text-xs'
            } ${isLight ? 'text-amber-700 bg-white/80 px-1 rounded' : 'text-amber-300'}`}
            style={{ left: `${labelById.boundA.x}px`, top: `${labelById.boundA.y}px` }}
          >
            a = {frameState.a.toFixed(1)}
          </div>
        )}
        {labelById.boundB?.visible && (
          <div
            className={`absolute -translate-x-1/2 -translate-y-1/2 font-mono font-bold ${
              presentationMode ? 'text-sm' : 'text-xs'
            } ${isLight ? 'text-amber-700 bg-white/80 px-1 rounded' : 'text-amber-300'}`}
            style={{ left: `${labelById.boundB.x}px`, top: `${labelById.boundB.y}px` }}
          >
            b = {frameState.b.toFixed(1)}
          </div>
        )}
        {labelById.curve?.visible && (
          <div
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-md px-2 py-0.5 whitespace-nowrap border ${
              presentationMode ? 'text-base' : 'text-xs'
            } ${
              isLight
                ? 'bg-white/90 text-emerald-700 border-emerald-300 shadow-sm'
                : 'bg-slate-950/80 text-emerald-300 border-emerald-500/30'
            }`}
            style={{ left: `${labelById.curve.x}px`, top: `${labelById.curve.y}px` }}
          >
            <MathTex tex={`y = ${fTex}`} />
          </div>
        )}
        {labelById.solid?.visible && frameState.showSolid && (
          <div
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-md px-2.5 py-1 whitespace-nowrap border ${
              presentationMode ? 'text-sm' : 'text-xs'
            } ${
              isLight
                ? 'bg-white/95 text-sky-700 border-sky-300 shadow-sm'
                : 'bg-slate-950/85 text-sky-300 border-sky-400/40'
            }`}
            style={{ left: `${labelById.solid.x}px`, top: `${labelById.solid.y}px` }}
          >
            <MathTex
              tex={
                frameState.enableG
                  ? `V = \\pi\\int_{${aStr}}^{${bStr}} |f^2-g^2|\\,dx = ${frameState.volume3D.toFixed(3)}`
                  : `V = \\pi\\int_{${aStr}}^{${bStr}} [f(x)]^2\\,dx = ${frameState.volume3D.toFixed(3)}`
              }
            />
          </div>
        )}
      </div>

      {/* Presentation Mode Floating Readout (visible when presentationMode is on & sidebar collapsed) */}
      {presentationMode && isCollapsed && (
        <div
          className={`fixed left-5 top-16 z-20 rounded-2xl border backdrop-blur-md p-4 ${panelBg}`}
        >
          <div className="text-xl">
            <MathTex
              tex={`${mainFormulaTex} = ${
                frameState.showSolid
                  ? frameState.volume3D.toFixed(3)
                  : frameState.exactIntegral.toFixed(4)
              }`}
              displayMode
            />
          </div>
          <div className="mt-2 flex flex-wrap gap-5 text-sm">
            <span>
              <MathTex tex={`S_{${frameState.n}} = ${frameState.riemannSum.toFixed(4)}`} className={isLight ? 'text-sky-600' : 'text-sky-300'} />
            </span>
            <span>
              <MathTex tex={`|S_n - I| = ${frameState.absError.toFixed(4)}`} className={isLight ? 'text-amber-600' : 'text-amber-300'} />
            </span>
            <span className="font-mono">
              Hội tụ:{' '}
              <strong className={isLight ? 'text-emerald-600' : 'text-emerald-300'}>
                {accuracyPct.toFixed(1)}%
              </strong>
            </span>
          </div>
        </div>
      )}

      {/* Left Inspector Sidebar (Desmos / GeoGebra style) */}
      {!hideSidebar && (
      <aside
        className={`fixed left-0 top-13 bottom-0 z-20 w-80 border-r backdrop-blur-xl transition-transform duration-200 overflow-y-auto p-3.5 space-y-3 ${panelBg} ${
          isCollapsed ? '-translate-x-full' : 'translate-x-0'
        }`}
      >
        {/* 1. Textbook Math Formula & Convergence Card */}
        <div className={`rounded-xl border p-3 ${cardBg}`}>
          <div className="flex items-center justify-between mb-2">
            <span className={`text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>
              Biểu thức & Hội tụ
            </span>
            <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-400">
              n = {frameState.n}
            </span>
          </div>

          {/* Textbook KaTeX Integral Display */}
          <div
            className={`flex flex-col items-center justify-center rounded-lg py-2 px-2 mb-2.5 border overflow-x-auto ${
              isLight ? 'bg-white border-slate-200' : 'bg-slate-950/80 border-slate-800'
            }`}
          >
            <div className={presentationMode ? 'text-base' : 'text-sm'}>
              <MathTex tex={mainFormulaTex} displayMode />
            </div>
            {!frameState.showSolid && (
              <div className={`text-[11px] mt-0.5 ${mutedText}`}>
                <MathTex tex={riemannTex} />
              </div>
            )}
          </div>

          {/* Live Metrics Grid */}
          <div className="grid grid-cols-2 gap-2 font-mono">
            <div className={`rounded-lg p-2 border ${isLight ? 'bg-white border-slate-200' : 'bg-slate-950/70 border-slate-800'}`}>
              <div className={`text-[10px] ${mutedText}`}>
                <MathTex tex={`S_{${frameState.n}}`} /> (Riemann)
              </div>
              <div className={`${presentationMode ? 'text-base' : 'text-sm'} font-bold ${isLight ? 'text-sky-600' : 'text-sky-300'}`}>
                {frameState.riemannSum.toFixed(4)}
              </div>
            </div>
            <div className={`rounded-lg p-2 border ${isLight ? 'bg-white border-slate-200' : 'bg-slate-950/70 border-slate-800'}`}>
              <div className={`text-[10px] ${mutedText}`}>
                {frameState.enableG ? <MathTex tex="S" /> : <MathTex tex="I" />} (Chính xác)
              </div>
              <div className={`${presentationMode ? 'text-base' : 'text-sm'} font-bold ${isLight ? 'text-emerald-600' : 'text-emerald-300'}`}>
                {frameState.exactIntegral.toFixed(4)}
              </div>
            </div>
            <div className={`rounded-lg p-2 border ${isLight ? 'bg-white border-slate-200' : 'bg-slate-950/70 border-slate-800'}`}>
              <div className={`text-[10px] ${mutedText}`}>
                Sai số <MathTex tex="|S_n - I|" />
              </div>
              <div className={`${presentationMode ? 'text-base' : 'text-sm'} font-bold ${isLight ? 'text-amber-600' : 'text-amber-300'}`}>
                {frameState.absError.toFixed(4)}
              </div>
            </div>
            <div className={`rounded-lg p-2 border ${isLight ? 'bg-white border-slate-200' : 'bg-slate-950/70 border-slate-800'}`}>
              <div className={`text-[10px] ${mutedText}`}>
                Thể tích <MathTex tex="V_{Ox}" />
              </div>
              <div className={`${presentationMode ? 'text-base' : 'text-sm'} font-bold ${isLight ? 'text-indigo-600' : 'text-indigo-300'}`}>
                {frameState.volume3D.toFixed(3)}
              </div>
            </div>
          </div>

          {/* Convergence Accuracy Progress Bar */}
          <div className="mt-2.5">
            <div className="flex justify-between text-[11px] mb-1">
              <span className={mutedText}>Độ chính xác hội tụ</span>
              <span className={`font-mono font-bold ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`}>
                {accuracyPct.toFixed(1)}%
              </span>
            </div>
            <div className={`h-2 w-full rounded-full overflow-hidden ${isLight ? 'bg-slate-200' : 'bg-slate-800'}`}>
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all duration-200"
                style={{ width: `${accuracyPct}%` }}
              />
            </div>
          </div>

          {/* Smart Mathematical Warnings */}
          {frameState.mathWarnings.length > 0 && (
            <div className="mt-2.5 space-y-1.5">
              {frameState.mathWarnings.map((w, idx) => (
                <div
                  key={idx}
                  className={`flex items-start gap-1.5 rounded-lg border p-2 text-[11px] leading-snug ${
                    isLight
                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                      : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                  }`}
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 2. Function & Bounds Card */}
        <div className={`rounded-xl border p-3 space-y-2.5 ${cardBg}`}>
          <div className="flex items-center gap-1.5">
            <Sliders className="h-3.5 w-3.5 text-sky-400" />
            <span className={`text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>
              Hàm số f(x) & Cận [a, b]
            </span>
          </div>

          <select
            value={params.funcKey}
            onChange={(e) => {
              const key = e.target.value as IntegralFuncKey;
              if (key === 'custom') {
                onChangeParams({ funcKey: 'custom' });
              } else {
                const p = INTEGRAL_PRESETS[key];
                onChangeParams({ funcKey: key, a: p.defaultA, b: p.defaultB });
              }
            }}
            className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
          >
            <option value="parabola">f(x) = 0.25x² + 0.5</option>
            <option value="arch">f(x) = -0.35x² + 2.1x</option>
            <option value="sine">f(x) = sin(x) + 1.5</option>
            <option value="cubic">f(x) = 0.2x³ - 0.8x (Âm & Dương)</option>
            <option value="exp">f(x) = 0.5·e^(0.35x)</option>
            <option value="custom">✏️ Nhập hàm f(x) tùy ý...</option>
          </select>

          {params.funcKey === 'custom' && (
            <div>
              <input
                type="text"
                value={params.customExpr}
                onChange={(e) => onChangeParams({ customExpr: e.target.value })}
                placeholder="VD: x^2 - 2x + 2, sin(2x) + 1"
                className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono outline-none ${inputCls}`}
              />
              {!presentationMode && (
                <div className={`mt-1 text-[10px] ${mutedText}`}>
                  Hỗ trợ: ^, sin, cos, tan, sqrt, abs, ln, exp, pi, e
                </div>
              )}
              {frameState.customError && (
                <div className="mt-1 text-[11px] text-rose-500 font-medium">{frameState.customError}</div>
              )}
            </div>
          )}

          {/* Second Function g(x) Toggle & Input */}
          <div className={`pt-2 border-t ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
            <label className="flex items-center justify-between cursor-pointer select-none">
              <span className="text-xs font-semibold text-purple-400">
                + Hàm thứ hai g(x) (2 đồ thị)
              </span>
              <input
                type="checkbox"
                checked={params.enableG}
                onChange={(e) => onChangeParams({ enableG: e.target.checked })}
                className="h-4 w-4 accent-purple-500 rounded"
              />
            </label>

            {params.enableG && (
              <div className="mt-2 space-y-2">
                <input
                  type="text"
                  value={params.gExpr}
                  onChange={(e) => onChangeParams({ gExpr: e.target.value })}
                  placeholder="VD: 0.5x + 0.8"
                  className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono outline-none ${inputCls}`}
                />
                {frameState.gError && (
                  <div className="text-[11px] text-rose-500 font-medium">{frameState.gError}</div>
                )}
                {frameState.intersections.length > 0 && (
                  <div className="space-y-1.5">
                    <div className={`text-[11px] font-mono ${mutedText}`}>
                      Giao điểm: {frameState.intersections.map((p) => `x≈${p.x.toFixed(2)}`).join(', ')}
                    </div>
                    {frameState.intersections.length >= 2 && (
                      <button
                        onClick={() =>
                          onChangeParams({
                            a: Number(frameState.intersections[0].x.toFixed(2)),
                            b: Number(
                              frameState.intersections[frameState.intersections.length - 1].x.toFixed(2),
                            ),
                          })
                        }
                        className="w-full rounded-lg border border-amber-500/40 bg-amber-500/15 py-1 text-[11px] font-semibold text-amber-400 hover:bg-amber-500/25 transition"
                      >
                        Đặt cận [a, b] theo giao điểm
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className={mutedText}>Cận a</span>
                <span className="font-mono font-bold text-amber-500">{params.a.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={-3}
                max={5}
                step={0.2}
                value={params.a}
                onChange={(e) => onChangeParams({ a: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className={mutedText}>Cận b</span>
                <span className="font-mono font-bold text-amber-500">{params.b.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={-2}
                max={6}
                step={0.2}
                value={params.b}
                onChange={(e) => onChangeParams({ b: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </div>
          </div>
        </div>

        {/* 3. Riemann Method & Camera Presets */}
        <div className={`rounded-xl border p-3 space-y-2.5 ${cardBg}`}>
          <span className={`block text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>
            Phương pháp xấp xỉ
          </span>
          <div className="grid grid-cols-4 gap-1.5">
            {(['left', 'right', 'mid', 'trap'] as IntegralMethod[]).map((m) => (
              <button
                key={m}
                onClick={() => onChangeParams({ method: m })}
                className={`rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                  params.method === m
                    ? 'border-sky-500 bg-sky-500/20 text-sky-400'
                    : isLight
                      ? 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                      : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200'
                }`}
              >
                {m === 'left' ? 'Trái' : m === 'right' ? 'Phải' : m === 'mid' ? 'Giữa' : 'Thang'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 pt-1">
            <Camera className="h-3.5 w-3.5 text-sky-400" />
            <span className={`text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>
              Góc nhìn Camera 3D
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {([
              ['iso', '3D'],
              ['front', 'Oxy'],
              ['top', 'Trên'],
            ] as [IntegralCameraPreset, string][]).map(([preset, label]) => (
              <button
                key={preset}
                onClick={() => onSelectCamera(preset)}
                className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                  cameraPreset === preset
                    ? 'border-sky-500 bg-sky-500/20 text-sky-400'
                    : isLight
                      ? 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                      : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </aside>
      )}

      {/* Floating Bottom Playback Pill */}
      <div
        className={`fixed bottom-4 z-30 flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-2.5 backdrop-blur-xl transition-all duration-200 ${panelBg} ${
          isCollapsed ? 'left-1/2 -translate-x-1/2' : 'left-[calc(50%+10rem)] -translate-x-1/2'
        }`}
      >
        <button
          onClick={onTogglePlay}
          className="flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400 transition"
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {isPlaying ? 'Tạm dừng' : params.showSolid ? 'Quay 0°→360°' : 'Tăng dần n'}
        </button>

        <button
          onClick={onReset}
          className={`rounded-xl border p-1.5 transition ${
            isLight
              ? 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
              : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
          }`}
          title="Đặt lại (R)"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        {params.showSolid ? (
          <div className="flex items-center gap-2 min-w-[160px]">
            <span className={`text-xs font-mono font-bold ${isLight ? 'text-indigo-600' : 'text-indigo-300'}`}>
              θ={Math.round(params.revolveAngle)}°
            </span>
            <input
              type="range"
              min={0}
              max={360}
              step={2}
              value={params.revolveAngle}
              onChange={(e) => onChangeParams({ revolveAngle: Number(e.target.value) })}
              className="w-28 sm:w-36 accent-indigo-500"
            />
          </div>
        ) : (
          <div className="flex items-center gap-2 min-w-[150px]">
            <span className={`text-xs font-mono font-bold ${isLight ? 'text-sky-600' : 'text-sky-300'}`}>
              n={frameState.n}
            </span>
            <input
              type="range"
              min={1}
              max={80}
              step={1}
              value={frameState.n}
              onChange={(e) => onChangeParams({ n: Number(e.target.value) })}
              className="w-28 sm:w-36 accent-sky-500"
            />
          </div>
        )}

        <button
          onClick={() => onChangeParams({ showSolid: !params.showSolid })}
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
            params.showSolid
              ? 'border-indigo-500 bg-indigo-500/20 text-indigo-400'
              : isLight
                ? 'border-slate-300 bg-white text-slate-700 hover:border-sky-500'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-sky-400'
          }`}
        >
          <Box className="h-3.5 w-3.5" />
          Khối tròn xoay 3D
        </button>
      </div>
    </>
  );
};

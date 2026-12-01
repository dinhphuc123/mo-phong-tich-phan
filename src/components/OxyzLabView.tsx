import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Sun,
} from 'lucide-react';
import {
  computeOxyz,
  OXYZ_PRESETS,
  OxyzParams,
} from '../physics/oxyzMath';
import { OxyzBenchScene } from '../scene/OxyzBenchScene';
import { MathTex } from './MathTex';

interface OxyzLabViewProps {
  onBackToPortal: () => void;
}

export const OxyzLabView: React.FC<OxyzLabViewProps> = ({ onBackToPortal }) => {
  const [params, setParams] = useState<OxyzParams>(OXYZ_PRESETS.distance.params);
  const [theme, setTheme] = useState<'dark' | 'light'>('light');
  const [isCollapsed, setIsCollapsed] = useState(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<OxyzBenchScene | null>(null);

  const computed = useMemo(() => computeOxyz(params), [params]);
  const stateRef = useRef({ params, computed });
  stateRef.current = { params, computed };

  useEffect(() => {
    if (!mountRef.current) return;
    const bench = new OxyzBenchScene(mountRef.current);
    bench.setTheme(theme);
    sceneRef.current = bench;

    const onResize = () => bench.resize();
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const loop = () => {
      bench.update(stateRef.current.params, stateRef.current.computed);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      bench.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.setTheme(theme);
  }, [theme]);

  const isLight = theme === 'light';
  const panelBg = isLight
    ? 'bg-white/95 border-slate-200 text-slate-900 shadow-lg'
    : 'bg-slate-950/90 border-slate-800 text-slate-100 shadow-2xl';
  const cardBg = isLight
    ? 'bg-slate-50 border-slate-200'
    : 'bg-slate-900/80 border-slate-800/90';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';

  const handleCapturePNG = () => {
    const dataUrl = sceneRef.current?.capturePNG();
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'hinh-hoc-oxyz-3d.png';
    a.click();
  };

  return (
    <div className={`relative h-screen w-screen overflow-hidden ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-slate-950 text-slate-100'}`}>
      {/* Top Header */}
      <header
        className={`fixed top-0 left-0 right-0 z-40 flex h-13 items-center justify-between border-b px-4 backdrop-blur-xl ${
          isLight ? 'border-slate-200 bg-white/90 text-slate-900' : 'border-slate-800/90 bg-slate-950/90 text-slate-100'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <button
            onClick={onBackToPortal}
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              isLight
                ? 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
                : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-sky-400'
            }`}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Cổng Toán 12
          </button>
          <button
            onClick={() => setIsCollapsed((c) => !c)}
            className={`rounded-lg p-1.5 transition ${isLight ? 'hover:bg-slate-100 text-slate-600' : 'hover:bg-slate-800 text-slate-300'}`}
            title="Ẩn/Hiện bảng điều khiển"
          >
            {isCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
          <span className="text-sm font-bold tracking-tight">Hình học Tọa độ Oxyz 3D</span>
          <span className="hidden sm:inline-block rounded-full bg-purple-500/15 px-2 py-0.5 text-[10px] font-semibold text-purple-400 border border-purple-500/25">
            Toán 12 THPT
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setParams(OXYZ_PRESETS.distance.params)}
            className={`rounded-lg border p-1.5 transition ${
              isLight ? 'border-slate-200 bg-white text-slate-700' : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
            title="Đặt lại"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            className={`rounded-lg border p-1.5 transition ${
              isLight ? 'border-slate-200 bg-white text-slate-700' : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            {isLight ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </button>
          <button
            onClick={handleCapturePNG}
            className={`hidden sm:flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              isLight ? 'border-slate-200 bg-white text-slate-700 hover:border-sky-500' : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-sky-400'
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            Chụp PNG
          </button>
        </div>
      </header>

      {/* 3D Canvas */}
      <div ref={mountRef} className="h-full w-full pt-13" />

      {/* Left Inspector Sidebar */}
      <aside
        className={`fixed left-0 top-13 bottom-0 z-20 w-80 border-r backdrop-blur-xl transition-transform duration-200 overflow-y-auto p-3.5 space-y-3 ${panelBg} ${
          isCollapsed ? '-translate-x-full' : 'translate-x-0'
        }`}
      >
        {/* Presets */}
        <div className={`rounded-xl border p-3 space-y-2 ${cardBg}`}>
          <div className={`text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>
            Ví dụ chuẩn SGK Toán 12
          </div>
          <div className="flex flex-col gap-1.5">
            {Object.entries(OXYZ_PRESETS).map(([key, item]) => (
              <button
                key={key}
                onClick={() => setParams(item.params)}
                className={`text-left rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  isLight
                    ? 'border-slate-200 bg-white text-slate-700 hover:border-sky-500'
                    : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-sky-400'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Live KaTeX Results */}
        <div className={`rounded-xl border p-3 space-y-2 ${cardBg}`}>
          <div className={`text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>
            Phương trình & Kết quả
          </div>
          {params.showPlane && (
            <div className="text-xs text-sky-400 overflow-x-auto">
              <MathTex tex={computed.planeTex} />
            </div>
          )}
          {params.showLine && (
            <div className="text-xs text-amber-400 overflow-x-auto">
              <MathTex tex={computed.lineTex} />
            </div>
          )}
          {params.showSphere && (
            <div className="text-xs text-purple-400 overflow-x-auto">
              <MathTex tex={computed.sphereTex} />
            </div>
          )}

          <div className="grid grid-cols-1 gap-1.5 pt-1 text-xs font-mono">
            {params.showPointA && params.showPlane && (
              <div className={`rounded-lg p-2 border ${isLight ? 'bg-white border-slate-200' : 'bg-slate-950/70 border-slate-800'}`}>
                <MathTex tex={`d(A,(P)) = ${computed.distAtoP.toFixed(3)}`} className="text-rose-400 font-bold" />
                <div className={`text-[10px] mt-0.5 ${mutedText}`}>
                  Hình chiếu H({computed.footH.x.toFixed(2)}; {computed.footH.y.toFixed(2)}; {computed.footH.z.toFixed(2)})
                </div>
              </div>
            )}
            {params.showLine && params.showPlane && (
              <div className={`rounded-lg p-2 border ${isLight ? 'bg-white border-slate-200' : 'bg-slate-950/70 border-slate-800'}`}>
                <MathTex
                  tex={`\\widehat{(d,(P))} \\approx ${computed.angleLinePlaneDeg.toFixed(1)}^\\circ`}
                  className="text-amber-400 font-bold"
                />
              </div>
            )}
            {params.showSphere && params.showPlane && (
              <div className={`rounded-lg p-2 border ${isLight ? 'bg-white border-slate-200' : 'bg-slate-950/70 border-slate-800'}`}>
                <div className="text-purple-400 font-bold">
                  {computed.spherePlaneRelation === 'intersect'
                    ? `Cắt nhau — Đường tròn r = ${computed.intersectCircleRadius.toFixed(2)}`
                    : computed.spherePlaneRelation === 'tangent'
                      ? 'Tiếp xúc nhau (d = R)'
                      : 'Không cắt nhau (d > R)'}
                </div>
                <div className={`text-[10px] mt-0.5 ${mutedText}`}>
                  d(I, (P)) = {computed.distItoP.toFixed(2)} | R = {params.sphereR.toFixed(2)}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Plane Controls */}
        <div className={`rounded-xl border p-3 space-y-2 ${cardBg}`}>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-xs font-bold text-sky-400">Mặt phẳng (P): Ax + By + Cz + D = 0</span>
            <input
              type="checkbox"
              checked={params.showPlane}
              onChange={(e) => setParams((p) => ({ ...p, showPlane: e.target.checked }))}
              className="accent-sky-500"
            />
          </label>
          {params.showPlane && (
            <div className="grid grid-cols-2 gap-2 text-xs">
              {(['planeA', 'planeB', 'planeC', 'planeD'] as const).map((k) => (
                <div key={k}>
                  <div className="flex justify-between">
                    <span className={mutedText}>{k.slice(-1)}</span>
                    <span className="font-mono text-sky-400">{params[k]}</span>
                  </div>
                  <input
                    type="range"
                    min={-4}
                    max={4}
                    step={0.5}
                    value={params[k]}
                    onChange={(e) => setParams((p) => ({ ...p, [k]: Number(e.target.value) }))}
                    className="w-full accent-sky-500"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Point A & Line d & Sphere (S) Toggles */}
        <div className={`rounded-xl border p-3 space-y-2.5 ${cardBg}`}>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-xs font-bold text-rose-400">Điểm A & Khoảng cách d(A, (P))</span>
            <input
              type="checkbox"
              checked={params.showPointA}
              onChange={(e) => setParams((p) => ({ ...p, showPointA: e.target.checked }))}
              className="accent-rose-500"
            />
          </label>
          {params.showPointA && (
            <div className="grid grid-cols-3 gap-1.5 text-xs">
              {(['x', 'y', 'z'] as const).map((axis) => (
                <div key={axis}>
                  <div className="flex justify-between">
                    <span className={mutedText}>{axis}_A</span>
                    <span className="font-mono text-rose-400">{params.pointA[axis]}</span>
                  </div>
                  <input
                    type="range"
                    min={-4}
                    max={4}
                    step={0.5}
                    value={params.pointA[axis]}
                    onChange={(e) =>
                      setParams((p) => ({ ...p, pointA: { ...p.pointA, [axis]: Number(e.target.value) } }))
                    }
                    className="w-full accent-rose-500"
                  />
                </div>
              ))}
            </div>
          )}

          <label className="flex items-center justify-between cursor-pointer pt-1 border-t border-slate-800/60">
            <span className="text-xs font-bold text-amber-400">Đường thẳng d (VTCP u)</span>
            <input
              type="checkbox"
              checked={params.showLine}
              onChange={(e) => setParams((p) => ({ ...p, showLine: e.target.checked }))}
              className="accent-amber-500"
            />
          </label>

          <label className="flex items-center justify-between cursor-pointer pt-1 border-t border-slate-800/60">
            <span className="text-xs font-bold text-purple-400">Mặt cầu (S) — Bán kính R</span>
            <input
              type="checkbox"
              checked={params.showSphere}
              onChange={(e) => setParams((p) => ({ ...p, showSphere: e.target.checked }))}
              className="accent-purple-500"
            />
          </label>
          {params.showSphere && (
            <div>
              <div className="flex justify-between text-xs">
                <span className={mutedText}>Bán kính R</span>
                <span className="font-mono text-purple-400">{params.sphereR.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={4}
                step={0.1}
                value={params.sphereR}
                onChange={(e) => setParams((p) => ({ ...p, sphereR: Number(e.target.value) }))}
                className="w-full accent-purple-500"
              />
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};

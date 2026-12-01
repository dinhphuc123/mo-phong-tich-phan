import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  Code2,
  Copy,
  Download,
  GraduationCap,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Presentation,
  Share2,
  Sun,
  Wrench,
  X,
} from 'lucide-react';
import { IntegralCoursePanel } from './components/IntegralCoursePanel';
import { IntegralHUD } from './components/IntegralHUD';
import { INTEGRAL_STATIONS } from './data/integralCourseware';
import {
  computeIntegralState,
  INTEGRAL_PRESETS,
  IntegralParams,
} from './physics/integralProof';
import {
  IntegralBenchScene,
  IntegralCameraPreset,
  IntegralProjectedLabel,
} from './scene/IntegralBenchScene';
import {
  PYTHON_INTEGRAL_CODE,
  PYTHON_INTEGRAL_FILENAME,
} from './data/pythonIntegralCode';

const INITIAL_PARAMS: IntegralParams = {
  funcKey: 'parabola',
  customExpr: 'x^2 - 2x + 2',
  enableG: false,
  gExpr: '0.5x + 0.8',
  a: INTEGRAL_PRESETS.parabola.defaultA,
  b: INTEGRAL_PRESETS.parabola.defaultB,
  n: 6,
  method: 'left',
  showSolid: false,
  revolveAngle: 360,
};

function loadParamsFromURL(): IntegralParams {
  try {
    const sp = new URLSearchParams(window.location.search);
    if (!sp.has('fn') && !sp.has('a') && !sp.has('b')) return INITIAL_PARAMS;
    return {
      funcKey: (sp.get('fn') as IntegralParams['funcKey']) || INITIAL_PARAMS.funcKey,
      customExpr: sp.get('expr') ?? INITIAL_PARAMS.customExpr,
      enableG: sp.get('eg') === '1',
      gExpr: sp.get('gx') ?? INITIAL_PARAMS.gExpr,
      a: sp.has('a') ? Number(sp.get('a')) : INITIAL_PARAMS.a,
      b: sp.has('b') ? Number(sp.get('b')) : INITIAL_PARAMS.b,
      n: sp.has('n') ? Number(sp.get('n')) : INITIAL_PARAMS.n,
      method: (sp.get('m') as IntegralParams['method']) || INITIAL_PARAMS.method,
      showSolid: sp.get('s3d') === '1',
      revolveAngle: sp.has('th') ? Number(sp.get('th')) : INITIAL_PARAMS.revolveAngle,
    };
  } catch {
    return INITIAL_PARAMS;
  }
}

export function IntegralLabApp({
  onBackToPortal,
  initialMode,
}: {
  onBackToPortal?: () => void;
  initialMode?: 'sandbox' | 'learn';
}) {
  const startMode: 'sandbox' | 'learn' = useMemo(() => {
    if (initialMode) return initialMode;
    const sp = new URLSearchParams(window.location.search);
    return sp.get('mode') === 'learn' ? 'learn' : 'sandbox';
  }, [initialMode]);

  const [labMode, setLabMode] = useState<'sandbox' | 'learn'>(startMode);
  const [stationIdx, setStationIdx] = useState(0);
  const [theme, setTheme] = useState<'dark' | 'light'>('light');
  const [presentationMode, setPresentationMode] = useState(false);
  const [params, setParams] = useState<IntegralParams>(() =>
    startMode === 'learn'
      ? structuredClone(INTEGRAL_STATIONS[0].initialParams)
      : loadParamsFromURL(),
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<IntegralCameraPreset>('iso');
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [labels, setLabels] = useState<IntegralProjectedLabel[]>([]);
  const [showPython, setShowPython] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sharedCopied, setSharedCopied] = useState(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<IntegralBenchScene | null>(null);

  const frameState = useMemo(() => computeIntegralState(params, 0, false), [params]);
  const frameStateRef = useRef(frameState);
  frameStateRef.current = frameState;

  // Mount Three.js scene
  useEffect(() => {
    if (!mountRef.current) return;
    const bench = new IntegralBenchScene(mountRef.current);
    bench.setTheme(theme);
    sceneRef.current = bench;

    const onResize = () => bench.resize();
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const loop = () => {
      const nextLabels = bench.update(frameStateRef.current);
      setLabels(nextLabels);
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

  // Sync theme to Three.js scene
  useEffect(() => {
    sceneRef.current?.setTheme(theme);
  }, [theme]);

  // Animate n increasing OR 3D revolution sweep (0° -> 360°) when playing
  useEffect(() => {
    if (!isPlaying) return;
    if (params.showSolid) {
      const timer = window.setInterval(() => {
        setParams((prev) => {
          if (prev.revolveAngle >= 360) {
            setIsPlaying(false);
            return prev;
          }
          return { ...prev, revolveAngle: Math.min(360, prev.revolveAngle + 6) };
        });
      }, 30);
      return () => window.clearInterval(timer);
    }
    const timer = window.setInterval(() => {
      setParams((prev) => {
        if (prev.n >= 80) {
          setIsPlaying(false);
          return prev;
        }
        const step = prev.n < 20 ? 1 : 4;
        return { ...prev, n: Math.min(80, prev.n + step) };
      });
    }, 180);
    return () => window.clearInterval(timer);
  }, [isPlaying, params.showSolid]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => {
          if (!p && params.n >= 80) setParams((prev) => ({ ...prev, n: 1 }));
          return !p;
        });
      } else if (e.key === 'h' || e.key === 'H') {
        setIsCollapsed((c) => !c);
      } else if (e.key === 'r' || e.key === 'R') {
        setIsPlaying(false);
        setParams(INITIAL_PARAMS);
      } else if (e.key === 'Escape') {
        setShowPython(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [params.n]);

  const loadStation = (idx: number) => {
    const st = INTEGRAL_STATIONS[idx] ?? INTEGRAL_STATIONS[0];
    setIsPlaying(false);
    setStationIdx(idx);
    setParams(structuredClone(st.initialParams));
    setCameraPreset('iso');
    sceneRef.current?.setCameraPreset('iso');
  };

  const switchMode = (next: 'sandbox' | 'learn') => {
    setIsPlaying(false);
    setLabMode(next);
    if (next === 'learn') {
      loadStation(stationIdx);
    } else {
      setParams(INITIAL_PARAMS);
    }
  };

  const handleCopyPython = () => {
    navigator.clipboard.writeText(PYTHON_INTEGRAL_CODE);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadPython = () => {
    const blob = new Blob([PYTHON_INTEGRAL_CODE], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = PYTHON_INTEGRAL_FILENAME;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleShareLesson = () => {
    const sp = new URLSearchParams();
    sp.set('fn', params.funcKey);
    if (params.funcKey === 'custom') sp.set('expr', params.customExpr);
    if (params.enableG) {
      sp.set('eg', '1');
      sp.set('gx', params.gExpr);
    }
    sp.set('a', params.a.toFixed(2));
    sp.set('b', params.b.toFixed(2));
    sp.set('n', String(params.n));
    sp.set('m', params.method);
    if (params.showSolid) {
      sp.set('s3d', '1');
      sp.set('th', String(Math.round(params.revolveAngle)));
    }
    const shareUrl = `${window.location.origin}${window.location.pathname}?${sp.toString()}`;
    window.history.replaceState(null, '', `?${sp.toString()}`);
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setSharedCopied(true);
    setTimeout(() => setSharedCopied(false), 2000);
  };

  const handleCapturePNG = () => {
    const dataUrl = sceneRef.current?.capturePNG();
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `tich-phan-3d-${params.funcKey}.png`;
    a.click();
  };

  const isLight = theme === 'light';

  return (
    <div
      className={`relative h-screen w-screen overflow-hidden ${
        isLight ? 'bg-slate-50 text-slate-900' : 'bg-slate-950 text-slate-100'
      }`}
    >
      {/* Unified Professional Top Header */}
      <header
        className={`fixed top-0 left-0 right-0 z-40 flex h-13 items-center justify-between border-b px-4 backdrop-blur-xl ${
          isLight
            ? 'border-slate-200 bg-white/90 text-slate-900'
            : 'border-slate-800/90 bg-slate-950/90 text-slate-100'
        }`}
      >
        <div className="flex items-center gap-2.5">
          {onBackToPortal && (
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
          )}
          <button
            onClick={() => setIsCollapsed((c) => !c)}
            className={`rounded-lg p-1.5 transition ${
              isLight ? 'hover:bg-slate-100 text-slate-600' : 'hover:bg-slate-800 text-slate-300'
            }`}
            title="Ẩn/Hiện thanh điều khiển (H)"
          >
            {isCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500 font-serif text-lg font-bold text-slate-950">
            ∫
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden md:inline text-sm font-bold tracking-tight">
              Tích phân 3D
            </span>
            <div
              className={`flex items-center rounded-xl border p-0.5 ${
                isLight ? 'border-slate-200 bg-slate-100' : 'border-slate-800 bg-slate-900'
              }`}
            >
              <button
                onClick={() => switchMode('learn')}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  labMode === 'learn'
                    ? 'bg-sky-600 text-white shadow-sm'
                    : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-white'
                }`}
              >
                <GraduationCap className="h-3.5 w-3.5" />
                Bài học Tương tác
              </button>
              <button
                onClick={() => switchMode('sandbox')}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  labMode === 'sandbox'
                    ? 'bg-sky-600 text-white shadow-sm'
                    : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-white'
                }`}
              >
                <Wrench className="h-3.5 w-3.5" />
                Studio Tự do
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setPresentationMode((p) => !p)}
                className={`hidden md:flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  presentationMode
                    ? 'border-amber-500 bg-amber-500/15 text-amber-400'
                    : isLight
                      ? 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                }`}
                title="Phóng to số liệu cho học sinh cuối lớp"
              >
                <Presentation className="h-3.5 w-3.5" />
                Trình chiếu
              </button>

              <button
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                className={`rounded-lg border p-1.5 transition ${
                  isLight
                    ? 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                }`}
                title={isLight ? 'Chuyển sang Giao diện Tối' : 'Chuyển sang Giao diện Sáng (Máy chiếu)'}
              >
                {isLight ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
              </button>

              <button
                onClick={handleCapturePNG}
                className={`hidden sm:flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  isLight
                    ? 'border-slate-200 bg-white text-slate-700 hover:border-sky-500'
                    : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-sky-400'
                }`}
                title="Chụp ảnh 3D (PNG) để chèn vào PowerPoint / Đề thi"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Chụp PNG</span>
              </button>

              <button
                onClick={handleShareLesson}
                className={`hidden sm:flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  sharedCopied
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400'
                    : isLight
                      ? 'border-slate-200 bg-white text-slate-700 hover:border-sky-500'
                      : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-sky-400'
                }`}
                title="Sao chép đường link bài giảng với hàm số & cận hiện tại"
              >
                {sharedCopied ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
                <span>{sharedCopied ? 'Đã chép link' : 'Chia sẻ'}</span>
              </button>

              <button
                onClick={() => setShowPython(true)}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  isLight
                    ? 'border-slate-200 bg-white text-slate-700 hover:border-sky-500'
                    : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-sky-400'
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Mã Python</span>
              </button>
        </div>
      </header>

      <div ref={mountRef} className="h-full w-full pt-13" />

      {labMode === 'learn' && (
        <IntegralCoursePanel
          stationIdx={stationIdx}
          params={params}
          frameState={frameState}
          theme={theme}
          isCollapsed={isCollapsed}
          onSelectStation={loadStation}
          onResetStationScene={() => loadStation(stationIdx)}
          onChangeParams={(next) => setParams((prev) => ({ ...prev, ...next }))}
          onTriggerPlay={() => {
            if (params.showSolid && params.revolveAngle >= 360) {
              setParams((prev) => ({ ...prev, revolveAngle: 0 }));
            }
            setIsPlaying(true);
          }}
          onSwitchToSandbox={() => switchMode('sandbox')}
        />
      )}

          <IntegralHUD
            frameState={frameState}
            labels={labels}
            params={params}
            isPlaying={isPlaying}
            cameraPreset={cameraPreset}
            isCollapsed={isCollapsed}
            hideSidebar={labMode === 'learn'}
            theme={theme}
            presentationMode={presentationMode}
            onTogglePlay={() => {
              if (!isPlaying) {
                if (params.showSolid && params.revolveAngle >= 360) {
                  setParams((prev) => ({ ...prev, revolveAngle: 0 }));
                } else if (!params.showSolid && params.n >= 80) {
                  setParams((prev) => ({ ...prev, n: 1 }));
                }
              }
              setIsPlaying((p) => !p);
            }}
            onReset={() => {
              setIsPlaying(false);
              setParams(INITIAL_PARAMS);
            }}
            onChangeParams={(next) => setParams((prev) => ({ ...prev, ...next }))}
            onSelectCamera={(preset) => {
              setCameraPreset(preset);
              sceneRef.current?.setCameraPreset(preset);
            }}
          />

          {showPython && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
              <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-700 bg-slate-950 text-slate-100 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
                  <div>
                    <h2 className="text-sm font-bold">
                      Mã Python Xuất Hoạt Ảnh GIF — {PYTHON_INTEGRAL_FILENAME}
                    </h2>
                    <p className="text-xs text-slate-400">
                      Chạy trực tiếp với numpy + matplotlib + pillow
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleCopyPython}
                      className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-sky-400"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? 'Đã sao chép' : 'Sao chép'}
                    </button>
                    <button
                      onClick={handleDownloadPython}
                      className="flex items-center gap-1 rounded-lg bg-sky-500 px-2.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Tải .py
                    </button>
                    <button
                      onClick={() => setShowPython(false)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <pre className="overflow-auto p-4 text-xs font-mono text-sky-100 leading-relaxed">
                  {PYTHON_INTEGRAL_CODE}
                </pre>
              </div>
            </div>
          )}
    </div>
  );
}

export default IntegralLabApp;

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  GitBranch,
  GraduationCap,
  Magnet,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Presentation,
  RotateCcw,
  Ruler,
  Share2,
  Sun,
  Tag,
  Trash2,
  Wrench,
} from 'lucide-react';
import { OXYZ_STATIONS } from '../data/oxyzCourseware';
import { OxyzCoursePanel } from './OxyzCoursePanel';
import {
  analyzePair,
  decodeOxyzScene,
  encodeOxyzScene,
  formatObjectTex,
  OXYZ_TEMPLATES,
  OxyzObject,
  OxyzObjectType,
  PointObj,
  resolveDynamicObjects,
  Vec3,
} from '../physics/oxyzMath';
import {
  OxyzBenchScene,
  OxyzCameraPreset,
  OxyzProjectedLabel,
} from '../scene/OxyzBenchScene';
import { MathTex } from './MathTex';

interface OxyzLabViewProps {
  onBackToPortal: () => void;
  initialMode?: 'sandbox' | 'learn';
}

const PALETTE = ['#0284c7', '#e11d48', '#16a34a', '#d97706', '#9333ea', '#0d9488'];

function getInitialMode(propMode?: 'sandbox' | 'learn'): 'sandbox' | 'learn' {
  if (propMode) return propMode;
  const sp = new URLSearchParams(window.location.search);
  return sp.get('mode') === 'learn' ? 'learn' : 'sandbox';
}

function loadInitialScene(startMode: 'sandbox' | 'learn'): {
  objects: OxyzObject[];
  pairIds: [string, string];
  focusId: string | null;
} {
  if (startMode === 'learn') {
    const st = OXYZ_STATIONS[0];
    return {
      objects: structuredClone(st.initialObjects),
      pairIds: [...st.pairIds],
      focusId: st.focusPointId,
    };
  }
  const sp = new URLSearchParams(window.location.search);
  const s = sp.get('s');
  if (s) {
    const decoded = decodeOxyzScene(s);
    if (decoded && decoded.objects.length > 0) {
      return { ...decoded, focusId: decoded.objects[0]?.id ?? null };
    }
  }
  const tpl = OXYZ_TEMPLATES[0];
  return {
    objects: structuredClone(tpl.objects),
    pairIds: [...tpl.pairIds],
    focusId: tpl.objects[0]?.id ?? null,
  };
}

export const OxyzLabView: React.FC<OxyzLabViewProps> = ({ onBackToPortal, initialMode }) => {
  const startMode = useMemo(() => getInitialMode(initialMode), [initialMode]);
  const initial = useMemo(() => loadInitialScene(startMode), [startMode]);

  const [labMode, setLabMode] = useState<'sandbox' | 'learn'>(startMode);
  const [stationIdx, setStationIdx] = useState(0);
  const [rawObjects, setRawObjects] = useState<OxyzObject[]>(initial.objects);
  const [pairIds, setPairIds] = useState<[string, string]>(initial.pairIds);
  const [expandedId, setExpandedId] = useState<string | null>(initial.focusId);

  const [snapEnabled, setSnapEnabled] = useState(true);
  const [theme, setTheme] = useState<'dark' | 'light'>('light');
  const [presentationMode, setPresentationMode] = useState(false);
  const [showLabels3D, setShowLabels3D] = useState(true);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<OxyzCameraPreset>('sgk3d');
  const [labels3D, setLabels3D] = useState<OxyzProjectedLabel[]>([]);
  const [sharedCopied, setSharedCopied] = useState(false);

  // Dynamic construction selectors
  const [dynLinePts, setDynLinePts] = useState<[string, string]>(['', '']);
  const [dynPlanePts, setDynPlanePts] = useState<[string, string, string]>(['', '', '']);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<OxyzBenchScene | null>(null);

  // Dynamically resolve any 2-point lines and 3-point planes!
  const objects = useMemo(() => resolveDynamicObjects(rawObjects), [rawObjects]);
  const pointList = useMemo(
    () => objects.filter((o): o is PointObj => o.type === 'point'),
    [objects],
  );

  // Keep dynamic point dropdown defaults valid
  useEffect(() => {
    if (pointList.length >= 2) {
      setDynLinePts((prev) => [
        pointList.some((p) => p.id === prev[0]) ? prev[0] : pointList[0].id,
        pointList.some((p) => p.id === prev[1]) ? prev[1] : pointList[1].id,
      ]);
    }
    if (pointList.length >= 3) {
      setDynPlanePts((prev) => [
        pointList.some((p) => p.id === prev[0]) ? prev[0] : pointList[0].id,
        pointList.some((p) => p.id === prev[1]) ? prev[1] : pointList[1].id,
        pointList.some((p) => p.id === prev[2]) ? prev[2] : pointList[2].id,
      ]);
    }
  }, [pointList]);

  const pairResult = useMemo(() => {
    const o1 = objects.find((o) => o.id === pairIds[0]);
    const o2 = objects.find((o) => o.id === pairIds[1]);
    if (!o1 || !o2) return null;
    return analyzePair(o1, o2);
  }, [objects, pairIds]);

  const liveRef = useRef({
    objects,
    aux: pairResult?.visuals ?? null,
    selectedId: expandedId,
  });
  liveRef.current = {
    objects,
    aux: pairResult?.visuals ?? null,
    selectedId: expandedId,
  };

  useEffect(() => {
    if (!mountRef.current) return;
    const bench = new OxyzBenchScene(mountRef.current, {
      onDragPoint: (id, coords) => {
        setRawObjects((prev) =>
          prev.map((o) => (o.id === id && o.type === 'point' ? { ...o, coords } : o)),
        );
      },
      onSelectObject: (id) => {
        setExpandedId(id);
      },
    });
    bench.setTheme(theme);
    bench.setSnap(snapEnabled);
    sceneRef.current = bench;

    const onResize = () => bench.resize();
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const loop = () => {
      const projected = bench.update(
        liveRef.current.objects,
        liveRef.current.aux,
        liveRef.current.selectedId,
      );
      setLabels3D(projected);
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

  useEffect(() => {
    sceneRef.current?.setSnap(snapEnabled);
  }, [snapEnabled]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT') return;
      if (e.key === 'h' || e.key === 'H') setIsCollapsed((c) => !c);
      else if (e.key === 'Escape') setExpandedId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const addObject = (type: OxyzObjectType) => {
    const idx = rawObjects.filter((o) => o.type === type).length + 1;
    const color = PALETTE[rawObjects.length % PALETTE.length];
    const id = `${type}_${Date.now()}`;
    let newObj: OxyzObject;

    if (type === 'point') {
      const names = ['A', 'B', 'C', 'D', 'E', 'M', 'N'];
      const name = names[(idx - 1) % names.length] + (idx > names.length ? String(idx) : '');
      newObj = {
        id,
        type: 'point',
        name,
        color,
        visible: true,
        showGuideBox: true,
        coords: { x: 2, y: 2, z: 2 },
      };
    } else if (type === 'vector') {
      const names = ['u', 'v', 'w', 'a', 'b'];
      newObj = {
        id,
        type: 'vector',
        name: names[(idx - 1) % names.length],
        color,
        visible: true,
        origin: { x: 0, y: 0, z: 0 },
        dir: { x: 2, y: 1, z: 2 },
      };
    } else if (type === 'line') {
      newObj = {
        id,
        type: 'line',
        name: `d_${idx}`,
        color,
        visible: true,
        showDirVec: true,
        m0: { x: 1, y: 0, z: 1 },
        u: { x: 1, y: 1, z: 1 },
      };
    } else if (type === 'plane') {
      const names = ['P', 'Q', 'R', 'α', 'β'];
      newObj = {
        id,
        type: 'plane',
        name: names[(idx - 1) % names.length],
        color,
        visible: true,
        showNormal: true,
        a: 1,
        b: 1,
        c: 1,
        d: -3,
      };
    } else {
      newObj = {
        id,
        type: 'sphere',
        name: idx === 1 ? 'S' : `S_${idx}`,
        color,
        visible: true,
        center: { x: 1, y: 1, z: 2 },
        r: 2,
      };
    }

    setRawObjects((prev) => {
      const next = [...prev, newObj];
      if (next.length >= 2) {
        setPairIds([next[next.length - 2].id, newObj.id]);
      }
      return next;
    });
    setExpandedId(id);
  };

  const constructDynamicLine = () => {
    const p1 = pointList.find((p) => p.id === dynLinePts[0]);
    const p2 = pointList.find((p) => p.id === dynLinePts[1]);
    if (!p1 || !p2 || p1.id === p2.id) return;
    const id = `line_dyn_${Date.now()}`;
    const newLine: OxyzObject = {
      id,
      type: 'line',
      name: `${p1.name}${p2.name}`,
      color: PALETTE[rawObjects.length % PALETTE.length],
      visible: true,
      showDirVec: true,
      m0: { ...p1.coords },
      u: { x: 1, y: 0, z: 0 },
      fromPoints: [p1.id, p2.id],
    };
    setRawObjects((prev) => [...prev, newLine]);
    setExpandedId(p1.id); // Select p1 so user can immediately drag it with 3D Gizmo!
  };

  const constructDynamicPlane = () => {
    const p1 = pointList.find((p) => p.id === dynPlanePts[0]);
    const p2 = pointList.find((p) => p.id === dynPlanePts[1]);
    const p3 = pointList.find((p) => p.id === dynPlanePts[2]);
    if (!p1 || !p2 || !p3) return;
    if (new Set([p1.id, p2.id, p3.id]).size < 3) return;
    const id = `plane_dyn_${Date.now()}`;
    const newPlane: OxyzObject = {
      id,
      type: 'plane',
      name: `${p1.name}${p2.name}${p3.name}`,
      color: PALETTE[rawObjects.length % PALETTE.length],
      visible: true,
      showNormal: true,
      a: 0,
      b: 0,
      c: 1,
      d: 0,
      fromPoints: [p1.id, p2.id, p3.id],
    };
    setRawObjects((prev) => [...prev, newPlane]);
    setExpandedId(p1.id); // Attach Gizmo to p1 so user can drag immediately!
  };

  const updateObj = (id: string, patch: Partial<OxyzObject>) => {
    setRawObjects((prev) => prev.map((o) => (o.id === id ? ({ ...o, ...patch } as OxyzObject) : o)));
  };

  const deleteObj = (id: string) => {
    setRawObjects((prev) => {
      const next = prev.filter((o) => o.id !== id);
      if (pairIds[0] === id || pairIds[1] === id) {
        setPairIds([next[0]?.id ?? '', next[1]?.id ?? '']);
      }
      return next;
    });
    if (expandedId === id) setExpandedId(null);
  };

  const loadStation = (idx: number) => {
    const st = OXYZ_STATIONS[idx] ?? OXYZ_STATIONS[0];
    setStationIdx(idx);
    setRawObjects(structuredClone(st.initialObjects));
    setPairIds([...st.pairIds]);
    setExpandedId(st.focusPointId);
    setCameraPreset('sgk3d');
    sceneRef.current?.setCameraPreset('sgk3d');
  };

  const switchMode = (nextMode: 'sandbox' | 'learn') => {
    setLabMode(nextMode);
    if (nextMode === 'learn') {
      loadStation(stationIdx);
    } else {
      const tpl = OXYZ_TEMPLATES[0];
      const cloned = structuredClone(tpl.objects);
      setRawObjects(cloned);
      setPairIds([...tpl.pairIds]);
      setExpandedId(cloned[0]?.id ?? null);
    }
  };

  const handleShare = () => {
    const encoded = encodeOxyzScene(rawObjects, pairIds);
    const url = `${window.location.origin}${window.location.pathname}?lab=oxyz&s=${encoded}`;
    window.history.replaceState(null, '', `?lab=oxyz&s=${encoded}`);
    navigator.clipboard?.writeText(url).catch(() => {});
    setSharedCopied(true);
    setTimeout(() => setSharedCopied(false), 2000);
  };

  const handleCapturePNG = () => {
    const dataUrl = sceneRef.current?.capturePNG();
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'phong-thi-nghiem-oxyz-3d.png';
    a.click();
  };

  const isLight = theme === 'light';
  const panelBg = isLight
    ? 'bg-white/95 border-slate-200 text-slate-900 shadow-lg'
    : 'bg-slate-950/90 border-slate-800 text-slate-100 shadow-2xl';
  const cardBg = isLight
    ? 'bg-slate-50 border-slate-200'
    : 'bg-slate-900/80 border-slate-800/90';
  const inputCls = isLight
    ? 'bg-white border-slate-300 text-slate-900 focus:border-sky-500'
    : 'bg-slate-950 border-slate-700 text-slate-100 focus:border-sky-400';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';

  const renderVec3Inputs = (
    label: string,
    val: Vec3,
    onChange: (next: Vec3) => void,
  ) => (
    <div>
      <div className={`text-[10px] font-semibold mb-1 ${mutedText}`}>{label}</div>
      <div className="grid grid-cols-3 gap-1.5">
        {(['x', 'y', 'z'] as const).map((axis) => (
          <div key={axis} className="flex items-center gap-1">
            <span className={`text-[10px] font-mono ${mutedText}`}>{axis}:</span>
            <input
              type="number"
              step={snapEnabled ? 0.5 : 0.1}
              value={val[axis]}
              onChange={(e) => onChange({ ...val, [axis]: Number(e.target.value) })}
              className={`w-full rounded border px-1.5 py-1 text-xs font-mono outline-none ${inputCls}`}
            />
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className={`relative h-screen w-screen overflow-hidden ${isLight ? 'bg-slate-50 text-slate-900' : 'bg-slate-950 text-slate-100'}`}>
      {/* Unified Professional Top Header */}
      <header
        className={`fixed top-0 left-0 right-0 z-40 flex h-13 items-center justify-between border-b px-4 backdrop-blur-xl ${
          isLight ? 'border-slate-200 bg-white/90 text-slate-900' : 'border-slate-800/90 bg-slate-950/90 text-slate-100'
        }`}
      >
        <div className="flex items-center gap-2">
          <button
            onClick={onBackToPortal}
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              isLight
                ? 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
                : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-sky-400'
            }`}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Cổng Toán 12</span>
          </button>

          <button
            onClick={() => setIsCollapsed((c) => !c)}
            className={`rounded-lg p-1.5 transition ${isLight ? 'hover:bg-slate-100 text-slate-600' : 'hover:bg-slate-800 text-slate-300'}`}
            title="Ẩn/Hiện bảng Đại số (H)"
          >
            {isCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>

          <span className="hidden md:inline text-sm font-extrabold tracking-tight">
            Hình học Oxyz 3D
          </span>

          {/* Mode Switcher: Student Interactive Lesson vs Teacher Freeform Studio */}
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
                  ? 'bg-purple-600 text-white shadow-sm'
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

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setSnapEnabled((s) => !s)}
            className={`hidden sm:flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              snapEnabled
                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                : isLight
                  ? 'border-slate-200 bg-white text-slate-600'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
            }`}
            title="Bắt điểm làm tròn 0.5 khi kéo mũi tên 3D"
          >
            <Magnet className="h-3.5 w-3.5" />
            Bắt 0.5
          </button>

          <button
            onClick={() => setShowLabels3D((s) => !s)}
            className={`hidden sm:flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              showLabels3D
                ? 'border-sky-500 bg-sky-500/15 text-sky-600'
                : isLight
                  ? 'border-slate-200 bg-white text-slate-600'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
            }`}
            title="Bật/Tắt nhãn KaTeX 3D"
          >
            <Tag className="h-3.5 w-3.5" />
            Nhãn 3D
          </button>

          <button
            onClick={() => setPresentationMode((p) => !p)}
            className={`hidden md:flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              presentationMode
                ? 'border-amber-500 bg-amber-500/15 text-amber-600'
                : isLight
                  ? 'border-slate-200 bg-white text-slate-700'
                  : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <Presentation className="h-3.5 w-3.5" />
            Trình chiếu
          </button>

          <button
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            className={`rounded-lg border p-1.5 transition ${
              isLight ? 'border-slate-200 bg-white text-slate-700' : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
            title="Đổi giao diện Sáng / Tối"
          >
            {isLight ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </button>

          <button
            onClick={handleCapturePNG}
            className={`hidden sm:flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              isLight ? 'border-slate-200 bg-white text-slate-700 hover:border-sky-500' : 'border-slate-700 bg-slate-900 text-slate-200'
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            PNG
          </button>

          <button
            onClick={handleShare}
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              sharedCopied
                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600'
                : isLight
                  ? 'border-slate-200 bg-white text-slate-700 hover:border-sky-500'
                  : 'border-slate-700 bg-slate-900 text-slate-200'
            }`}
          >
            {sharedCopied ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
            <span>{sharedCopied ? 'Đã chép' : 'Chia sẻ'}</span>
          </button>
        </div>
      </header>

      {/* 3D Canvas */}
      <div ref={mountRef} className="h-full w-full pt-13" />

      {/* Floating 3D KaTeX Labels */}
      {showLabels3D && (
        <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
          {labels3D.map(
            (lbl) =>
              lbl.visible && (
                <div
                  key={lbl.key}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-md px-1.5 py-0.5 border whitespace-nowrap shadow-sm ${
                    presentationMode ? 'text-sm' : 'text-[11px]'
                  } ${
                    isLight
                      ? 'bg-white/90 border-slate-200 text-slate-900'
                      : 'bg-slate-950/85 border-slate-700 text-slate-100'
                  }`}
                  style={{
                    left: `${lbl.x}px`,
                    top: `${lbl.y}px`,
                    borderLeftWidth: '3px',
                    borderLeftColor: lbl.color,
                  }}
                >
                  <MathTex tex={lbl.tex} />
                </div>
              ),
          )}
        </div>
      )}

      {/* Presentation Mode Floating Summary when sidebar collapsed */}
      {presentationMode && isCollapsed && pairResult && (
        <div className={`fixed left-5 top-16 z-20 max-w-md rounded-2xl border backdrop-blur-md p-4 space-y-2 ${panelBg}`}>
          <div className="text-xs font-bold uppercase tracking-wider text-purple-500">
            {pairResult.title}
          </div>
          {pairResult.formulasTex.map((f, i) => (
            <div key={i} className="text-base overflow-x-auto">
              <MathTex tex={f} />
            </div>
          ))}
          <div className={`text-xs ${mutedText}`}>{pairResult.summaryText}</div>
        </div>
      )}

      {/* Left Sidebar: Either Interactive Student Courseware OR Freeform GeoGebra Studio */}
      {labMode === 'learn' ? (
        <OxyzCoursePanel
          stationIdx={stationIdx}
          objects={objects}
          theme={theme}
          isCollapsed={isCollapsed}
          onSelectStation={loadStation}
          onResetStationScene={() => loadStation(stationIdx)}
          onUpdateFocusPoint={(coords) => {
            const fid = OXYZ_STATIONS[stationIdx]?.focusPointId;
            if (!fid) return;
            setRawObjects((prev) =>
              prev.map((o) => (o.id === fid && o.type === 'point' ? { ...o, coords } : o)),
            );
          }}
          onSwitchToSandbox={() => switchMode('sandbox')}
        />
      ) : (
      <aside
        className={`fixed left-0 top-13 bottom-0 z-20 w-86 border-r backdrop-blur-xl transition-transform duration-200 overflow-y-auto p-3.5 space-y-3 ${panelBg} ${
          isCollapsed ? '-translate-x-full' : 'translate-x-0'
        }`}
      >
        {/* 1. Curated Textbook Templates */}
        <div className={`rounded-xl border p-2.5 space-y-1.5 ${cardBg}`}>
          <div className={`text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>
            Mẫu bài toán SGK Toán 12 (1 chạm)
          </div>
          <select
            defaultValue="point_plane"
            onChange={(e) => {
              const tpl = OXYZ_TEMPLATES.find((t) => t.key === e.target.value);
              if (tpl) {
                const cloned = structuredClone(tpl.objects);
                setRawObjects(cloned);
                setPairIds([...tpl.pairIds]);
                const firstPt = cloned.find((o) => o.type === 'point') ?? cloned[0];
                setExpandedId(firstPt?.id ?? null);
              }
            }}
            className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none ${inputCls}`}
          >
            {OXYZ_TEMPLATES.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        {/* 2. Quick Add Objects + Dynamic Constructions */}
        <div className={`rounded-xl border p-2.5 space-y-2.5 ${cardBg}`}>
          <div className={`text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>
            + Thêm đối tượng tự do
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {([
              ['point', 'Điểm'],
              ['vector', 'Vectơ'],
              ['line', 'Đường thẳng'],
              ['plane', 'Mặt phẳng'],
              ['sphere', 'Mặt cầu'],
            ] as [OxyzObjectType, string][]).map(([type, label]) => (
              <button
                key={type}
                onClick={() => addObject(type)}
                className={`flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                  isLight
                    ? 'border-slate-200 bg-white text-slate-700 hover:border-sky-500 hover:text-sky-600'
                    : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-sky-400'
                }`}
              >
                <Plus className="h-3 w-3" />
                {label}
              </button>
            ))}
          </div>

          {/* Dynamic Geometric Constructions through Points */}
          {pointList.length >= 2 && (
            <div className={`pt-2 border-t space-y-2 ${isLight ? 'border-slate-200' : 'border-slate-800'}`}>
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                <GitBranch className="h-3 w-3" />
                Dựng hình Động qua các Điểm
              </div>

              {/* Dynamic Line through 2 points */}
              <div className="flex items-center gap-1.5">
                <select
                  value={dynLinePts[0]}
                  onChange={(e) => setDynLinePts([e.target.value, dynLinePts[1]])}
                  className={`w-14 rounded border px-1.5 py-1 text-xs font-bold outline-none ${inputCls}`}
                >
                  {pointList.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
                <select
                  value={dynLinePts[1]}
                  onChange={(e) => setDynLinePts([dynLinePts[0], e.target.value])}
                  className={`w-14 rounded border px-1.5 py-1 text-xs font-bold outline-none ${inputCls}`}
                >
                  {pointList.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
                <button
                  onClick={constructDynamicLine}
                  disabled={dynLinePts[0] === dynLinePts[1]}
                  className="flex-1 rounded-lg bg-sky-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-sky-500 disabled:opacity-40 transition"
                >
                  + Đường qua 2 điểm
                </button>
              </div>

              {/* Dynamic Plane through 3 points */}
              {pointList.length >= 3 && (
                <div className="flex items-center gap-1">
                  {([0, 1, 2] as const).map((idx) => (
                    <select
                      key={idx}
                      value={dynPlanePts[idx]}
                      onChange={(e) => {
                        const next = [...dynPlanePts] as [string, string, string];
                        next[idx] = e.target.value;
                        setDynPlanePts(next);
                      }}
                      className={`w-12 rounded border px-1 py-1 text-xs font-bold outline-none ${inputCls}`}
                    >
                      {pointList.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  ))}
                  <button
                    onClick={constructDynamicPlane}
                    disabled={new Set(dynPlanePts).size < 3}
                    className="flex-1 rounded-lg bg-purple-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-purple-500 disabled:opacity-40 transition"
                  >
                    + Mặt qua 3 điểm
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 3. Algebra Object List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className={`text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>
              Danh sách Đại số ({objects.length} đối tượng)
            </span>
            <span className="text-[10px] text-sky-600 dark:text-sky-400 font-medium">
              Nhấp Điểm để hiện trục kéo 3D
            </span>
          </div>

          {objects.map((obj) => {
            const isExp = expandedId === obj.id;
            const isDynamic =
              (obj.type === 'line' && Boolean(obj.fromPoints)) ||
              (obj.type === 'plane' && Boolean(obj.fromPoints));
            return (
              <div
                key={obj.id}
                className={`rounded-xl border transition ${
                  isExp
                    ? 'border-sky-400 ring-1 ring-sky-400/30'
                    : isLight
                      ? 'bg-white border-slate-200'
                      : 'bg-slate-900/90 border-slate-800'
                } ${isLight ? 'bg-white' : 'bg-slate-900/90'}`}
              >
                <div className="flex items-center justify-between px-2.5 py-2 gap-1.5">
                  <button
                    onClick={() => updateObj(obj.id, { visible: !obj.visible })}
                    className="shrink-0 p-1 rounded hover:bg-slate-500/10"
                    title="Ẩn/Hiện đối tượng"
                  >
                    {obj.visible ? (
                      <Eye className="h-3.5 w-3.5" style={{ color: obj.color }} />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                    )}
                  </button>

                  <div
                    onClick={() => setExpandedId(isExp ? null : obj.id)}
                    className={`flex-1 overflow-x-auto cursor-pointer ${
                      presentationMode ? 'text-sm' : 'text-xs'
                    } ${!obj.visible ? 'opacity-45' : ''}`}
                  >
                    <MathTex tex={formatObjectTex(obj)} />
                  </div>

                  {isDynamic && (
                    <span className="rounded bg-purple-500/15 px-1.5 py-0.5 text-[9px] font-bold text-purple-600 dark:text-purple-300">
                      Động
                    </span>
                  )}

                  <button
                    onClick={() => setExpandedId(isExp ? null : obj.id)}
                    className={`p-1 rounded ${mutedText}`}
                  >
                    {isExp ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>

                  <button
                    onClick={() => deleteObj(obj.id)}
                    className="p-1 rounded text-slate-400 hover:text-rose-500"
                    title="Xóa đối tượng"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {isExp && (
                  <div className={`border-t px-3 py-2.5 space-y-2 text-xs ${isLight ? 'border-slate-100 bg-slate-50/70' : 'border-slate-800 bg-slate-950/50'}`}>
                    {obj.type === 'point' && (
                      <>
                        {renderVec3Inputs('Tọa độ điểm (hoặc kéo trực tiếp mũi tên XYZ trên hình 3D)', obj.coords, (coords) =>
                          updateObj(obj.id, { coords }),
                        )}
                        <label className="flex items-center gap-2 text-[11px] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={obj.showGuideBox}
                            onChange={(e) => updateObj(obj.id, { showGuideBox: e.target.checked })}
                            className="accent-sky-500"
                          />
                          <span>Hiện đường gióng nét đứt xuống (Oxy) & các trục</span>
                        </label>
                      </>
                    )}

                    {obj.type === 'vector' && (
                      <>
                        {renderVec3Inputs('Tọa độ vectơ (a; b; c)', obj.dir, (dir) =>
                          updateObj(obj.id, { dir }),
                        )}
                        {renderVec3Inputs('Điểm đặt gốc', obj.origin, (origin) =>
                          updateObj(obj.id, { origin }),
                        )}
                      </>
                    )}

                    {obj.type === 'line' && (
                      <>
                        {obj.fromPoints ? (
                          <div className={`text-[11px] ${mutedText}`}>
                            Đường thẳng liên kết động qua 2 điểm — hãy kéo điểm gốc trên không gian 3D để quan sát sự thay đổi!
                          </div>
                        ) : (
                          <>
                            {renderVec3Inputs('Điểm đi qua M₀(x₀; y₀; z₀)', obj.m0, (m0) =>
                              updateObj(obj.id, { m0 }),
                            )}
                            {renderVec3Inputs('Vectơ chỉ phương u⃗(a; b; c)', obj.u, (u) =>
                              updateObj(obj.id, { u }),
                            )}
                          </>
                        )}
                        <label className="flex items-center gap-2 text-[11px] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={obj.showDirVec}
                            onChange={(e) => updateObj(obj.id, { showDirVec: e.target.checked })}
                            className="accent-sky-500"
                          />
                          <span>Hiện mũi tên VTCP u⃗</span>
                        </label>
                      </>
                    )}

                    {obj.type === 'plane' && (
                      <>
                        {obj.fromPoints ? (
                          <div className={`text-[11px] ${mutedText}`}>
                            Mặt phẳng liên kết động qua 3 điểm — hãy chọn và kéo bất kỳ điểm nào trong 3 điểm trên không gian 3D!
                          </div>
                        ) : (
                          <>
                            <div className={`text-[10px] font-semibold ${mutedText}`}>
                              Hệ số A, B, C, D của Ax + By + Cz + D = 0
                            </div>
                            <div className="grid grid-cols-4 gap-1.5">
                              {(['a', 'b', 'c', 'd'] as const).map((k) => (
                                <div key={k}>
                                  <span className={`block text-[10px] uppercase font-mono ${mutedText}`}>{k}</span>
                                  <input
                                    type="number"
                                    step={0.5}
                                    value={obj[k]}
                                    onChange={(e) => updateObj(obj.id, { [k]: Number(e.target.value) })}
                                    className={`w-full rounded border px-1.5 py-1 text-xs font-mono outline-none ${inputCls}`}
                                  />
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                        <label className="flex items-center gap-2 text-[11px] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={obj.showNormal}
                            onChange={(e) => updateObj(obj.id, { showNormal: e.target.checked })}
                            className="accent-sky-500"
                          />
                          <span>Hiện vectơ pháp tuyến n⃗</span>
                        </label>
                      </>
                    )}

                    {obj.type === 'sphere' && (
                      <>
                        {renderVec3Inputs('Tâm mặt cầu I(a; b; c)', obj.center, (center) =>
                          updateObj(obj.id, { center }),
                        )}
                        <div>
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className={mutedText}>Bán kính R</span>
                            <span className="font-mono font-bold">{obj.r.toFixed(1)}</span>
                          </div>
                          <input
                            type="range"
                            min={0.5}
                            max={4.5}
                            step={0.1}
                            value={obj.r}
                            onChange={(e) => updateObj(obj.id, { r: Number(e.target.value) })}
                            className="w-full accent-purple-500"
                          />
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* 4. Smart Pairwise Measurement & Construction Tool */}
        {objects.length >= 2 && (
          <div className={`rounded-xl border p-3 space-y-2.5 ${cardBg}`}>
            <div className="flex items-center gap-1.5">
              <Ruler className="h-3.5 w-3.5 text-purple-500" />
              <span className={`text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>
                Công cụ Đo & Dựng quan hệ Hình học
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={pairIds[0]}
                onChange={(e) => setPairIds([e.target.value, pairIds[1]])}
                className={`rounded-lg border px-2 py-1.5 text-xs font-semibold outline-none ${inputCls}`}
              >
                {objects.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.type.toUpperCase()}: {o.name}
                  </option>
                ))}
              </select>

              <select
                value={pairIds[1]}
                onChange={(e) => setPairIds([pairIds[0], e.target.value])}
                className={`rounded-lg border px-2 py-1.5 text-xs font-semibold outline-none ${inputCls}`}
              >
                {objects.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.type.toUpperCase()}: {o.name}
                  </option>
                ))}
              </select>
            </div>

            {pairResult && (
              <div
                className={`rounded-lg border p-2.5 space-y-1.5 ${
                  isLight ? 'bg-white border-slate-200' : 'bg-slate-950/80 border-slate-800'
                }`}
              >
                <div className="text-xs font-bold text-purple-600 dark:text-purple-400">
                  {pairResult.title}
                </div>
                {pairResult.formulasTex.map((tex, idx) => (
                  <div
                    key={idx}
                    className={`overflow-x-auto py-0.5 ${presentationMode ? 'text-sm' : 'text-xs'}`}
                  >
                    <MathTex tex={tex} />
                  </div>
                ))}
                <div className={`text-[11px] leading-snug pt-1 border-t border-slate-200/50 dark:border-slate-800 ${mutedText}`}>
                  {pairResult.summaryText}
                </div>
              </div>
            )}
          </div>
        )}
      </aside>
      )}

      {/* Floating Bottom Camera Presets Pill */}
      <div
        className={`fixed bottom-4 z-30 flex flex-wrap items-center gap-1.5 rounded-2xl border px-3 py-2 backdrop-blur-xl transition-all duration-200 ${panelBg} ${
          isCollapsed ? 'left-1/2 -translate-x-1/2' : 'left-[calc(50%+10.5rem)] -translate-x-1/2'
        }`}
      >
        {([
          ['sgk3d', '3D Chuẩn SGK (Oz↑)'],
          ['oxy', 'Chiếu (Oxy)'],
          ['oyz', 'Chiếu (Oyz)'],
          ['ozx', 'Chiếu (Ozx)'],
        ] as [OxyzCameraPreset, string][]).map(([preset, label]) => (
          <button
            key={preset}
            onClick={() => {
              setCameraPreset(preset);
              sceneRef.current?.setCameraPreset(preset);
            }}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              cameraPreset === preset
                ? 'bg-sky-600 text-white shadow-sm'
                : isLight
                  ? 'text-slate-600 hover:bg-slate-100'
                  : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
        <button
          onClick={() => {
            const tpl = OXYZ_TEMPLATES[0];
            const cloned = structuredClone(tpl.objects);
            setRawObjects(cloned);
            setPairIds([...tpl.pairIds]);
            setExpandedId(cloned[0]?.id ?? null);
            setCameraPreset('sgk3d');
            sceneRef.current?.setCameraPreset('sgk3d');
          }}
          className={`rounded-xl p-1.5 transition ${
            isLight ? 'text-slate-600 hover:bg-slate-100' : 'text-slate-300 hover:bg-slate-800'
          }`}
          title="Đặt lại mặc định"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};

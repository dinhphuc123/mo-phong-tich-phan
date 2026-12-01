import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  Lightbulb,
  Move3d,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { OXYZ_STATIONS, OxyzStation } from '../data/oxyzCourseware';
import { OxyzObject, PointObj, Vec3 } from '../physics/oxyzMath';
import { MathTex } from './MathTex';

const STORAGE_KEY = 'open_math_lab_oxyz_progress_v1';

interface SavedProgress {
  missionDone: Record<string, boolean>;
  quizChoice: Record<string, number>;
}

function loadSavedProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        missionDone: parsed.missionDone || {},
        quizChoice: parsed.quizChoice || {},
      };
    }
  } catch {
    // ignore
  }
  return { missionDone: {}, quizChoice: {} };
}

interface OxyzCoursePanelProps {
  stationIdx: number;
  objects: OxyzObject[];
  theme: 'dark' | 'light';
  isCollapsed: boolean;
  onSelectStation: (idx: number) => void;
  onResetStationScene: () => void;
  onUpdateFocusPoint: (coords: Vec3) => void;
  onSwitchToSandbox: () => void;
}

export const OxyzCoursePanel: React.FC<OxyzCoursePanelProps> = ({
  stationIdx,
  objects,
  theme,
  isCollapsed,
  onSelectStation,
  onResetStationScene,
  onUpdateFocusPoint,
  onSwitchToSandbox,
}) => {
  const [progress, setProgress] = useState<SavedProgress>(loadSavedProgress);
  const [showHint, setShowHint] = useState(false);

  const station: OxyzStation = OXYZ_STATIONS[stationIdx] ?? OXYZ_STATIONS[0];
  const evalResult = station.evaluate3D(objects);

  const focusPt = objects.find(
    (o): o is PointObj => o.id === station.focusPointId && o.type === 'point',
  );

  // Auto-record 3D mission completion as soon as student achieves target!
  useEffect(() => {
    if (evalResult.solved && !progress.missionDone[station.id]) {
      setProgress((prev) => {
        const next: SavedProgress = {
          ...prev,
          missionDone: { ...prev.missionDone, [station.id]: true },
        };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    }
  }, [evalResult.solved, station.id, progress.missionDone]);

  // Reset hint visibility when switching stations
  useEffect(() => {
    setShowHint(false);
  }, [station.id]);

  const handleSelectQuiz = (optIdx: number) => {
    setProgress((prev) => {
      const next: SavedProgress = {
        ...prev,
        quizChoice: { ...prev.quizChoice, [station.id]: optIdx },
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleResetAllProgress = () => {
    const empty: SavedProgress = { missionDone: {}, quizChoice: {} };
    setProgress(empty);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    onResetStationScene();
  };

  // Compute total score out of 100 (10 pts per 3D mission + 10 pts per correct quiz)
  let totalScore = 0;
  let completedStations = 0;
  for (const st of OXYZ_STATIONS) {
    const mOk = Boolean(progress.missionDone[st.id]);
    const qOk = progress.quizChoice[st.id] === st.quiz.correctIndex;
    if (mOk) totalScore += 10;
    if (qOk) totalScore += 10;
    if (mOk && qOk) completedStations += 1;
  }

  const isMissionCompleted = Boolean(progress.missionDone[station.id]) || evalResult.solved;
  const chosenOpt = progress.quizChoice[station.id];
  const hasAnsweredQuiz = chosenOpt !== undefined;
  const isQuizCorrect = chosenOpt === station.quiz.correctIndex;

  const isLight = theme === 'light';
  const panelBg = isLight
    ? 'bg-white/95 border-slate-200 text-slate-900 shadow-lg'
    : 'bg-slate-950/90 border-slate-800 text-slate-100 shadow-2xl';
  const cardBg = isLight
    ? 'bg-slate-50 border-slate-200'
    : 'bg-slate-900/80 border-slate-800/90';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';

  return (
    <aside
      className={`fixed left-0 top-13 bottom-0 z-20 w-96 max-w-[92vw] border-r backdrop-blur-xl transition-transform duration-200 overflow-y-auto p-4 space-y-3.5 ${panelBg} ${
        isCollapsed ? '-translate-x-full' : 'translate-x-0'
      }`}
    >
      {/* Top Progress & Score Header */}
      <div className={`rounded-xl border p-3 ${cardBg}`}>
        <div className="flex items-center justify-between mb-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-sky-600 dark:text-sky-400">
            <Sparkles className="h-3.5 w-3.5" />
            Hành trình Khám phá Oxyz
          </span>
          <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
            {totalScore} / 100 điểm
          </span>
        </div>

        {/* 5 Station Step Pills */}
        <div className="grid grid-cols-5 gap-1.5">
          {OXYZ_STATIONS.map((st, idx) => {
            const mOk = Boolean(progress.missionDone[st.id]);
            const qOk = progress.quizChoice[st.id] === st.quiz.correctIndex;
            const done = mOk && qOk;
            const active = idx === stationIdx;
            return (
              <button
                key={st.id}
                onClick={() => onSelectStation(idx)}
                className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold border transition ${
                  active
                    ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                    : done
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                      : isLight
                        ? 'bg-white text-slate-600 border-slate-200 hover:border-sky-400'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-sky-500'
                }`}
              >
                <span>T{st.number}</span>
                {done && <CheckCircle2 className="h-3 w-3 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Completion Certificate Banner when 100/100 */}
      {completedStations === OXYZ_STATIONS.length && (
        <div className="rounded-xl border-2 border-amber-400 bg-gradient-to-br from-amber-50 to-emerald-50 dark:from-amber-950/40 dark:to-emerald-950/40 p-3.5 space-y-2 shadow-md">
          <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 font-extrabold text-sm">
            <Award className="h-5 w-5 shrink-0" />
            Chứng nhận Chuyên gia Hình học Oxyz 3D!
          </div>
          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            Chúc mừng em đã hoàn thành xuất sắc cả 5/5 trạm thực hành 3D và câu hỏi tư duy (100/100 điểm)!
          </p>
          <div className="flex gap-2 pt-1">
            <button
              onClick={onSwitchToSandbox}
              className="flex-1 rounded-lg bg-sky-600 py-1.5 text-xs font-bold text-white hover:bg-sky-500 transition"
            >
              Mở Studio Tự do sáng tạo
            </button>
            <button
              onClick={handleResetAllProgress}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Làm lại
            </button>
          </div>
        </div>
      )}

      {/* Station Title */}
      <div>
        <div className={`text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>
          Trạm {station.number} / {OXYZ_STATIONS.length}
        </div>
        <h2 className="text-base font-extrabold tracking-tight mt-0.5">{station.title}</h2>
      </div>

      {/* Step 1: Observe */}
      <div className={`rounded-xl border p-3 space-y-2 ${cardBg}`}>
        <div className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
          1. Quan sát mô hình 3D
        </div>
        <p className="text-xs leading-relaxed">{station.observeText}</p>
        {station.observeTex && (
          <div className={`rounded-lg border px-2.5 py-1.5 text-xs overflow-x-auto ${isLight ? 'bg-white border-slate-200' : 'bg-slate-950 border-slate-800'}`}>
            <MathTex tex={station.observeTex} />
          </div>
        )}
      </div>

      {/* Step 2: 3D Hands-On Mission */}
      <div
        className={`rounded-xl border-2 p-3 space-y-2.5 transition ${
          isMissionCompleted
            ? 'border-emerald-500/70 bg-emerald-500/5'
            : 'border-sky-500/50 bg-sky-500/5'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-sky-700 dark:text-sky-300">
            <Move3d className="h-3.5 w-3.5" />
            2. Nhiệm vụ Thực hành 3D (+10đ)
          </span>
          {isMissionCompleted ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white">
              <CheckCircle2 className="h-3 w-3" /> Đã đạt!
            </span>
          ) : (
            <button
              onClick={onResetStationScene}
              className={`inline-flex items-center gap-1 text-[11px] font-semibold hover:underline ${mutedText}`}
              title="Đặt lại vị trí ban đầu của trạm"
            >
              <RotateCcw className="h-3 w-3" /> Đặt lại
            </button>
          )}
        </div>

        <p className="text-xs font-medium leading-relaxed">{station.missionPrompt}</p>

        {/* Live 3D Readout */}
        <div
          className={`rounded-lg border px-3 py-2 text-xs overflow-x-auto flex items-center justify-between ${
            isLight ? 'bg-white border-slate-200' : 'bg-slate-950 border-slate-800'
          }`}
        >
          <span className={`text-[10px] font-semibold mr-2 shrink-0 ${mutedText}`}>Trực tiếp:</span>
          <MathTex tex={evalResult.liveReadoutTex} />
        </div>

        {/* Fine-tune Point Stepper Controls (helpful on laptops/touchscreens alongside 3D Gizmo!) */}
        {focusPt && (
          <div className="grid grid-cols-3 gap-1.5 pt-0.5">
            {(['x', 'y', 'z'] as const).map((axis) => (
              <div
                key={axis}
                className={`flex items-center justify-between rounded-lg border px-1.5 py-1 text-xs font-mono ${
                  isLight ? 'bg-white border-slate-200' : 'bg-slate-950 border-slate-800'
                }`}
              >
                <button
                  onClick={() =>
                    onUpdateFocusPoint({
                      ...focusPt.coords,
                      [axis]: Math.round((focusPt.coords[axis] - 0.5) * 2) / 2,
                    })
                  }
                  className="px-1 font-bold text-slate-500 hover:text-sky-600"
                >
                  −
                </button>
                <span className="text-[11px] font-bold">
                  {axis}:{focusPt.coords[axis].toFixed(1)}
                </span>
                <button
                  onClick={() =>
                    onUpdateFocusPoint({
                      ...focusPt.coords,
                      [axis]: Math.round((focusPt.coords[axis] + 0.5) * 2) / 2,
                    })
                  }
                  className="px-1 font-bold text-slate-500 hover:text-sky-600"
                >
                  +
                </button>
              </div>
            ))}
          </div>
        )}

        {isMissionCompleted && (
          <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            🎉 Chính xác! Mô hình 3D đã khớp đúng yêu cầu toán học.
          </div>
        )}

        {/* Step-by-step Hint Toggle */}
        <div>
          <button
            onClick={() => setShowHint((h) => !h)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline"
          >
            <Lightbulb className="h-3.5 w-3.5" />
            {showHint ? 'Ẩn gợi ý' : 'Cần gợi ý từng bước?'}
          </button>
          {showHint && (
            <div className="mt-1.5 rounded-lg border border-amber-400/40 bg-amber-500/10 p-2.5 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
              {station.hintText}
            </div>
          )}
        </div>
      </div>

      {/* Step 3: Concept Check Quiz */}
      <div className={`rounded-xl border p-3 space-y-2.5 ${cardBg}`}>
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-400">
            <HelpCircle className="h-3.5 w-3.5" />
            3. Câu hỏi Kiểm chứng (+10đ)
          </span>
          {isQuizCorrect && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white">
              <CheckCircle2 className="h-3 w-3" /> Đúng!
            </span>
          )}
        </div>

        <p className="text-xs font-semibold leading-relaxed">{station.quiz.prompt}</p>

        <div className="space-y-1.5">
          {station.quiz.optionsTex.map((optTex, idx) => {
            const isSelected = chosenOpt === idx;
            const isRightOption = idx === station.quiz.correctIndex;
            let btnStyle = isLight
              ? 'bg-white border-slate-200 hover:border-purple-400'
              : 'bg-slate-950 border-slate-800 hover:border-purple-500';
            if (isSelected && isRightOption) {
              btnStyle = 'border-emerald-500 bg-emerald-500/15 ring-1 ring-emerald-500/40';
            } else if (isSelected && !isRightOption) {
              btnStyle = 'border-rose-500 bg-rose-500/15';
            }

            return (
              <button
                key={idx}
                onClick={() => handleSelectQuiz(idx)}
                className={`w-full text-left rounded-lg border px-3 py-2 text-xs transition flex items-center gap-2 overflow-x-auto ${btnStyle}`}
              >
                <span className="font-mono font-bold text-[11px] opacity-65">
                  {String.fromCharCode(65 + idx)}.
                </span>
                <MathTex tex={optTex} />
              </button>
            );
          })}
        </div>

        {hasAnsweredQuiz && (
          <div
            className={`rounded-lg border p-2.5 text-xs space-y-1 overflow-x-auto ${
              isQuizCorrect
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-900 dark:text-rose-200'
            }`}
          >
            <div className="font-bold">
              {isQuizCorrect ? '✓ Tuyệt vời!' : '✗ Chưa chính xác — xem giải thích:'}
            </div>
            <MathTex tex={station.quiz.explanationTex} />
          </div>
        )}
      </div>

      {/* Step 4: Textbook Formula Takeaway */}
      <div className={`rounded-xl border p-3 space-y-2 ${cardBg}`}>
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
          <BookOpen className="h-3.5 w-3.5" />
          4. Chốt Kiến thức SGK: {station.takeawayTitle}
        </div>
        <div
          className={`rounded-lg border px-3 py-2 text-xs overflow-x-auto ${
            isLight ? 'bg-white border-slate-200' : 'bg-slate-950 border-slate-800'
          }`}
        >
          <MathTex tex={station.takeawayTex} />
        </div>
      </div>

      {/* Next Station CTA */}
      {stationIdx < OXYZ_STATIONS.length - 1 && (
        <button
          onClick={() => onSelectStation(stationIdx + 1)}
          className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 py-2.5 text-xs font-extrabold text-white shadow-md hover:bg-sky-500 transition"
        >
          Sang Trạm {stationIdx + 2}: {OXYZ_STATIONS[stationIdx + 1].title}
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </aside>
  );
};

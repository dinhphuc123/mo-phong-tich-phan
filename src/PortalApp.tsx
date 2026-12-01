import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Box,
  Compass,
  GraduationCap,
  LineChart,
  Search,
  Sigma,
  Sparkles,
} from 'lucide-react';
import { IntegralLabApp } from './IntegralLabApp';
import { OxyzLabView } from './components/OxyzLabView';
import { MathTex } from './components/MathTex';

type ActiveLab = 'portal' | 'integral' | 'integral_learn' | 'oxyz' | 'oxyz_learn';
type GradeFilter = 'all' | '12' | '11' | '10';

interface LabCardItem {
  id: string;
  grade: '12' | '11' | '10';
  title: string;
  subtitle: string;
  formulaTex: string;
  status: 'ready' | 'new' | 'soon';
  accent: 'sky' | 'purple' | 'emerald' | 'amber';
  icon: React.ReactNode;
  target?: ActiveLab;
}

const LAB_ITEMS: LabCardItem[] = [
  {
    id: 'integral',
    grade: '12',
    title: 'Tích phân & Ứng dụng 3D',
    subtitle:
      'Tổng Riemann hội tụ, diện tích hình phẳng 1 & 2 đồ thị tự tìm giao điểm, và hoạt ảnh quay hình phẳng 0°→360° tạo khối tròn xoay 3D.',
    formulaTex: 'S = \\int_a^b |f(x)-g(x)|\\,dx \\quad;\\quad V = \\pi\\int_a^b [f(x)]^2\\,dx',
    status: 'ready',
    accent: 'sky',
    icon: <Box className="h-6 w-6" />,
    target: 'integral',
  },
  {
    id: 'oxyz',
    grade: '12',
    title: 'Hình học Tọa độ Oxyz 3D',
    subtitle:
      'Trực quan hóa Mặt phẳng (P), Đường thẳng d, Mặt cầu (S), hình chiếu vuông góc H, khoảng cách d(A,(P)), góc và đường tròn giao tuyến.',
    formulaTex: 'd(A,(P)) = \\frac{|Ax_A + By_A + Cz_A + D|}{\\sqrt{A^2+B^2+C^2}}',
    status: 'new',
    accent: 'purple',
    icon: <Compass className="h-6 w-6" />,
    target: 'oxyz',
  },
  {
    id: 'function-survey',
    grade: '12',
    title: 'Khảo sát Hàm số & Cực trị',
    subtitle:
      'Sự biến thiên, cực trị, tiệm cận đứng/ngang/xiên và biện luận số nghiệm phương trình f(x) = m theo tham số.',
    formulaTex: "f'(x_0) = 0 \\;\\land\\; f''(x_0) \\neq 0",
    status: 'soon',
    accent: 'emerald',
    icon: <LineChart className="h-6 w-6" />,
  },
  {
    id: 'probability',
    grade: '12',
    title: 'Xác suất & Phân phối Chuẩn',
    subtitle:
      'Mô phỏng bảng Galton 3D, công thức xác suất có điều kiện Bayes và quy tắc thực nghiệm ±1σ, ±2σ, ±3σ.',
    formulaTex: 'P(A|B) = \\frac{P(B|A)\\cdot P(A)}{P(B)}',
    status: 'soon',
    accent: 'amber',
    icon: <Sigma className="h-6 w-6" />,
  },
];

function getInitialLab(): ActiveLab {
  const sp = new URLSearchParams(window.location.search);
  if (sp.get('lab') === 'integral') {
    return sp.get('mode') === 'learn' ? 'integral_learn' : 'integral';
  }
  if (sp.has('fn') || sp.has('a') || sp.has('b')) return 'integral';
  if (sp.get('lab') === 'oxyz') {
    return sp.get('mode') === 'learn' ? 'oxyz_learn' : 'oxyz';
  }
  return 'portal';
}

export function PortalApp() {
  const [activeLab, setActiveLab] = useState<ActiveLab>(getInitialLab);
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');
  const [query, setQuery] = useState('');

  const filteredLabs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return LAB_ITEMS.filter((item) => {
      if (gradeFilter !== 'all' && item.grade !== gradeFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q)
      );
    });
  }, [gradeFilter, query]);

  if (activeLab === 'integral' || activeLab === 'integral_learn') {
    return (
      <IntegralLabApp
        onBackToPortal={() => setActiveLab('portal')}
        initialMode={activeLab === 'integral_learn' ? 'learn' : 'sandbox'}
      />
    );
  }
  if (activeLab === 'oxyz' || activeLab === 'oxyz_learn') {
    return (
      <OxyzLabView
        onBackToPortal={() => setActiveLab('portal')}
        initialMode={activeLab === 'oxyz_learn' ? 'learn' : 'sandbox'}
      />
    );
  }

  const accentStyles = {
    sky: {
      iconBg: 'bg-sky-50 text-sky-600 border-sky-200',
      hoverBorder: 'hover:border-sky-300',
      cta: 'text-sky-600',
    },
    purple: {
      iconBg: 'bg-purple-50 text-purple-600 border-purple-200',
      hoverBorder: 'hover:border-purple-300',
      cta: 'text-purple-600',
    },
    emerald: {
      iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-200',
      hoverBorder: 'hover:border-emerald-300',
      cta: 'text-emerald-600',
    },
    amber: {
      iconBg: 'bg-amber-50 text-amber-600 border-amber-200',
      hoverBorder: 'hover:border-amber-300',
      cta: 'text-amber-600',
    },
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col selection:bg-sky-100 selection:text-sky-900">
      {/* Subtle Top Gradient Accent */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-gradient-to-b from-sky-50/90 via-indigo-50/40 to-transparent -z-0" />

      {/* Clean Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 font-serif text-2xl font-bold text-white shadow-md shadow-sky-500/20">
              ∫
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-slate-900">
                Open Math Lab
              </h1>
              <p className="text-xs font-medium text-slate-500">
                Học liệu Mô phỏng Toán THPT · GDPT 2018
              </p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">
              <GraduationCap className="h-3.5 w-3.5" />
              Miễn phí cho Giáo viên & Học sinh
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        {/* Hero Section */}
        <div className="mb-8 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-100/80 border border-sky-200 px-3 py-1 text-xs font-bold text-sky-700 mb-3">
              <Sparkles className="h-3.5 w-3.5" />
              Trực quan hóa 3D · Công thức KaTeX chuẩn SGK
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 leading-tight">
              Học Toán THPT sinh động qua{' '}
              <span className="bg-gradient-to-r from-sky-600 to-indigo-600 bg-clip-text text-transparent">
                Phòng thí nghiệm 3D
              </span>
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
              Thiết kế tối ưu cho máy chiếu lớp học và tự học tại nhà. Chọn chuyên đề bên dưới để xoay mô hình 3D, kéo tham số thời gian thực và chia sẻ bài giảng qua một đường link.
            </p>
          </div>

          {/* Search & Grade Filter */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm chuyên đề..."
                className="w-full sm:w-56 rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs font-medium text-slate-800 shadow-sm outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
              />
            </div>
            <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              {(['all', '12', '11', '10'] as GradeFilter[]).map((g) => (
                <button
                  key={g}
                  onClick={() => setGradeFilter(g)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    gradeFilter === g
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {g === 'all' ? 'Tất cả' : `Lớp ${g}`}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Lab Cards Grid */}
        {filteredLabs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-slate-400 mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              Chưa có chuyên đề nào khớp với bộ lọc hiện tại.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Các chuyên đề Lớp 10 & Lớp 11 đang trong lộ trình Giai đoạn 2–3.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredLabs.map((item) => {
              const st = accentStyles[item.accent];
              const isInteractive = Boolean(item.target);
              return (
                <div
                  key={item.id}
                  onClick={() => item.target && setActiveLab(item.target)}
                  className={`group rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm transition-all flex flex-col justify-between ${
                    isInteractive
                      ? `cursor-pointer hover:shadow-xl hover:-translate-y-0.5 ${st.hoverBorder}`
                      : 'opacity-70'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className={`flex h-12 w-12 items-center justify-center rounded-xl border ${st.iconBg}`}>
                        {item.icon}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                          Toán {item.grade}
                        </span>
                        {item.status === 'ready' && (
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                            Sẵn sàng
                          </span>
                        )}
                        {item.status === 'new' && (
                          <span className="rounded-full bg-purple-50 border border-purple-200 px-2.5 py-0.5 text-[11px] font-bold text-purple-700">
                            Mới ra mắt
                          </span>
                        )}
                        {item.status === 'soon' && (
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-500">
                            Sắp ra mắt
                          </span>
                        )}
                      </div>
                    </div>

                    <h3 className="text-lg font-extrabold text-slate-900 group-hover:text-sky-700 transition">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {item.subtitle}
                    </p>

                    <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-xs text-slate-800 overflow-x-auto">
                      <MathTex tex={item.formulaTex} />
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    {isInteractive ? (
                      <>
                        <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${st.cta} group-hover:translate-x-1 transition-transform`}>
                          Mở Phòng thí nghiệm 3D <ArrowRight className="h-4 w-4" />
                        </span>
                        {(item.id === 'integral' || item.id === 'oxyz') && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveLab(item.id === 'integral' ? 'integral_learn' : 'oxyz_learn');
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-sky-500 transition"
                          >
                            <GraduationCap className="h-3.5 w-3.5" />
                            Bài học 5 Trạm cho HS
                          </button>
                        )}
                      </>
                    ) : (
                      <span className="text-xs font-medium text-slate-400">
                        Đang phát triển trong Giai đoạn 1
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200/80 bg-white/70 py-4 text-center text-xs text-slate-500">
        Open Math Lab — Xây dựng bằng React, Three.js WebGL & KaTeX · Nguồn mở cho Giáo dục THPT
      </footer>
    </div>
  );
}

export default PortalApp;

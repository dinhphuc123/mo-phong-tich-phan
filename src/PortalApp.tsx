import React, { useState } from 'react';
import { ArrowRight, Box, Compass, LineChart, Sigma, Sparkles } from 'lucide-react';
import { IntegralLabApp } from './IntegralLabApp';
import { OxyzLabView } from './components/OxyzLabView';
import { MathTex } from './components/MathTex';

type ActiveLab = 'portal' | 'integral' | 'oxyz';

function getInitialLab(): ActiveLab {
  const sp = new URLSearchParams(window.location.search);
  if (sp.has('fn') || sp.has('a') || sp.has('b')) return 'integral';
  if (sp.get('lab') === 'oxyz') return 'oxyz';
  return 'portal';
}

export function PortalApp() {
  const [activeLab, setActiveLab] = useState<ActiveLab>(getInitialLab);

  if (activeLab === 'integral') {
    return <IntegralLabApp onBackToPortal={() => setActiveLab('portal')} />;
  }
  if (activeLab === 'oxyz') {
    return <OxyzLabView onBackToPortal={() => setActiveLab('portal')} />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 font-serif text-xl font-bold text-slate-950 shadow-lg">
              ∫
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight">Open Math Lab — Toán 12 THPT</h1>
              <p className="text-xs text-slate-400">Kho Học liệu Mô phỏng 3D Tương tác (GDPT 2018)</p>
            </div>
          </div>
          <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-400">
            Miễn phí cho Giáo viên & Học sinh
          </span>
        </div>
      </header>

      {/* Hero & Lab Cards */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        <div className="mb-10 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300 mb-3">
            <Sparkles className="h-3.5 w-3.5" />
            Giai đoạn 1: Trọng tâm Chương trình Toán 12
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Phòng thí nghiệm Toán học 3D trực quan trên lớp
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-400 leading-relaxed">
            Chọn một chuyên đề bên dưới để mở phòng thí nghiệm 3D tương tác, hiển thị công thức KaTeX chuẩn SGK, hỗ trợ chế độ Sáng/Tối cho máy chiếu và chia sẻ bài giảng qua đường link.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: Integral 3D Lab */}
          <button
            onClick={() => setActiveLab('integral')}
            className="group text-left rounded-2xl border border-slate-800 bg-slate-900/70 p-6 hover:border-sky-500/60 hover:bg-slate-900 transition-all shadow-xl flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 border border-sky-500/30">
                  <Box className="h-6 w-6" />
                </div>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-400">
                  Sẵn sàng
                </span>
              </div>
              <h3 className="text-lg font-bold text-white group-hover:text-sky-300 transition">
                1. Tích phân & Ứng dụng 3D
              </h3>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                Tổng Riemann hội tụ, diện tích hình phẳng 1 & 2 đồ thị tự tìm giao điểm, và hoạt ảnh quay hình phẳng 0°→360° tạo khối tròn xoay 3D.
              </p>
              <div className="mt-4 rounded-xl bg-slate-950/80 border border-slate-800 px-3 py-2 text-xs text-sky-300 overflow-x-auto">
                <MathTex tex="S = \int_a^b |f(x)-g(x)|\,dx \quad;\quad V = \pi\int_a^b [f(x)]^2\,dx" />
              </div>
            </div>
            <div className="mt-5 flex items-center gap-1.5 text-xs font-bold text-sky-400 group-hover:translate-x-1 transition-transform">
              Mở Phòng thí nghiệm <ArrowRight className="h-4 w-4" />
            </div>
          </button>

          {/* Card 2: Oxyz 3D Lab */}
          <button
            onClick={() => setActiveLab('oxyz')}
            className="group text-left rounded-2xl border border-slate-800 bg-slate-900/70 p-6 hover:border-purple-500/60 hover:bg-slate-900 transition-all shadow-xl flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-500/15 text-purple-400 border border-purple-500/30">
                  <Compass className="h-6 w-6" />
                </div>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-400">
                  Mới ra mắt
                </span>
              </div>
              <h3 className="text-lg font-bold text-white group-hover:text-purple-300 transition">
                2. Hình học Tọa độ Oxyz 3D
              </h3>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                Trực quan hóa Mặt phẳng (P), Đường thẳng d, Mặt cầu (S), hình chiếu vuông góc H, khoảng cách d(A,(P)), góc giữa đường thẳng – mặt phẳng và đường tròn giao tuyến.
              </p>
              <div className="mt-4 rounded-xl bg-slate-950/80 border border-slate-800 px-3 py-2 text-xs text-purple-300 overflow-x-auto">
                <MathTex tex="d(A,(P)) = \frac{|Ax_A + By_A + Cz_A + D|}{\sqrt{A^2+B^2+C^2}}" />
              </div>
            </div>
            <div className="mt-5 flex items-center gap-1.5 text-xs font-bold text-purple-400 group-hover:translate-x-1 transition-transform">
              Mở Phòng thí nghiệm <ArrowRight className="h-4 w-4" />
            </div>
          </button>

          {/* Card 3: Coming Soon - Function Survey */}
          <div className="rounded-2xl border border-slate-800/60 bg-slate-900/35 p-6 opacity-75">
            <div className="flex items-center justify-between mb-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-800 text-slate-400">
                <LineChart className="h-6 w-6" />
              </div>
              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-400">
                Sắp ra mắt
              </span>
            </div>
            <h3 className="text-lg font-bold text-slate-300">3. Khảo sát Hàm số & Cực trị</h3>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
              Sự biến thiên, cực trị, tiệm cận đứng/ngang/xiên và biện luận số nghiệm phương trình f(x) = m theo tham số.
            </p>
          </div>

          {/* Card 4: Coming Soon - Probability */}
          <div className="rounded-2xl border border-slate-800/60 bg-slate-900/35 p-6 opacity-75">
            <div className="flex items-center justify-between mb-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-800 text-slate-400">
                <Sigma className="h-6 w-6" />
              </div>
              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-400">
                Sắp ra mắt
              </span>
            </div>
            <h3 className="text-lg font-bold text-slate-300">4. Xác suất có điều kiện & Phân phối chuẩn</h3>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
              Mô phỏng bảng Galton 3D, công thức Bayes và quy tắc thực nghiệm ±1σ, ±2σ, ±3σ.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

export default PortalApp;

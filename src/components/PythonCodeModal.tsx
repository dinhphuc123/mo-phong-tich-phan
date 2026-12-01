import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Pause, Play, X } from 'lucide-react';
import { PYTHON_BLACK_SCHOLES_CODE } from '../data/pythonBlackScholesCode';
import { PYTHON_CHAOS_CODE } from '../data/pythonChaosCode';
import { PYTHON_DERIVATIVE_CODE } from '../data/pythonDerivativeCode';
import { PYTHON_ENTROPY_CODE } from '../data/pythonEntropyCode';
import { PYTHON_EULER_CODE } from '../data/pythonEulerCode';
import { PYTHON_FOURIER_CODE } from '../data/pythonFourierCode';
import { PYTHON_GAUSSIAN_CODE } from '../data/pythonGaussianCode';
import { PYTHON_GRAVITY_CODE } from '../data/pythonGravityCode';
import { PYTHON_LOGARITHM_CODE } from '../data/pythonLogarithmCode';
import { PYTHON_MAXWELL_CODE } from '../data/pythonMaxwellCode';
import { PYTHON_NAVIER_STOKES_CODE } from '../data/pythonNavierStokesCode';
import { PYTHON_POLYHEDRON_EULER_CODE } from '../data/pythonPolyhedronEulerCode';
import { PYTHON_PYTHAGORAS_CODE } from '../data/pythonPythagorasCode';
import { PYTHON_RELATIVITY_CODE } from '../data/pythonRelativityCode';
import { PYTHON_SHANNON_CODE } from '../data/pythonShannonCode';
import { PYTHON_SCHRODINGER_CODE } from '../data/pythonSimulationCode';
import { PYTHON_WAVE_CODE } from '../data/pythonWaveCode';
import {
  BlackScholesFrameState,
  BS_PATH_STEPS,
  BS_S_MAX,
  BS_S_MIN,
} from '../physics/blackScholesProof';
import {
  BIFURCATION_POINTS,
  CHAOS_BUTTERFLY_N,
  CHAOS_PARABOLA_N,
  CHAOS_R_MAX,
  CHAOS_R_MIN,
  ChaosFrameState,
} from '../physics/chaosProof';
import { DerivativeFrameState } from '../physics/derivativeProof';
import {
  computeBoltzmannLnOmega,
  ENTROPY_N,
  EntropyObservables,
  EntropySolver,
} from '../physics/entropyProof';
import { EulerFrameState } from '../physics/eulerProof';
import { FourierFrameState } from '../physics/fourierProof';
import { GaussianFrameState, normalPdf } from '../physics/gaussianProof';
import { A_MOON, G_SURFACE, GravityFrameState, R_EARTH } from '../physics/gravityProof';
import { LogarithmFrameState } from '../physics/logarithmProof';
import {
  MAXWELL_N,
  MAXWELL_SLAB_START,
  MAXWELL_SRC_IDX,
  MaxwellObservables,
  MaxwellSolver,
} from '../physics/maxwellProof';
import {
  CFD_CX,
  CFD_CY,
  CFD_RADIUS,
  CFD_U0,
  NavierStokesObservables,
  NavierStokesSolver,
} from '../physics/navierStokesProof';
import { PolyhedronFrameState } from '../physics/polyhedronEulerProof';
import { PythagorasFrameState } from '../physics/pythagorasProof';
import {
  REL_MIRROR_GAP,
  REL_TRACK_SPAN,
  RelativityFrameState,
} from '../physics/relativityProof';
import { QuantumObservables, Schrodinger1DSolver } from '../physics/schrodinger1d';
import {
  SHANNON_CURVE,
  ShannonFrameState,
  SYMBOLS,
} from '../physics/shannonProof';
import { WaveFrameState } from '../physics/waveProof';

export type LabMode =
  | 'black_scholes'
  | 'chaos'
  | 'shannon'
  | 'relativity'
  | 'entropy'
  | 'maxwell'
  | 'navier_stokes'
  | 'fourier'
  | 'wave'
  | 'gaussian'
  | 'polyhedron'
  | 'euler'
  | 'gravity'
  | 'derivative'
  | 'logarithm'
  | 'pythagoras'
  | 'schrodinger';

interface PythonCodeModalProps {
  mode: LabMode;
  isOpen: boolean;
  onClose: () => void;
  solverRef: React.MutableRefObject<Schrodinger1DSolver | null>;
  observables: QuantumObservables;
  pythagorasStateRef: React.MutableRefObject<PythagorasFrameState>;
  logarithmStateRef: React.MutableRefObject<LogarithmFrameState>;
  derivativeStateRef: React.MutableRefObject<DerivativeFrameState>;
  gravityStateRef: React.MutableRefObject<GravityFrameState>;
  eulerStateRef: React.MutableRefObject<EulerFrameState>;
  polyhedronStateRef: React.MutableRefObject<PolyhedronFrameState>;
  gaussianStateRef: React.MutableRefObject<GaussianFrameState>;
  waveStateRef: React.MutableRefObject<WaveFrameState>;
  fourierStateRef: React.MutableRefObject<FourierFrameState>;
  nsSolverRef: React.MutableRefObject<NavierStokesSolver | null>;
  nsObservables: NavierStokesObservables;
  maxwellSolverRef: React.MutableRefObject<MaxwellSolver | null>;
  maxwellObservables: MaxwellObservables;
  entropySolverRef: React.MutableRefObject<EntropySolver | null>;
  entropyObservables: EntropyObservables;
  relativityStateRef: React.MutableRefObject<RelativityFrameState>;
  shannonStateRef: React.MutableRefObject<ShannonFrameState>;
  chaosStateRef: React.MutableRefObject<ChaosFrameState>;
  blackScholesStateRef: React.MutableRefObject<BlackScholesFrameState>;
  isPlaying: boolean;
  onTogglePlay: () => void;
}

export const PythonCodeModal: React.FC<PythonCodeModalProps> = ({
  mode,
  isOpen,
  onClose,
  solverRef,
  observables,
  pythagorasStateRef,
  logarithmStateRef,
  derivativeStateRef,
  gravityStateRef,
  eulerStateRef,
  polyhedronStateRef,
  gaussianStateRef,
  waveStateRef,
  fourierStateRef,
  nsSolverRef,
  nsObservables,
  maxwellSolverRef,
  maxwellObservables,
  entropySolverRef,
  entropyObservables,
  relativityStateRef,
  shannonStateRef,
  chaosStateRef,
  blackScholesStateRef,
  isPlaying,
  onTogglePlay,
}) => {
  const [copied, setCopied] = useState(false);
  const plotCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeCode =
    mode === 'schrodinger'
      ? PYTHON_SCHRODINGER_CODE
      : mode === 'pythagoras'
        ? PYTHON_PYTHAGORAS_CODE
        : mode === 'logarithm'
          ? PYTHON_LOGARITHM_CODE
          : mode === 'derivative'
            ? PYTHON_DERIVATIVE_CODE
            : mode === 'gravity'
              ? PYTHON_GRAVITY_CODE
              : mode === 'euler'
                ? PYTHON_EULER_CODE
                : mode === 'polyhedron'
                  ? PYTHON_POLYHEDRON_EULER_CODE
                  : mode === 'gaussian'
                    ? PYTHON_GAUSSIAN_CODE
                    : mode === 'wave'
                      ? PYTHON_WAVE_CODE
                      : mode === 'fourier'
                        ? PYTHON_FOURIER_CODE
                        : mode === 'navier_stokes'
                          ? PYTHON_NAVIER_STOKES_CODE
                          : mode === 'maxwell'
                            ? PYTHON_MAXWELL_CODE
                            : mode === 'entropy'
                              ? PYTHON_ENTROPY_CODE
                              : mode === 'relativity'
                                ? PYTHON_RELATIVITY_CODE
                                : mode === 'shannon'
                                  ? PYTHON_SHANNON_CODE
                                  : mode === 'chaos'
                                    ? PYTHON_CHAOS_CODE
                                    : PYTHON_BLACK_SCHOLES_CODE;

  const activeFilename =
    mode === 'schrodinger'
      ? 'schrodinger_1d_dispersion.py'
      : mode === 'pythagoras'
        ? 'pythagoras_rearrangement_proof.py'
        : mode === 'logarithm'
          ? 'logarithm_slide_rule_proof.py'
          : mode === 'derivative'
            ? 'newton_derivative_convergence.py'
            : mode === 'gravity'
              ? 'newton_universal_gravitation.py'
              : mode === 'euler'
                ? 'euler_complex_rotation.py'
                : mode === 'polyhedron'
                  ? 'euler_polyhedron_topology.py'
                  : mode === 'gaussian'
                    ? 'galton_gaussian_clt.py'
                    : mode === 'wave'
                      ? 'wave_1d_dalembert.py'
                      : mode === 'fourier'
                        ? 'fourier_epicycles_fft.py'
                        : mode === 'navier_stokes'
                          ? 'navier_stokes_karman.py'
                          : mode === 'maxwell'
                            ? 'maxwell_em_wave.py'
                            : mode === 'entropy'
                              ? 'boltzmann_entropy_2nd_law.py'
                              : mode === 'relativity'
                                ? 'einstein_relativity_emc2.py'
                                : mode === 'shannon'
                                  ? 'shannon_information_entropy.py'
                                  : mode === 'chaos'
                                    ? 'logistic_map_chaos_bifurcation.py'
                                    : 'black_scholes_pde_hedging.py';

  useEffect(() => {
    if (!isOpen) return;
    let rafId = 0;

    const drawPlot = () => {
      const canvas = plotCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          if (mode === 'schrodinger') {
            drawSchrodinger2D(ctx, canvas.width, canvas.height, solverRef.current);
          } else if (mode === 'pythagoras') {
            drawPythagoras2D(ctx, canvas.width, canvas.height, pythagorasStateRef.current);
          } else if (mode === 'logarithm') {
            drawLogarithm2D(ctx, canvas.width, canvas.height, logarithmStateRef.current);
          } else if (mode === 'derivative') {
            drawDerivative2D(ctx, canvas.width, canvas.height, derivativeStateRef.current);
          } else if (mode === 'gravity') {
            drawGravity2D(ctx, canvas.width, canvas.height, gravityStateRef.current);
          } else if (mode === 'euler') {
            drawEuler2D(ctx, canvas.width, canvas.height, eulerStateRef.current);
          } else if (mode === 'polyhedron') {
            drawPolyhedron2D(ctx, canvas.width, canvas.height, polyhedronStateRef.current);
          } else if (mode === 'gaussian') {
            drawGaussian2D(ctx, canvas.width, canvas.height, gaussianStateRef.current);
          } else if (mode === 'wave') {
            drawWave2D(ctx, canvas.width, canvas.height, waveStateRef.current);
          } else if (mode === 'fourier') {
            drawFourier2D(ctx, canvas.width, canvas.height, fourierStateRef.current);
          } else if (mode === 'navier_stokes') {
            drawNavierStokes2D(ctx, canvas.width, canvas.height, nsSolverRef.current);
          } else if (mode === 'maxwell') {
            drawMaxwell2D(ctx, canvas.width, canvas.height, maxwellSolverRef.current);
          } else if (mode === 'entropy') {
            drawEntropy2D(ctx, canvas.width, canvas.height, entropySolverRef.current);
          } else if (mode === 'relativity') {
            drawRelativity2D(ctx, canvas.width, canvas.height, relativityStateRef.current);
          } else if (mode === 'shannon') {
            drawShannon2D(ctx, canvas.width, canvas.height, shannonStateRef.current);
          } else if (mode === 'chaos') {
            drawChaos2D(ctx, canvas.width, canvas.height, chaosStateRef.current);
          } else {
            drawBlackScholes2D(
              ctx,
              canvas.width,
              canvas.height,
              blackScholesStateRef.current,
            );
          }
        }
      }
      rafId = requestAnimationFrame(drawPlot);
    };

    rafId = requestAnimationFrame(drawPlot);
    return () => cancelAnimationFrame(rafId);
  }, [
    isOpen,
    mode,
    solverRef,
    pythagorasStateRef,
    logarithmStateRef,
    derivativeStateRef,
    gravityStateRef,
    eulerStateRef,
    polyhedronStateRef,
    gaussianStateRef,
    waveStateRef,
    fourierStateRef,
    nsSolverRef,
    maxwellSolverRef,
    entropySolverRef,
    relativityStateRef,
    shannonStateRef,
    chaosStateRef,
    blackScholesStateRef,
  ]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadPy = () => {
    const blob = new Blob([activeCode], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = activeFilename;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-[#0d1320] text-slate-100 shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-white">
              {mode === 'schrodinger'
                ? 'Mã Python (NumPy & Matplotlib) và Ý nghĩa Vật lý của Phân tán Sóng'
                : mode === 'pythagoras'
                  ? 'Mã Python (NumPy & Matplotlib) và Vẻ đẹp Chứng minh Diện tích'
                  : mode === 'logarithm'
                    ? 'Mã Python (NumPy & Matplotlib) và Ý nghĩa Lịch sử của Logarit'
                    : mode === 'derivative'
                      ? 'Mã Python (NumPy & Matplotlib) và Ý nghĩa Vật lý — Thực tiễn của Đạo hàm'
                      : mode === 'gravity'
                        ? 'Mã Python (NumPy & Matplotlib) và Bước ngoặt Thống nhất Vũ trụ của Newton'
                        : mode === 'euler'
                          ? 'Mã Python (NumPy & Matplotlib) và Lý do dùng e^(iωt) trong Kỹ thuật & Lượng tử'
                          : mode === 'polyhedron'
                            ? 'Mã Python (NumPy & Matplotlib) và Ý nghĩa Bất biến Tôpô V − E + F = 2'
                            : mode === 'gaussian'
                              ? 'Mã Python (NumPy & Matplotlib) và Lý do Phân phối Gauss xuất hiện khắp Tự nhiên'
                              : mode === 'wave'
                                ? 'Mã Python (NumPy & Matplotlib) và Bản chất Vật lý Phương trình Sóng 1D'
                                : mode === 'fourier'
                                  ? 'Mã Python (NumPy & Matplotlib) và "Cặp kính Tần số" Fourier trong Công nghệ'
                                  : mode === 'navier_stokes'
                                    ? 'Mã Python (NumPy & Matplotlib) và Ý nghĩa Số Reynolds & Bài toán Thiên niên kỷ'
                                    : mode === 'maxwell'
                                      ? 'Mã Python (NumPy & Matplotlib) và Sự Thống nhất Điện – Từ – Ánh sáng của Maxwell'
                                      : mode === 'entropy'
                                        ? 'Mã Python (NumPy & Matplotlib) và 3 Hệ quả Vĩ đại của Entropy Boltzmann'
                                        : mode === 'relativity'
                                          ? 'Mã Python (NumPy & Matplotlib) và Thuyết Tương đối Hẹp E = mc² (Einstein)'
                                          : mode === 'shannon'
                                            ? 'Mã Python (NumPy & Matplotlib) và 3 Bước ngoặt của Lý thuyết Thông tin Shannon'
                                            : mode === 'chaos'
                                              ? 'Mã Python (NumPy & Matplotlib) và 3 Thông điệp Hỗn loạn của Robert May'
                                              : 'Mã Python (NumPy & Matplotlib) và 3 Đột phá của Phương trình Black–Scholes'}
            </h2>
            <p className="text-xs text-slate-400">
              {mode === 'schrodinger'
                ? 'Giải phương trình Schrödinger 1D với thế năng V(x) = 0, gói sóng Gauss ban đầu và xuất hoạt ảnh GIF'
                : mode === 'pythagoras'
                  ? 'Chứng minh trực quan Định lý Pythagoras a² + b² = c² bằng phương pháp sắp xếp lại diện tích'
                  : mode === 'logarithm'
                    ? 'Chứng minh trực quan log(x·y) = log(x) + log(y) kết hợp đường cong 2^u và Thước tính Napier'
                    : mode === 'derivative'
                      ? 'Chứng minh định nghĩa giới hạn f\'(x₀) = lim(Δx→0) Δy/Δx với cát tuyến hội tụ thành tiếp tuyến'
                      : mode === 'gravity'
                        ? 'Mô phỏng Khẩu đại bác của Newton bằng RK4 và Định luật nghịch đảo bình phương F = G·M·m / r²'
                        : mode === 'euler'
                          ? 'Chứng minh i² = −1 là phép quay 180° và Công thức Euler e^(iθ) = cosθ + i·sinθ'
                          : mode === 'polyhedron'
                            ? 'Trải phẳng khối đa diện (Planar Graph) & rút gọn tôpô bảo toàn đặc trưng Euler χ = 2'
                            : mode === 'gaussian'
                              ? 'Mô phỏng Bảng Galton 1.200 viên bi, Định lý Giới hạn Trung tâm (CLT) & Quy tắc 68–95–99.7%'
                              : mode === 'wave'
                                ? 'Kiểm chứng song song Nghiệm giải tích d’Alembert ½[f(x−ct)+f(x+ct)] & Sai phân Leapfrog (CFL = 0.90)'
                                : mode === 'fourier'
                                  ? 'Tổng hợp Sóng vuông bằng Vòng tròn Epicycles (N=1→25) & Phân tích Phổ tần số bằng numpy.fft'
                                  : mode === 'navier_stokes'
                                    ? 'Mô phỏng LBM D2Q9 dòng chảy không nén được qua trụ tròn & Con đường xoáy Kármán (Re ≈ 120)'
                                    : mode === 'maxwell'
                                      ? 'Mô phỏng Yee FDTD 1D Sóng Điện từ trực giao E ⊥ B ⊥ k, Thông lượng Poynting & Khúc xạ Điện môi'
                                      : mode === 'entropy'
                                        ? 'Mô phỏng Động lực học Phân tử N = 120 hạt, Xấp xỉ Stirling S = k_B ln Ω & Mũi tên Thời gian'
                                        : mode === 'relativity'
                                          ? 'Đồng hồ Ánh sáng chứng minh Δt = γΔt₀ bằng Pythagoras & Đường cong Năng lượng E = γm₀c²'
                                          : mode === 'shannon'
                                            ? 'Mã hóa Huffman động chứng minh H(X) ≤ L_avg < H(X)+1 & Dung lượng kênh Shannon–Hartley'
                                            : mode === 'chaos'
                                              ? 'Giản đồ Mạng nhện (Cobweb), Giản đồ Rẽ nhánh (Bifurcation δ ≈ 4.6692) & Hiệu ứng Cánh bướm (Δx₀ = 10⁻⁶)'
                                              : 'Chuyển động Brown Hình học (GBM), Bổ đề Itô, Delta Hedging & Kiểm chứng Monte Carlo / Sai phân Ngược'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-400 hover:text-white transition-colors cursor-pointer"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 overflow-y-auto p-5">
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="rounded-lg border border-slate-800 bg-[#080c14] p-3">
              <canvas
                ref={plotCanvasRef}
                width={460}
                height={
                  mode === 'schrodinger' ||
                  mode === 'derivative' ||
                  mode === 'gravity' ||
                  mode === 'euler' ||
                  mode === 'polyhedron' ||
                  mode === 'gaussian' ||
                  mode === 'fourier'
                    ? 250
                    : mode === 'wave' || mode === 'maxwell' || mode === 'entropy' || mode === 'relativity'
                      ? 290
                      : mode === 'navier_stokes' || mode === 'shannon' || mode === 'chaos' || mode === 'black_scholes'
                        ? 330
                        : 360
                }
                className="w-full h-auto rounded"
              />
              <div className="mt-2.5 flex items-center justify-between text-xs font-mono-tabular text-slate-300">
                <span>
                  {mode === 'schrodinger'
                    ? `t = ${observables.time.toFixed(2)} · σ(t) = ${observables.sigmaX.toFixed(2)}`
                    : mode === 'pythagoras'
                      ? `Giai đoạn ${pythagorasStateRef.current.stageIndex}/4 · ${Math.round(pythagorasStateRef.current.progress * 100)}%`
                      : mode === 'logarithm'
                        ? `Giai đoạn ${logarithmStateRef.current.stageIndex}/4 · ${Math.round(logarithmStateRef.current.progress * 100)}%`
                        : mode === 'derivative'
                          ? `Δx = ${derivativeStateRef.current.dx.toFixed(3)} · Δy/Δx = ${derivativeStateRef.current.slope.toFixed(3)}`
                          : mode === 'gravity'
                            ? `v₀/v₁ = ${gravityStateRef.current.ratioV0V1.toFixed(2)} · r = ${gravityStateRef.current.rEarthRadii.toFixed(2)} Rₑ`
                            : mode === 'euler'
                              ? `θ = ${eulerStateRef.current.theta.toFixed(2)} rad · ${eulerStateRef.current.powerEquation}`
                              : mode === 'polyhedron'
                                ? `V=${polyhedronStateRef.current.currentV}, E=${polyhedronStateRef.current.currentE}, F=${polyhedronStateRef.current.currentF} ⇒ χ=${polyhedronStateRef.current.currentChi}`
                                : mode === 'gaussian'
                                  ? `n_balls=${gaussianStateRef.current.landedCount} · x̄=${gaussianStateRef.current.sampleMean.toFixed(2)} · s=${gaussianStateRef.current.sampleStd.toFixed(2)}`
                                  : mode === 'wave'
                                    ? `t=${waveStateRef.current.time.toFixed(2)}s · c=${waveStateRef.current.c.toFixed(1)} · CFL=${waveStateRef.current.cfl.toFixed(2)}`
                                    : mode === 'fourier'
                                      ? `N=${fourierStateRef.current.activeTermCount} (K≤${fourierStateRef.current.maxOddOrder}) · y=${fourierStateRef.current.tipY.toFixed(2)}`
                                      : mode === 'navier_stokes'
                                        ? `Re=${nsObservables.reynolds.toFixed(0)} · t=${nsObservables.steps} · |u|ₘₐₓ=${nsObservables.maxSpeedRatio.toFixed(2)}U₀`
                                        : mode === 'maxwell'
                                          ? `c·t=${maxwellObservables.time.toFixed(1)} · n=${maxwellObservables.refractiveIndex.toFixed(1)} · |E|ₘₐₓ=${maxwellObservables.maxE.toFixed(2)}`
                                          : mode === 'entropy'
                                            ? `n_L=${entropyObservables.nL} · n_R=${entropyObservables.nR} · S/k_B=${entropyObservables.sOverKb.toFixed(1)}/${entropyObservables.sMaxOverKb.toFixed(1)}`
                                            : mode === 'relativity'
                                              ? `v/c=${relativityStateRef.current.beta.toFixed(2)} · γ=${relativityStateRef.current.gamma.toFixed(3)} · Δt₀=${relativityStateRef.current.shipTime.toFixed(2)} · E=${relativityStateRef.current.energyRatio.toFixed(2)}m₀c²`
                                              : mode === 'shannon'
                                                ? `α=${shannonStateRef.current.alpha.toFixed(2)} · H=${shannonStateRef.current.entropy.toFixed(2)}b · L_avg=${shannonStateRef.current.huffmanAvg.toFixed(2)}b · Nén=${shannonStateRef.current.savingsPct.toFixed(1)}%`
                                                : mode === 'chaos'
                                                  ? `r=${chaosStateRef.current.r.toFixed(3)} · λ=${chaosStateRef.current.lyapunov >= 0 ? '+' : ''}${chaosStateRef.current.lyapunov.toFixed(3)} · Phân kỳ tại n≈${chaosStateRef.current.butterflyDivGen}`
                                                  : `τ=${blackScholesStateRef.current.tau.toFixed(3)} · C_BS=${blackScholesStateRef.current.bsPrice.toFixed(2)} · MC=${blackScholesStateRef.current.mcPrice.toFixed(2)} · Δ=${blackScholesStateRef.current.delta.toFixed(3)}`}
                </span>
                <button
                  type="button"
                  onClick={onTogglePlay}
                  className="flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-xs font-sans font-medium text-sky-300 hover:bg-slate-700 cursor-pointer"
                >
                  {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  <span>{isPlaying ? 'Tạm dừng' : 'Chạy tiếp'}</span>
                </button>
              </div>
            </div>

            {mode === 'schrodinger' && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-sm leading-relaxed text-slate-300">
                <h3 className="text-sm font-semibold text-sky-300 mb-2">
                  Ý nghĩa vật lý của hiện tượng "Phân tán sóng" (Wave Dispersion)
                </h3>
                <p className="mb-2.5">
                  Theo nguyên lý bất định Heisenberg (<span className="font-mono-tabular text-slate-100">Δx·Δp ≥ ℏ/2</span>), một gói sóng Gauss định xứ thực chất là sự chồng chập của nhiều sóng phẳng có số sóng <span className="font-mono-tabular">k</span> khác nhau.
                </p>
                <p className="mb-2.5">
                  Với hạt tự do (<span className="font-mono-tabular">V(x) = 0</span>), hệ thức tán sắc là <span className="font-mono-tabular text-slate-100">ω(k) = ℏk² / 2m</span>, nên các thành phần có xung lượng lớn di chuyển nhanh hơn các thành phần có xung lượng nhỏ.
                </p>
                <p>
                  Kết quả là gói sóng bị <strong>bẹt xuống và trải rộng dần theo thời gian</strong> theo quy luật{' '}
                  <span className="font-mono-tabular text-emerald-300">
                    σ(t) = σ₀√(1 + (ℏt / 2mσ₀²)²)
                  </span>
                  , trong khi tổng xác suất <span className="font-mono-tabular">∫|ψ(x,t)|²dx = 1</span> vẫn luôn bảo toàn.
                </p>
              </div>
            )}

            {mode === 'pythagoras' && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-sm leading-relaxed text-slate-300">
                <h3 className="text-sm font-semibold text-amber-300 mb-2">
                  Vẻ đẹp của chứng minh bằng sắp xếp lại diện tích
                </h3>
                <p className="mb-2.5">
                  Cả hai trạng thái đầu và cuối đều nằm gọn trong cùng một hình vuông lớn có cạnh <span className="font-mono-tabular text-slate-100">(a + b)</span> nên tổng diện tích toàn khung hoàn toàn không đổi.
                </p>
                <p className="mb-2.5">
                  Trong quá trình dịch chuyển, 4 tam giác vuông bằng nhau chỉ trượt tịnh tiến chứ không hề thay đổi kích thước. Vì vậy, phần diện tích trống còn lại ở hai trạng thái bắt buộc phải bằng nhau tuyệt đối.
                </p>
                <p>
                  Ở trạng thái đầu phần trống là một hình vuông duy nhất có diện tích <span className="font-mono-tabular text-amber-300">c²</span>; ở trạng thái cuối phần trống tách thành hai hình vuông <span className="font-mono-tabular text-sky-300">a²</span> và <span className="font-mono-tabular text-emerald-300">b²</span> — suy ra tức khắc <strong className="text-white font-mono-tabular">a² + b² = c²</strong>.
                </p>
              </div>
            )}

            {mode === 'logarithm' && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-sm leading-relaxed text-slate-300">
                <h3 className="text-sm font-semibold text-sky-300 mb-2">
                  Ý nghĩa lịch sử &amp; toán học của Logarit (Napier, 1614)
                </h3>
                <p className="mb-2.5">
                  Bằng đẳng cấu <span className="font-mono-tabular text-slate-100">bᵘ · bᵛ = bᵘ⁺ᵛ</span>, John Napier đã biến những phép nhân, chia nhiều chữ số thành phép cộng, trừ độ dài đơn giản — được cụ thể hóa trên <strong>Thước tính Logarit (Slide Rule)</strong>.
                </p>
                <p className="mb-2.5">
                  <strong>Johannes Kepler</strong> đã dùng bảng logarit để rút ngắn hàng tháng tính toán quỹ đạo sao Hỏa xuống còn vài ngày, hoàn thiện 3 định luật chuyển động hành tinh.
                </p>
                <p>
                  Đối với các nhà hàng hải và kỹ sư trước kỷ nguyên máy tính, logarit giúp tính nhanh hải trình, kinh độ và thiết kế kỹ thuật — đúng như câu nói của Laplace: <em>"Logarit đã nhân đôi tuổi thọ của các nhà thiên văn học"</em>.
                </p>
              </div>
            )}

            {mode === 'derivative' && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-sm leading-relaxed text-slate-300">
                <h3 className="text-sm font-semibold text-red-300 mb-2">
                  Ý nghĩa vật lý &amp; thực tiễn của Đạo hàm (Newton, 1668)
                </h3>
                <p className="mb-2.5">
                  Trong vật lý, nếu bạn đi quãng đường 60 km trong 1 giờ, <strong>vận tốc trung bình</strong> là 60 km/h (tương ứng hệ số góc cát tuyến <span className="font-mono-tabular">Δs/Δt</span>). Nhưng kim <strong>đồng hồ tốc độ trên xe</strong> tại một khoảnh khắc cụ thể chính là giới hạn khi <span className="font-mono-tabular text-slate-100">Δt → 0</span> — tức <strong>vận tốc tức thời</strong> (đạo hàm <span className="font-mono-tabular">s&apos;(t)</span>).
                </p>
                <p>
                  Trong kinh tế và kỹ thuật (AI/tối ưu hóa), đạo hàm cho biết <strong>chi phí/lợi nhuận biên</strong> (bán thêm 1 sản phẩm làm lợi nhuận thay đổi bao nhiêu) và chỉ hướng dốc nhất để thuật toán tìm điểm tối ưu (Gradient Descent).
                </p>
              </div>
            )}

            {mode === 'gravity' && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-sm leading-relaxed text-slate-300">
                <h3 className="text-sm font-semibold text-amber-300 mb-2">
                  Bước ngoặt tư duy của Isaac Newton (1687)
                </h3>
                <p className="mb-2.5">
                  Trước Newton, người ta tin rằng vật lý trên Trái Đất (quả táo rơi thẳng xuống) và quy luật trên bầu trời (các hành tinh chuyển động tròn hoàn hảo) thuộc về hai thế giới tách biệt.
                </p>
                <p className="mb-2.5">
                  Qua thí nghiệm <strong>Khẩu đại bác</strong> và phép tính tỷ số gia tốc của Mặt Trăng (<span className="font-mono-tabular text-slate-100">r = 60 Rₑ</span>) so với gia tốc rơi tự do tại mặt đất (<span className="font-mono-tabular text-rose-300">a_M ≈ g / 60² = g / 3600</span>), Newton nhận ra Mặt Trăng thực chất <strong>đang rơi liên tục về phía Trái Đất</strong> giống hệt quả táo — chỉ là vận tốc ngang của nó đủ lớn để bề mặt Trái Đất luôn "cong lùi lại" bên dưới.
                </p>
                <p>
                  Định luật <span className="font-mono-tabular text-sky-300">F = G·M·m / r²</span> đã hợp nhất cơ học mặt đất và thiên văn học thành một nền Vật lý học phổ quát duy nhất.
                </p>
              </div>
            )}

            {mode === 'euler' && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-sm leading-relaxed text-slate-300">
                <h3 className="text-sm font-semibold text-sky-300 mb-2">
                  Tại sao Kỹ sư &amp; Nhà Vật lý dùng e^(iωt) thay cho sin/cos?
                </h3>
                <p className="mb-2.5">
                  Nếu dùng <span className="font-mono-tabular">sin</span>/<span className="font-mono-tabular">cos</span> thuần túy, việc dịch pha hay cộng hai sóng buộc phải nhớ hàng loạt công thức lượng giác phức tạp, còn đạo hàm/tích phân lại đảo qua lại giữa <span className="font-mono-tabular">sin</span> và <span className="font-mono-tabular">−cos</span>.
                </p>
                <p className="mb-2.5">
                  Với hàm mũ phức <span className="font-mono-tabular text-amber-300">e^(iωt)</span>: cộng pha <span className="font-mono-tabular">φ</span> chỉ là phép nhân <span className="font-mono-tabular text-slate-100">e^(iωt)·e^(iφ)</span>; còn đạo hàm chỉ là nhân đại số với <span className="font-mono-tabular text-sky-300">iω</span> (quay trước <span className="font-mono-tabular">90°</span> và nhân biên độ).
                </p>
                <p>
                  Nhờ vậy, kỹ sư điện xoay chiều (trở kháng phức), xử lý tín hiệu (Biến đổi Fourier) và vật lý lượng tử (Hàm sóng <span className="font-mono-tabular">ψ</span>) biến phương trình vi phân thành đại số cực kỳ gọn nhẹ.
                </p>
              </div>
            )}

            {mode === 'polyhedron' && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-sm leading-relaxed text-slate-300">
                <h3 className="text-sm font-semibold text-rose-300 mb-2">
                  Ý nghĩa "Bất biến tôpô" &amp; Kiểm tra lỗi lưới 3D Mesh
                </h3>
                <p className="mb-2.5">
                  <strong>Bất biến tôpô</strong> là đại lượng chỉ phụ thuộc vào cấu trúc kết nối (hình học co giãn được), không phụ thuộc chiều dài cạnh hay góc. Dù bạn bóp méo, kéo giãn một khối cầu thành lập phương (<span className="font-mono-tabular">8−12+6</span>) hay 20 mặt đều (<span className="font-mono-tabular">12−30+20</span>), miễn không xé rách hay đục lỗ xuyên qua (số lỗ <span className="font-mono-tabular">g = 0</span>), đặc trưng Euler luôn bằng <span className="font-mono-tabular text-rose-300">χ = V−E+F = 2</span>.
                </p>
                <p>
                  Trong đồ họa 3D/Game (Blender, Unity, Unreal), mọi lưới đa giác khép kín hợp lệ (watertight manifold) đều phải thỏa <span className="font-mono-tabular text-sky-300">V − E + F = 2 − 2g</span>. Nếu kết quả sai khác, công cụ dựng hình lập tức phát hiện lưới bị hở, rách tam giác hoặc trùng đỉnh/cạnh!
                </p>
              </div>
            )}

            {mode === 'gaussian' && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-sm leading-relaxed text-slate-300">
                <h3 className="text-sm font-semibold text-cyan-300 mb-2">
                  Tại sao Phân phối Gauss xuất hiện khắp nơi trong Tự nhiên &amp; Đời sống?
                </h3>
                <p className="mb-2.5">
                  Theo <strong>Định lý Giới hạn Trung tâm (CLT)</strong>, bất kỳ hiện tượng nào là tổng hợp của rất nhiều tác động ngẫu nhiên nhỏ, độc lập (như hàng trăm gen và dinh dưỡng tạo nên chiều cao con người, hàng nghìn va chạm nhiệt tạo nhiễu điện tử, hay nhiều sai số nhỏ trong đo đạc thiên văn của Gauss) đều tự động triệt tiêu các sai lệch cực đoan để hội tụ về hình chuông đối xứng.
                </p>
                <p>
                  Nhờ quy luật ổn định <span className="font-mono-tabular text-emerald-300">68.27% (±1σ) · 95.45% (±2σ) · 99.73% (±3σ)</span>, y học dùng ngưỡng <span className="font-mono-tabular">p &lt; 0.05</span> (<span className="font-mono-tabular">±2σ</span>) để kiểm định thuốc mới, còn sản xuất công nghiệp áp dụng <strong>Six Sigma</strong> để đảm bảo tỷ lệ lỗi gần như bằng 0.
                </p>
              </div>
            )}

            {mode === 'wave' && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-sm leading-relaxed text-slate-300">
                <h3 className="text-sm font-semibold text-cyan-300 mb-2">
                  Bản chất Vật lý: Gia tốc tỷ lệ với Độ cong &amp; Ánh sáng / Địa chấn
                </h3>
                <p className="mb-2.5">
                  Độ cong không gian <span className="font-mono-tabular text-slate-100">∂²u/∂x²</span> đo độ chênh lệch lực căng dây kéo một phần tử dây về phía các điểm lân cận: chỗ dây càng võng nhọn thì lực hồi phục càng lớn, khiến gia tốc thẳng đứng <span className="font-mono-tabular text-cyan-300">∂²u/∂t² = c² ∂²u/∂x²</span> càng mạnh — biến dao động tại chỗ thành sóng truyền đi ở tốc độ <span className="font-mono-tabular">c</span>.
                </p>
                <p>
                  Năm 1865, <strong>James Clerk Maxwell</strong> rút ra đúng phương trình d’Alembert cho điện trường và từ trường với tốc độ <span className="font-mono-tabular text-amber-300">c = 1/√(μ₀ε₀) ≈ 3×10⁸ m/s</span>, chứng minh ánh sáng chính là sóng điện từ. Ngày nay, các nhà <strong>địa chấn học</strong> đo chênh lệch thời gian truyền dọc đường đặc trưng <span className="font-mono-tabular">x ± ct</span> của sóng P và sóng S để tam giác hóa tọa độ tâm chấn động đất.
                </p>
              </div>
            )}

            {mode === 'fourier' && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-sm leading-relaxed text-slate-300">
                <h3 className="text-sm font-semibold text-cyan-300 mb-2">
                  “Cặp kính nhìn Tần số” trong MP3, JPEG, Wi-Fi &amp; Máy chụp MRI
                </h3>
                <p className="mb-2.5">
                  <strong>MP3 &amp; JPEG:</strong> Khi chuyển âm thanh hoặc khối điểm ảnh sang miền tần số bằng Biến đổi Fourier / DCT, các tần số quá cao hoặc bị che lấp mà tai/mắt người không nhận biết được bị lược bỏ mạnh — giúp nén nhỏ dung lượng tới 10 lần mà chất lượng gần như nguyên vẹn.
                </p>
                <p>
                  <strong>Wi-Fi (OFDM) &amp; MRI:</strong> Wi-Fi nhồi dữ liệu song song lên hàng chục sóng mang tần số trực giao nhờ FFT/IFFT; còn máy <strong>chụp cộng hưởng từ MRI</strong> thu tín hiệu sóng vô tuyến phát ra từ nguyên tử Hydro trong không gian tần số không gian (<em>k-space</em>), rồi dùng Biến đổi Fourier ngược 2D/3D để tái tạo tức thì ảnh cắt lớp não bộ sắc nét.
                </p>
              </div>
            )}

            {mode === 'navier_stokes' && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-sm leading-relaxed text-slate-300">
                <h3 className="text-sm font-semibold text-sky-300 mb-2">
                  Số Reynolds (Re), Khí động học &amp; Bài toán Thiên niên kỷ Clay
                </h3>
                <p className="mb-2">
                  <strong>Số Reynolds Re = ρUD/μ</strong> là tỷ số giữa <strong>lực quán tính</strong> (đẩy chất lưu lao đi và cuộn xoáy) và <strong>lực nhớt</strong> (dập tắt nhiễu loạn). Khi Re nhỏ, lực nhớt thắng thế giúp dòng chảy êm; khi Re ≥ 47, quán tính làm lớp biên phía sau trụ tròn tách ra thành <strong>Con đường xoáy Kármán</strong> luân phiên.
                </p>
                <p className="mb-2">
                  Từ sự chênh lệch áp suất <span className="font-mono-tabular text-amber-300">−∇p</span> trên-dưới <strong>cánh máy bay</strong> tạo lực nâng, cho đến các cơn <strong>bão xoáy</strong> khổng lồ trong khí quyển và hải lưu đại dương — tất cả đều tuân theo cùng một phương trình cân bằng động lượng này.
                </p>
                <p>
                  Tuy nhiên, số hạng phi tuyến <span className="font-mono-tabular text-rose-300">(u·∇)u</span> khiến năng lượng xoáy có thể dồn về kích thước siêu nhỏ: đến nay nhân loại vẫn chưa chứng minh được nghiệm trơn toàn cục trong không gian 3D có luôn tồn tại hay không — đưa Navier–Stokes thành 1 trong <strong>7 Bài toán Thiên niên kỷ</strong> trị giá 1 triệu USD của Viện Clay.
                </p>
              </div>
            )}

            {mode === 'maxwell' && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-sm leading-relaxed text-slate-300">
                <h3 className="text-sm font-semibold text-amber-300 mb-2">
                  Dòng dịch chuyển, c = 1/√(μ₀ε₀) &amp; Kỷ nguyên Viễn thông
                </h3>
                <p className="mb-2">
                  Trước năm 1865, điện và từ được xem là hai lực riêng biệt. Bằng cách bổ sung số hạng <strong>Dòng dịch chuyển</strong> <span className="font-mono-tabular text-orange-300">μ₀ε₀ ∂E/∂t</span> vào định luật Ampère, James Clerk Maxwell đã hoàn tất vòng lặp tự duy trì: từ trường biến thiên sinh ra điện trường xoáy (<span className="font-mono-tabular text-sky-300">∇×E = −∂B/∂t</span>), và điện trường biến thiên lại sinh ra từ trường xoáy (<span className="font-mono-tabular text-orange-300">∇×B = μ₀ε₀ ∂E/∂t</span>).
                </p>
                <p className="mb-2">
                  Khi khử lần lượt để thu về phương trình sóng <span className="font-mono-tabular text-slate-100">∇²E = μ₀ε₀ ∂²E/∂t²</span>, tốc độ truyền sóng tính từ hai hằng số điện–từ phòng thí nghiệm đạt đúng <span className="font-mono-tabular text-amber-300">c = 1/√(μ₀ε₀) ≈ 2.998×10⁸ m/s</span> — trùng khớp hoàn toàn với tốc độ ánh sáng!
                </p>
                <p>
                  Chính phát kiến này đã chứng minh ánh sáng là sóng điện từ và mở đường trực tiếp cho <strong>mạng lưới điện lực, sóng radio (Hertz, Marconi), truyền hình, radar, Wi-Fi, 5G và cáp quang</strong> ngày nay.
                </p>
              </div>
            )}

            {mode === 'entropy' && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-sm leading-relaxed text-slate-300">
                <h3 className="text-sm font-semibold text-amber-300 mb-2">
                  3 Hệ quả Vĩ đại của Công thức Entropy Boltzmann (S = k_B ln Ω)
                </h3>
                <p className="mb-2">
                  <strong>1. Bản chất thống kê của Entropy:</strong> Với 120 hạt, trạng thái gom hết ở ngăn trái chỉ có đúng <span className="font-mono-tabular text-sky-300">Ω = 1</span> cách sắp xếp (<span className="font-mono-tabular">S = 0</span>), trong khi trạng thái cân bằng đều (<span className="font-mono-tabular">n_L = 60</span>) có tới <span className="font-mono-tabular text-emerald-300">Ω ≈ 9.6×10³⁴</span> cách sắp xếp vi mô! Vũ trụ tiến về hỗn loạn đơn giản vì trạng thái hỗn loạn áp đảo tuyệt đối về mặt xác suất.
                </p>
                <p className="mb-2">
                  <strong>2. Mũi tên thời gian (Arrow of Time):</strong> Dù từng va chạm cơ học tuân theo định luật Newton đều thuận nghịch, xác suất cả hệ tự tụ lại một bên là <span className="font-mono-tabular text-rose-300">(1/2)^120 ≈ 7.5×10⁻³⁷</span> — tạo nên chiều trôi duy nhất từ quá khứ sang tương lai (<span className="font-mono-tabular">ΔS ≥ 0</span>).
                </p>
                <p>
                  <strong>3. Giới hạn Động cơ nhiệt Carnot:</strong> Để chuyển nhiệt năng hỗn loạn thành công cơ học có ích, động cơ bắt buộc phải xả bớt entropy ra nguồn lạnh <span className="font-mono-tabular">T_C</span>, nên không thể chế tạo động cơ vĩnh cửu loại 2 đạt 100% hiệu suất (<span className="font-mono-tabular text-amber-300">η_Carnot = 1 − T_C/T_H &lt; 1</span>).
                </p>
              </div>
            )}

            {mode === 'relativity' && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-sm leading-relaxed text-slate-300">
                <h3 className="text-sm font-semibold text-amber-300 mb-2">
                  3 Ứng dụng Thực tiễn của Thuyết Tương đối Hẹp &amp; E = mc²
                </h3>
                <p className="mb-2">
                  <strong>1. Mặt Trời &amp; Năng lượng Hạt nhân (ΔE = Δm·c²):</strong> Tại lõi Mặt Trời, phản ứng nhiệt hạch tổng hợp 4 hạt nhân Hydro thành 1 hạt Heli có độ hụt khối <span className="font-mono-tabular text-emerald-300">Δm ≈ 0.7%</span>. Vì <span className="font-mono-tabular text-amber-300">c² ≈ 9×10¹⁶ m²/s²</span> khổng lồ, mỗi giây Mặt Trời chuyển hóa khoảng 4 triệu tấn khối lượng thành bức xạ nuôi sống Trái Đất; tương tự cho lò phản ứng phân hạch hạt nhân.
                </p>
                <p className="mb-2">
                  <strong>2. Rào cản Tốc độ Ánh sáng c:</strong> Khi <span className="font-mono-tabular">v → c</span>, hệ số Lorentz <span className="font-mono-tabular text-orange-300">γ = 1/√(1−v²/c²) → ∞</span>, khiến năng lượng cần thiết để tăng tốc vật có khối lượng nghỉ <span className="font-mono-tabular">m₀ &gt; 0</span> tăng lên vô hạn — không vật chất nào có thể vượt qua tốc độ ánh sáng trong chân không.
                </p>
                <p>
                  <strong>3. Hiệu chỉnh Đồng hồ Vệ tinh GPS:</strong> Vệ tinh GPS bay ở tốc độ <span className="font-mono-tabular">~3.87 km/s</span> làm đồng hồ nguyên tử trên quỹ đạo chạy <strong>chậm đi ~7 micro-giây/ngày</strong> theo Thuyết Tương đối Hẹp (kết hợp chạy nhanh hơn ~45 µs/ngày do Tương đối Rộng, tổng lệch +38 µs/ngày). Nếu bỏ qua hiệu chỉnh Lorentz, sai số định vị sẽ trôi nhiều km chỉ sau một ngày!
                </p>
              </div>
            )}

            {mode === 'shannon' && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-sm leading-relaxed text-slate-300">
                <h3 className="text-sm font-semibold text-teal-300 mb-2">
                  3 Bước ngoặt Lịch sử của Claude Shannon (1948–1949)
                </h3>
                <p className="mb-2">
                  <strong>1. Biến “Thông tin” thành Đại lượng Vật lý đo bằng Bit:</strong> Từ tiên đề lượng thông tin tự thân <span className="font-mono-tabular text-teal-300">I(x) = −log₂ P(x)</span> (sự kiện càng hiếm càng chứa nhiều thông tin và cộng được khi độc lập), Shannon định nghĩa Entropy <span className="font-mono-tabular text-slate-100">H(X) = −Σ P(xᵢ)log₂P(xᵢ)</span>, tách hoàn toàn nội dung ngữ nghĩa khỏi bài toán truyền dẫn số.
                </p>
                <p className="mb-2">
                  <strong>2. Giới hạn Tối thượng cho Mọi Thuật toán Nén (ZIP, PNG, FLAC):</strong> Định lý Mã hóa Nguồn chứng minh không thuật toán nén không mất dữ liệu nào có thể đạt trung bình nhỏ hơn <span className="font-mono-tabular text-amber-300">H(X)</span> bits/ký tự. Mã hóa Huffman đạt sát giới hạn này (<span className="font-mono-tabular">H(X) ≤ L_avg &lt; H(X)+1</span>).
                </p>
                <p>
                  <strong>3. Truyền tin Không lỗi qua Kênh Nhiễu (Wi-Fi, Cáp quang, Tàu Voyager):</strong> Định lý Shannon–Hartley <span className="font-mono-tabular text-sky-300">C = B log₂(1 + SNR)</span> khẳng định chỉ cần tốc độ truyền <span className="font-mono-tabular">R &lt; C</span>, bằng cách thêm các bit sửa lỗi thông minh (LDPC, Turbo, Polar codes), ta luôn truyền được dữ liệu <strong>không một lỗi nhỏ</strong> ngay cả từ tàu vũ trụ Voyager cách Trái Đất hàng tỷ kilomet.
                </p>
              </div>
            )}

            {mode === 'chaos' && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-sm leading-relaxed text-slate-300">
                <h3 className="text-sm font-semibold text-amber-300 mb-2">
                  3 Thông điệp Lịch sử của Robert May &amp; Lý thuyết Hỗn loạn
                </h3>
                <p className="mb-2">
                  <strong>1. “Tất định không đồng nghĩa với Dự báo được”:</strong> Phương trình <span className="font-mono-tabular text-sky-300">xₙ₊₁ = r·xₙ(1−xₙ)</span> hoàn toàn không chứa yếu tố ngẫu nhiên. Nhưng khi <span className="font-mono-tabular text-rose-300">λ &gt; 0</span>, sai số đo đạc siêu nhỏ (<span className="font-mono-tabular">Δx₀ = 10⁻⁶</span>) bị khuếch đại theo hàm mũ <span className="font-mono-tabular">e^(λn)</span>, xóa sạch khả năng tiên đoán dài hạn.
                </p>
                <p className="mb-2">
                  <strong>2. Giới hạn Dự báo Thời tiết (~10–14 ngày):</strong> Khí quyển Trái Đất là hệ phi tuyến hỗn loạn. Dù có siêu máy tính mạnh gấp tỷ lần hay mạng lưới cảm biến dày đặc, sai số vi mô ban đầu vẫn bùng nổ sau vài tuần, khiến dự báo thời tiết chi tiết quá 2 tuần trở nên bất khả thi về mặt toán học.
                </p>
                <p>
                  <strong>3. Trật tự Ẩn (Fractal Tự đồng dạng) trong Hỗn loạn:</strong> Bên trong vùng hỗn loạn không phải sự hỗn độn vô nghĩa mà ẩn chứa cấu trúc toán học sâu sắc: hằng số phổ quát Feigenbaum <span className="font-mono-tabular text-amber-300">δ ≈ 4.6692</span> và các <strong>cửa sổ ổn định chu kỳ lẻ</strong> (như chu kỳ 3 tại <span className="font-mono-tabular text-emerald-300">r ≈ 3.83</span>) tự lặp lại ở mọi thang phóng đại.
                </p>
              </div>
            )}

            {mode === 'black_scholes' && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-sm leading-relaxed text-slate-300">
                <h3 className="text-sm font-semibold text-amber-300 mb-2">
                  3 Đột phá Cốt lõi của Phương trình Black–Scholes (1973)
                </h3>
                <p className="mb-2">
                  <strong>1. Giống hệt Phương trình Khuếch tán Nhiệt trong Vật lý:</strong> Qua phép đổi biến <span className="font-mono-tabular text-sky-300">x = ln S</span> và đảo thời gian <span className="font-mono-tabular">τ = T − t</span>, Black–Scholes rút gọn về <span className="font-mono-tabular text-emerald-300">∂u/∂τ = ½σ² ∂²u/∂x²</span> — giá trị quyền chọn lan tỏa ngược từ payoff đáo hạn hệt như nhiệt lan truyền trong kim loại.
                </p>
                <p className="mb-2">
                  <strong>2. Phép màu Triệt tiêu Hoàn toàn Tỷ suất Sinh lời μ:</strong> Danh mục phòng ngừa <span className="font-mono-tabular">Π = V − Δ·S</span> (<span className="font-mono-tabular text-sky-300">Δ = ∂V/∂S</span>) không chỉ khử nhiễu <span className="font-mono-tabular">dW_t</span> mà triệt tiêu luôn tham số <span className="font-mono-tabular text-amber-300">μ</span>. Người lạc quan hay bi quan về cổ phiếu đều định giá quyền chọn <strong>giống hệt nhau</strong>.
                </p>
                <p>
                  <strong>3. Khai sinh Thị trường Phái sinh Nghìn Tỷ Đô la &amp; Bài học σ:</strong> Cho phép nhà tạo lập thị trường khóa chặt rủi ro động và mở ra kỷ nguyên tài chính định lượng. Tuy nhiên, bài học từ sự sụp đổ quỹ LTCM (1998) cho thấy giả định biến động <span className="font-mono-tabular">σ</span> hằng số bị phá vỡ khi xảy ra cú sốc đuôi dày (nụ cười biến động).
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 flex flex-col rounded-lg border border-slate-800 bg-[#080c14] overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/80 px-3.5 py-2">
              <span className="text-xs font-mono-tabular text-slate-300">
                {activeFilename} (NumPy + Matplotlib)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Đã chép' : 'Sao chép'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPy}
                  className="flex items-center gap-1 rounded bg-sky-500 px-2.5 py-1 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Tải .py</span>
                </button>
              </div>
            </div>
            <pre className="flex-1 overflow-auto p-4 text-xs leading-relaxed text-slate-200 font-mono-tabular max-h-[58vh]">
              <code>{activeCode}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};

function drawSchrodinger2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  solver: Schrodinger1DSolver | null,
) {
  if (!solver) return;
  const padL = 48;
  const padR = 18;
  const padT = 26;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  ctx.fillStyle = '#0a0f1a';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  for (let gx = -30; gx <= 30; gx += 10) {
    const px = padL + ((gx - solver.xMin) / (solver.xMax - solver.xMin)) * plotW;
    ctx.beginPath();
    ctx.moveTo(px, padT);
    ctx.lineTo(px, padT + plotH);
    ctx.stroke();
  }
  const yMax = Math.max(0.45, 0.52 / Math.max(0.6, solver.params.sigma0));
  for (let i = 0; i <= 4; i++) {
    const py = padT + (i / 4) * plotH;
    ctx.beginPath();
    ctx.moveTo(padL, py);
    ctx.lineTo(padL + plotW, py);
    ctx.stroke();
  }

  const yZero = padT + plotH * 0.86;
  ctx.strokeStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(padL, yZero);
  ctx.lineTo(padL + plotW, yZero);
  ctx.stroke();

  const toX = (xVal: number) =>
    padL + ((xVal - solver.xMin) / (solver.xMax - solver.xMin)) * plotW;
  const toY = (val: number) => yZero - (val / yMax) * (plotH * 0.82);

  if (solver.params.potential !== 'free') {
    ctx.beginPath();
    for (let i = 0; i < solver.n; i++) {
      const px = toX(solver.x[i]);
      const py = toY(Math.min(yMax * 0.9, solver.V[i] * 0.12));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.beginPath();
  for (let i = 0; i < solver.n; i++) {
    const px = toX(solver.x[i]);
    const py = toY(solver.psiRe[i] * 0.28);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(toX(solver.x[0]), yZero);
  for (let i = 0; i < solver.n; i++) {
    ctx.lineTo(toX(solver.x[i]), toY(solver.density[i]));
  }
  ctx.lineTo(toX(solver.x[solver.n - 1]), yZero);
  ctx.closePath();
  ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
  ctx.fill();

  ctx.beginPath();
  for (let i = 0; i < solver.n; i++) {
    const px = toX(solver.x[i]);
    const py = toY(solver.density[i]);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1;
  ctx.strokeRect(padL, padT, plotW, plotH);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '11px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  for (let gx = -30; gx <= 30; gx += 10) {
    ctx.fillText(String(gx), toX(gx), padT + plotH + 16);
  }
  ctx.fillText('Vị trí x', padL + plotW / 2, h - 4);

  ctx.textAlign = 'right';
  ctx.fillText('0', padL - 6, yZero + 4);
  ctx.fillText(yMax.toFixed(2), padL - 6, padT + 10);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Đồ thị 2D đồng bộ: |ψ(x,t)|² (xanh) & Re(ψ) (vàng)', padL, 16);
}

function drawPythagoras2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  st: PythagorasFrameState,
) {
  ctx.fillStyle = '#080c14';
  ctx.fillRect(0, 0, w, h);

  const sidePx = Math.min(w - 56, h - 76);
  const ox = (w - sidePx) * 0.5;
  const oy = (h - sidePx) * 0.5 - 4;
  const scale = sidePx / st.outerSize;

  const toPx = (x: number, y: number): [number, number] => [
    ox + x * scale,
    oy + (st.outerSize - y) * scale,
  ];

  ctx.fillStyle = '#0d1320';
  ctx.fillRect(ox, oy, sidePx, sidePx);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  ctx.strokeRect(ox, oy, sidePx, sidePx);

  if (st.c2Alpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = 0.28 * st.c2Alpha;
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    st.c2Square.forEach((pt, idx) => {
      const [px, py] = toPx(pt.x, pt.y);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.85 * st.c2Alpha;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  }

  if (st.abAlpha > 0.01) {
    ctx.save();
    const [ax0, ay0] = toPx(0, st.outerSize);
    ctx.globalAlpha = 0.28 * st.abAlpha;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(ax0, ay0, st.a * scale, st.a * scale);
    ctx.globalAlpha = 0.85 * st.abAlpha;
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(ax0, ay0, st.a * scale, st.a * scale);

    const [bx0, by0] = toPx(st.a, st.b);
    ctx.globalAlpha = 0.28 * st.abAlpha;
    ctx.fillStyle = '#34d399';
    ctx.fillRect(bx0, by0, st.b * scale, st.b * scale);
    ctx.globalAlpha = 0.85 * st.abAlpha;
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(bx0, by0, st.b * scale, st.b * scale);
    ctx.restore();
  }

  const pastelColors = ['#93c5fd', '#a5f3fc', '#bfdbfe', '#bae6fd'];
  st.baseTriangles.forEach((verts, idx) => {
    const [dx, dy] = st.offsets[idx];
    ctx.beginPath();
    verts.forEach((pt, vIdx) => {
      const [px, py] = toPx(pt.x + dx, pt.y + dy);
      if (vIdx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = pastelColors[idx];
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  });

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 16px "IBM Plex Mono", monospace';
  if (st.c2Alpha > 0.05) {
    const [cx, cy] = toPx(st.c2Center.x, st.c2Center.y);
    ctx.fillStyle = `rgba(253, 230, 138, ${st.c2Alpha})`;
    ctx.fillText(`c² = ${(st.c * st.c).toFixed(0)}`, cx, cy);
  }
  if (st.abAlpha > 0.05) {
    const [axc, ayc] = toPx(st.a * 0.5, st.b + st.a * 0.5);
    ctx.fillStyle = `rgba(186, 230, 253, ${st.abAlpha})`;
    ctx.fillText(`a² = ${(st.a * st.a).toFixed(0)}`, axc, ayc);

    const [bxc, byc] = toPx(st.a + st.b * 0.5, st.b * 0.5);
    ctx.fillStyle = `rgba(167, 243, 208, ${st.abAlpha})`;
    ctx.fillText(`b² = ${(st.b * st.b).toFixed(0)}`, bxc, byc);
  }

  if (st.conclusionAlpha > 0.05) {
    ctx.fillStyle = `rgba(251, 191, 36, ${st.conclusionAlpha})`;
    ctx.font = 'bold 14px "IBM Plex Mono", monospace';
    ctx.fillText(
      `a² + b² = c²  (${(st.a * st.a).toFixed(0)} + ${(st.b * st.b).toFixed(0)} = ${(st.c * st.c).toFixed(0)})`,
      w * 0.5,
      oy + sidePx + 22,
    );
  }
}

function drawLogarithm2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  st: LogarithmFrameState,
) {
  ctx.fillStyle = '#080c14';
  ctx.fillRect(0, 0, w, h);

  const padL = 42;
  const padR = 20;
  const topY = 24;
  const curveH = 165;
  const plotW = w - padL - padR;

  ctx.fillStyle = '#0d1320';
  ctx.fillRect(padL, topY, plotW, curveH);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  for (let u = 0; u <= 4; u++) {
    const px = padL + (u / 4) * plotW;
    ctx.beginPath();
    ctx.moveTo(px, topY);
    ctx.lineTo(px, topY + curveH);
    ctx.stroke();
  }
  for (let y = 0; y <= 16; y += 4) {
    const py = topY + curveH - (y / 16) * curveH;
    ctx.beginPath();
    ctx.moveTo(padL, py);
    ctx.lineTo(padL + plotW, py);
    ctx.stroke();
  }

  const uToPx = (u: number) => padL + (u / 4) * plotW;
  const vToPy = (v: number) => topY + curveH - (v / 16) * curveH;

  ctx.beginPath();
  for (let i = 0; i <= 100; i++) {
    const u = (i / 100) * 4;
    const px = uToPx(u);
    const py = vToPy(Math.pow(2, u));
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.stroke();

  const yVec = topY + curveH - 10;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(uToPx(0), yVec);
  ctx.lineTo(uToPx(st.u1), yVec);
  ctx.stroke();

  const u2Start = st.u1 * st.slideFactor;
  const yVec2 = st.slideFactor > 0.05 ? yVec - 8 : yVec;
  ctx.strokeStyle = '#34d399';
  ctx.beginPath();
  ctx.moveTo(uToPx(u2Start), yVec2);
  ctx.lineTo(uToPx(u2Start + st.u2), yVec2);
  ctx.stroke();

  if (st.projectFactor > 0.05) {
    const pxSum = uToPx(st.uSum);
    const pyProd = vToPy(st.product);
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(pxSum, topY + curveH);
    ctx.lineTo(pxSum, vToPy(st.product * st.projectFactor));
    if (st.projectFactor > 0.6) {
      ctx.moveTo(pxSum, pyProd);
      ctx.lineTo(padL, pyProd);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.strokeStyle = '#475569';
  ctx.strokeRect(padL, topY, plotW, curveH);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Khung trên: f(u) = 2^u  |  Khung dưới: Thước tính log₁₀', padL, 14);

  const ruleTop = 228;
  const ruleMaxLog = Math.log10(16);
  const ruleW = plotW * 0.78;
  const ruleX0 = padL;
  const logToRulePx = (v: number) => ruleX0 + (Math.log10(v) / ruleMaxLog) * ruleW;
  const ticks = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 16];

  const shiftPx = (st.log10x / ruleMaxLog) * ruleW * st.slideFactor;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(ruleX0 + shiftPx, ruleTop, ruleW, 34);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(ruleX0 + shiftPx, ruleTop, ruleW, 34);

  ctx.fillStyle = '#111827';
  ctx.fillRect(ruleX0, ruleTop + 40, ruleW, 34);
  ctx.strokeStyle = '#475569';
  ctx.strokeRect(ruleX0, ruleTop + 40, ruleW, 34);

  ctx.font = '9px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  for (const t of ticks) {
    const bx = logToRulePx(t) + shiftPx;
    ctx.strokeStyle = t === 1 ? '#fbbf24' : '#7dd3fc';
    ctx.beginPath();
    ctx.moveTo(bx, ruleTop + 26);
    ctx.lineTo(bx, ruleTop + 34);
    ctx.stroke();
    ctx.fillStyle = t === 1 ? '#fde68a' : '#e0f2fe';
    ctx.fillText(String(t), bx, ruleTop + 15);

    const ax = logToRulePx(t);
    ctx.strokeStyle = t === 1 ? '#fbbf24' : '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(ax, ruleTop + 40);
    ctx.lineTo(ax, ruleTop + 48);
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(String(t), ax, ruleTop + 62);
  }

  if (st.projectFactor > 0.2) {
    const cx = logToRulePx(st.product);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, ruleTop - 6);
    ctx.lineTo(cx, ruleTop + 80);
    ctx.stroke();
  }

  if (st.conclusionAlpha > 0.05) {
    ctx.fillStyle = `rgba(251, 191, 36, ${st.conclusionAlpha})`;
    ctx.font = 'bold 12px "IBM Plex Mono", monospace';
    ctx.fillText(
      `log(${st.x.toFixed(1)}) + log(${st.y.toFixed(1)}) = log(${st.product.toFixed(2)})`,
      w * 0.5,
      h - 14,
    );
  }
}

function drawDerivative2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  st: DerivativeFrameState,
) {
  ctx.fillStyle = '#080c14';
  ctx.fillRect(0, 0, w, h);

  // Split 2 side-by-side panels
  const gap = 22;
  const padL = 28;
  const padR = 14;
  const padT = 26;
  const padB = 30;
  const panelW = (w - padL - padR - gap) * 0.5;
  const panelH = h - padT - padB;

  // --- Left Panel: f(x) = x^2 ---
  const lx0 = padL;
  ctx.fillStyle = '#0d1320';
  ctx.fillRect(lx0, padT, panelW, panelH);

  const lToX = (x: number) => lx0 + ((x + 0.3) / 4.2) * panelW;
  const lToY = (y: number) => padT + panelH - (y / 14.0) * panelH;

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 3; x++) {
    ctx.beginPath();
    ctx.moveTo(lToX(x), padT);
    ctx.lineTo(lToX(x), padT + panelH);
    ctx.stroke();
  }
  for (let y = 0; y <= 12; y += 3) {
    ctx.beginPath();
    ctx.moveTo(lx0, lToY(y));
    ctx.lineTo(lx0 + panelW, lToY(y));
    ctx.stroke();
  }

  // Parabola
  ctx.beginPath();
  for (let i = 0; i <= 80; i++) {
    const x = -0.3 + (i / 80) * 4.0;
    const py = lToY(x * x);
    if (py >= padT && py <= padT + panelH) {
      if (i === 0) ctx.moveTo(lToX(x), py);
      else ctx.lineTo(lToX(x), py);
    }
  }
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Difference triangle
  if (st.dx > 0.12) {
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(lToX(st.x0), lToY(st.y0));
    ctx.lineTo(lToX(st.qx), lToY(st.y0));
    ctx.stroke();

    ctx.strokeStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(lToX(st.qx), lToY(st.y0));
    ctx.lineTo(lToX(st.qx), lToY(Math.min(14, st.qy)));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Secant / Tangent line
  const sy1 = st.y0 + st.slope * (-0.2 - st.x0);
  const sy2 = st.y0 + st.slope * (3.7 - st.x0);
  ctx.strokeStyle = st.isTangent ? '#ef4444' : '#38bdf8';
  ctx.lineWidth = st.isTangent ? 2.6 : 2.0;
  ctx.beginPath();
  ctx.moveTo(lToX(-0.2), lToY(sy1));
  ctx.lineTo(lToX(3.7), lToY(sy2));
  ctx.stroke();

  // Points P & Q
  ctx.fillStyle = '#34d399';
  ctx.beginPath();
  ctx.arc(lToX(st.x0), lToY(st.y0), 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(lToX(st.qx), lToY(Math.min(14, st.qy)), 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1;
  ctx.strokeRect(lx0, padT, panelW, panelH);

  // --- Right Panel: m(dx) convergence ---
  const rx0 = lx0 + panelW + gap;
  ctx.fillStyle = '#0d1320';
  ctx.fillRect(rx0, padT, panelW, panelH);

  const rToX = (dx: number) => rx0 + ((2.6 - dx) / 2.6) * panelW;
  const rToY = (m: number) => padT + panelH - (m / 8.0) * panelH;

  ctx.strokeStyle = '#1e293b';
  for (let dx = 0; dx <= 2.5; dx += 0.5) {
    ctx.beginPath();
    ctx.moveTo(rToX(dx), padT);
    ctx.lineTo(rToX(dx), padT + panelH);
    ctx.stroke();
  }
  for (let m = 0; m <= 8; m += 2) {
    ctx.beginPath();
    ctx.moveTo(rx0, rToY(m));
    ctx.lineTo(rx0 + panelW, rToY(m));
    ctx.stroke();
  }

  // Slope line m = 2x0 + dx
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(rToX(2.5), rToY(st.exactDerivative + 2.5));
  ctx.lineTo(rToX(0), rToY(st.exactDerivative));
  ctx.stroke();
  ctx.setLineDash([]);

  // Target red dot at (0, 2x0)
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(rToX(0), rToY(st.exactDerivative), 5, 0, Math.PI * 2);
  ctx.fill();

  // Moving dot
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(rToX(st.dx), rToY(st.slope), 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#475569';
  ctx.strokeRect(rx0, padT, panelW, panelH);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Trái: f(x)=x² (Cát tuyến → Tiếp tuyến)', lx0, 15);
  ctx.fillText('Phải: Hội tụ Δy/Δx → f\'(x₀)', rx0, 15);
}

function drawGravity2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  st: GravityFrameState,
) {
  ctx.fillStyle = '#060a12';
  ctx.fillRect(0, 0, w, h);

  const gap = 18;
  const padL = 14;
  const padR = 14;
  const padT = 24;
  const padB = 24;
  const panelH = h - padT - padB;
  const panelW = (w - padL - padR - gap) * 0.5;

  // --- Left: Square Orbital Field ---
  const lx0 = padL;
  ctx.fillStyle = '#090f1d';
  ctx.fillRect(lx0, padT, panelW, panelH);
  const cx = lx0 + panelW * 0.5;
  const cy = padT + panelH * 0.36;
  const sc = Math.min(panelW, panelH) * 0.14;

  // Earth
  ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
  ctx.beginPath();
  ctx.arc(cx, cy, R_EARTH * sc * 1.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath();
  ctx.arc(cx, cy, R_EARTH * sc, 0, Math.PI * 2);
  ctx.fill();

  const drawTrace = (samples: GravityFrameState['allTrails']['circular'], reveal: number, color: string) => {
    if (reveal <= 0.01 || samples.length < 2) return;
    const maxIdx = Math.min(samples.length - 1, Math.floor(reveal * (samples.length - 1)));
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i <= maxIdx; i += 4) {
      const px = cx + samples[i].x * sc;
      const py = cy - samples[i].y * sc;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.lineTo(cx + samples[maxIdx].x * sc, cy - samples[maxIdx].y * sc);
    ctx.stroke();
  };

  drawTrace(st.allTrails.suborbital, st.trailReveal.suborbital, '#fb923c');
  drawTrace(st.allTrails.circular, st.trailReveal.circular, '#38bdf8');
  drawTrace(st.allTrails.elliptical, st.trailReveal.elliptical, '#fbbf24');
  drawTrace(st.allTrails.escape, st.trailReveal.escape, '#c084fc');
  drawTrace(st.allTrails.custom, st.trailReveal.custom, '#34d399');

  // Active body
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx + st.x * sc, cy - st.y * sc, 3.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  ctx.strokeRect(lx0, padT, panelW, panelH);

  // --- Right: Log-Log Inverse-Square Curve ---
  const rx0 = lx0 + panelW + gap;
  ctx.fillStyle = '#090f1d';
  ctx.fillRect(rx0, padT, panelW, panelH);

  const lMinR = Math.log10(0.85);
  const lMaxR = Math.log10(85);
  const lMinG = Math.log10(0.0012);
  const lMaxG = Math.log10(18);
  const toRX = (r: number) => rx0 + ((Math.log10(r) - lMinR) / (lMaxR - lMinR)) * panelW;
  const toRY = (g: number) => padT + panelH - ((Math.log10(g) - lMinG) / (lMaxG - lMinG)) * panelH;

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(toRX(0.9), toRY(G_SURFACE / (0.9 * 0.9)));
  ctx.lineTo(toRX(75), toRY(G_SURFACE / (75 * 75)));
  ctx.stroke();

  // Earth (1, 9.81) & Moon (60, g/3600)
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(toRX(1), toRY(G_SURFACE), 4.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f43f5e';
  ctx.beginPath();
  ctx.arc(toRX(60), toRY(A_MOON), 4.2, 0, Math.PI * 2);
  ctx.fill();

  // Moving probe
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(toRX(st.rEarthRadii), toRY(st.gAtR), 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#334155';
  ctx.strokeRect(rx0, padT, panelW, panelH);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Trái: Khẩu đại bác Newton (RK4)', lx0, 15);
  ctx.fillText('Phải: Nghịch đảo bình phương 1/r²', rx0, 15);
}

function drawEuler2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  st: EulerFrameState,
) {
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, w, h);

  const gap = 18;
  const padL = 14;
  const padR = 14;
  const padT = 24;
  const padB = 24;
  const panelH = h - padT - padB;
  const leftW = panelH; // Square Argand plane
  const rightW = w - padL - padR - gap - leftW;

  // --- Left: Argand Unit Circle ---
  const lx0 = padL;
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(lx0, padT, leftW, panelH);

  const cx = lx0 + leftW * 0.5;
  const cy = padT + panelH * 0.5;
  const r = leftW * 0.34;

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(lx0, cy);
  ctx.lineTo(lx0 + leftW, cy);
  ctx.moveTo(cx, padT);
  ctx.lineTo(cx, padT + panelH);
  ctx.stroke();

  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = '#64748b';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const tx = cx + st.cosVal * r;
  const ty = cy - st.sinVal * r;

  if (st.phase === 'euler-wave') {
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(tx, cy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.strokeStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(cx, ty);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(tx, ty);
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(tx, ty, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#334155';
  ctx.strokeRect(lx0, padT, leftW, panelH);

  // --- Right: Sin & Cos Waves ---
  const rx0 = lx0 + leftW + gap;
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(rx0, padT, rightW, panelH);

  const wCy = padT + panelH * 0.5;
  const wAmp = panelH * 0.36;
  ctx.strokeStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(rx0, wCy);
  ctx.lineTo(rx0 + rightW, wCy);
  ctx.stroke();

  if (st.phase === 'euler-wave' && st.waveThetaMax > 0.02) {
    const drawWave = (fn: (th: number) => number, color: string) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      const steps = 120;
      for (let i = 0; i <= steps; i++) {
        const thPlot = (i / steps) * st.waveThetaMax;
        const px = rx0 + (thPlot / (4 * Math.PI)) * rightW;
        const py = wCy - fn(thPlot * st.omega) * wAmp;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    };
    drawWave(Math.cos, '#38bdf8');
    drawWave(Math.sin, '#fb923c');

    const curPlot = st.stage === 'conclusion' ? Math.PI / st.omega : st.waveThetaMax;
    const dotX = rx0 + (curPlot / (4 * Math.PI)) * rightW;
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(dotX, wCy - st.sinVal * wAmp, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#334155';
  ctx.strokeRect(rx0, padT, rightW, panelH);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Argand (Đường tròn đơn vị)', lx0, 15);
  ctx.fillText('Sóng cosθ (xanh) & sinθ (cam)', rx0, 15);
}

function drawPolyhedron2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  st: PolyhedronFrameState,
) {
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, w, h);

  const gap = 18;
  const padL = 14;
  const padR = 14;
  const padT = 24;
  const padB = 24;
  const panelH = h - padT - padB;
  const leftW = panelH;
  const rightW = w - padL - padR - gap - leftW;
  const model = st.model;

  // --- Left: 3D->2D Morphed Planar Graph ---
  const lx0 = padL;
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(lx0, padT, leftW, panelH);

  const cx = lx0 + leftW * 0.5;
  const cy = padT + panelH * 0.5;
  const sc = leftW * 0.37;
  const cosY = Math.cos(st.spinAngleY);
  const sinY = Math.sin(st.spinAngleY);
  const cosX = Math.cos(st.spinAngleX);
  const sinX = Math.sin(st.spinAngleX);

  const pts = model.vertices3D.map(([vx, vy, vz], idx) => {
    const rx1 = vx * cosY + vz * sinY;
    const rz1 = -vx * sinY + vz * cosY;
    const ry2 = vy * cosX - rz1 * sinX;
    const [x2, y2] = model.vertices2D[idx];
    const px = rx1 * 0.8 * (1 - st.flattenT) + x2 * st.flattenT;
    const py = ry2 * 0.8 * (1 - st.flattenT) + y2 * st.flattenT;
    return [cx + px * sc, cy - py * sc] as [number, number];
  });

  const faceColors = ['#ef4444', '#38bdf8', '#34d399', '#fbbf24', '#a78bfa', '#f472b6'];
  for (let fIdx = 0; fIdx < model.faces.length; fIdx++) {
    const fa = st.faceAlpha[fIdx];
    if (fa <= 0.02) continue;
    ctx.save();
    ctx.globalAlpha = 0.25 * fa;
    ctx.fillStyle = faceColors[fIdx % faceColors.length];
    ctx.beginPath();
    model.faces[fIdx].vertices.forEach((vi, i) => {
      const [px, py] = pts[vi];
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  for (let eIdx = 0; eIdx < model.edges.length; eIdx++) {
    const ea = st.edgeAlpha[eIdx];
    if (ea <= 0.02) continue;
    const ed = model.edges[eIdx];
    const isHL = eIdx === st.highlightEdgeId;
    ctx.save();
    ctx.globalAlpha = ea;
    ctx.strokeStyle = isHL ? '#ef4444' : '#e2e8f0';
    ctx.lineWidth = isHL ? 2.8 : 1.5;
    ctx.beginPath();
    ctx.moveTo(pts[ed.u][0], pts[ed.u][1]);
    ctx.lineTo(pts[ed.v][0], pts[ed.v][1]);
    ctx.stroke();
    ctx.restore();
  }

  for (let vIdx = 0; vIdx < model.v0; vIdx++) {
    const va = st.vertexAlpha[vIdx];
    if (va <= 0.02) continue;
    const isHL = vIdx === st.highlightVertexId;
    ctx.save();
    ctx.globalAlpha = va;
    ctx.fillStyle = isHL ? '#ef4444' : '#fbbf24';
    ctx.beginPath();
    ctx.arc(pts[vIdx][0], pts[vIdx][1], isHL ? 4.8 : 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  ctx.strokeRect(lx0, padT, leftW, panelH);

  // --- Right: V, E, F & Chi=2 Chart ---
  const rx0 = lx0 + leftW + gap;
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(rx0, padT, rightW, panelH);

  const maxY = Math.max(model.e0, model.v0) + 2;
  const nSteps = model.steps.length;
  const shown = Math.min(nSteps, st.completedSteps) + 1;
  const toX = (k: number) => rx0 + 10 + (k / Math.max(1, nSteps)) * (rightW - 20);
  const toY = (v: number) => padT + panelH - 10 - (v / maxY) * (panelH - 24);

  const drawCurve = (getter: (k: number) => number, color: string, lw: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let k = 0; k < shown; k++) {
      const px = toX(k);
      const py = toY(getter(k));
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  };

  drawCurve((k) => (k === 0 ? model.v0 : model.steps[k - 1].vAfter), '#38bdf8', 1.8);
  drawCurve((k) => (k === 0 ? model.e0 : model.steps[k - 1].eAfter), '#fb923c', 1.8);
  drawCurve((k) => (k === 0 ? model.f0 : model.steps[k - 1].fAfter), '#34d399', 1.8);
  drawCurve(() => 2, '#ef4444', 2.8);

  ctx.strokeStyle = '#334155';
  ctx.strokeRect(rx0, padT, rightW, panelH);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Đồ thị phẳng rút gọn', lx0, 15);
  ctx.fillText('V (xanh), E (cam), F (lục), V−E+F=2 (đỏ)', rx0, 15);
}

function drawGaussian2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  st: GaussianFrameState,
) {
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, w, h);

  const gap = 18;
  const padL = 14;
  const padR = 14;
  const padT = 24;
  const padB = 24;
  const panelH = h - padT - padB;
  const panelW = (w - padL - padR - gap) * 0.5;
  const rows = st.params.rows;

  // --- Left: Galton Bin Histogram + Fitted Gaussian Curve ---
  const lx0 = padL;
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(lx0, padT, panelW, panelH);

  const nBins = rows + 1;
  const binW = (panelW - 16) / nBins;
  const maxBinCap = Math.max(40, st.dataset.totalBalls * 0.25);
  const toGY = (cnt: number) => padT + panelH - 8 - (cnt / maxBinCap) * (panelH - 22);

  for (let k = 0; k < nBins; k++) {
    const cnt = st.binCounts[k];
    const barH = Math.max(1, (cnt / maxBinCap) * (panelH - 22));
    const bx = lx0 + 8 + k * binW + 1;
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(bx, padT + panelH - 8 - barH, Math.max(2, binW - 2), barH);
  }

  // Fitted Gaussian Curve
  const effM = Math.max(20, st.landedCount);
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 80; i++) {
    const xVal = (i / 80) * rows;
    const expCnt = effM * normalPdf(xVal, st.theoreticalMean, st.theoreticalStd);
    const px = lx0 + 8 + ((xVal + 0.5) / nBins) * (panelW - 16);
    const py = toGY(expCnt);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.strokeStyle = '#334155';
  ctx.strokeRect(lx0, padT, panelW, panelH);

  // --- Right: CLT Histogram + N(0,1) Curve ---
  const rx0 = lx0 + panelW + gap;
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(rx0, padT, panelW, panelH);

  const zMin = st.dataset.cltZMin;
  const zMax = st.dataset.cltZMax;
  const maxD = 0.56;
  const zToRX = (z: number) => rx0 + 8 + ((z - zMin) / (zMax - zMin)) * (panelW - 16);
  const dToRY = (d: number) => padT + panelH - 10 - (d / maxD) * (panelH - 22);

  const cBins = st.dataset.cltBins;
  const cBinW = (panelW - 16) / cBins;
  for (let b = 0; b < cBins; b++) {
    const d = Math.min(maxD * 0.96, st.cltDensities[b]);
    const bh = (d / maxD) * (panelH - 22);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.78)';
    ctx.fillRect(rx0 + 8 + b * cBinW + 0.5, padT + panelH - 10 - bh, Math.max(1, cBinW - 1), bh);
  }

  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i <= 80; i++) {
    const z = zMin + (i / 80) * (zMax - zMin);
    const px = zToRX(z);
    const py = dToRY(normalPdf(z, 0, 1));
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.strokeStyle = '#334155';
  ctx.strokeRect(rx0, padT, panelW, panelH);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Bảng Galton (Nhị thức → Gauss)', lx0, 15);
  ctx.fillText(`CLT (${st.cltSampleSizeLabel})`, rx0, 15);
}

function drawWave2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  st: WaveFrameState,
) {
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, w, h);

  const padL = 34;
  const padR = 14;
  const topY = 20;
  const topH = 116;
  const gap = 24;
  const botY = topY + topH + gap;
  const botH = h - botY - 18;
  const plotW = w - padL - padR;

  // --- Top Panel: Wave + d'Alembert components ---
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(padL, topY, plotW, topH);

  const L = st.simData.L;
  const xToPx = (x: number) => padL + (x / L) * plotW;
  const uToPy = (u: number) => topY + topH * 0.5 - u * (topH * 0.42);

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, uToPy(0));
  ctx.lineTo(padL + plotW, uToPy(0));
  ctx.stroke();

  if (st.showComponents) {
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < st.xs.length; i++) {
      const px = xToPx(st.xs[i]);
      const py = uToPy(st.uRight[i]);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    ctx.strokeStyle = '#f472b6';
    ctx.beginPath();
    for (let i = 0; i < st.xs.length; i++) {
      const px = xToPx(st.xs[i]);
      const py = uToPy(st.uLeft[i]);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = 0; i < st.xs.length; i++) {
    const px = xToPx(st.xs[i]);
    const py = uToPy(st.uFdm[i]);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  ctx.strokeRect(padL, topY, plotW, topH);

  // --- Bottom Panel: Space-Time Heatmap u(x,t) ---
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(padL, botY, plotW, botH);

  const sim = st.simData;
  const tFrac = Math.min(1, st.time / st.tMax);
  const rowsToDraw = Math.max(1, Math.round(tFrac * 60));
  const colsToDraw = 84;
  const cellW = plotW / colsToDraw;
  const cellH = botH / 60;

  for (let r = 0; r < rowsToDraw; r++) {
    const tIdx = Math.min(sim.nt - 1, Math.round((r / 59) * (sim.nt - 1)));
    const py = botY + botH - (r + 1) * cellH;
    for (let cIdx = 0; cIdx < colsToDraw; cIdx++) {
      const xIdx = Math.min(sim.nx - 1, Math.round((cIdx / (colsToDraw - 1)) * (sim.nx - 1)));
      const u = sim.uFdmHistory[tIdx * sim.nx + xIdx];
      const v = Math.max(-1, Math.min(1, u));
      if (v >= 0) {
        const rr = Math.round(11 + 190 * v);
        const gg = Math.round(17 + 210 * v);
        const bb = Math.round(32 + 220 * v);
        ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
      } else {
        const av = -v;
        const rr = Math.round(11 + 225 * av);
        const gg = Math.round(17 + 45 * av);
        const bb = Math.round(32 + 95 * av);
        ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
      }
      ctx.fillRect(padL + cIdx * cellW, py, cellW + 0.6, cellH + 0.6);
    }
  }

  // Yellow time cursor
  const curY = botY + botH * (1 - tFrac);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(padL, curY);
  ctx.lineTo(padL + plotW, curY);
  ctx.stroke();

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  ctx.strokeRect(padL, botY, plotW, botH);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Khung trên: Sóng tổng u(x,t) & ½f(x−ct) + ½f(x+ct)', padL, 13);
  ctx.fillText('Khung dưới: Bản đồ nhiệt Không - Thời gian u(x,t)', padL, botY - 6);
}

function drawFourier2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  st: FourierFrameState,
) {
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, w, h);

  const padL = 10;
  const padR = 10;
  const padT = 22;
  const padB = 16;
  const gap = 10;
  const boxH = h - padT - padB;
  const epiW = Math.min(130, boxH * 0.65);
  const specW = 120;
  const timeW = w - padL - padR - gap * 2 - epiW - specW;

  // 1. Epicycles (Square 1:1)
  const ex0 = padL;
  const ey0 = padT + (boxH - epiW) * 0.5;
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(ex0, ey0, epiW, epiW);
  const eCx = ex0 + epiW * 0.5;
  const eCy = ey0 + epiW * 0.5;
  const eScale = epiW / 3.4;

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 1;
  for (const ep of st.epicycles) {
    ctx.beginPath();
    ctx.arc(eCx + ep.cx * eScale, eCy - ep.cy * eScale, Math.max(1, ep.radius * eScale), 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(eCx, eCy);
  for (const ep of st.epicycles) {
    ctx.lineTo(eCx + ep.tipX * eScale, eCy - ep.tipY * eScale);
  }
  ctx.stroke();

  const tipPxX = eCx + st.tipX * eScale;
  const tipPxY = eCy - st.tipY * eScale;

  ctx.strokeStyle = '#334155';
  ctx.strokeRect(ex0, ey0, epiW, epiW);

  // 2. Time Domain
  const tx0 = ex0 + epiW + gap;
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(tx0, ey0, timeW, epiW);

  // Ideal square wave dashed
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.32)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < st.idealSquareSamples.length; i++) {
    const px = tx0 + (i / (st.idealSquareSamples.length - 1)) * timeW;
    const py = eCy - st.idealSquareSamples[i] * eScale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Synthesized wave
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < st.waveSamples.length; i++) {
    const px = tx0 + (i / (st.waveSamples.length - 1)) * timeW;
    const py = eCy - st.waveSamples[i] * eScale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Horizontal yellow bridge from tip to time domain
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(tipPxX, tipPxY);
  ctx.lineTo(tx0, tipPxY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(tipPxX, tipPxY, 3.2, 0, Math.PI * 2);
  ctx.arc(tx0, tipPxY, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#334155';
  ctx.strokeRect(tx0, ey0, timeW, epiW);

  // 3. Frequency Spectrum
  const sx0 = tx0 + timeW + gap;
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(sx0, ey0, specW, epiW);

  const nB = st.spectrumBars.length;
  const bw = (specW - 10) / nB;
  for (let b = 0; b < nB; b++) {
    const bar = st.spectrumBars[b];
    const bh = Math.min(epiW - 14, (bar.amplitude / 1.38) * (epiW - 14));
    ctx.fillStyle = bar.active ? (b === 0 ? '#22d3ee' : '#fb923c') : '#334155';
    ctx.fillRect(sx0 + 5 + b * bw + 0.5, ey0 + epiW - 6 - bh, Math.max(2, bw - 1.5), bh);
  }
  ctx.strokeStyle = '#334155';
  ctx.strokeRect(sx0, ey0, specW, epiW);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('1. Epicycles (1:1)', ex0, 14);
  ctx.fillText('2. Miền Thời gian', tx0, 14);
  ctx.fillText('3. Phổ |f̂(ξ)|', sx0, 14);
}

function sampleRdBuR(t: number): [number, number, number] {
  const c = Math.max(0, Math.min(1, t));
  if (c < 0.5) {
    const u = c * 2;
    return [
      Math.round(18 + 223 * u),
      Math.round(78 + 167 * u),
      Math.round(168 + 81 * u),
    ];
  }
  const u = (c - 0.5) * 2;
  return [
    Math.round(241 - 45 * u),
    Math.round(245 - 225 * u),
    Math.round(249 - 220 * u),
  ];
}

function sampleInferno(t: number): [number, number, number] {
  const c = Math.max(0, Math.min(1, t));
  if (c < 0.35) {
    const u = c / 0.35;
    return [Math.round(6 + 94 * u), Math.round(6 + 14 * u), Math.round(22 + 96 * u)];
  }
  if (c < 0.72) {
    const u = (c - 0.35) / 0.37;
    return [Math.round(100 + 125 * u), Math.round(20 + 68 * u), Math.round(118 - 64 * u)];
  }
  const u = (c - 0.72) / 0.28;
  return [Math.round(225 + 28 * u), Math.round(88 + 162 * u), Math.round(54 + 112 * u)];
}

function drawNavierStokes2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  solver: NavierStokesSolver | null,
) {
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, w, h);
  if (!solver) return;

  const { nx, ny, solid, vorticity, speed, ux, uy } = solver;
  const padL = 14;
  const padR = 14;
  const topY = 20;
  const gapY = 24;
  const availW = w - padL - padR;
  const panelH = Math.min((h - topY - gapY - 10) * 0.5, availW * (ny / nx));
  const panelW = panelH * (nx / ny);
  const ox = (w - panelW) * 0.5;
  const botY = topY + panelH + gapY;

  const drawField = (y0: number, isVort: boolean) => {
    const stepX = 2;
    const stepY = 2;
    const cw = (panelW / nx) * stepX;
    const ch = (panelH / ny) * stepY;
    for (let y = 0; y < ny; y += stepY) {
      const py = y0 + panelH - ((y + stepY) / ny) * panelH;
      for (let x = 0; x < nx; x += stepX) {
        const idx = y * nx + x;
        if (solid[idx] === 1) {
          ctx.fillStyle = '#1e293b';
        } else if (isVort) {
          const vn = 0.5 + (vorticity[idx] / 0.026) * 0.5;
          const [r, g, b] = sampleRdBuR(vn);
          ctx.fillStyle = `rgb(${r},${g},${b})`;
        } else {
          const sn = speed[idx] / (CFD_U0 * 1.55);
          const [r, g, b] = sampleInferno(sn);
          ctx.fillStyle = `rgb(${r},${g},${b})`;
        }
        ctx.fillRect(ox + (x / nx) * panelW, py, cw + 0.6, ch + 0.6);
      }
    }
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox, y0, panelW, panelH);

    if (solver.params.obstacle === 'cylinder') {
      const cxPx = ox + (CFD_CX / nx) * panelW;
      const cyPx = y0 + panelH - (CFD_CY / ny) * panelH;
      const rPx = (CFD_RADIUS / nx) * panelW;
      ctx.beginPath();
      ctx.arc(cxPx, cyPx, rPx, 0, Math.PI * 2);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.strokeStyle = isVort ? '#f8fafc' : '#38bdf8';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  };

  drawField(topY, true);
  drawField(botY, false);

  // Quiver arrows on bottom panel
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.8)';
  ctx.lineWidth = 1;
  for (let gy = 8; gy < ny - 6; gy += 12) {
    for (let gx = 10; gx < nx - 8; gx += 14) {
      const idx = gy * nx + gx;
      if (solid[idx] === 1) continue;
      const px = ox + (gx / nx) * panelW;
      const py = botY + panelH - (gy / ny) * panelH;
      const vx = (ux[idx] / CFD_U0) * 8;
      const vy = -(uy[idx] / CFD_U0) * 8;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + vx, py + vy);
      ctx.stroke();
    }
  }

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('1. Trường Độ xoáy ω = ∂v/∂x − ∂u/∂y (RdBu_r)', ox, 13);
  ctx.fillText('2. Độ lớn Vận tốc |u| & Vector dòng chảy (Inferno)', ox, botY - 6);
}

function drawMaxwell2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  solver: MaxwellSolver | null,
) {
  ctx.fillStyle = '#080c14';
  ctx.fillRect(0, 0, w, h);
  if (!solver) return;

  const ox = 28;
  const panelW = w - 42;
  const topY = 20;
  const topH = Math.floor((h - 54) * 0.54);
  const botY = topY + topH + 24;
  const botH = h - botY - 12;

  const n = MAXWELL_N;
  const toX = (i: number) => ox + (i / (n - 1)) * panelW;

  // Draw backgrounds & dielectric slab overlay
  const drawPanelBg = (py: number, ph: number) => {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(ox, py, panelW, ph);
    if (solver.params.medium === 'dielectric') {
      const slabX = toX(MAXWELL_SLAB_START);
      ctx.fillStyle = 'rgba(30, 64, 175, 0.28)';
      ctx.fillRect(slabX, py, ox + panelW - slabX, ph);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(slabX, py);
      ctx.lineTo(slabX, py + ph);
      ctx.stroke();
    }
    if (solver.params.source === 'dipole') {
      const srcX = toX(MAXWELL_SRC_IDX);
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.6)';
      ctx.beginPath();
      ctx.moveTo(srcX, py);
      ctx.lineTo(srcX, py + ph);
      ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox, py, panelW, ph);
  };

  drawPanelBg(topY, topH);
  drawPanelBg(botY, botH);

  // Zero baselines
  const topMid = topY + topH * 0.5;
  ctx.strokeStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(ox, topMid);
  ctx.lineTo(ox + panelW, topMid);
  ctx.stroke();

  const botBase = botY + botH - 8;
  ctx.beginPath();
  ctx.moveTo(ox, botBase);
  ctx.lineTo(ox + panelW, botBase);
  ctx.stroke();

  const scaleEB = topH * 0.41;

  // 1a. Electric Field Ey(x,t) (cyan)
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const px = toX(i);
    const py = topMid - Math.max(-1.12, Math.min(1.12, solver.ey[i])) * scaleEB;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // 1b. Magnetic Field cBz(x,t) (orange dashed)
  ctx.save();
  ctx.setLineDash([5, 3]);
  ctx.strokeStyle = '#fb923c';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const px = toX(i);
    const py = topMid - Math.max(-1.12, Math.min(1.12, solver.bz[i])) * scaleEB;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();

  // 2. Poynting Flux S_x = E_y * B_z (emerald area + line)
  const scaleS = botH - 18;
  ctx.fillStyle = 'rgba(52, 211, 153, 0.22)';
  ctx.beginPath();
  ctx.moveTo(toX(0), botBase);
  for (let i = 0; i < n; i++) {
    const sVal = Math.max(-0.15, Math.min(1.05, solver.poynting[i]));
    ctx.lineTo(toX(i), botBase - sVal * scaleS);
  }
  ctx.lineTo(toX(n - 1), botBase);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const sVal = Math.max(-0.15, Math.min(1.05, solver.poynting[i]));
    const py = botBase - sVal * scaleS;
    if (i === 0) ctx.moveTo(toX(i), py);
    else ctx.lineTo(toX(i), py);
  }
  ctx.stroke();

  // Labels
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('1. Mặt cắt FDTD: Điện trường E_y (Cyan) & Từ trường c·B_z (Cam nét đứt)', ox, 13);
  ctx.fillText('2. Mật độ Thông lượng Năng lượng Poynting S_x = E_y · B_z (Xanh ngọc)', ox, botY - 6);
}

function drawEntropy2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  solver: EntropySolver | null,
) {
  ctx.fillStyle = '#080c14';
  ctx.fillRect(0, 0, w, h);
  if (!solver) return;

  const ox = 32;
  const panelW = w - 46;
  const topY = 20;
  const topH = Math.floor((h - 56) * 0.48);
  const botY = topY + topH + 26;
  const botH = h - botY - 14;

  const sMax = solver.sMaxOverKb;

  const drawFrame = (py: number, ph: number) => {
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(ox, py, panelW, ph);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox, py, panelW, ph);
  };
  drawFrame(topY, topH);
  drawFrame(botY, botH);

  // 1. Top Panel: Entropy S(t)/k_B over time
  const maxT = Math.max(6.0, solver.time * 1.12);
  const yTopMax = sMax * 1.15;
  const toTopX = (t: number) => ox + (t / maxT) * panelW;
  const toTopY = (s: number) => topY + topH - (s / yTopMax) * (topH - 12) - 4;

  // Equilibrium dashed line S_max
  const eqY = toTopY(sMax);
  ctx.save();
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(ox, eqY);
  ctx.lineTo(ox + panelW, eqY);
  ctx.stroke();
  ctx.restore();

  if (solver.history.length > 0) {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let i = 0; i < solver.history.length; i++) {
      const pt = solver.history[i];
      const px = toTopX(pt.time);
      const py = toTopY(pt.sOverKb);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    const last = solver.history[solver.history.length - 1];
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(toTopX(last.time), toTopY(last.sOverKb), 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Bottom Panel: ln Omega(n_L) mountain curve & live marker
  const toBotX = (nL: number) => ox + (nL / ENTROPY_N) * panelW;
  const toBotY = (lnW: number) => botY + botH - (lnW / yTopMax) * (botH - 14) - 4;

  ctx.fillStyle = 'rgba(234, 88, 12, 0.2)';
  ctx.beginPath();
  ctx.moveTo(toBotX(0), toBotY(0));
  for (let k = 0; k <= ENTROPY_N; k++) {
    ctx.lineTo(toBotX(k), toBotY(computeBoltzmannLnOmega(k, ENTROPY_N)));
  }
  ctx.lineTo(toBotX(ENTROPY_N), toBotY(0));
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#fb923c';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  for (let k = 0; k <= ENTROPY_N; k++) {
    const px = toBotX(k);
    const py = toBotY(computeBoltzmannLnOmega(k, ENTROPY_N));
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Equilibrium vertical line n_L = N/2
  ctx.save();
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.7)';
  ctx.beginPath();
  ctx.moveTo(toBotX(ENTROPY_N * 0.5), botY + 4);
  ctx.lineTo(toBotX(ENTROPY_N * 0.5), botY + botH - 4);
  ctx.stroke();
  ctx.restore();

  const curObs = solver.getObservables();
  const dotX = toBotX(curObs.nL);
  const dotY = toBotY(curObs.sOverKb);
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(dotX, dotY, 4.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('1. Mũi tên Thời gian: Entropy S(t)/k_B tăng tiến đến S_max', ox, 13);
  ctx.fillText('2. Đỉnh núi Thống kê ln Ω(n_L) — Từ n_L=N về cân bằng N/2', ox, botY - 6);
}

function drawRelativity2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: RelativityFrameState,
) {
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, w, h);

  const ox = 26;
  const panelW = w - ox - 14;
  const topY = 22;
  const topH = 104;
  const botY = 152;
  const botH = h - botY - 22;

  ctx.fillStyle = '#0b1220';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.fillRect(ox, topY, panelW, topH);
  ctx.strokeRect(ox, topY, panelW, topH);
  ctx.fillRect(ox, botY, panelW, botH);
  ctx.strokeRect(ox, botY, panelW, botH);

  // 1. Top Panel: Synchronized Rest & Moving Light Clocks + Pythagoras triangle
  const halfL = REL_MIRROR_GAP * 0.5;
  const restBoxW = 74;
  const movX0 = ox + restBoxW + 12;
  const movW = panelW - restBoxW - 22;
  const toRestY = (yLocal: number) =>
    topY + topH * 0.5 - (yLocal / REL_MIRROR_GAP) * (topH - 26);

  // Rest clock sub-box
  const restCx = ox + restBoxW * 0.5;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(restCx - 16, toRestY(halfL));
  ctx.lineTo(restCx + 16, toRestY(halfL));
  ctx.moveTo(restCx - 16, toRestY(-halfL));
  ctx.lineTo(restCx + 16, toRestY(-halfL));
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(restCx, toRestY(-halfL));
  ctx.lineTo(restCx, toRestY(halfL));
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(restCx, toRestY(state.restPhotonY), 4.2, 0, Math.PI * 2);
  ctx.fill();

  // Divider between rest & moving clock
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ox + restBoxW, topY + 6);
  ctx.lineTo(ox + restBoxW, topY + topH - 6);
  ctx.stroke();

  const toMovX = (xWorld: number) =>
    movX0 + 12 + ((xWorld + REL_TRACK_SPAN * 0.5) / REL_TRACK_SPAN) * (movW - 24);

  // Zig-zag photon trail
  if (state.trailX.length >= 2) {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < state.trailX.length; i++) {
      const px = toMovX(state.trailX[i]);
      const py = toRestY(state.trailY[i]);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Current Pythagoras right triangle
  const x0 = toMovX(state.triStartX);
  const y0 = toRestY(state.triStartY);
  const x1 = toMovX(state.triCurX);
  const y1 = toRestY(state.triCurY);
  ctx.fillStyle = 'rgba(249, 115, 22, 0.18)';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y0);
  ctx.lineTo(x1, y1);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y0);
  ctx.stroke();

  ctx.strokeStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(x1, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();

  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();

  // Moving mirrors & photon
  const shipCx = toMovX(state.shipX);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(shipCx - 12, toRestY(halfL));
  ctx.lineTo(shipCx + 12, toRestY(halfL));
  ctx.moveTo(shipCx - 12, toRestY(-halfL));
  ctx.lineTo(shipCx + 12, toRestY(-halfL));
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(shipCx, toRestY(state.shipPhotonY), 4.2, 0, Math.PI * 2);
  ctx.fill();

  // 2. Bottom Panel: E = gamma * m0 * c^2 vs Newtonian 1 + 0.5 * beta^2
  const maxE = 4.6;
  const toBotX = (b: number) => ox + 8 + b * (panelW - 24);
  const toBotY = (eRatio: number) =>
    botY + botH - 8 - ((eRatio - 0.8) / (maxE - 0.8)) * (botH - 18);

  // Speed-of-light vertical barrier at beta = 1
  ctx.save();
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(toBotX(1), botY + 6);
  ctx.lineTo(toBotX(1), botY + botH - 6);
  ctx.stroke();

  // Newtonian Taylor approximation 1 + 0.5*beta^2
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const b = (i / 60) * 0.98;
    const px = toBotX(b);
    const py = toBotY(1 + 0.5 * b * b);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();

  // Relativistic E = gamma * m0 * c^2
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i <= 90; i++) {
    const b = (i / 90) * 0.972;
    const g = 1 / Math.sqrt(1 - b * b);
    const px = toBotX(b);
    const py = toBotY(Math.min(maxE, g));
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Rest mass energy point E0 = mc^2 at beta = 0
  ctx.fillStyle = '#34d399';
  ctx.beginPath();
  ctx.arc(toBotX(0), toBotY(1), 4.0, 0, Math.PI * 2);
  ctx.fill();

  // Current ship energy dot
  const dotX = toBotX(state.beta);
  const dotY = toBotY(Math.min(maxE, state.energyRatio));
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(dotX, dotY, 4.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#34d399';
  ctx.font = '600 9.5px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('E₀ = mc²', toBotX(0) + 6, toBotY(1) + 3);
  ctx.fillStyle = '#fca5a5';
  ctx.textAlign = 'right';
  ctx.fillText('v=c', toBotX(1) - 4, botY + 18);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('1. Đồng hồ Ánh sáng Đứng yên (v=0) vs Chuyển động (Pythagoras)', ox, 14);
  ctx.fillText('2. Đường cong Năng lượng E = γm₀c² (cam) vs Cổ điển (xanh đứt)', ox, botY - 6);
}

function drawShannon2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: ShannonFrameState,
) {
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, w, h);

  const padL = 16;
  const gap = 10;
  const leftW = 204;
  const rightX = padL + leftW + gap;
  const rightW = w - rightX - 12;

  const topY = 20;
  const topH = 148;
  const botY = topY + topH + 22;
  const botH = h - botY - 12;

  // Panel frames
  ctx.fillStyle = '#0b1220';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.fillRect(padL, topY, leftW, topH);
  ctx.strokeRect(padL, topY, leftW, topH);
  ctx.fillRect(padL, botY, leftW, botH);
  ctx.strokeRect(padL, botY, leftW, botH);
  ctx.fillRect(rightX, topY, rightW, h - topY - 12);
  ctx.strokeRect(rightX, topY, rightW, h - topY - 12);

  // 1. Top-Left: Probability bars + dynamic Huffman codes
  const colors = ['#14b8a6', '#38bdf8', '#f59e0b', '#f43f5e'];
  const barSlotW = leftW / 4;
  for (let i = 0; i < 4; i++) {
    const p = state.probs[i];
    const bw = 28;
    const bx = padL + i * barSlotW + (barSlotW - bw) * 0.5;
    const bh = Math.max(4, p * (topH - 36));
    const by = topY + topH - 22 - bh;
    ctx.fillStyle = colors[i];
    ctx.fillRect(bx, by, bw, bh);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 9.5px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(SYMBOLS[i], bx + bw * 0.5, topY + topH - 8);

    ctx.fillStyle = '#fef08a';
    ctx.font = '600 8.5px "IBM Plex Mono", monospace';
    ctx.fillText(state.codes[SYMBOLS[i]], bx + bw * 0.5, Math.max(topY + 12, by - 4));
  }

  // 2. Bottom-Left: Conveyor character & bit streams
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 8.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Ký tự:', padL + 8, botY + 16);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 9.5px "IBM Plex Mono", monospace';
  ctx.fillText(state.sampleChars.slice(0, 17), padL + 42, botY + 16);

  ctx.fillStyle = '#2dd4bf';
  ctx.font = '600 8.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Huffman:', padL + 8, botY + 38);
  ctx.fillStyle = '#fef08a';
  ctx.font = '600 9.5px "IBM Plex Mono", monospace';
  ctx.fillText(state.sampleHuffmanBits.slice(0, 21), padL + 54, botY + 38);

  ctx.fillStyle = '#64748b';
  ctx.font = '500 8.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('2-bit:', padL + 8, botY + 58);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 8.5px "IBM Plex Mono", monospace';
  ctx.fillText(state.sampleFixedBits.slice(0, 22), padL + 42, botY + 58);

  ctx.fillStyle = '#34d399';
  ctx.font = '600 9.5px "IBM Plex Mono", monospace';
  ctx.fillText(`Tiết kiệm: ${state.savingsPct.toFixed(1)}% vs chuẩn 2-bit`, padL + 8, botY + 84);
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText(`C/B = ${state.capacityPerHz.toFixed(2)} b/s/Hz (SNR ${state.snrDb.toFixed(0)} dB)`, padL + 8, botY + 104);

  // 3. Right Panel: H(X) curve + stepped L_avg + impossible zone
  const rY0 = topY;
  const rH = h - topY - 12;
  const toRX = (a: number) => rightX + 10 + a * (rightW - 20);
  const toRY = (bits: number) => rY0 + rH - 12 - ((bits - 0.5) / 1.8) * (rH - 28);

  // Forbidden zone < H(X)
  ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
  ctx.beginPath();
  ctx.moveTo(toRX(0), rY0 + rH - 12);
  for (let i = 0; i < SHANNON_CURVE.length; i++) {
    ctx.lineTo(toRX(SHANNON_CURVE[i].alpha), toRY(SHANNON_CURVE[i].entropy));
  }
  ctx.lineTo(toRX(1), rY0 + rH - 12);
  ctx.closePath();
  ctx.fill();

  // Fixed 2-bit dashed line
  ctx.save();
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
  ctx.beginPath();
  ctx.moveTo(toRX(0), toRY(2.0));
  ctx.lineTo(toRX(1), toRY(2.0));
  ctx.stroke();
  ctx.restore();

  // H(X) curve
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i < SHANNON_CURVE.length; i++) {
    const px = toRX(SHANNON_CURVE[i].alpha);
    const py = toRY(SHANNON_CURVE[i].entropy);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Huffman L_avg curve
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let i = 0; i < SHANNON_CURVE.length; i++) {
    const px = toRX(SHANNON_CURVE[i].alpha);
    const py = toRY(SHANNON_CURVE[i].huffmanAvg);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Current markers
  ctx.fillStyle = '#2dd4bf';
  ctx.beginPath();
  ctx.arc(toRX(state.alpha), toRY(state.entropy), 4.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(toRX(state.alpha), toRY(state.huffmanAvg), 4.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fca5a5';
  ctx.font = '600 8.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VÙNG CẤM (< H)', rightX + rightW * 0.5, rY0 + rH - 26);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('1. Xác suất & Mã Huffman', padL, 13);
  ctx.fillText('2. Luồng Ký tự → Bit nén', padL, botY - 6);
  ctx.fillText('3. H(X) (xanh) ≤ L_avg (vàng)', rightX, 13);
}

function drawChaos2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: ChaosFrameState,
) {
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, w, h);

  const padL = 22;
  const padR = 12;
  const topY = 22;
  const leftW = 164;

  // 1. Top-Left: Cobweb Plot (square aspect)
  const cobSize = 136;
  const cobX0 = padL;
  const cobY0 = topY;
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(cobX0, cobY0, cobSize, cobSize);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.strokeRect(cobX0, cobY0, cobSize, cobSize);

  const toCX = (x: number) => cobX0 + x * cobSize;
  const toCY = (y: number) => cobY0 + cobSize - y * cobSize;

  // Diagonal y = x
  ctx.save();
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = '#64748b';
  ctx.beginPath();
  ctx.moveTo(toCX(0), toCY(0));
  ctx.lineTo(toCX(1), toCY(1));
  ctx.stroke();
  ctx.restore();

  // Parabola y = r*x*(1-x)
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let i = 0; i < CHAOS_PARABOLA_N; i++) {
    const ux = i / (CHAOS_PARABOLA_N - 1);
    const px = toCX(ux);
    const py = toCY(state.parabolaY[i]);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Cobweb path
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.85)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i < state.cobwebFull.length; i++) {
    const pt = state.cobwebFull[i];
    const px = toCX(pt.x);
    const py = toCY(pt.y);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  const lastPt = state.cobwebFull[state.cobwebFull.length - 1];
  if (lastPt) {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(toCX(lastPt.x), toCY(lastPt.y), 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Bottom-Left: Butterfly Effect (n = 0..50)
  const butX0 = padL;
  const butY0 = cobY0 + cobSize + 28;
  const butW = leftW;
  const butH = h - butY0 - 16;
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(butX0, butY0, butW, butH);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.strokeRect(butX0, butY0, butW, butH);

  const toBX = (n: number) => butX0 + (n / CHAOS_BUTTERFLY_N) * butW;
  const toBY = (v: number) => butY0 + butH - 8 - v * (butH - 16);

  // Divergence line
  const divX = toBX(state.butterflyDivGen);
  ctx.save();
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
  ctx.beginPath();
  ctx.moveTo(divX, butY0);
  ctx.lineTo(divX, butY0 + butH);
  ctx.stroke();
  ctx.restore();

  // Trajectory A
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i <= CHAOS_BUTTERFLY_N; i++) {
    const px = toBX(i);
    const py = toBY(state.butterflyX[i]);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Trajectory B (dashed orange)
  ctx.save();
  ctx.setLineDash([3, 2]);
  ctx.strokeStyle = '#fb923c';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (let i = 0; i <= CHAOS_BUTTERFLY_N; i++) {
    const px = toBX(i);
    const py = toBY(state.butterflyXPrime[i]);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();

  // 3. Right: Bifurcation Diagram + live r cursor
  const rightX = cobX0 + leftW + 18;
  const rightW = w - rightX - padR;
  const rightY = topY;
  const rightH = h - rightY - 16;
  ctx.fillStyle = '#090e1a';
  ctx.fillRect(rightX, rightY, rightW, rightH);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.strokeRect(rightX, rightY, rightW, rightH);

  const toRX = (r: number) =>
    rightX + ((r - CHAOS_R_MIN) / (CHAOS_R_MAX - CHAOS_R_MIN)) * rightW;
  const toRY = (x: number) => rightY + rightH - 8 - x * (rightH - 16);

  ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
  for (let i = 0; i < BIFURCATION_POINTS.length; i++) {
    const pt = BIFURCATION_POINTS[i];
    ctx.fillRect(toRX(pt.r), toRY(pt.x), 1.25, 1.25);
  }

  // r = 3.0 & r_inf guides
  ctx.save();
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
  ctx.beginPath();
  ctx.moveTo(toRX(3.0), rightY);
  ctx.lineTo(toRX(3.0), rightY + rightH);
  ctx.moveTo(toRX(3.56995), rightY);
  ctx.lineTo(toRX(3.56995), rightY + rightH);
  ctx.stroke();
  ctx.restore();

  // Active r cursor
  const curRX = toRX(state.r);
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(curRX, rightY);
  ctx.lineTo(curRX, rightY + rightH);
  ctx.stroke();

  // Active attractor dots
  ctx.fillStyle = '#facc15';
  for (let i = 0; i < state.attractorValues.length; i++) {
    ctx.beginPath();
    ctx.arc(curRX, toRY(state.attractorValues[i]), 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Labels
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 9.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('1. Mạng nhện (Cobweb)', cobX0, 14);
  ctx.fillText('2. Cánh bướm (Δx₀=10⁻⁶)', butX0, butY0 - 7);
  ctx.fillText('3. Giản đồ Rẽ nhánh (r ∈ [2.5, 4.0])', rightX, 14);
}

function drawBlackScholes2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: BlackScholesFrameState,
) {
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, w, h);

  const padL = 22;
  const padR = 12;
  const topY = 22;
  const leftW = 192;
  const leftH = h - topY - 16;

  // 1. Left: GBM Paths & Lognormal PDF at T
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(padL, topY, leftW, leftH);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.strokeRect(padL, topY, leftW, leftH);

  const sLow = 45;
  const sHigh = 165;
  const gbmW = leftW * 0.8;
  const toGX = (step: number) => padL + (step / BS_PATH_STEPS) * gbmW;
  const toGY = (s: number) =>
    topY +
    leftH -
    10 -
    Math.max(0, Math.min(1, (s - sLow) / (sHigh - sLow))) * (leftH - 20);

  // Strike K dashed line
  ctx.save();
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.7)';
  ctx.beginPath();
  ctx.moveTo(padL, toGY(state.strike));
  ctx.lineTo(padL + leftW, toGY(state.strike));
  ctx.stroke();
  ctx.restore();

  const activeSteps = Math.max(2, Math.round((state.t / state.T) * BS_PATH_STEPS));
  for (let p = 0; p < state.paths.length; p++) {
    const path = state.paths[p];
    ctx.strokeStyle = path.itm
      ? 'rgba(52, 211, 153, 0.52)'
      : 'rgba(248, 113, 113, 0.28)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    for (let k = 0; k <= activeSteps; k++) {
      const px = toGX(k);
      const py = toGY(path.values[k]);
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Time cursor line
  const curTX = padL + (state.t / state.T) * gbmW;
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(curTX, topY);
  ctx.lineTo(curTX, topY + leftH);
  ctx.stroke();

  // Lognormal PDF curve on right edge
  let maxDens = 1e-6;
  for (let i = 0; i < state.lognormalPdf.length; i++) {
    if (state.lognormalPdf[i].density > maxDens) maxDens = state.lognormalPdf[i].density;
  }
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < state.lognormalPdf.length; i++) {
    const pt = state.lognormalPdf[i];
    const px = padL + gbmW + (pt.density / maxDens) * (leftW - gbmW - 6);
    const py = toGY(pt.s);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // 2. Top-Right: Black-Scholes C(S,t) & Backward FD
  const rightX = padL + leftW + 16;
  const rightW = w - rightX - padR;
  const topH = 142;
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(rightX, topY, rightW, topH);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.strokeRect(rightX, topY, rightW, topH);

  const toRX = (s: number) =>
    rightX + ((s - BS_S_MIN) / (BS_S_MAX - BS_S_MIN)) * rightW;
  const toCY = (c: number) =>
    topY + topH - 10 - Math.min(1, c / 60) * (topH - 20);

  ctx.save();
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.beginPath();
  for (let i = 0; i < state.curve.length; i++) {
    const pt = state.curve[i];
    if (i === 0) ctx.moveTo(toRX(pt.s), toCY(pt.payoff));
    else ctx.lineTo(toRX(pt.s), toCY(pt.payoff));
  }
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  for (let i = 0; i < state.curve.length; i++) {
    const pt = state.curve[i];
    if (i === 0) ctx.moveTo(toRX(pt.s), toCY(pt.callPrice));
    else ctx.lineTo(toRX(pt.s), toCY(pt.callPrice));
  }
  ctx.stroke();

  ctx.fillStyle = '#2dd4bf';
  for (let i = 2; i < state.curve.length - 1; i += 4) {
    const pt = state.curve[i];
    ctx.beginPath();
    ctx.arc(toRX(pt.s), toCY(pt.fdPrice), 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#fb923c';
  ctx.beginPath();
  ctx.arc(toRX(state.spot), toCY(state.bsPrice), 4.0, 0, Math.PI * 2);
  ctx.fill();

  // 3. Bottom-Right: Delta Curve N(d1)
  const botY = topY + topH + 26;
  const botH = h - botY - 16;
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(rightX, botY, rightW, botH);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.strokeRect(rightX, botY, rightW, botH);

  const toDY = (d: number) => botY + botH - 10 - d * (botH - 20);

  ctx.save();
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.beginPath();
  ctx.moveTo(toRX(state.strike), botY);
  ctx.lineTo(toRX(state.strike), botY + botH);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  for (let i = 0; i < state.curve.length; i++) {
    const pt = state.curve[i];
    if (i === 0) ctx.moveTo(toRX(pt.s), toDY(pt.delta));
    else ctx.lineTo(toRX(pt.s), toDY(pt.delta));
  }
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(toRX(state.spot), toDY(state.delta), 3.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 9.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('1. Quỹ đạo GBM & Lognormal', padL, 14);
  ctx.fillText('2. Giá Quyền chọn C(S,t) & FD', rightX, 14);
  ctx.fillText('3. Delta Hedging Δ = ∂V/∂S', rightX, botY - 6);
}



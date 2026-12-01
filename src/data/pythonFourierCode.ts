export const PYTHON_FOURIER_CODE = String.raw`"""
Chứng minh trực quan Biến đổi Fourier & Chuỗi Fourier (Joseph Fourier, 1822):
  f̂(ξ) = ∫_{-∞}^{∞} f(t) · e^{-2πiξt} dt
  f(t) = (4/π) Σ_{k=1,3,5,...}^{N} (1/k) · sin(kω₀t)

Kết hợp song song:
  1. Chiều Tổng hợp (Synthesis): Hệ thống vòng tròn Epicycles quay nối đuôi nhau
     tăng dần bậc họa âm N = 1 -> 3 -> 5 -> 11 -> 25 dệt nên Sóng vuông sắc cạnh
     (quan sát rõ hiện tượng Gibbs ở cạnh đứng).
  2. Chiều Phân tích (Analysis - numpy.fft): Kiểm chứng phổ FFT trên cả sóng vuông
     tổng hợp và tín hiệu nhiễu hỗn hợp f1 = 2 Hz, f2 = 5 Hz, f3 = 9 Hz.

Thư viện: Chỉ sử dụng numpy (gồm numpy.fft) và matplotlib.
"""

import numpy as np
import matplotlib.pyplot as plt
from matplotlib.animation import FuncAnimation, PillowWriter

# ==========================================
# 1. KIỂM CHỨNG CHIỀU PHÂN TÍCH (NUMPY.FFT)
# ==========================================
rng = np.random.default_rng(1822)
fs = 256.0
t_fft = np.arange(0.0, 1.0, 1.0 / fs)
noisy_sig = (
    1.00 * np.sin(2 * np.pi * 2.0 * t_fft)
    + 0.65 * np.sin(2 * np.pi * 5.0 * t_fft)
    + 0.45 * np.sin(2 * np.pi * 9.0 * t_fft)
    + 0.35 * rng.standard_normal(t_fft.size)
)
freqs_fft = np.fft.rfftfreq(t_fft.size, d=1.0 / fs)
amps_fft = (2.0 / t_fft.size) * np.abs(np.fft.rfft(noisy_sig))
top_idx = np.argsort(amps_fft)[-3:][::-1]
print("FFT tách thành công 3 tần số từ tín hiệu nhiễu:", [f"{freqs_fft[i]:.0f} Hz (A={amps_fft[i]:.2f})" for i in top_idx])

# ==========================================
# 2. THIẾT LẬP SÓNG VUÔNG & VÒNG TRÒN EPICYCLES
# ==========================================
MAX_K = 25
ODD_ORDERS = np.arange(1, MAX_K + 1, 2)  # 1, 3, 5, ..., 25 (13 họa âm lẻ)
RADII = 4.0 / (ODD_ORDERS * np.pi)

# Lưới thời gian để vẽ sóng vuông tổng hợp & đường chuẩn lý tưởng
N_WAVE = 260
phase_axis = np.linspace(0.0, 2.0 * np.pi, N_WAVE)
ideal_square = np.where(np.sin(phase_axis) >= 0.0, 1.0, -1.0)

# Góc tròn chuẩn để vẽ vòng tròn nhanh bằng set_data
circle_phi = np.linspace(0.0, 2.0 * np.pi, 72)
cos_phi, sin_phi = np.cos(circle_phi), np.sin(circle_phi)

# ==========================================
# 3. THIẾT LẬP ĐỒ HỌA 3 KHUNG LIÊN KẾT
# ==========================================
plt.style.use("dark_background")
fig, (ax_epi, ax_time, ax_spec) = plt.subplots(
    1, 3, figsize=(15.4, 5.6), dpi=125, gridspec_kw={"width_ratios": [1.05, 1.35, 1.05]}
)
fig.patch.set_facecolor("#070b14")
plt.subplots_adjust(wspace=0.26, top=0.80, bottom=0.14, left=0.04, right=0.97)

fig.suptitle(
    r"Biến đổi Fourier (1822): $\hat{f}(\xi) = \int_{-\infty}^{\infty} f(t)\,e^{-2\pi i \xi t}\,dt$   |   Tổng hợp Sóng vuông bằng Epicycles",
    fontsize=13.5, fontweight="bold", color="#f8fafc", y=0.95
)

# --- KHUNG TRÁI: VÒNG TRÒN EPICYCLES (TỶ LỆ VUÔNG 1:1) ---
ax_epi.set_facecolor("#0b1120")
ax_epi.set_aspect("equal")  # Bắt buộc để vòng tròn không bị méo thành elip
ax_epi.set_xlim(-1.75, 1.75)
ax_epi.set_ylim(-1.55, 1.55)
ax_epi.grid(True, color="#1e293b", lw=0.6)
ax_epi.axhline(0, color="#334155", lw=0.9)
ax_epi.axvline(0, color="#334155", lw=0.9)
ax_epi.set_xlabel("Phần thực Re(z)", fontsize=9.5, color="#cbd5e1")
ax_epi.set_ylabel("Phần ảo Im(z)", fontsize=9.5, color="#cbd5e1")
ax_epi.set_title("Hệ thống Vòng tròn Epicycles", fontsize=11, color="#e2e8f0", pad=8)

circle_lines = [ax_epi.plot([], [], color="#38bdf8", lw=1.0, alpha=0.55, zorder=3)[0] for _ in ODD_ORDERS]
(arm_line,) = ax_epi.plot([], [], color="#fde047", lw=1.7, alpha=0.95, zorder=5)
(tip_dot_epi,) = ax_epi.plot([], [], "o", color="#fef08a", markersize=6.5, zorder=7)
(connector_epi,) = ax_epi.plot([], [], "--", color="#facc15", lw=1.6, alpha=0.9, zorder=6)

# --- KHUNG GIỮA: MIỀN THỜI GIAN ---
ax_time.set_facecolor("#0b1120")
ax_time.set_xlim(0.0, 2.0 * np.pi)
ax_time.set_ylim(-1.55, 1.55)
ax_time.grid(True, color="#1e293b", lw=0.6)
ax_time.axhline(0, color="#334155", lw=0.9)
ax_time.set_xticks([0, np.pi * 0.5, np.pi, np.pi * 1.5, 2 * np.pi])
ax_time.set_xticklabels(["0", "T/4", "T/2", "3T/4", "T"], color="#cbd5e1")
ax_time.set_xlabel("Thời gian t (chu kỳ T)", fontsize=9.5, color="#cbd5e1")
ax_time.set_ylabel("Biên độ f(t)", fontsize=9.5, color="#cbd5e1")
ax_time.set_title("Miền Thời gian (Sóng vuông & Hiệu ứng Gibbs)", fontsize=11, color="#e2e8f0", pad=8)

(ideal_line,) = ax_time.plot(phase_axis, ideal_square, "--", color="#f8fafc", lw=1.2, alpha=0.38, label="Sóng vuông lý tưởng", zorder=2)
(wave_line,) = ax_time.plot([], [], "-", color="#22d3ee", lw=2.5, label="Tổng hợp Fourier", zorder=5)
(tip_dot_time,) = ax_time.plot([], [], "o", color="#fef08a", markersize=6.5, zorder=7)
(connector_time,) = ax_time.plot([], [], "--", color="#facc15", lw=1.6, alpha=0.9, zorder=6)
ax_time.legend(loc="upper right", facecolor="#0f172a", edgecolor="#334155", fontsize=8.5)

# --- KHUNG PHẢI: PHỔ TẦN SỐ |f̂(ξ)| ---
ax_spec.set_facecolor("#0b1120")
ax_spec.set_xlim(0, MAX_K + 2)
ax_spec.set_ylim(0, 1.48)
ax_spec.grid(True, axis="y", color="#1e293b", lw=0.6)
ax_spec.set_xticks(ODD_ORDERS)
ax_spec.set_xticklabels([f"{k}f₀" if k <= 11 or k in (15, 19, 25) else "" for k in ODD_ORDERS], color="#cbd5e1", fontsize=8)
ax_spec.set_xlabel("Tần số họa âm lẻ ξ = k·f₀", fontsize=9.5, color="#cbd5e1")
ax_spec.set_ylabel(r"Biên độ phổ $|\hat{f}(\xi)| = 4/(k\pi)$", fontsize=9.5, color="#cbd5e1")
ax_spec.set_title(r"Miền Tần số: Phổ biên độ $|\hat{f}(\xi)|$", fontsize=11, color="#e2e8f0", pad=8)

spec_bars = ax_spec.bar(ODD_ORDERS, RADII, width=1.15, color="#1e293b", edgecolor="#475569", lw=0.8, zorder=4)

# Bộ đếm động số lượng họa âm & phương trình đặt phía trên, không che vòng tròn
counter_badge = fig.text(
    0.50, 0.875, "", ha="center", va="center",
    fontsize=10.5, fontweight="bold", fontfamily="monospace", color="#fde68a",
    bbox=dict(boxstyle="round,pad=0.35", facecolor="#0f172a", edgecolor="#38bdf8", alpha=0.95)
)

# ==========================================
# 4. CẬP NHẬT HOẠT ẢNH
# ==========================================
N_MAIN = 250
N_HOLD = 45
TOTAL_FRAMES = N_MAIN + N_HOLD
FPS = 28

def update(frame):
    p = min(1.0, frame / max(1, N_MAIN - 1))

    # Tăng dần bậc họa âm theo giai đoạn: 1 -> 3 -> 5 -> 11 -> 25
    if p < 0.16:
        k_max = 1
    elif p < 0.34:
        k_max = 3
    elif p < 0.54:
        k_max = 5
    elif p < 0.76:
        k_max = 11
    else:
        k_max = 25

    n_terms = (k_max + 1) // 2
    theta = p * 5.0 * 2.0 * np.pi

    # 1. Tính chuỗi vòng tròn Epicycles nối đuôi nhau
    xs_arm = [0.0]
    ys_arm = [0.0]
    cx, cy = 0.0, 0.0

    for idx, k in enumerate(ODD_ORDERS):
        if k <= k_max:
            r = RADII[idx]
            circle_lines[idx].set_data(cx + r * cos_phi, cy + r * sin_phi)
            circle_lines[idx].set_visible(True)
            ang = k * theta
            cx += r * np.cos(ang)
            cy += r * np.sin(ang)
            xs_arm.append(cx)
            ys_arm.append(cy)
        else:
            circle_lines[idx].set_visible(False)

    arm_line.set_data(xs_arm, ys_arm)
    tip_dot_epi.set_data([cx], [cy])
    connector_epi.set_data([cx, 1.75], [cy, cy])

    # 2. Vẽ sóng tổng hợp ở Miền Thời gian (khớp trực tiếp tung độ cy tại t = 0)
    phases = theta - phase_axis
    k_active = ODD_ORDERS[:n_terms, None]
    r_active = RADII[:n_terms, None]
    y_wave = np.sum(r_active * np.sin(k_active * phases[None, :]), axis=0)
    ideal_shifted = np.where(np.sin(phases) >= 0.0, 1.0, -1.0)

    wave_line.set_data(phase_axis, y_wave)
    ideal_line.set_data(phase_axis, ideal_shifted)
    tip_dot_time.set_data([0.0], [cy])
    connector_time.set_data([0.0, 0.0], [cy, cy])

    # 3. Highlight các vạch tần số đang hoạt động trên Miền Tần số
    for idx, rect in enumerate(spec_bars):
        if ODD_ORDERS[idx] <= k_max:
            rect.set_facecolor("#fb923c" if idx > 0 else "#22d3ee")
            rect.set_edgecolor("#fde68a")
        else:
            rect.set_facecolor("#1e293b")
            rect.set_edgecolor("#334155")

    counter_badge.set_text(
        f"Số họa âm: N = {n_terms:2d} (Bậc cao nhất K = {k_max:2d})   |   "
        f"f(t) = (4/π) Σ (1/k)sin(kωt)"
    )

    return (*circle_lines, arm_line, tip_dot_epi, connector_epi, wave_line, ideal_line, tip_dot_time, counter_badge, *spec_bars)

anim = FuncAnimation(fig, update, frames=TOTAL_FRAMES, interval=1000 / FPS, blit=False)
output_gif = "fourier_epicycles_fft.gif"
anim.save(output_gif, writer=PillowWriter(fps=FPS))
print(f"Đã xuất hoạt ảnh Biến đổi Fourier thành công: {output_gif}")
plt.show()
`;

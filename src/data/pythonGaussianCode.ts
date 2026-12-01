export const PYTHON_GAUSSIAN_CODE = String.raw`"""
Chứng minh trực quan Phân phối Chuẩn Gauss (Carl Friedrich Gauss, 1810):
  f(x) = (1 / (σ√(2π))) * exp(-0.5 * ((x - μ) / σ)^2)
Kết hợp:
  1. Thí nghiệm Bảng Galton (Galton Board, N = 12 tầng, M = 1200 viên bi):
     Xấp xỉ De Moivre - Laplace từ Phân phối Nhị thức B(N, 0.5) sang Chuẩn N(N/2, N/4).
  2. Định lý Giới hạn Trung tâm (CLT): Trung bình mẫu từ phân phối Đều/Mũ (n = 1 -> 2 -> 5 -> 30)
     luôn hội tụ về hình chuông Gauss, kèm Quy tắc 68 - 95 - 99.7% (±1σ, ±2σ, ±3σ).

Thư viện: Chỉ sử dụng numpy và matplotlib.
"""

import numpy as np
import matplotlib.pyplot as plt
from matplotlib.animation import FuncAnimation, PillowWriter

# ==========================================
# 1. THAM SỐ BẢNG GALTON & MÔ PHỎNG VECTOR HÓA
# ==========================================
rng = np.random.default_rng(2026)
N_ROWS = 12         # Số tầng chốt (số ngăn chứa = N_ROWS + 1 = 13)
M_BALLS = 1200      # Tổng số viên bi
COLS_PER_BIN = 5    # Số cột bi nhỏ xếp cạnh nhau trong mỗi ngăn chứa
BALL_DY = 0.24      # Độ cao mỗi tầng bi xếp chồng

# Sinh ngẫu nhiên M x N bước Bernoulli (p = 0.5: trái = -0.5, phải = +0.5)
steps = rng.choice([-0.5, 0.5], size=(M_BALLS, N_ROWS))
paths_x = np.hstack([np.zeros((M_BALLS, 1)), np.cumsum(steps, axis=1)])  # (M, N+1)
final_bins = np.sum(steps > 0, axis=1)                                  # Giá trị 0..N_ROWS

# Tính vị trí (x, y) xếp chồng cố định trong ngăn chứa cho từng viên bi
bin_counters = np.zeros(N_ROWS + 1, dtype=int)
stack_x = np.zeros(M_BALLS)
stack_y = np.zeros(M_BALLS)

Y_BOTTOM = 0.35
Y_BIN_TOP = 8.2     # Đỉnh vách ngăn chứa
Y_PEGS_TOP = 14.4   # Đỉnh phễu thả bi
Y_PEGS_BOT = 8.9    # Hàng chốt cuối cùng
row_ys = np.linspace(Y_PEGS_TOP, Y_PEGS_BOT, N_ROWS)

for b in range(M_BALLS):
    k = final_bins[b]
    slot = bin_counters[k]
    bin_counters[k] += 1
    sub_col = slot % COLS_PER_BIN
    sub_row = slot // COLS_PER_BIN
    bin_center = k - N_ROWS / 2.0
    stack_x[b] = bin_center + (sub_col - (COLS_PER_BIN - 1) / 2.0) * 0.16
    stack_y[b] = Y_BOTTOM + sub_row * BALL_DY

# Thời điểm thả & hạ cánh của từng viên bi (chuẩn hóa theo tiến trình [0, 1])
release_t = np.linspace(0.0, 0.78, M_BALLS)
fall_dur = 0.085
land_t = np.minimum(0.87, release_t + fall_dur)

# ==========================================
# 2. DỮ LIỆU ĐỊNH LÝ GIỚI HẠN TRUNG TÂM (CLT)
# ==========================================
Z_MIN, Z_MAX, N_CLT_BINS = -3.6, 3.6, 36
z_edges = np.linspace(Z_MIN, Z_MAX, N_CLT_BINS + 1)
z_centers = 0.5 * (z_edges[:-1] + z_edges[1:])
bin_w = z_edges[1] - z_edges[0]

def clt_histogram_from_exponential(n, draws=8000):
    # Phân phối gốc: Phân phối Mũ Exp(1) lệch phải rất mạnh (không hề có dạng chuông!)
    samples = rng.exponential(scale=1.0, size=(draws, n))
    means = samples.mean(axis=1)
    z = (means - 1.0) / (1.0 / np.sqrt(n))
    hist, _ = np.histogram(z, bins=z_edges, density=True)
    return hist

hist_n1 = clt_histogram_from_exponential(1)
hist_n2 = clt_histogram_from_exponential(2)
hist_n5 = clt_histogram_from_exponential(5)
hist_n30 = clt_histogram_from_exponential(30)

# ==========================================
# 3. THIẾT LẬP ĐỒ HỌA 2 KHUNG ĐỒNG BỘ
# ==========================================
plt.style.use("dark_background")
fig, (ax_galton, ax_clt) = plt.subplots(
    1, 2, figsize=(13.8, 6.6), dpi=125, gridspec_kw={"width_ratios": [1.05, 1.15]}
)
fig.patch.set_facecolor("#070b14")
plt.subplots_adjust(wspace=0.22, top=0.84, bottom=0.12, left=0.05, right=0.97)

fig.suptitle(
    r"Chứng minh Phân phối Chuẩn Gauss: $f(x) = \frac{1}{\sigma\sqrt{2\pi}}\,e^{-\frac{1}{2}\left(\frac{x-\mu}{\sigma}\right)^2}$",
    fontsize=14, fontweight="bold", color="#f8fafc", y=0.95
)

# --- KHUNG TRÁI: BẢNG GALTON ---
ax_galton.set_facecolor("#0b1120")
ax_galton.set_xlim(-N_ROWS / 2.0 - 1.1, N_ROWS / 2.0 + 1.1)
ax_galton.set_ylim(0, Y_PEGS_TOP + 1.1)

# Vẽ lưới chốt tam giác ở nửa trên
peg_xs, peg_ys = [], []
for r in range(N_ROWS):
    for j in range(r + 1):
        peg_xs.append(j - r * 0.5)
        peg_ys.append(row_ys[r])
ax_galton.scatter(peg_xs, peg_ys, marker="^", s=34, color="#64748b", edgecolors="#cbd5e1", linewidths=0.5, zorder=3)

# Vẽ vách ngăn thẳng đứng ở nửa dưới
for k in range(N_ROWS + 2):
    vx = k - N_ROWS / 2.0 - 0.5
    ax_galton.plot([vx, vx], [Y_BOTTOM - 0.2, Y_BIN_TOP], color="#334155", lw=1.2, zorder=2)

# Scatter bi & đường cong Gauss lý thuyết chồng lên đỉnh các cột bi
ball_scatter = ax_galton.scatter([], [], s=16, color="#fbbf24", edgecolors="#f97316", linewidths=0.35, alpha=0.92, zorder=5)
x_smooth = np.linspace(-N_ROWS / 2.0 - 0.5, N_ROWS / 2.0 + 0.5, 240)
(gauss_fit_line,) = ax_galton.plot([], [], color="#22d3ee", lw=2.6, label="Đường cong Gauss lý thuyết", zorder=6)

ax_galton.set_xticks(np.arange(-N_ROWS // 2, N_ROWS // 2 + 1, 2))
ax_galton.set_xticklabels([str(k + N_ROWS // 2) for k in range(-N_ROWS // 2, N_ROWS // 2 + 1, 2)], color="#cbd5e1")
ax_galton.set_xlabel(r"Ngăn chứa $k \in [0, 12]$ ($\mu = 6.0, \sigma = \sqrt{3} \approx 1.73$)", fontsize=10, color="#cbd5e1")
ax_galton.set_ylabel("Chiều cao tích tụ", fontsize=10, color="#cbd5e1")
ax_galton.set_title("Bảng Galton: Phân phối Nhị thức → Hình chuông Gauss", fontsize=11, color="#e2e8f0", pad=8)
ax_galton.legend(loc="upper left", facecolor="#0f172a", edgecolor="#334155", fontsize=8.8)

stats_box = ax_galton.text(
    0.97, 0.96, "", transform=ax_galton.transAxes, ha="right", va="top",
    fontsize=9.5, fontfamily="monospace", color="#fde68a",
    bbox=dict(boxstyle="round,pad=0.35", facecolor="#0f172a", edgecolor="#f59e0b", alpha=0.92), zorder=8
)

# --- KHUNG PHẢI: ĐỊNH LÝ GIỚI HẠN TRUNG TÂM & QUY TẮC 1σ - 2σ - 3σ ---
ax_clt.set_facecolor("#0b1120")
ax_clt.set_xlim(Z_MIN, Z_MAX)
ax_clt.set_ylim(0, 0.56)
ax_clt.grid(True, color="#1e293b", lw=0.6)

z_curve = np.linspace(Z_MIN, Z_MAX, 300)
phi_curve = np.exp(-0.5 * z_curve**2) / np.sqrt(2 * np.pi)

# Tô màu 3 vùng xác suất ±3σ (99.73%), ±2σ (95.45%), ±1σ (68.27%)
ax_clt.fill_between(z_curve, 0, phi_curve, where=(np.abs(z_curve) <= 3.0), color="#6366f1", alpha=0.16, label=r"$\pm 3\sigma$: $99.73\%$ (Six Sigma)")
ax_clt.fill_between(z_curve, 0, phi_curve, where=(np.abs(z_curve) <= 2.0), color="#38bdf8", alpha=0.22, label=r"$\pm 2\sigma$: $95.45\%$ (Tin cậy 95%)")
ax_clt.fill_between(z_curve, 0, phi_curve, where=(np.abs(z_curve) <= 1.0), color="#10b981", alpha=0.28, label=r"$\pm 1\sigma$: $68.27\%$")

clt_bars = ax_clt.bar(z_centers, hist_n1, width=bin_w * 0.88, color="#fb923c", alpha=0.72, edgecolor="#fdba74", lw=0.5, zorder=4)
ax_clt.plot(z_curve, phi_curve, color="#ef4444", lw=2.5, label=r"Chuẩn tắc $\mathcal{N}(0, 1)$", zorder=6)

# Đường gióng ±1σ, ±2σ, ±3σ & chú thích rõ ràng phía trên đường cong
for s_val, pct in [(1, "68.27%"), (2, "95.45%"), (3, "99.73%")]:
    ax_clt.axvline(-s_val, color="#94a3b8", lw=0.9, ls=":", alpha=0.65)
    ax_clt.axvline(s_val, color="#94a3b8", lw=0.9, ls=":", alpha=0.65)
ax_clt.text(0.0, 0.14, r"$\pm 1\sigma$: $68.27\%$", ha="center", color="#a7f3d0", fontsize=9.5, fontweight="bold")
ax_clt.text(0.0, 0.04, r"$\pm 2\sigma$: $95.45\%$", ha="center", color="#bae6fd", fontsize=9, fontweight="bold")
ax_clt.text(-2.75, 0.09, r"$-3\sigma$" + "\n(99.73%)", ha="center", color="#c7d2fe", fontsize=8)
ax_clt.text(2.75, 0.09, r"$+3\sigma$" + "\n(Six Sigma)", ha="center", color="#c7d2fe", fontsize=8)

ax_clt.set_xticks([-3, -2, -1, 0, 1, 2, 3])
ax_clt.set_xticklabels([r"$-3\sigma$", r"$-2\sigma$", r"$-1\sigma$", r"$\mu$", r"$+1\sigma$", r"$+2\sigma$", r"$+3\sigma$"], color="#cbd5e1")
ax_clt.set_xlabel("Giá trị chuẩn hóa Z = (x̄ − μ) / (σ/√n)", fontsize=10, color="#cbd5e1")
ax_clt.set_ylabel("Mật độ xác suất f(z)", fontsize=10, color="#cbd5e1")
ax_clt.set_title("Định lý Giới hạn Trung tâm (CLT từ Phân phối Mũ lệch phải)", fontsize=11, color="#e2e8f0", pad=8)
ax_clt.legend(loc="upper right", facecolor="#0f172a", edgecolor="#334155", fontsize=8.5)

clt_badge = ax_clt.text(
    0.03, 0.96, "", transform=ax_clt.transAxes, ha="left", va="top",
    fontsize=10, fontweight="bold", color="#fde68a",
    bbox=dict(boxstyle="round,pad=0.35", facecolor="#0f172a", edgecolor="#38bdf8", alpha=0.92), zorder=8
)

# ==========================================
# 4. HÀM CẬP NHẬT HOẠT ẢNH VECTOR HÓA
# ==========================================
FPS = 30
N_MAIN = 270
N_HOLD = 90
TOTAL_FRAMES = N_MAIN + N_HOLD

def update(frame):
    p = min(1.0, frame / max(1, N_MAIN - 1)) * 0.89 if frame < N_MAIN else 1.0

    # 1. Tính tọa độ hiện tại của tất cả bi đã thả (vector hóa NumPy)
    released = p >= release_t
    landed = p >= land_t
    falling = released & (~landed)

    bx = np.empty(M_BALLS)
    by = np.empty(M_BALLS)

    # Bi đã yên vị trong ngăn chứa
    bx[landed] = stack_x[landed]
    by[landed] = stack_y[landed]

    # Bi đang nảy qua các hàng chốt
    if np.any(falling):
        u_fall = (p - release_t[falling]) / fall_dur  # 0..1
        peg_phase = np.minimum(1.0, u_fall / 0.72)    # 72% thời gian đi qua N tầng chốt
        row_float = peg_phase * N_ROWS
        r_idx = np.minimum(N_ROWS - 1, row_float.astype(int))
        r_frac = row_float - r_idx

        idx_f = np.where(falling)[0]
        x0 = paths_x[idx_f, r_idx]
        x1 = paths_x[idx_f, r_idx + 1]
        fx = x0 + (x1 - x0) * r_frac

        in_bins = u_fall > 0.72
        bin_frac = np.clip((u_fall - 0.72) / 0.28, 0.0, 1.0)

        y_peg = Y_PEGS_TOP - peg_phase * (Y_PEGS_TOP - Y_PEGS_BOT) + 0.16 * np.sin(r_frac * np.pi)
        y_drop = Y_PEGS_BOT + (stack_y[falling] - Y_PEGS_BOT) * (bin_frac ** 2)
        x_drop = paths_x[idx_f, N_ROWS] + (stack_x[falling] - paths_x[idx_f, N_ROWS]) * bin_frac

        bx[falling] = np.where(in_bins, x_drop, fx)
        by[falling] = np.where(in_bins, y_drop, y_peg)

    active_mask = released
    if np.any(active_mask):
        ball_scatter.set_offsets(np.column_stack([bx[active_mask], by[active_mask]]))
    else:
        ball_scatter.set_offsets(np.empty((0, 2)))

    # 2. Cập nhật đường cong lý thuyết Gauss khớp chiều cao cột bi & số liệu thực nghiệm
    n_landed = int(np.sum(landed))
    if n_landed > 1:
        vals = final_bins[landed].astype(float)
        x_bar = float(np.mean(vals))
        s_std = float(np.std(vals, ddof=1))
    else:
        x_bar, s_std = N_ROWS / 2.0, np.sqrt(N_ROWS / 4.0)

    mu_centered = 0.0
    sig_theory = np.sqrt(N_ROWS / 4.0)
    pdf_x = np.exp(-0.5 * ((x_smooth - mu_centered) / sig_theory) ** 2) / (sig_theory * np.sqrt(2 * np.pi))
    y_gauss = Y_BOTTOM + max(n_landed, 10) * pdf_x * (BALL_DY / COLS_PER_BIN)
    gauss_fit_line.set_data(x_smooth, y_gauss)

    stats_box.set_text(
        f"n_balls = {n_landed:4d} / {M_BALLS}\n"
        f"x̄ (TT)  = {x_bar:5.2f} (μ = {N_ROWS/2:.1f})\n"
        f"s (TT)  = {s_std:5.2f} (σ = {sig_theory:.2f})"
    )

    # 3. Nội suy Histogram Định lý Giới hạn Trung tâm: n = 1 -> 2 -> 5 -> 30
    if p < 0.24:
        t = np.clip((p - 0.14) / 0.10, 0.0, 1.0)
        h_cur = (1 - t) * hist_n1 + t * hist_n2
        clt_badge.set_text("Mẫu gốc Exp(1): n = 1" if t < 0.4 else "Cỡ mẫu: n = 1 → 2")
    elif p < 0.50:
        t = np.clip((p - 0.35) / 0.15, 0.0, 1.0)
        h_cur = (1 - t) * hist_n2 + t * hist_n5
        clt_badge.set_text("Cỡ mẫu: n = 2 → 5")
    elif p < 0.87:
        t = np.clip((p - 0.54) / 0.24, 0.0, 1.0)
        h_cur = (1 - t) * hist_n5 + t * hist_n30
        clt_badge.set_text("Cỡ mẫu: n = 5 → 30\n(Hội tụ hình chuông!)")
    else:
        h_cur = hist_n30
        clt_badge.set_text("CLT hoàn tất: n = 30\nKhớp chuẩn tắc N(0, 1)")

    for rect, h in zip(clt_bars, h_cur):
        rect.set_height(h)

    return ball_scatter, gauss_fit_line, stats_box, clt_badge, *clt_bars

anim = FuncAnimation(fig, update, frames=TOTAL_FRAMES, interval=1000 / FPS, blit=False)
output_gif = "galton_gaussian_clt.gif"
anim.save(output_gif, writer=PillowWriter(fps=FPS))
print(f"Đã xuất hoạt ảnh Bảng Galton & Phân phối Chuẩn thành công: {output_gif}")
plt.show()
`;

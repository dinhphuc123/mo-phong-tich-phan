export const PYTHON_CHAOS_CODE = String.raw`"""
Chứng minh trực quan Lý thuyết Hỗn loạn thông qua Ánh xạ Logistic (Robert May, 1975–1976):
    x_{n+1} = r * x_n * (1 - x_n),   x_n ∈ [0, 1]

Ba hiện tượng cốt lõi được minh họa đồng bộ:
  1. Giản đồ Mạng nhện (Cobweb Plot): từ hội tụ 1 điểm -> chu kỳ 2 -> chu kỳ 4 -> hỗn loạn.
  2. Giản đồ Rẽ nhánh (Bifurcation Diagram) & Hằng số Feigenbaum δ ≈ 4.6692 + cửa sổ chu kỳ 3.
  3. Hiệu ứng Cánh bướm tại r = 3.95: sai khác Δx₀ = 10⁻⁶ bùng nổ sau ~20 thế hệ (λ > 0).

Thư viện: Chỉ sử dụng numpy và matplotlib.
"""

import numpy as np
import matplotlib.pyplot as plt
from matplotlib.animation import FuncAnimation, PillowWriter

# ==========================================
# 1. TÍNH TOÁN VECTOR HÓA GIẢN ĐỒ RẼ NHÁNH (BIFURCATION)
# ==========================================
R_MIN, R_MAX = 2.50, 4.00
N_R = 1400
BURN_IN = 450
KEEP_LAST = 120

r_grid = np.linspace(R_MIN, R_MAX, N_R)
x_vec = np.full(N_R, 0.5, dtype=float)

# Chạy bỏ qua giai đoạn quá độ
for _ in range(BURN_IN):
    x_vec = r_grid * x_vec * (1.0 - x_vec)

# Lưu lại KEEP_LAST giá trị để lộ rõ cấu trúc tự đồng dạng Fractal
bif_r = np.repeat(r_grid, KEEP_LAST)
bif_x = np.empty((N_R, KEEP_LAST), dtype=float)
for k in range(KEEP_LAST):
    x_vec = r_grid * x_vec * (1.0 - x_vec)
    bif_x[:, k] = x_vec
bif_x = bif_x.ravel()

# ==========================================
# 2. THÍ NGHIỆM HIỆU ỨNG CÁNH BƯỚM (r = 3.95, Δx₀ = 10⁻⁶)
# ==========================================
R_CHAOS = 3.95
N_GEN = 50
gens = np.arange(N_GEN + 1)
traj_a = np.empty(N_GEN + 1, dtype=float)
traj_b = np.empty(N_GEN + 1, dtype=float)
traj_a[0] = 0.500000
traj_b[0] = 0.500001  # Sai lệch ban đầu siêu nhỏ Δx₀ = 10⁻⁶

for n in range(N_GEN):
    traj_a[n + 1] = R_CHAOS * traj_a[n] * (1.0 - traj_a[n])
    traj_b[n + 1] = R_CHAOS * traj_b[n] * (1.0 - traj_b[n])

# ==========================================
# 3. HÀM PHỤ TRỢ ĐỘNG LỰC HỌC & LYAPUNOV
# ==========================================
def compute_cobweb_and_lyapunov(r_val, x0=0.28, n_steps=55):
    xs = [x0, x0]
    ys = [0.0, r_val * x0 * (1.0 - x0)]
    x = ys[-1]
    for _ in range(n_steps):
        xs.extend([x, x])
        x_next = r_val * x * (1.0 - x)
        ys.extend([x, x_next])
        x = x_next

    # Tính số mũ Lyapunov λ và các điểm tụ sau khi ổn định
    xl = 0.5
    for _ in range(300):
        xl = r_val * xl * (1.0 - xl)
    lyap_sum = 0.0
    attractor = []
    for k in range(180):
        deriv = abs(r_val * (1.0 - 2.0 * xl))
        lyap_sum += np.log(max(1e-12, deriv))
        xl = r_val * xl * (1.0 - xl)
        if k >= 120:
            attractor.append(xl)
    lyap = lyap_sum / 180.0
    return np.array(xs), np.array(ys), np.array(attractor), lyap

def regime_name(r_val, lyap):
    if r_val < 3.0:
        return "Hội tụ 1 điểm cân bằng (x* = 1 - 1/r)"
    if r_val < 3.4495:
        return "Nhân đôi chu kỳ: Chu kỳ 2"
    if r_val < 3.5441:
        return "Nhân đôi chu kỳ: Chu kỳ 4"
    if r_val < 3.56995:
        return "Thác nhân đôi chu kỳ (8, 16... | δ ≈ 4.6692)"
    if 3.828 <= r_val <= 3.850:
        return "Cửa sổ ổn định: Chu kỳ lẻ 3!"
    if lyap <= 0.0:
        return "Cửa sổ tuần hoàn trong hỗn loạn"
    return "Hỗn loạn hoàn toàn (Chaos | λ > 0)"

# ==========================================
# 4. THIẾT LẬP 3 KHUNG ĐỒ HỌA SCIENTIFIC DARK MODE
# ==========================================
plt.style.use("dark_background")
fig = plt.figure(figsize=(14.2, 8.2), dpi=120)
fig.patch.set_facecolor("#050811")
gs = fig.add_gridspec(2, 2, width_ratios=[1.0, 1.35], height_ratios=[1.25, 0.95],
                      hspace=0.36, wspace=0.20, left=0.06, right=0.96, top=0.81, bottom=0.08)

ax_cobweb = fig.add_subplot(gs[0, 0])
ax_butterfly = fig.add_subplot(gs[1, 0])
ax_bifur = fig.add_subplot(gs[:, 1])

fig.suptitle(
    r"Lý thuyết Hỗn loạn & Ánh xạ Logistic (Robert May, 1976):   $x_{n+1} = r\,x_n(1 - x_n)$",
    fontsize=13.2, fontweight="bold", color="#f8fafc", y=0.955
)
status_txt = fig.text(
    0.50, 0.885, "", ha="center", va="center",
    fontsize=9.3, fontfamily="monospace", color="#fde68a",
    bbox=dict(boxstyle="round,pad=0.35", facecolor="#0f172a", edgecolor="#38bdf8", alpha=0.95)
)

# --- KHUNG TRÊN TRÁI: GIẢN ĐỒ MẠNG NHỆN (COBWEB PLOT - VUÔNG 1:1) ---
x_curve = np.linspace(0.0, 1.0, 220)
ax_cobweb.set_facecolor("#090f1d")
ax_cobweb.set_xlim(0.0, 1.0)
ax_cobweb.set_ylim(0.0, 1.0)
ax_cobweb.set_aspect("equal")  # Bắt buộc 1:1 để phản xạ vuông góc lên y = x chính xác
ax_cobweb.grid(True, color="#1e293b", lw=0.6)
ax_cobweb.plot(x_curve, x_curve, color="#64748b", ls="--", lw=1.3, label=r"$y = x$")
(parab_line,) = ax_cobweb.plot([], [], color="#38bdf8", lw=2.3, label=r"$y = r\,x(1-x)$")
(cobweb_line,) = ax_cobweb.plot([], [], color="#2dd4bf", lw=1.15, alpha=0.88)
(cobweb_dot,) = ax_cobweb.plot([], [], "o", color="#facc15", ms=7.0,
                               markeredgecolor="#ffffff", markeredgewidth=1.0)
ax_cobweb.set_xlabel(r"$x_n$", color="#cbd5e1", fontsize=9.5)
ax_cobweb.set_ylabel(r"$x_{n+1}$", color="#cbd5e1", fontsize=9.5)
ax_cobweb.set_title("1. Giản đồ Mạng nhện (Cobweb Plot)", fontsize=10.5, color="#e2e8f0", pad=7)
ax_cobweb.legend(loc="upper left", facecolor="#0f172a", edgecolor="#334155", fontsize=8.0)

# --- KHUNG DƯỚI TRÁI: HIỆU ỨNG CÁNH BƯỚM (r = 3.95, Δx₀ = 10⁻⁶) ---
ax_butterfly.set_facecolor("#090f1d")
ax_butterfly.set_xlim(0, N_GEN)
ax_butterfly.set_ylim(-0.04, 1.06)
ax_butterfly.grid(True, color="#1e293b", lw=0.6)
(line_a,) = ax_butterfly.plot([], [], color="#38bdf8", lw=2.0, label=r"$x_0 = 0.500000$")
(line_b,) = ax_butterfly.plot([], [], color="#fb923c", lw=1.8, ls="--", label=r"$x'_0 = 0.500001$ ($\Delta x_0=10^{-6}$)")
ax_butterfly.axvline(19, color="#ef4444", ls=":", lw=1.3, alpha=0.8)
ax_butterfly.text(19.6, 0.94, "Phân kỳ rõ rệt!", color="#fca5a5", fontsize=8.0, fontweight="bold")
diff_txt = ax_butterfly.text(0.98, 0.06, "", transform=ax_butterfly.transAxes, ha="right",
                             color="#fde68a", fontsize=8.4, fontfamily="monospace")
ax_butterfly.set_xlabel("Thế hệ n (tại r = 3.95)", color="#cbd5e1", fontsize=9.2)
ax_butterfly.set_ylabel(r"Quần thể $x_n$", color="#cbd5e1", fontsize=9.2)
ax_butterfly.set_title("2. Hiệu ứng Cánh bướm (Độ nhạy Điều kiện Đầu)", fontsize=10.5, color="#e2e8f0", pad=7)
ax_butterfly.legend(loc="lower left", facecolor="#0f172a", edgecolor="#334155", fontsize=7.8)

# --- KHUNG PHẢI: GIẢN ĐỒ RẼ NHÁNH BIFURCATION FRACTAL ---
ax_bifur.set_facecolor("#070b15")
ax_bifur.set_xlim(R_MIN, R_MAX)
ax_bifur.set_ylim(0.0, 1.0)
ax_bifur.grid(True, color="#172033", lw=0.55)
ax_bifur.scatter(bif_r, bif_x, s=0.22, color="#38bdf8", alpha=0.16, rasterized=True)
ax_bifur.axvline(3.0, color="#475569", ls=":", lw=1.0)
ax_bifur.axvline(3.56995, color="#f59e0b", ls=":", lw=1.1, alpha=0.75)
ax_bifur.text(3.01, 0.04, "r = 3.0\n(Rẽ nhánh)", color="#94a3b8", fontsize=7.8)
ax_bifur.text(3.575, 0.04, "r∞ ≈ 3.57\n(Hỗn loạn)", color="#fbbf24", fontsize=7.8)
ax_bifur.text(3.835, 0.93, "Chu kỳ 3", color="#34d399", fontsize=8.0, ha="center", fontweight="bold")

cursor_line = ax_bifur.axvline(2.6, color="#ef4444", lw=2.0, alpha=0.92)
(attr_dots,) = ax_bifur.plot([], [], "o", color="#facc15", ms=4.8,
                              markeredgecolor="#ef4444", markeredgewidth=0.9)
ax_bifur.set_xlabel("Tham số tăng trưởng r", color="#cbd5e1", fontsize=9.5)
ax_bifur.set_ylabel("Điểm tụ quần thể x*", color="#cbd5e1", fontsize=9.5)
ax_bifur.set_title(r"3. Giản đồ Rẽ nhánh (Bifurcation Diagram) & Chuỗi Feigenbaum ($\delta \approx 4.6692$)",
                   fontsize=10.5, color="#e2e8f0", pad=7)

# ==========================================
# 5. CẬP NHẬT HOẠT ẢNH ĐỒNG BỘ (180 FRAMES)
# ==========================================
TOTAL_FRAMES = 180
r_sweep = np.linspace(2.60, 4.00, TOTAL_FRAMES)

def update(frame):
    r_cur = float(r_sweep[frame])
    parab_line.set_data(x_curve, r_cur * x_curve * (1.0 - x_curve))

    c_x, c_y, attr, lyap = compute_cobweb_and_lyapunov(r_cur)
    cobweb_line.set_data(c_x, c_y)
    cobweb_dot.set_data([c_x[-1]], [c_y[-1]])

    cursor_line.set_xdata([r_cur, r_cur])
    attr_dots.set_data(np.full_like(attr, r_cur), attr)

    # Cập nhật tiến trình Hiệu ứng Cánh bướm từ n = 0 -> 50 đồng bộ theo hoạt ảnh
    n_vis = max(2, int(2 + (frame / (TOTAL_FRAMES - 1)) * (N_GEN - 1)))
    line_a.set_data(gens[:n_vis + 1], traj_a[:n_vis + 1])
    line_b.set_data(gens[:n_vis + 1], traj_b[:n_vis + 1])
    cur_diff = abs(traj_a[n_vis] - traj_b[n_vis])
    diff_txt.set_text(f"n = {n_vis:2d} | |Δxₙ| = {cur_diff:.5f}")

    reg = regime_name(r_cur, lyap)
    status_txt.set_text(
        f"r = {r_cur:5.3f}  |  {reg}  |  Lyapunov λ = {lyap:+6.3f}"
    )
    return (parab_line, cobweb_line, cobweb_dot, cursor_line, attr_dots,
            line_a, line_b, diff_txt, status_txt)

anim = FuncAnimation(fig, update, frames=TOTAL_FRAMES, interval=1000 / 24, blit=False)
output_gif = "logistic_map_chaos_bifurcation.gif"
anim.save(output_gif, writer=PillowWriter(fps=24))
print(f"Đã xuất hoạt ảnh Lý thuyết Hỗn loạn & Ánh xạ Logistic thành công: {output_gif}")
plt.show()
`;

export const PYTHON_WAVE_CODE = String.raw`"""
Chứng minh trực quan Phương trình Sóng 1D (Jean le Rond d'Alembert, 1746):
  ∂²u/∂t² = c² ∂²u/∂x²
Kiểm chứng song song:
  1. Nghiệm giải tích d'Alembert (đổi biến ánh sáng ξ = x - ct, η = x + ct):
       u(x, t) = ½ f_odd(x - ct) + ½ f_odd(x + ct)
     (Mở rộng tuần hoàn lẻ chu kỳ 2L để thỏa mãn phản xạ lật pha 180° tại hai đầu cố định).
  2. Phương pháp số Sai phân hữu hạn (Leapfrog / Verlet) với điều kiện ổn định CFL = c·Δt/Δx = 0.90 ≤ 1.

Thư viện: Chỉ sử dụng numpy và matplotlib.
"""

import numpy as np
import matplotlib.pyplot as plt
from matplotlib.animation import FuncAnimation, PillowWriter

# ==========================================
# 1. THIẾT LẬP MIỀN KHÔNG GIAN - THỜI GIAN & CFL
# ==========================================
L = 10.0          # Chiều dài sợi dây đàn hồi [0, L]
c = 2.5           # Tốc độ truyền sóng trong môi trường
Nx = 201          # Số điểm lưới không gian
xs = np.linspace(0.0, L, Nx)
dx = xs[1] - xs[0]

CFL = 0.90        # Điều kiện ổn định Courant-Friedrichs-Lewy (≤ 1)
dt = CFL * dx / c
T_max = 2.0 * L / c   # Một chu kỳ đi - phản xạ - giao thoa khép kín hoàn chỉnh
Nt = int(round(T_max / dt)) + 1
ts = np.linspace(0.0, (Nt - 1) * dt, Nt)

def initial_pulse(x):
    """Xung Gauss trơn tại tâm dây x = L/2 với u(0) = u(L) = 0."""
    sigma = 0.52
    center = 0.5 * L
    raw = np.exp(-0.5 * ((x - center) / sigma) ** 2)
    edge = np.exp(-0.5 * (center / sigma) ** 2)
    return np.maximum(0.0, (raw - edge) / (1.0 - edge))

def f_odd_periodic(x):
    """Mở rộng lẻ chu kỳ 2L cho điều kiện biên cố định u(0,t)=u(L,t)=0."""
    period = 2.0 * L
    r = np.mod(x, period)
    return np.where(r <= L, initial_pulse(r), -initial_pulse(period - r))

# ==========================================
# 2. GIẢI SỐ BẰNG SAI PHÂN HỮU HẠN (LEAPFROG)
# ==========================================
u_fdm = np.zeros((Nt, Nx))
u_ana = np.zeros((Nt, Nx))

# Điều kiện đầu: gảy dây từ trạng thái nghỉ (u_t(x, 0) = 0)
u_fdm[0, :] = initial_pulse(xs)
u_fdm[0, 0] = 0.0
u_fdm[0, -1] = 0.0
u_ana[0, :] = u_fdm[0, :]

# Bước n = 1 (khai triển Taylor bậc 2 với vận tốc đầu bằng 0)
cfl2 = CFL ** 2
u_fdm[1, 1:-1] = u_fdm[0, 1:-1] + 0.5 * cfl2 * (u_fdm[0, 2:] - 2.0 * u_fdm[0, 1:-1] + u_fdm[0, :-2])
u_ana[1, :] = 0.5 * (f_odd_periodic(xs - c * ts[1]) + f_odd_periodic(xs + c * ts[1]))

# Lặp Leapfrog cho các bước tiếp theo
for n in range(1, Nt - 1):
    u_fdm[n + 1, 1:-1] = (
        2.0 * u_fdm[n, 1:-1]
        - u_fdm[n - 1, 1:-1]
        + cfl2 * (u_fdm[n, 2:] - 2.0 * u_fdm[n, 1:-1] + u_fdm[n, :-2])
    )
    t_next = ts[n + 1]
    u_ana[n + 1, :] = 0.5 * (f_odd_periodic(xs - c * t_next) + f_odd_periodic(xs + c * t_next))

max_err = np.max(np.abs(u_fdm - u_ana))
print(f"Sai số lớn nhất (FDM Leapfrog vs Giải tích d'Alembert): {max_err:.4e}")

# ==========================================
# 3. THIẾT LẬP ĐỒ HỌA 2 KHUNG ĐỒNG BỘ
# ==========================================
plt.style.use("dark_background")
fig, (ax_wave, ax_heat) = plt.subplots(
    2, 1, figsize=(11.8, 7.8), dpi=125, gridspec_kw={"height_ratios": [1.15, 1.0]}
)
fig.patch.set_facecolor("#070b14")
plt.subplots_adjust(hspace=0.32, top=0.87, bottom=0.09, left=0.08, right=0.95)

fig.suptitle(
    r"Chứng minh Phương trình Sóng 1D (d'Alembert, 1746): $\frac{\partial^2 u}{\partial t^2} = c^2 \frac{\partial^2 u}{\partial x^2}$",
    fontsize=14, fontweight="bold", color="#f8fafc", y=0.96
)

# --- KHUNG TRÊN: SỢI DÂY & HAI SÓNG THÀNH PHẦN ---
ax_wave.set_facecolor("#0b1120")
ax_wave.set_xlim(-0.25, L + 0.25)
ax_wave.set_ylim(-1.25, 1.25)
ax_wave.grid(True, color="#1e293b", lw=0.7)
ax_wave.axhline(0, color="#334155", lw=1.0)
ax_wave.axvline(0, color="#94a3b8", lw=2.2)
ax_wave.axvline(L, color="#94a3b8", lw=2.2)
ax_wave.scatter([0, L], [0, 0], color="#f8fafc", s=45, zorder=8)

(line_right,) = ax_wave.plot([], [], "--", color="#fb923c", lw=1.9, alpha=0.9, label=r"Sóng phải $\frac{1}{2}f(x - ct)$", zorder=4)
(line_left,) = ax_wave.plot([], [], "--", color="#f472b6", lw=1.9, alpha=0.9, label=r"Sóng trái $\frac{1}{2}f(x + ct)$", zorder=4)
(line_total,) = ax_wave.plot([], [], "-", color="#67e8f9", lw=3.0, label=r"Sợi dây thực tế $u(x,t)$ (FDM)", zorder=6)
(line_ana,) = ax_wave.plot([], [], ":", color="#ffffff", lw=1.4, alpha=0.85, label="Kiểm chứng d'Alembert", zorder=7)

# Mũi tên chỉ hướng truyền sóng
arrow_right = ax_wave.annotate(
    "", xy=(5.8, 0.5), xytext=(5.0, 0.5),
    arrowprops=dict(arrowstyle="->", color="#fb923c", lw=2.2), zorder=9
)
arrow_left = ax_wave.annotate(
    "", xy=(4.2, 0.5), xytext=(5.0, 0.5),
    arrowprops=dict(arrowstyle="->", color="#f472b6", lw=2.2), zorder=9
)

ax_wave.set_ylabel("Biên độ sóng u(x, t)", fontsize=10, color="#cbd5e1")
ax_wave.set_title("Sự tách sóng d'Alembert, phản xạ lật pha 180° và giao thoa trên dây hữu hạn", fontsize=11, color="#e2e8f0", pad=8)
ax_wave.legend(loc="upper right", facecolor="#0f172a", edgecolor="#334155", fontsize=8.5, ncol=2)

info_box = ax_wave.text(
    0.02, 0.94, "", transform=ax_wave.transAxes, ha="left", va="top",
    fontsize=9.3, fontfamily="monospace", color="#fde68a",
    bbox=dict(boxstyle="round,pad=0.35", facecolor="#0f172a", edgecolor="#38bdf8", alpha=0.92), zorder=10
)

# --- KHUNG DƯỚI: BIỂU ĐỒ KHÔNG - THỜI GIAN (SPACE-TIME HEATMAP) ---
ax_heat.set_facecolor("#0b1120")
heat_buf = np.full((Nt, Nx), np.nan)
cmap = plt.get_cmap("coolwarm").copy()
cmap.set_bad("#0b1120")

im = ax_heat.imshow(
    heat_buf, origin="lower", aspect="auto",
    extent=[0.0, L, 0.0, ts[-1]], cmap=cmap, vmin=-1.0, vmax=1.0, interpolation="bilinear"
)
cbar = fig.colorbar(im, ax=ax_heat, pad=0.015, fraction=0.025)
cbar.set_label("u(x,t)", color="#cbd5e1", fontsize=9)
cbar.ax.tick_params(colors="#94a3b8", labelsize=8)

# Đường đặc trưng x ± ct tạo hình chữ X & đường phản xạ dích-dắc
t_grid = np.linspace(0, ts[-1], 400)
for sign in [1.0, -1.0]:
    x_char = np.abs(np.mod(0.5 * L + sign * c * t_grid + L, 2 * L) - L)
    ax_heat.plot(x_char, t_grid, "--", color="#f8fafc", lw=0.9, alpha=0.45)

(time_cursor,) = ax_heat.plot([0, L], [0, 0], color="#fde047", lw=1.8, label="Thời điểm t hiện tại")
ax_heat.set_xlabel("Vị trí không gian x", fontsize=10, color="#cbd5e1")
ax_heat.set_ylabel("Thời gian t (s)", fontsize=10, color="#cbd5e1")
ax_heat.set_title(r"Biểu đồ Không - Thời gian u(x,t) & Các đường đặc trưng $x \pm ct = \mathrm{const}$", fontsize=11, color="#e2e8f0", pad=8)

# ==========================================
# 4. CẬP NHẬT HOẠT ẢNH
# ==========================================
N_MAIN = 200
N_HOLD = 45
TOTAL_FRAMES = N_MAIN + N_HOLD
FPS = 28

def update(frame):
    p = min(1.0, frame / max(1, N_MAIN - 1))
    n = int(round(p * (Nt - 1)))
    t_now = ts[n]

    u_r = 0.5 * f_odd_periodic(xs - c * t_now)
    u_l = 0.5 * f_odd_periodic(xs + c * t_now)

    line_right.set_data(xs, u_r)
    line_left.set_data(xs, u_l)
    line_total.set_data(xs, u_fdm[n])
    line_ana.set_data(xs, u_ana[n])

    # Cập nhật mũi tên bám theo đỉnh sóng thành phần
    idx_r = int(np.argmax(np.abs(u_r)))
    idx_l = int(np.argmax(np.abs(u_l)))
    xr_pk, yr_pk = xs[idx_r], u_r[idx_r]
    xl_pk, yl_pk = xs[idx_l], u_l[idx_l]
    dir_r = 1.0 if ((c * t_now) // L) % 2 == 0 else -1.0
    dir_l = -1.0 if ((c * t_now) // L) % 2 == 0 else 1.0

    arrow_right.set_position((xr_pk, yr_pk + 0.16 * np.sign(yr_pk or 1)))
    arrow_right.xy = (np.clip(xr_pk + 0.85 * dir_r, 0.2, L - 0.2), yr_pk + 0.16 * np.sign(yr_pk or 1))
    arrow_left.set_position((xl_pk, yl_pk + 0.16 * np.sign(yl_pk or 1)))
    arrow_left.xy = (np.clip(xl_pk + 0.85 * dir_l, 0.2, L - 0.2), yl_pk + 0.16 * np.sign(yl_pk or 1))

    # Vẽ bản đồ nhiệt Không - Thời gian chạy lên theo t
    heat_buf[: n + 1, :] = u_fdm[: n + 1, :]
    if n + 1 < Nt:
        heat_buf[n + 1 :, :] = np.nan
    im.set_data(heat_buf)
    time_cursor.set_ydata([t_now, t_now])

    err_now = float(np.max(np.abs(u_fdm[n] - u_ana[n])))
    info_box.set_text(
        f"t = {t_now:4.2f} s  |  c = {c:.1f} m/s\n"
        f"CFL = {CFL:.2f} ≤ 1  |  |Δu|max = {err_now:.2e}"
    )

    return line_right, line_left, line_total, line_ana, arrow_right, arrow_left, im, time_cursor, info_box

anim = FuncAnimation(fig, update, frames=TOTAL_FRAMES, interval=1000 / FPS, blit=False)
output_gif = "wave_1d_dalembert.gif"
anim.save(output_gif, writer=PillowWriter(fps=FPS))
print(f"Đã xuất hoạt ảnh Phương trình Sóng 1D thành công: {output_gif}")
plt.show()
`;

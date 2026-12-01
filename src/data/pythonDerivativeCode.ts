export const PYTHON_DERIVATIVE_CODE = `"""
Chứng minh trực quan Đạo hàm trong Giải tích (Isaac Newton, 1668 - Fluxions)
Định nghĩa giới hạn: f'(x0) = lim_{dx -> 0} [f(x0 + dx) - f(x0)] / dx
Hàm minh họa: f(x) = x^2 tại x0 = 1  =>  (f(1+dx) - f(1))/dx = 2 + dx -> 2
Thư viện: Chỉ sử dụng numpy và matplotlib.
"""

import numpy as np
import matplotlib.pyplot as plt
from matplotlib.animation import FuncAnimation, PillowWriter

# ==========================================
# 1. HÀM SỐ VÀ CHUỖI HỘI TỤ Δx -> 0
# ==========================================
def f(x):
    return x**2

x0 = 1.0
y0 = f(x0)                      # f(1) = 1
exact_slope = 2.0 * x0          # Đạo hàm chính xác: f'(1) = 2

FPS = 30
N_INIT = 45                     # 1.5s: Giữ trạng thái đầu Δx = 2.5
N_MOVE = 150                    # 5.0s: Giảm tốc mượt mà Δx: 2.5 -> 0.001
N_HOLD = 90                     # 3.0s: Giữ khung hình cuối (tiếp tuyến đỏ)
TOTAL_FRAMES = N_INIT + N_MOVE + N_HOLD

# Tạo chuỗi Δx giảm dần theo quy luật giảm tốc (cubic ease-out)
dx_start = 2.5
dx_min = 0.001
u = np.linspace(0.0, 1.0, N_MOVE)
eased_u = 1.0 - (1.0 - u) ** 3.2
dx_move = dx_start * (1.0 - eased_u) + dx_min * eased_u

dx_sequence = np.concatenate([
    np.full(N_INIT, dx_start),
    dx_move,
    np.full(N_HOLD, dx_min),
])

# ==========================================
# 2. CẤU HÌNH ĐỒ HỌA 2 KHUNG HÌNH ĐỒNG BỘ
# ==========================================
plt.style.use("dark_background")
fig, (ax_geo, ax_conv) = plt.subplots(1, 2, figsize=(12.2, 5.8), dpi=125)
fig.patch.set_facecolor("#080c14")
plt.subplots_adjust(wspace=0.26, top=0.84, bottom=0.14, left=0.07, right=0.96)

fig.suptitle(
    r"Đạo hàm (Newton, 1668): Cát tuyến hội tụ thành Tiếp tuyến khi $\Delta x \to 0$",
    fontsize=14, fontweight="bold", color="#f8fafc", y=0.95
)

# --- KHUNG TRÁI: HÌNH HỌC f(x) = x^2 ---
ax_geo.set_facecolor("#0d1320")
x_grid = np.linspace(-0.4, 4.0, 300)
ax_geo.plot(x_grid, f(x_grid), color="#cbd5e1", lw=2.4, label=r"$f(x) = x^2$", zorder=2)

# Điểm cố định P(x0, f(x0))
ax_geo.scatter([x0], [y0], color="#34d399", s=70, zorder=6, label=r"$P(1, 1)$ cố định")
ax_geo.annotate(r"$P(1, 1)$", xy=(x0, y0), xytext=(x0 - 0.55, y0 + 0.8), color="#6ee7b7", fontsize=10, fontweight="bold")

# Điểm di động Q, tam giác vuông (Δx, Δy) và đường cát tuyến
(q_dot,) = ax_geo.plot([], [], "o", color="#38bdf8", markersize=8, zorder=6, label=r"$Q(1+\Delta x, f(1+\Delta x))$")
q_label = ax_geo.text(0, 0, "Q", color="#7dd3fc", fontsize=10, fontweight="bold")
(dx_line,) = ax_geo.plot([], [], color="#38bdf8", ls="--", lw=1.9, zorder=4)
(dy_line,) = ax_geo.plot([], [], color="#f59e0b", ls="--", lw=1.9, zorder=4)
dx_text = ax_geo.text(0, 0, "", color="#7dd3fc", fontsize=9, ha="center", va="top")
dy_text = ax_geo.text(0, 0, "", color="#fbbf24", fontsize=9, ha="left", va="center")
(secant_line,) = ax_geo.plot([], [], color="#38bdf8", lw=2.3, zorder=3, label="Cát tuyến / Tiếp tuyến")

ax_geo.set_xlim(-0.3, 4.0)
ax_geo.set_ylim(-0.6, 13.5)
ax_geo.set_xlabel("$x$", fontsize=11, color="#cbd5e1")
ax_geo.set_ylabel("$f(x)$", fontsize=11, color="#cbd5e1")
ax_geo.set_title("Cát tuyến PQ tiến về Tiếp tuyến tại P", fontsize=11.5, color="#e2e8f0", pad=10)
ax_geo.grid(True, color="#1e293b", lw=0.7)
ax_geo.legend(loc="upper left", facecolor="#0f172a", edgecolor="#334155", fontsize=9)

readout_box = ax_geo.text(
    0.97, 0.05, "", transform=ax_geo.transAxes,
    ha="right", va="bottom", family="monospace", fontsize=9.5, color="#e2e8f0",
    bbox=dict(boxstyle="round,pad=0.45", facecolor="#0f172a", edgecolor="#334155", alpha=0.92),
    zorder=7
)

# --- KHUNG PHẢI: HỘI TỤ CỦA HỆ SỐ GÓC m(Δx) = Δy / Δx ---
ax_conv.set_facecolor("#0d1320")
dx_curve = np.linspace(0.0, 2.6, 200)
ax_conv.plot(dx_curve, 2.0 * x0 + dx_curve, color="#64748b", lw=2.0, ls="--", label=r"$m(\Delta x) = 2x_0 + \Delta x$")
ax_conv.scatter([0.0], [exact_slope], color="#ef4444", s=85, zorder=6, label=r"Giới hạn $\lim_{\Delta x\to 0} = f'(1) = 2$")
ax_conv.axhline(exact_slope, color="#ef4444", ls=":", lw=1.3, alpha=0.6)

(slope_dot,) = ax_conv.plot([], [], "o", color="#fbbf24", markersize=9, zorder=7)
(slope_trail,) = ax_conv.plot([], [], color="#38bdf8", lw=2.4, zorder=5)

ax_conv.set_xlim(-0.18, 2.75)
ax_conv.set_ylim(1.4, 4.9)
ax_conv.invert_xaxis()   # Trục Δx chạy từ 2.5 về 0 để trực quan hóa quá trình tiến về 0
ax_conv.set_xlabel(r"Bước tiến $\Delta x \to 0$", fontsize=11, color="#cbd5e1")
ax_conv.set_ylabel(r"Hệ số góc cát tuyến $\Delta y / \Delta x$", fontsize=11, color="#cbd5e1")
ax_conv.set_title("Hội tụ của tốc độ biến thiên trung bình", fontsize=11.5, color="#e2e8f0", pad=10)
ax_conv.grid(True, color="#1e293b", lw=0.7)
ax_conv.legend(loc="upper right", facecolor="#0f172a", edgecolor="#334155", fontsize=9)

conclusion_text = ax_conv.text(
    0.5, 0.14, "", transform=ax_conv.transAxes,
    ha="center", va="center", fontsize=11.5, fontweight="bold", color="#fca5a5",
    bbox=dict(boxstyle="round,pad=0.45", facecolor="#450a0a", edgecolor="#ef4444", alpha=0.0)
)

# ==========================================
# 3. CẬP NHẬT TỪNG KHUNG HÌNH HOẠT ẢNH
# ==========================================
trail_dx, trail_m = [], []

def update(frame):
    dx = dx_sequence[frame]
    qx = x0 + dx
    qy = f(qx)
    dy = qy - y0
    slope = dy / dx

    # Cập nhật điểm Q & tam giác biến thiên (Δx, Δy)
    q_dot.set_data([qx], [qy])
    if dx > 0.18:
        q_label.set_position((qx + 0.08, qy + 0.35))
        q_label.set_alpha(1.0)
        dx_line.set_data([x0, qx], [y0, y0])
        dy_line.set_data([qx, qx], [y0, qy])
        dx_text.set_position(((x0 + qx) / 2, y0 - 0.25))
        dx_text.set_text(f"Δx={dx:.2f}")
        dy_text.set_position((qx + 0.08, (y0 + qy) / 2))
        dy_text.set_text(f"Δy={dy:.2f}")
    else:
        # Tránh chồng chéo chữ khi Q tiến sát trùng vào P
        q_label.set_alpha(0.0)
        dx_line.set_data([], [])
        dy_line.set_data([], [])
        dx_text.set_text("")
        dy_text.set_text("")

    # Cập nhật đường cát tuyến -> đổi sang màu đỏ tiếp tuyến khi Δx -> 0
    sec_x = np.array([-0.2, 3.8])
    sec_y = y0 + slope * (sec_x - x0)
    secant_line.set_data(sec_x, sec_y)
    if dx < 0.04:
        secant_line.set_color("#ef4444")
        secant_line.set_linewidth(2.8)
    else:
        secant_line.set_color("#38bdf8")
        secant_line.set_linewidth(2.2)

    readout_box.set_text(
        f"Δx = {dx:6.3f}\nΔy = {dy:6.3f}\nΔy/Δx = {slope:6.3f}"
    )

    # Cập nhật khung hội tụ bên phải
    if frame == 0:
        trail_dx.clear()
        trail_m.clear()
    trail_dx.append(dx)
    trail_m.append(slope)
    slope_dot.set_data([dx], [slope])
    slope_trail.set_data(trail_dx, trail_m)

    if dx < 0.04:
        conclusion_text.set_text(r"$f'(1) = \lim_{\Delta x \to 0} \frac{(1+\Delta x)^2 - 1}{\Delta x} = 2$")
        conclusion_text.set_alpha(1.0)
        conclusion_text.get_bbox_patch().set_alpha(0.85)
    else:
        conclusion_text.set_text("")
        conclusion_text.get_bbox_patch().set_alpha(0.0)

    return (
        q_dot, q_label, dx_line, dy_line, dx_text, dy_text,
        secant_line, readout_box, slope_dot, slope_trail, conclusion_text
    )

anim = FuncAnimation(fig, update, frames=TOTAL_FRAMES, interval=1000 / FPS, blit=False)
output_gif = "newton_derivative_convergence.gif"
anim.save(output_gif, writer=PillowWriter(fps=FPS))
print(f"Đã xuất hoạt ảnh chứng minh Đạo hàm thành công: {output_gif}")
plt.show()
`;

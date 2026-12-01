export const PYTHON_RELATIVITY_CODE = String.raw`"""
Chứng minh trực quan Thuyết Tương đối Hẹp (Albert Einstein, 1905) & E = mc²:
  1. Giãn nở thời gian từ Đồng hồ Ánh sáng & Định lý Pythagoras:
       (c·Δt / 2)² = L² + (v·Δt / 2)²   =>   Δt = γ · Δt₀,   γ = 1 / √(1 - v²/c²)
  2. Tương đương Khối lượng - Năng lượng & Rào cản tốc độ ánh sáng c:
       E = γ m₀ c² = m₀ c² + ½ m₀ v² + (3/8) m₀ v⁴/c² + ...   =>   E₀ = m c²

Thư viện: Chỉ sử dụng numpy và matplotlib.
"""

import numpy as np
import matplotlib.pyplot as plt
from matplotlib.animation import FuncAnimation, PillowWriter

# ==========================================
# 1. THAM SỐ VẬT LÝ CHUẨN HÓA (c = 1.0)
# ==========================================
C = 1.0                 # Tốc độ ánh sáng bất biến (c = 1)
L = 1.0                 # Khoảng cách giữa 2 gương của Đồng hồ Ánh sáng
BETA = 0.80             # Vận tốc con tàu v / c = 0.80
V = BETA * C
GAMMA = 1.0 / np.sqrt(1.0 - BETA**2)  # Hệ số Lorentz γ ≈ 1.6667

# Trong hệ đứng yên, vận tốc phương đứng của photon trên tàu là v_y = c / γ
# sao cho tổng độ lớn vận tốc vẫn đúng bằng sqrt(v² + v_y²) = c!
VY_MOVING = C / GAMMA
HALF_PERIOD_REST = L / C
HALF_PERIOD_MOV = L / VY_MOVING  # = GAMMA * HALF_PERIOD_REST

# ==========================================
# 2. DỮ LIỆU ĐƯỜNG CONG NĂNG LƯỢNG E(v)
# ==========================================
beta_grid = np.linspace(0.0, 0.985, 400)
e_relativistic = 1.0 / np.sqrt(1.0 - beta_grid**2)      # E / (m₀c²) = γ
e_newtonian = 1.0 + 0.5 * beta_grid**2                  # E_cổ_điển / (m₀c²) = 1 + ½(v/c)²

# ==========================================
# 3. THIẾT LẬP 3 KHUNG ĐỒ HỌA ĐỒNG BỘ (DARK MODE)
# ==========================================
plt.style.use("dark_background")
fig = plt.figure(figsize=(13.8, 7.8), dpi=120)
fig.patch.set_facecolor("#050811")
gs = fig.add_gridspec(2, 2, width_ratios=[1.25, 1.0], hspace=0.34, wspace=0.20,
                      left=0.05, right=0.96, top=0.81, bottom=0.09)

ax_rest = fig.add_subplot(gs[0, 0])
ax_mov = fig.add_subplot(gs[1, 0])
ax_energy = fig.add_subplot(gs[:, 1])

fig.suptitle(
    r"Thuyết Tương đối Hẹp (Einstein, 1905):  $\Delta t = \gamma \Delta t_0$   &   $E = \gamma m_0 c^2 \;\Rightarrow\; E_0 = m c^2$",
    fontsize=13, fontweight="bold", color="#f8fafc", y=0.955
)
status_txt = fig.text(
    0.50, 0.885, "", ha="center", va="center",
    fontsize=9.5, fontfamily="monospace", color="#fde68a",
    bbox=dict(boxstyle="round,pad=0.35", facecolor="#0f172a", edgecolor="#38bdf8", alpha=0.95)
)

# --- KHUNG TRÊN TRÁI: ĐỒNG HỒ ÁNH SÁNG ĐỨNG YÊN (v = 0) ---
ax_rest.set_facecolor("#090f1d")
ax_rest.set_xlim(-1.4, 1.4)
ax_rest.set_ylim(-0.22, L + 0.25)
ax_rest.set_aspect("equal")  # Giữ tỷ lệ hình học chuẩn
ax_rest.set_xticks([])
ax_rest.set_yticks([])
ax_rest.set_title(r"1. Đồng hồ Ánh sáng Đứng yên ($v = 0, \;\gamma = 1.00$)", fontsize=10.5, color="#e2e8f0", pad=6)

ax_rest.plot([-0.38, 0.38], [0.0, 0.0], color="#94a3b8", lw=4.5, solid_capstyle="round")
ax_rest.plot([-0.38, 0.38], [L, L], color="#94a3b8", lw=4.5, solid_capstyle="round")
ax_rest.plot([0.0, 0.0], [0.0, L], color="#38bdf8", ls=":", lw=1.4, alpha=0.65)
ax_rest.text(-0.55, L * 0.5, "L", color="#38bdf8", fontsize=10.5, fontweight="bold", va="center")
(photon_rest,) = ax_rest.plot([0.0], [0.0], "o", color="#facc15", ms=11,
                              markeredgecolor="#ffffff", markeredgewidth=1.3)
rest_tick_txt = ax_rest.text(0.65, L * 0.5, "", color="#38bdf8", fontsize=9.5, fontfamily="monospace", va="center")

# --- KHUNG DƯỚI TRÁI: ĐỒNG HỒ ÁNH SÁNG CHUYỂN ĐỘNG (v = 0.8c) ---
X_WIN = 4.6
ax_mov.set_facecolor("#090f1d")
ax_mov.set_xlim(-0.35, X_WIN + 0.35)
ax_mov.set_ylim(-0.22, L + 0.28)
ax_mov.set_aspect("equal")  # Giữ đúng góc tam giác vuông Pythagoras
ax_mov.set_xticks([])
ax_mov.set_yticks([])
ax_mov.set_title(rf"2. Đồng hồ Ánh sáng Chuyển động ($v = {BETA:.2f}c, \;\gamma = {GAMMA:.3f}$)", fontsize=10.5, color="#e2e8f0", pad=6)

(mirror_bot,) = ax_mov.plot([0, 0], [0.0, 0.0], color="#cbd5e1", lw=4.5, solid_capstyle="round")
(mirror_top,) = ax_mov.plot([0, 0], [L, L], color="#cbd5e1", lw=4.5, solid_capstyle="round")
(ship_l,) = ax_mov.plot([0, 0], [0.0, L], color="#475569", lw=1.3, alpha=0.6)
(ship_r,) = ax_mov.plot([0, 0], [0.0, L], color="#475569", lw=1.3, alpha=0.6)
(zigzag_line,) = ax_mov.plot([], [], color="#fbbf24", lw=1.8, alpha=0.85)
(tri_vert,) = ax_mov.plot([], [], color="#38bdf8", lw=2.0, ls="--")
(tri_horiz,) = ax_mov.plot([], [], color="#34d399", lw=2.0, ls="--")
(tri_hyp,) = ax_mov.plot([], [], color="#f97316", lw=2.2)
(photon_mov,) = ax_mov.plot([0.0], [0.0], "o", color="#facc15", ms=11,
                             markeredgecolor="#ffffff", markeredgewidth=1.3)
mov_tick_txt = ax_mov.text(0.05, L + 0.13, "", color="#fb923c", fontsize=8.8, fontfamily="monospace")

# --- KHUNG PHẢI: ĐỒ THỊ NĂNG LƯỢNG E = γ m₀ c² & RÀO CẢN c ---
ax_energy.set_facecolor("#0b1120")
ax_energy.set_xlim(-0.04, 1.05)
ax_energy.set_ylim(0.4, 6.2)
ax_energy.grid(True, color="#1e293b", lw=0.65)
ax_energy.plot(beta_grid, e_relativistic, color="#f97316", lw=2.6,
               label=r"Tương đối tính: $E = \gamma m_0 c^2$")
ax_energy.plot(beta_grid, e_newtonian, color="#38bdf8", lw=2.0, ls="--",
               label=r"Cổ điển (Taylor bậc 2): $m_0 c^2 + \frac{1}{2} m_0 v^2$")
ax_energy.axvline(1.0, color="#ef4444", ls=":", lw=1.8, label=r"Rào cản tốc độ ánh sáng ($v = c, E \to \infty$)")
ax_energy.plot([0.0], [1.0], "o", color="#34d399", ms=8)
ax_energy.annotate(r"$E_0 = m c^2$ (v = 0)", xy=(0.0, 1.0), xytext=(0.10, 0.72),
                   color="#34d399", fontsize=9.5, fontweight="bold",
                   arrowprops=dict(arrowstyle="->", color="#34d399", lw=1.2))
ax_energy.plot([BETA], [GAMMA], "o", color="#facc15", ms=10,
               markeredgecolor="#ffffff", markeredgewidth=1.4, label=rf"Con tàu ($v={BETA:.2f}c, \;E={GAMMA:.2f}\,m_0c^2$)")
ax_energy.set_xlabel(r"Tỷ số vận tốc $\beta = v / c$", color="#cbd5e1", fontsize=9.5)
ax_energy.set_ylabel(r"Năng lượng chuẩn hóa $E / (m_0 c^2)$", color="#cbd5e1", fontsize=9.5)
ax_energy.set_title(r"3. Sự tương đương Khối lượng – Năng lượng & Tiệm cận $v \to c$", fontsize=10.5, color="#e2e8f0", pad=8)
ax_energy.legend(loc="upper left", facecolor="#0f172a", edgecolor="#334155", fontsize=8.3)

# ==========================================
# 4. CẬP NHẬT HOẠT ẢNH (CÙNG VẬN TỐC c Ở CẢ 2 ĐỒNG HỒ)
# ==========================================
TOTAL_FRAMES = 180
T_WINDOW = X_WIN / V

def update(frame):
    # Tổng thời gian t trong hệ đứng yên (lặp mượt theo cửa sổ không gian X_WIN)
    t_total = frame * 0.065
    t_win = t_total % T_WINDOW

    # 1. Đồng hồ đứng yên: photon đi quãng đường c * t_total
    rest_prog = t_total / HALF_PERIOD_REST
    rest_ticks = int(np.floor(rest_prog))
    rest_frac = rest_prog - rest_ticks
    y_rest = rest_frac * L if rest_ticks % 2 == 0 else (1.0 - rest_frac) * L
    photon_rest.set_data([0.0], [y_rest])
    rest_tick_txt.set_text(f"Nhịp t₀ = {rest_prog:.2f}\n(t_Đất = {t_total:.2f})")

    # 2. Đồng hồ chuyển động: vị trí x = v * t_win, photon vận tốc (v, ±c/γ) => |v_photon| = c!
    x_ship = V * t_win
    mirror_bot.set_data([x_ship - 0.34, x_ship + 0.34], [0.0, 0.0])
    mirror_top.set_data([x_ship - 0.34, x_ship + 0.34], [L, L])
    ship_l.set_data([x_ship - 0.34, x_ship - 0.34], [0.0, L])
    ship_r.set_data([x_ship + 0.34, x_ship + 0.34], [0.0, L])

    mov_prog = t_win / HALF_PERIOD_MOV
    mov_leg = int(np.floor(mov_prog))
    mov_frac = mov_prog - mov_leg
    y_mov = mov_frac * L if mov_leg % 2 == 0 else (1.0 - mov_frac) * L
    photon_mov.set_data([x_ship], [y_mov])

    # Quỹ đạo zích-zắc chéo từ đầu cửa sổ đến hiện tại
    zx = [0.0]
    zy = [0.0]
    for k in range(1, mov_leg + 1):
        zx.append(V * k * HALF_PERIOD_MOV)
        zy.append(L if k % 2 == 1 else 0.0)
    zx.append(x_ship)
    zy.append(y_mov)
    zigzag_line.set_data(zx, zy)

    # Làm nổi bật tam giác vuông Pythagoras ở chặng hiện tại
    x_leg0 = V * mov_leg * HALF_PERIOD_MOV
    y_leg0 = 0.0 if mov_leg % 2 == 0 else L
    tri_vert.set_data([x_ship, x_ship], [y_leg0, y_mov])
    tri_horiz.set_data([x_leg0, x_ship], [y_leg0, y_leg0])
    tri_hyp.set_data([x_leg0, x_ship], [y_leg0, y_mov])

    tau_total = t_total / GAMMA
    mov_tick_txt.set_text(
        rf"L (xanh), vΔt/2 (lục), cΔt/2 (cam)  |  Nhịp trên tàu τ = {t_total / HALF_PERIOD_MOV:.2f}  (< t₀ = {rest_prog:.2f})"
    )

    status_txt.set_text(
        f"v/c = {BETA:.2f}  |  γ = {GAMMA:.3f}  |  Trái Đất Δt = {t_total:4.2f}  |  Trên tàu Δt₀ = Δt/γ = {tau_total:4.2f}  |  E = mc²"
    )
    return (photon_rest, rest_tick_txt, mirror_bot, mirror_top, ship_l, ship_r,
            zigzag_line, tri_vert, tri_horiz, tri_hyp, photon_mov, mov_tick_txt, status_txt)

anim = FuncAnimation(fig, update, frames=TOTAL_FRAMES, interval=1000 / 24, blit=False)
output_gif = "einstein_relativity_emc2.gif"
anim.save(output_gif, writer=PillowWriter(fps=24))
print(f"Đã xuất hoạt ảnh Thuyết Tương đối Hẹp & E=mc² thành công: {output_gif}")
plt.show()
`;

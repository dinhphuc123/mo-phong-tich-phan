export const PYTHON_GRAVITY_CODE = `"""
Chứng minh trực quan Định luật Vạn vật Hấp dẫn (Isaac Newton, 1687)
Thí nghiệm tưởng tượng: Khẩu đại bác của Newton (Newton's Cannonball)
& Suy diễn định luật nghịch đảo bình phương F ~ 1/r^2 từ chuyển động Mặt Trăng.
Thư viện: Chỉ sử dụng numpy và matplotlib.
"""

import numpy as np
import matplotlib.pyplot as plt
from matplotlib.animation import FuncAnimation, PillowWriter

# ==========================================
# 1. THÔNG SỐ VẬT LÝ & BỘ GIẢI RK4
# ==========================================
# Đơn vị chuẩn hóa: R_E = 1.0, GM = 1.0
R_E = 1.0
R_MOUNT = 1.12                  # Đỉnh núi cao tại cực Bắc (0, 1.12 R_E)
v1 = np.sqrt(1.0 / R_MOUNT)     # Vận tốc vũ trụ cấp 1 tại r0: v1 = sqrt(GM / r0)
v2 = np.sqrt(2.0) * v1          # Vận tốc thoát ly (cấp 2): v2 = sqrt(2GM / r0)

# Hằng số SI để đối chiếu Mặt Trăng và bề mặt Trái Đất
g_surface = 9.81                # m/s^2 tại r = 1 R_E
r_moon = 60.0                   # Khoảng cách Mặt Trăng r_M = 60 R_E
a_moon = g_surface / (r_moon**2)  # ~ 0.002725 m/s^2

def gravity_accel(pos):
    """Gia tốc hấp dẫn xuyên tâm: d2r/dt2 = -(GM / r^3) * r"""
    r = np.linalg.norm(pos)
    return -pos / (r**3)

def simulate_rk4(v0_ratio, t_max, dt=0.005, r_escape=4.4):
    """Tích phân quỹ đạo bằng phương pháp Runge-Kutta bậc 4 (RK4)."""
    pos = np.array([0.0, R_MOUNT], dtype=float)
    vel = np.array([v0_ratio * v1, 0.0], dtype=float)
    n_steps = int(t_max / dt)
    pts, vels, rs = [pos.copy()], [vel.copy()], [R_MOUNT]

    for _ in range(n_steps):
        k1_r = vel
        k1_v = gravity_accel(pos)

        k2_r = vel + 0.5 * dt * k1_v
        k2_v = gravity_accel(pos + 0.5 * dt * k1_r)

        k3_r = vel + 0.5 * dt * k2_v
        k3_v = gravity_accel(pos + 0.5 * dt * k2_r)

        k4_r = vel + dt * k3_v
        k4_v = gravity_accel(pos + dt * k3_r)

        pos = pos + (dt / 6.0) * (k1_r + 2 * k2_r + 2 * k3_r + k4_r)
        vel = vel + (dt / 6.0) * (k1_v + 2 * k2_v + 2 * k3_v + k4_v)

        r = np.linalg.norm(pos)
        if r <= R_E:
            pos = pos * (R_E / r)
            pts.append(pos.copy())
            vels.append(np.zeros(2))
            rs.append(R_E)
            break
        pts.append(pos.copy())
        vels.append(vel.copy())
        rs.append(r)
        if r > r_escape:
            break

    return np.array(pts), np.array(vels), np.array(rs)

# Tính toán chính xác 4 quỹ đạo đặc trưng của Newton
T_circ = 2.0 * np.pi * (R_MOUNT ** 1.5)
e_ellip = 1.24**2 - 1.0
T_ellip = 2.0 * np.pi * ((R_MOUNT / (1.0 - e_ellip)) ** 1.5)

trajectories = [
    ("1. Rơi tự do (v₀ = 0.72 v₁)", *simulate_rk4(0.72, 2.2), "#fb923c"),
    ("2. Quỹ đạo tròn (v₀ = 1.00 v₁)", *simulate_rk4(1.00, T_circ * 1.02), "#38bdf8"),
    ("3. Quỹ đạo Elip (v₀ = 1.24 v₁)", *simulate_rk4(1.24, T_ellip * 1.02), "#fbbf24"),
    ("4. Thoát ly (v₀ = 1.45 v₁ ≥ v₂)", *simulate_rk4(1.45, 7.5), "#c084fc"),
]

# ==========================================
# 2. CẤU HÌNH ĐỒ HỌA DEEP-SPACE 2 KHUNG
# ==========================================
plt.style.use("dark_background")
fig, (ax_orb, ax_inv) = plt.subplots(1, 2, figsize=(13.0, 6.2), dpi=125)
fig.patch.set_facecolor("#060a12")
plt.subplots_adjust(wspace=0.25, top=0.85, bottom=0.12, left=0.06, right=0.96)

fig.suptitle(
    r"Định luật Vạn vật Hấp dẫn (Newton, 1687): $\vec{F} = -G\frac{Mm}{r^2}\hat{r}$",
    fontsize=14.5, fontweight="bold", color="#f8fafc", y=0.95
)

# --- KHUNG TRÁI: KHẨU ĐẠI BÁC CỦA NEWTON (TỶ LỆ VUÔNG 1:1) ---
ax_orb.set_facecolor("#070c17")
ax_orb.set_aspect("equal")
ax_orb.set_xlim(-3.2, 3.2)
ax_orb.set_ylim(-4.1, 2.3)

# Nền sao tĩnh trong không gian sâu
rng = np.random.default_rng(42)
ax_orb.scatter(rng.uniform(-3.2, 3.2, 90), rng.uniform(-4.1, 2.3, 90), s=rng.uniform(2, 10, 90), color="#cbd5e1", alpha=0.35, zorder=0)

# Trái Đất và các lớp khí quyển mờ
for rad, alp in [(1.14, 0.08), (1.08, 0.14), (1.03, 0.22)]:
    ax_orb.add_patch(plt.Circle((0, 0), rad, color="#38bdf8", alpha=alp, zorder=1))
ax_orb.add_patch(plt.Circle((0, 0), R_E, facecolor="#1d4ed8", edgecolor="#60a5fa", lw=1.6, zorder=2))
# Ngọn núi cao của Newton ở cực Bắc
mountain = plt.Polygon([[-0.11, 0.99], [0.11, 0.99], [0.0, R_MOUNT]], closed=True, facecolor="#94a3b8", edgecolor="#e2e8f0", lw=1.0, zorder=3)
ax_orb.add_patch(mountain)
ax_orb.text(0.0, -0.08, "Trái Đất", color="#e0f2fe", fontsize=9.5, fontweight="bold", ha="center", va="center", zorder=4)

trail_lines, glow_lines, body_dots = [], [], []
for label, pts, _, _, col in trajectories:
    (g_line,) = ax_orb.plot([], [], color=col, lw=4.5, alpha=0.22, zorder=4)
    (t_line,) = ax_orb.plot([], [], color=col, lw=2.0, label=label, zorder=5)
    (dot,) = ax_orb.plot([], [], "o", color=col, markersize=7.5, markeredgecolor="#ffffff", markeredgewidth=0.9, zorder=7)
    glow_lines.append(g_line)
    trail_lines.append(t_line)
    body_dots.append(dot)

# Vector vận tốc v (xanh lá) và lực hấp dẫn F_g (đỏ)
quiv_v = ax_orb.quiver([0], [0], [0], [0], color="#22c55e", angles="xy", scale_units="xy", scale=1.0, width=0.011, zorder=8)
quiv_f = ax_orb.quiver([0], [0], [0], [0], color="#ef4444", angles="xy", scale_units="xy", scale=1.0, width=0.011, zorder=8)

ax_orb.set_title("Khẩu đại bác của Newton (tích phân RK4)", fontsize=11.5, color="#e2e8f0", pad=10)
ax_orb.set_xlabel(r"$x / R_E$", color="#94a3b8")
ax_orb.set_ylabel(r"$y / R_E$", color="#94a3b8")
ax_orb.legend(loc="lower left", facecolor="#0b1120", edgecolor="#334155", fontsize=8.2)
stage_banner = ax_orb.text(
    0.5, 0.95, "", transform=ax_orb.transAxes, ha="center", va="top",
    fontsize=9.8, fontweight="bold", color="#f8fafc",
    bbox=dict(boxstyle="round,pad=0.35", facecolor="#0f172a", edgecolor="#334155", alpha=0.9), zorder=9
)

# --- KHUNG PHẢI: ĐỊNH LUẬT NGHỊCH ĐẢO BÌNH PHƯƠNG g(r) = GM / r^2 ---
ax_inv.set_facecolor("#070c17")
r_grid = np.logspace(0, np.log10(80.0), 300)
g_grid = g_surface / (r_grid ** 2)
ax_inv.loglog(r_grid, g_grid, color="#38bdf8", lw=2.4, label=r"$g(r) = g_0 \left(\frac{R_E}{r}\right)^2$", zorder=3)

# Điểm bề mặt Trái Đất & quỹ đạo Mặt Trăng
ax_inv.scatter([1.0], [g_surface], color="#22c55e", s=85, zorder=6, label=r"Mặt đất ($1\,R_E$): $9.81\,\mathrm{m/s^2}$")
ax_inv.scatter([r_moon], [a_moon], color="#f43f5e", s=85, zorder=6, label=r"Mặt Trăng ($60\,R_E$): $g/3600 \approx 0.00272\,\mathrm{m/s^2}$")
ax_inv.annotate(r"Bề mặt Trái Đất ($1\,R_E$, $9.81$)", xy=(1.0, g_surface), xytext=(1.55, 6.0),
                color="#86efac", fontsize=8.8, arrowprops=dict(arrowstyle="->", color="#22c55e", lw=1.1))
ax_inv.annotate(r"Mặt Trăng ($60\,R_E$, $g/60^2$)", xy=(r_moon, a_moon), xytext=(11.5, 0.012),
                color="#fda4af", fontsize=8.8, arrowprops=dict(arrowstyle="->", color="#f43f5e", lw=1.1))

(probe_dot,) = ax_inv.plot([], [], "o", color="#fbbf24", markersize=9.5, markeredgecolor="#ffffff", zorder=7, label="Vật thể đang bay")
ax_inv.set_xlim(0.85, 85)
ax_inv.set_ylim(0.0012, 18.0)
ax_inv.grid(True, which="both", color="#1e293b", lw=0.6)
ax_inv.set_xlabel(r"Khoảng cách từ tâm Trái Đất $r / R_E$ (thang log)", color="#94a3b8")
ax_inv.set_ylabel(r"Gia tốc hấp dẫn $g(r)\ (\mathrm{m/s^2})$", color="#94a3b8")
ax_inv.set_title(r"Định luật Nghịch đảo Bình phương $F \propto 1/r^2$", fontsize=11.5, color="#e2e8f0", pad=10)
ax_inv.legend(loc="upper right", facecolor="#0b1120", edgecolor="#334155", fontsize=8.2)

formula_box = ax_inv.text(
    0.5, 0.13, "", transform=ax_inv.transAxes, ha="center", va="center",
    fontsize=10.5, fontweight="bold", color="#fde68a",
    bbox=dict(boxstyle="round,pad=0.45", facecolor="#1e1b4b", edgecolor="#fbbf24", alpha=0.0), zorder=8
)

# ==========================================
# 3. CẬP NHẬT HOẠT ẢNH 4 GIAI ĐOẠN + GIỮ CUỐI
# ==========================================
FPS = 30
FRAMES_PER_STAGE = [55, 85, 105, 65]
N_HOLD = 75
TOTAL_FRAMES = sum(FRAMES_PER_STAGE) + N_HOLD
STAGE_NAMES = [
    "Giai đoạn 1: Rơi tự do (v₀ = 0.72 v₁ < v₁)",
    "Giai đoạn 2: Quỹ đạo tròn (v₀ = v₁) — v⃗ ⊥ F⃗g",
    "Giai đoạn 3: Quỹ đạo Elip Kepler (v₁ < v₀ < v₂)",
    "Giai đoạn 4: Vận tốc thoát ly (v₀ ≥ v₂ = √2 v₁)",
]

def update(frame):
    # Xác định giai đoạn hiện tại
    cum = 0
    active_stage = 3
    local_u = 1.0
    is_hold = frame >= sum(FRAMES_PER_STAGE)
    if not is_hold:
        for s_idx, n_f in enumerate(FRAMES_PER_STAGE):
            if frame < cum + n_f:
                active_stage = s_idx
                local_u = (frame - cum) / max(1, n_f - 1)
                break
            cum += n_f

    for idx, (_, pts, vels, rs, _) in enumerate(trajectories):
        if idx < active_stage or is_hold:
            trail_lines[idx].set_data(pts[:, 0], pts[:, 1])
            glow_lines[idx].set_data(pts[:, 0], pts[:, 1])
            body_dots[idx].set_data([pts[-1, 0]], [pts[-1, 1]])
        elif idx == active_stage:
            k = max(1, int(local_u * (len(pts) - 1)))
            trail_lines[idx].set_data(pts[: k + 1, 0], pts[: k + 1, 1])
            glow_lines[idx].set_data(pts[: k + 1, 0], pts[: k + 1, 1])
            p_cur = pts[k]
            v_cur = vels[k]
            r_cur = rs[k]
            body_dots[idx].set_data([p_cur[0]], [p_cur[1]])

            # Hiển thị vector v (xanh lá) và F_g (đỏ) trên vật đang bay
            v_scale = 0.55
            f_vec = (-p_cur / (r_cur ** 3)) * 0.72
            quiv_v.set_offsets([p_cur])
            quiv_v.set_UVC([v_cur[0] * v_scale], [v_cur[1] * v_scale])
            quiv_f.set_offsets([p_cur])
            quiv_f.set_UVC([f_vec[0]], [f_vec[1]])

            # Đồng bộ điểm chạy trên đồ thị nghịch đảo bình phương
            probe_dot.set_data([r_cur], [g_surface / (r_cur ** 2)])
        else:
            trail_lines[idx].set_data([], [])
            glow_lines[idx].set_data([], [])
            body_dots[idx].set_data([], [])

    if is_hold:
        stage_banner.set_text("Thống nhất: Quả táo rơi và Mặt Trăng tuân theo cùng 1 định luật 1/r²")
        formula_box.set_text(r"$F = G\frac{M m}{r^2} \quad | \quad \frac{a_{\mathrm{Moon}}}{g} = \frac{1}{60^2} = \frac{1}{3600}$")
        formula_box.get_bbox_patch().set_alpha(0.9)
    else:
        stage_banner.set_text(STAGE_NAMES[active_stage])
        formula_box.set_text("")
        formula_box.get_bbox_patch().set_alpha(0.0)

    return (*trail_lines, *glow_lines, *body_dots, quiv_v, quiv_f, probe_dot, stage_banner, formula_box)

anim = FuncAnimation(fig, update, frames=TOTAL_FRAMES, interval=1000 / FPS, blit=False)
output_gif = "newton_universal_gravitation.gif"
anim.save(output_gif, writer=PillowWriter(fps=FPS))
print(f"Đã xuất hoạt ảnh Định luật Vạn vật Hấp dẫn thành công: {output_gif}")
plt.show()
`;

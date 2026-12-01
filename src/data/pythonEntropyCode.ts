export const PYTHON_ENTROPY_CODE = String.raw`"""
Chứng minh trực quan Định luật II Nhiệt động lực học (Ludwig Boltzmann, 1874):
  ΔS_hệ_cô_lập >= 0   và   Công thức Entropy Boltzmann: S = k_B · ln(Ω)

Mô phỏng Động lực học Phân tử (Molecular Dynamics) 2D cho N = 120 hạt khí lý tưởng
va chạm đàn hồi trong bình cô lập có vách ngăn khe mở ở giữa:
  - Trạng thái đầu (t = 0): Toàn bộ N hạt nằm bên ngăn trái (n_L = N, Ω = 1, S = 0).
  - Khi tiến triển (t > 0): Va chạm đàn hồi cặp đôi được vector hóa bằng ma trận NumPy.
  - Tính Entropy không thứ nguyên S/k_B = ln Ω(n_L) bằng xấp xỉ Stirling.

Thư viện: Chỉ sử dụng numpy và matplotlib.
"""

import numpy as np
import matplotlib.pyplot as plt
from matplotlib.animation import FuncAnimation, PillowWriter

# ==========================================
# 1. THAM SỐ MÔ PHỎNG & HÌNH HỌC BÌNH CÔ LẬP
# ==========================================
np.random.seed(1874)
N_PARTICLES = 120
WIDTH, HEIGHT = 2.0, 1.0          # Bình chuẩn hóa [0, 2] x [0, 1], giữ aspect='equal'
RADIUS = 0.017                    # Bán kính hạt phân tử
GATE_Y_MIN, GATE_Y_MAX = 0.32, 0.68  # Khe thông ở vách ngăn x = 1.0
DT = 0.0045
SUBSTEPS = 3

# Khởi tạo toàn bộ N hạt ở ngăn bên trái (Trạng thái trật tự cực cao, S = 0)
pos = np.empty((N_PARTICLES, 2), dtype=np.float64)
placed = 0
while placed < N_PARTICLES:
    cand = np.array([
        np.random.uniform(RADIUS + 0.03, 1.0 - RADIUS - 0.04),
        np.random.uniform(RADIUS + 0.03, HEIGHT - RADIUS - 0.03)
    ])
    if placed == 0 or np.all(np.linalg.norm(pos[:placed] - cand, axis=1) > 2.2 * RADIUS):
        pos[placed] = cand
        placed += 1

angles = np.random.uniform(0, 2 * np.pi, N_PARTICLES)
speeds = np.random.uniform(0.95, 1.55, N_PARTICLES)
vel = np.column_stack((speeds * np.cos(angles), speeds * np.sin(angles)))

# ==========================================
# 2. XẤP XỈ STIRLING & ĐƯỜNG CONG ln Ω(n_L)
# ==========================================
def stirling_ln_fact(m):
    """Xấp xỉ Stirling chính xác: ln(m!) ≈ m ln(m) - m + 0.5 ln(2πm)."""
    m = np.asarray(m, dtype=np.float64)
    out = np.zeros_like(m)
    mask = m > 1.0
    mm = m[mask]
    out[mask] = mm * np.log(mm) - mm + 0.5 * np.log(2.0 * np.pi * mm)
    return out

def boltzmann_ln_omega(n_left, n_total=N_PARTICLES):
    n_left = np.clip(n_left, 0, n_total)
    n_right = n_total - n_left
    ln_w = stirling_ln_fact(n_total) - stirling_ln_fact(n_left) - stirling_ln_fact(n_right)
    return np.maximum(0.0, ln_w)

n_grid = np.arange(0, N_PARTICLES + 1)
ln_omega_curve = boltzmann_ln_omega(n_grid)
S_MAX_THEORY = boltzmann_ln_omega(N_PARTICLES // 2)

# Các cặp chỉ số tam giác trên (i < j) để vector hóa va chạm cặp đôi
IDX_I, IDX_J = np.triu_indices(N_PARTICLES, k=1)

sim_time = 0.0
time_hist, entropy_hist = [0.0], [float(boltzmann_ln_omega(N_PARTICLES))]

def step_md():
    global sim_time
    sub_dt = DT / SUBSTEPS
    for _ in range(SUBSTEPS):
        sim_time += sub_dt
        prev_x = pos[:, 0].copy()
        pos[:] += vel * sub_dt

        # Va chạm đàn hồi với 4 thành bình ngoài
        hit_left = pos[:, 0] < RADIUS
        pos[hit_left, 0] = 2 * RADIUS - pos[hit_left, 0]
        vel[hit_left, 0] = np.abs(vel[hit_left, 0])

        hit_right = pos[:, 0] > WIDTH - RADIUS
        pos[hit_right, 0] = 2 * (WIDTH - RADIUS) - pos[hit_right, 0]
        vel[hit_right, 0] = -np.abs(vel[hit_right, 0])

        hit_bot = pos[:, 1] < RADIUS
        pos[hit_bot, 1] = 2 * RADIUS - pos[hit_bot, 1]
        vel[hit_bot, 1] = np.abs(vel[hit_bot, 1])

        hit_top = pos[:, 1] > HEIGHT - RADIUS
        pos[hit_top, 1] = 2 * (HEIGHT - RADIUS) - pos[hit_top, 1]
        vel[hit_top, 1] = -np.abs(vel[hit_top, 1])

        # Va chạm với vách ngăn ở giữa (x = 1.0) ngoài vùng khe mở
        outside_gate = (pos[:, 1] < GATE_Y_MIN + RADIUS) | (pos[:, 1] > GATE_Y_MAX - RADIUS)
        wall_l = outside_gate & (prev_x <= 1.0 - RADIUS) & (pos[:, 0] > 1.0 - RADIUS)
        pos[wall_l, 0] = 1.0 - RADIUS
        vel[wall_l, 0] = -np.abs(vel[wall_l, 0])

        wall_r = outside_gate & (prev_x >= 1.0 + RADIUS) & (pos[:, 0] < 1.0 + RADIUS)
        pos[wall_r, 0] = 1.0 + RADIUS
        vel[wall_r, 0] = np.abs(vel[wall_r, 0])

        # Va chạm đàn hồi cặp đôi được vector hóa bằng NumPy
        delta = pos[IDX_J] - pos[IDX_I]
        dist_sq = np.sum(delta * delta, axis=1)
        min_d = 2.0 * RADIUS
        hits = np.where((dist_sq < min_d * min_d) & (dist_sq > 1e-12))[0]

        for k in hits:
            i, j = IDX_I[k], IDX_J[k]
            d_vec = pos[j] - pos[i]
            dist = np.hypot(d_vec[0], d_vec[1])
            if dist >= min_d or dist < 1e-10:
                continue
            n_hat = d_vec / dist
            overlap = 0.5 * (min_d - dist)
            pos[i] -= overlap * n_hat
            pos[j] += overlap * n_hat

            vn = np.dot(vel[i] - vel[j], n_hat)
            if vn > 0.0:
                vel[i] -= vn * n_hat
                vel[j] += vn * n_hat

# ==========================================
# 3. ĐỒ HỌA 3 KHUNG TRỰC QUAN (DARK MODE)
# ==========================================
plt.style.use("dark_background")
fig = plt.figure(figsize=(13.6, 7.6), dpi=120)
fig.patch.set_facecolor("#070b14")
gs = fig.add_gridspec(2, 2, width_ratios=[1.35, 1.0], hspace=0.32, wspace=0.20,
                      left=0.05, right=0.96, top=0.82, bottom=0.09)

ax_box = fig.add_subplot(gs[:, 0])
ax_ent = fig.add_subplot(gs[0, 1])
ax_omega = fig.add_subplot(gs[1, 1])

fig.suptitle(
    r"Định luật II Nhiệt động lực học (Boltzmann, 1874):  $\Delta S_{\mathrm{cô\ lập}} \geq 0$   &   $S = k_B \ln \Omega$",
    fontsize=13, fontweight="bold", color="#f8fafc", y=0.955
)
status_txt = fig.text(
    0.50, 0.885, "", ha="center", va="center",
    fontsize=9.5, fontfamily="monospace", color="#fde68a",
    bbox=dict(boxstyle="round,pad=0.35", facecolor="#0f172a", edgecolor="#38bdf8", alpha=0.95)
)

# --- KHUNG TRÁI: HỘP ĐỘNG LỰC HỌC PHÂN TỬ 2D ---
ax_box.set_facecolor("#0b1120")
ax_box.set_xlim(-0.04, WIDTH + 0.04)
ax_box.set_ylim(-0.04, HEIGHT + 0.04)
ax_box.set_aspect("equal")  # Giữ đúng tỷ lệ hình học để va chạm không bị méo
ax_box.set_xticks([])
ax_box.set_yticks([])
ax_box.set_title("1. Mô phỏng Động lực học Phân tử (N = 120 hạt va chạm đàn hồi)", fontsize=10.5, color="#e2e8f0", pad=8)

# Vẽ khung bình cô lập và vách ngăn có khe mở
ax_box.plot([0, WIDTH, WIDTH, 0, 0], [0, 0, HEIGHT, HEIGHT, 0], color="#64748b", lw=2.5)
ax_box.plot([1.0, 1.0], [0.0, GATE_Y_MIN], color="#f59e0b", lw=3.0)
ax_box.plot([1.0, 1.0], [GATE_Y_MAX, HEIGHT], color="#f59e0b", lw=3.0)
ax_box.text(0.50, 0.94, "Ngăn Trái", ha="center", fontsize=9.5, color="#38bdf8", fontweight="bold")
ax_box.text(1.50, 0.94, "Ngăn Phải", ha="center", fontsize=9.5, color="#34d399", fontweight="bold")

scat = ax_box.scatter(pos[:, 0], pos[:, 1], s=88, c=np.linalg.norm(vel, axis=1),
                      cmap="turbo", vmin=0.6, vmax=2.0, edgecolors="#f8fafc", linewidths=0.45)

# --- KHUNG TRÊN PHẢI: TIẾN TRIỂN ENTROPY S(t)/k_B THEO THỜI GIAN ---
ax_ent.set_facecolor("#0b1120")
ax_ent.set_xlim(0, 6.5)
ax_ent.set_ylim(-3, S_MAX_THEORY * 1.15)
ax_ent.grid(True, color="#1e293b", lw=0.6)
ax_ent.axhline(S_MAX_THEORY, color="#34d399", ls="--", lw=1.3,
               label=fr"$S_{{\max}}/k_B \approx N\ln 2 \approx {S_MAX_THEORY:.1f}$")
ax_ent.set_xlabel("Thời gian t", color="#cbd5e1", fontsize=9)
ax_ent.set_ylabel(r"Entropy $S(t)/k_B = \ln \Omega$", color="#38bdf8", fontsize=9)
ax_ent.set_title("2. Mũi tên Thời gian: Entropy S(t) tự phát tăng tiến", fontsize=10, color="#e2e8f0", pad=6)
(line_ent,) = ax_ent.plot(time_hist, entropy_hist, color="#38bdf8", lw=2.2)
ax_ent.legend(loc="lower right", facecolor="#0f172a", edgecolor="#334155", fontsize=8.5)

# --- KHUNG DƯỚI PHẢI: ĐƯỜNG CONG TRẠNG THÁI VI MÔ ln Ω(n_L) ---
ax_omega.set_facecolor("#0b1120")
ax_omega.set_xlim(-3, N_PARTICLES + 3)
ax_omega.set_ylim(-3, S_MAX_THEORY * 1.15)
ax_omega.grid(True, color="#1e293b", lw=0.6)
ax_omega.plot(n_grid, ln_omega_curve, color="#fb923c", lw=2.0, label=r"$\ln \Omega(n_L) = \ln \binom{N}{n_L}$")
ax_omega.fill_between(n_grid, 0, ln_omega_curve, color="#ea580c", alpha=0.16)
ax_omega.axvline(N_PARTICLES // 2, color="#34d399", ls=":", lw=1.2)
(dot_omega,) = ax_omega.plot([N_PARTICLES], [0.0], "o", color="#facc15", ms=9.5,
                             markeredgecolor="#ffffff", markeredgewidth=1.2, label="Trạng thái hiện tại")
ax_omega.set_xlabel(r"Số hạt ở ngăn trái $n_L$", color="#cbd5e1", fontsize=9)
ax_omega.set_ylabel(r"$\ln \Omega(n_L)$", color="#fb923c", fontsize=9)
ax_omega.set_title(r"3. Đỉnh núi Thống kê: Trật tự ($n_L=N$) → Cân bằng ($n_L=N/2$)", fontsize=10, color="#e2e8f0", pad=6)
ax_omega.legend(loc="lower center", facecolor="#0f172a", edgecolor="#334155", fontsize=8.5)

# ==========================================
# 4. CẬP NHẬT HOẠT ẢNH
# ==========================================
TOTAL_FRAMES = 180
STEPS_PER_FRAME = 7
FPS = 24

def format_omega(ln_w):
    if ln_w < 0.05:
        return "1"
    log10_w = ln_w / np.log(10.0)
    exp = int(np.floor(log10_w))
    mant = 10.0 ** (log10_w - exp)
    return f"{mant:.2f}×10^{exp}"

def update(_frame):
    for _ in range(STEPS_PER_FRAME):
        step_md()

    n_left = int(np.sum(pos[:, 0] < 1.0))
    n_right = N_PARTICLES - n_left
    s_cur = float(boltzmann_ln_omega(n_left))

    time_hist.append(sim_time)
    entropy_hist.append(s_cur)

    scat.set_offsets(pos)
    scat.set_array(np.linalg.norm(vel, axis=1))

    line_ent.set_data(time_hist, entropy_hist)
    if sim_time > ax_ent.get_xlim()[1] * 0.92:
        ax_ent.set_xlim(0, sim_time * 1.25)

    dot_omega.set_data([n_left], [s_cur])

    status_txt.set_text(
        f"n_L = {n_left:3d}  |  n_R = {n_right:3d}  |  Ω ≈ {format_omega(s_cur)}  |  S/k_B = {s_cur:5.2f} / {S_MAX_THEORY:.1f}  |  P(quay về) = (1/2)^{N_PARTICLES}"
    )
    return scat, line_ent, dot_omega, status_txt

anim = FuncAnimation(fig, update, frames=TOTAL_FRAMES, interval=1000 / FPS, blit=False)
output_gif = "boltzmann_entropy_2nd_law.gif"
anim.save(output_gif, writer=PillowWriter(fps=FPS))
print(f"Đã xuất hoạt ảnh Định luật II Nhiệt động lực học thành công: {output_gif}")
plt.show()
`;

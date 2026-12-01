export const PYTHON_MAXWELL_CODE = String.raw`"""
Chứng minh trực quan Các phương trình Maxwell (James Clerk Maxwell, 1865):
  1. ∇·E = ρ/ε₀                (Định luật Gauss cho Điện trường)
  2. ∇·B = 0                   (Định luật Gauss cho Từ trường - không có đơn cực từ)
  3. ∇×E = -∂B/∂t              (Định luật Cảm ứng Faraday)
  4. ∇×B = μ₀J + μ₀ε₀ ∂E/∂t    (Định luật Ampère-Maxwell với Dòng dịch chuyển)

Từ (3) và (4) trong chân không (ρ = 0, J = 0):
  ∇×(∇×E) = -∂(∇×B)/∂t  =>  ∇²E = μ₀ε₀ ∂²E/∂t²  =>  c = 1 / √(μ₀ε₀) ≈ 3×10⁸ m/s

Phương pháp số: Lưới xen kẽ Yee FDTD 1D (E_y và cB_z vuông góc nhau)
kèm biên hấp thụ Mur và lăng kính điện môi (n = 1.5) ở nửa phải.
Thư viện: Chỉ sử dụng numpy và matplotlib.
"""

import numpy as np
import matplotlib.pyplot as plt
from matplotlib.animation import FuncAnimation, PillowWriter

# ==========================================
# 1. THIẾT LẬP LƯỚI YEE FDTD 1D
# ==========================================
NX = 240
SC = 0.85               # Hệ số Courant: c0 * dt / dx = 0.85
SRC_IDX = 38            # Vị trí anten lưỡng cực dao động
SLAB_START = 142        # Bắt đầu khối điện môi (n = 1.5, eps_r = 2.25)

x = np.arange(NX, dtype=np.float64)
eps_r = np.ones(NX, dtype=np.float64)
eps_r[SLAB_START:] = 2.25  # Ánh sáng đi vào thủy tinh chậm lại v = c / 1.5

ey = np.zeros(NX, dtype=np.float64)
bz = np.zeros(NX, dtype=np.float64)

k_L = (SC - 1.0) / (SC + 1.0)
c_R = 1.0 / np.sqrt(eps_r[-1])
s_R = SC * c_R
k_R = (s_R - 1.0) / (s_R + 1.0)

sim_time = 0.0
OMEGA = 0.16

def step_fdtd(n_steps):
    global sim_time
    for step in range(n_steps):
        sim_time += SC
        e0_prev, e1_prev = ey[0], ey[1]
        en1_prev, en2_prev = ey[-1], ey[-2]

        # Định luật Faraday: ∂B_z/∂t = -∂E_y/∂x
        bz[:-1] -= SC * (ey[1:] - ey[:-1])

        # Định luật Ampère-Maxwell (Dòng dịch chuyển ε·∂E_y/∂t = -∂B_z/∂x)
        ey[1:-1] -= (SC / eps_r[1:-1]) * (bz[1:-1] - bz[:-2])

        # Anten lưỡng cực bức xạ sóng điện từ hình sin
        ey[SRC_IDX] += 0.24 * np.sin(OMEGA * sim_time)

        # Biên hấp thụ Mur bậc 1
        ey[0] = e1_prev + k_L * (ey[1] - e0_prev)
        ey[-1] = en2_prev + k_R * (ey[-2] - en1_prev)

    return ey, bz, ey * bz

# ==========================================
# 2. ĐỒ HỌA 2 KHUNG ĐỒNG BỘ (3D E⊥B & 2D FDTD)
# ==========================================
plt.style.use("dark_background")
fig = plt.figure(figsize=(13.2, 8.2), dpi=120)
fig.patch.set_facecolor("#070b14")

ax3d = fig.add_subplot(2, 1, 1, projection="3d")
ax2d = fig.add_subplot(2, 1, 2)
plt.subplots_adjust(hspace=0.25, top=0.84, bottom=0.08, left=0.06, right=0.96)

fig.suptitle(
    r"Phương trình Maxwell (1865): $\nabla\times\vec{E}=-\frac{\partial\vec{B}}{\partial t}$,  $\nabla\times\vec{B}=\mu_0\varepsilon_0\frac{\partial\vec{E}}{\partial t}$  $\Rightarrow$  $c=\frac{1}{\sqrt{\mu_0\varepsilon_0}}$",
    fontsize=12.5, fontweight="bold", color="#f8fafc", y=0.96
)

# --- KHUNG TRÊN (3D): SÓNG ĐIỆN TỪ NGANG TRỰC GIAO E ⊥ B ⊥ k ---
ax3d.set_facecolor("#070b14")
ax3d.set_xlim(0, NX)
ax3d.set_ylim(-1.35, 1.35)
ax3d.set_zlim(-1.35, 1.35)
ax3d.view_init(elev=22, azim=-62)
ax3d.set_xlabel("Phương truyền sóng x", color="#cbd5e1", labelpad=6)
ax3d.set_ylabel("Từ trường B_z (Y)", color="#fb923c", labelpad=6)
ax3d.set_zlabel("Điện trường E_y (Z)", color="#38bdf8", labelpad=6)
ax3d.set_title("1. Sóng Điện từ 3D: Điện trường E (Cyan) vuông góc Từ trường B (Cam)", fontsize=10.5, color="#e2e8f0", pad=4)

zeros = np.zeros(NX)
ax3d.plot([0, NX], [0, 0], [0, 0], color="#475569", lw=1.2)
(line_e3d,) = ax3d.plot(x, zeros, ey, color="#38bdf8", lw=2.3, label="Điện trường E")
(line_b3d,) = ax3d.plot(x, bz, zeros, color="#fb923c", lw=2.3, label="Từ trường B")
ax3d.legend(loc="upper left", facecolor="#0f172a", edgecolor="#334155", fontsize=8.5)

# Vẽ các nan vector E và B thưa để thấy rõ góc 90 độ
Q_IDX = np.arange(8, NX - 6, 6)
stem_e_lines = [ax3d.plot([xi, xi], [0, 0], [0, 0], color="#38bdf8", lw=1.0, alpha=0.55)[0] for xi in Q_IDX]
stem_b_lines = [ax3d.plot([xi, xi], [0, 0], [0, 0], color="#fb923c", lw=1.0, alpha=0.55)[0] for xi in Q_IDX]

# --- KHUNG DƯỚI (2D): MẶT CẮT FDTD & THÔNG LƯỢNG POYNTING S = E × B ---
ax2d.set_facecolor("#0b1120")
ax2d.set_xlim(0, NX)
ax2d.set_ylim(-1.35, 1.35)
ax2d.grid(True, color="#1e293b", lw=0.6)
ax2d.axvspan(SLAB_START, NX, color="#1e3a8a", alpha=0.25, label="Điện môi thủy tinh (n = 1.5, v = c/1.5)")
ax2d.axvline(SRC_IDX, color="#facc15", ls=":", lw=1.3, label="Anten phát sóng")
ax2d.set_xlabel("Tọa độ không gian x", color="#cbd5e1")
ax2d.set_ylabel("Biên độ chuẩn hóa", color="#cbd5e1")
ax2d.set_title("2. Mặt cắt FDTD theo thời gian: E_y, cB_z & Năng lượng Poynting S_x = E_y·B_z", fontsize=10.5, color="#e2e8f0", pad=6)

(line_e2d,) = ax2d.plot(x, ey, color="#38bdf8", lw=2.0, label="E_y(x,t)")
(line_b2d,) = ax2d.plot(x, bz, color="#fb923c", lw=1.8, ls="--", label="c·B_z(x,t)")
(line_s2d,) = ax2d.plot(x, ey * bz, color="#34d399", lw=1.5, alpha=0.85, label="Poynting S_x")
ax2d.legend(loc="upper right", ncol=3, facecolor="#0f172a", edgecolor="#334155", fontsize=8)

status_txt = fig.text(
    0.50, 0.895, "", ha="center", va="center",
    fontsize=9.5, fontfamily="monospace", color="#fde68a",
    bbox=dict(boxstyle="round,pad=0.3", facecolor="#0f172a", edgecolor="#38bdf8", alpha=0.95)
)

# ==========================================
# 3. CẬP NHẬT HOẠT ẢNH
# ==========================================
STEPS_PER_FRAME = 4
TOTAL_FRAMES = 140
FPS = 24

def update(_frame):
    e_c, b_c, s_c = step_fdtd(STEPS_PER_FRAME)

    line_e3d.set_data(x, zeros)
    line_e3d.set_3d_properties(e_c)
    line_b3d.set_data(x, b_c)
    line_b3d.set_3d_properties(zeros)

    for k, xi in enumerate(Q_IDX):
        stem_e_lines[k].set_data([xi, xi], [0, 0])
        stem_e_lines[k].set_3d_properties([0, e_c[xi]])
        stem_b_lines[k].set_data([xi, xi], [0, b_c[xi]])
        stem_b_lines[k].set_3d_properties([0, 0])

    line_e2d.set_data(x, e_c)
    line_b2d.set_data(x, b_c)
    line_s2d.set_data(x, s_c)

    status_txt.set_text(
        f"c·t = {sim_time:5.1f}  |  Chân không: v = c (n = 1.0)  |  Điện môi: v = c/1.5 (Bước sóng λ co 1.5×)"
    )
    return line_e3d, line_b3d, line_e2d, line_b2d, line_s2d, status_txt

anim = FuncAnimation(fig, update, frames=TOTAL_FRAMES, interval=1000 / FPS, blit=False)
output_gif = "maxwell_em_wave.gif"
anim.save(output_gif, writer=PillowWriter(fps=FPS))
print(f"Đã xuất hoạt ảnh Sóng Điện từ Maxwell thành công: {output_gif}")
plt.show()
`;

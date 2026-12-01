export const PYTHON_NAVIER_STOKES_CODE = String.raw`"""
Chứng minh trực quan Phương trình Navier-Stokes không nén được (1845):
  ρ(∂u/∂t + (u·∇)u) = -∇p + μ∇²u,   ∇·u = 0

Giải nghĩa vật lý từng số hạng từ Định luật II Newton (F = m·a):
  • ρ(∂u/∂t + (u·∇)u) = ρ Du/Dt : Gia tốc toàn phần của phần tử chất lưu
                                   (biến thiên cục bộ + gia tốc đối lưu).
  • -∇p                          : Lực đẩy do chênh lệch áp suất (cao → thấp).
  • μ∇²u                         : Lực ma sát nhớt khuếch tán động lượng.
  • ∇·u = 0                      : Bảo toàn khối lượng (chất lưu không nén được).

Phương pháp số: Lattice Boltzmann D2Q9 (LBM) vector hóa hoàn toàn bằng NumPy
mô phỏng Con đường xoáy Kármán qua trụ tròn tại Re ≈ 120.
Thư viện: Chỉ sử dụng numpy và matplotlib.
"""

import numpy as np
import matplotlib.pyplot as plt
from matplotlib.patches import Circle
from matplotlib.animation import FuncAnimation, PillowWriter

# ==========================================
# 1. THÔNG SỐ HÌNH HỌC & LƯỚI LBM D2Q9
# ==========================================
NX, NY = 240, 84
CX_OBS, CY_OBS = 56, NY * 0.5 - 0.35  # Lệch 0.35 ô lưới kích thích tách xoáy tự nhiên
R_OBS = 9.0
D_OBS = 2.0 * R_OBS
U0 = 0.105
REYNOLDS = 120.0

NU = (U0 * D_OBS) / REYNOLDS          # Độ nhớt động học
TAU = 3.0 * NU + 0.5                  # Thời gian hồi phục BGK
INV_TAU = 1.0 / TAU

# 9 vận tốc rời rạc D2Q9
CX = np.array([0, 1, 0, -1, 0, 1, -1, -1, 1])
CY = np.array([0, 0, 1, 0, -1, 1, 1, -1, -1])
W = np.array([4/9, 1/9, 1/9, 1/9, 1/9, 1/36, 1/36, 1/36, 1/36])
OPP = np.array([0, 3, 4, 1, 2, 7, 8, 5, 6])

yy, xx = np.mgrid[0:NY, 0:NX]
SOLID = ((xx - CX_OBS) ** 2 + (yy - CY_OBS) ** 2) <= R_OBS ** 2

def equilibrium(rho, ux, uy):
    u2 = 1.5 * (ux ** 2 + uy ** 2)
    feq = np.empty((9, NY, NX), dtype=np.float64)
    for i in range(9):
        cu = CX[i] * ux + CY[i] * uy
        feq[i] = rho * W[i] * (1.0 + 3.0 * cu + 4.5 * cu ** 2 - u2)
    return feq

# Khởi tạo trường đồng nhất kèm nhiễu nhẹ khởi phát mất ổn định tầng
ux0 = np.where(SOLID, 0.0, U0)
uy0 = np.where(SOLID, 0.0, 0.002 * np.sin(2.0 * np.pi * yy / NY) * np.exp(-((xx - CX_OBS - 12) / 18.0) ** 2))
rho0 = np.ones((NY, NX), dtype=np.float64)
f = equilibrium(rho0, ux0, uy0)

sim_step = 0

def step_lbm(n_steps):
    global f, sim_step
    for _ in range(n_steps):
        sim_step += 1
        rho = np.sum(f, axis=0)
        ux = np.tensordot(CX, f, axes=(0, 0)) / rho
        uy = np.tensordot(CY, f, axes=(0, 0)) / rho

        # Va chạm BGK & Phản xạ bounce-back trên bề mặt trụ tròn
        feq = equilibrium(rho, ux, uy)
        f_star = f - INV_TAU * (f - feq)
        for i in range(9):
            f_star[i, SOLID] = f[OPP[i], SOLID]

        # Lan truyền (Streaming) bằng phép dịch mảng vector hóa np.roll
        for i in range(1, 9):
            f[i] = np.roll(f_star[i], shift=(CY[i], CX[i]), axis=(0, 1))
        f[0] = f_star[0]

        # Thành trên/dưới trượt tự do (Free-slip)
        f[[2, 5, 6], 0, :] = f[[4, 8, 7], 0, :]
        f[[4, 7, 8], -1, :] = f[[2, 6, 5], -1, :]

        # Biên ra (Outlet): gradient bằng 0 cho phép xoáy thoát mượt
        f[[3, 6, 7], :, -1] = f[[3, 6, 7], :, -2]

        # Biên vào (Inlet Zou-He): vận tốc không đổi (U0, 0)
        rho_in = (f[0, :, 0] + f[2, :, 0] + f[4, :, 0] + 2.0 * (f[3, :, 0] + f[6, :, 0] + f[7, :, 0])) / (1.0 - U0)
        f[1, :, 0] = f[3, :, 0] + (2.0 / 3.0) * rho_in * U0
        f[5, :, 0] = f[7, :, 0] - 0.5 * (f[2, :, 0] - f[4, :, 0]) + (1.0 / 6.0) * rho_in * U0
        f[8, :, 0] = f[6, :, 0] + 0.5 * (f[2, :, 0] - f[4, :, 0]) + (1.0 / 6.0) * rho_in * U0

    rho = np.sum(f, axis=0)
    ux = np.where(SOLID, 0.0, np.tensordot(CX, f, axes=(0, 0)) / rho)
    uy = np.where(SOLID, 0.0, np.tensordot(CY, f, axes=(0, 0)) / rho)
    speed = np.hypot(ux, uy)
    vorticity = np.gradient(uy, axis=1) - np.gradient(ux, axis=0)
    vorticity[SOLID] = 0.0
    return ux, uy, speed, vorticity

# Chạy trước 500 bước để thiết lập điểm hãm và lớp biên sắp tách xoáy Kármán
ux, uy, speed, vorticity = step_lbm(500)

# ==========================================
# 2. THIẾT LẬP 2 KHUNG ĐỒ HỌA ĐỒNG BỘ
# ==========================================
plt.style.use("dark_background")
fig, (ax_vort, ax_vel) = plt.subplots(2, 1, figsize=(12.4, 7.6), dpi=125)
fig.patch.set_facecolor("#070b14")
plt.subplots_adjust(hspace=0.30, top=0.83, bottom=0.07, left=0.06, right=0.92)

fig.suptitle(
    r"Phương trình Navier–Stokes (1845): $\rho\left(\frac{\partial \vec{u}}{\partial t} + (\vec{u}\cdot\nabla)\vec{u}\right) = -\nabla p + \mu\nabla^2\vec{u}$  ($\nabla\cdot\vec{u}=0$)",
    fontsize=13, fontweight="bold", color="#f8fafc", y=0.96
)

info_banner = fig.text(
    0.50, 0.895, "", ha="center", va="center",
    fontsize=9.5, fontfamily="monospace", color="#fde68a",
    bbox=dict(boxstyle="round,pad=0.32", facecolor="#0f172a", edgecolor="#38bdf8", alpha=0.95)
)

# --- KHUNG TRÊN: ĐỘ XOÁY ω = ∂v/∂x - ∂u/∂y ---
ax_vort.set_aspect("equal")  # Giữ đúng tỷ lệ hình học để trụ tròn không bị méo
ax_vort.set_title(r"1. Trường Độ xoáy $\omega = \nabla \times \vec{u}$ — Con đường xoáy Kármán (Xanh: −ω, Đỏ: +ω)", fontsize=10.5, color="#e2e8f0", pad=6)
ax_vort.set_ylabel("y", color="#94a3b8")
im_vort = ax_vort.imshow(vorticity, cmap="RdBu_r", origin="lower", vmin=-0.028, vmax=0.028, interpolation="bilinear")
cbar_v = fig.colorbar(im_vort, ax=ax_vort, fraction=0.022, pad=0.02)
cbar_v.set_label(r"Độ xoáy $\omega$", color="#cbd5e1", fontsize=9)
ax_vort.add_patch(Circle((CX_OBS, CY_OBS), R_OBS, facecolor="#1e293b", edgecolor="#f8fafc", lw=1.4, zorder=6))

# --- KHUNG DƯỚI: VẬN TỐC |u| & VECTOR QUIVER ---
ax_vel.set_aspect("equal")
ax_vel.set_title(r"2. Độ lớn Vận tốc $|\vec{u}|$ & Vector dòng chảy (Vùng hãm áp cao trước mũi, tăng tốc hai sườn)", fontsize=10.5, color="#e2e8f0", pad=6)
ax_vel.set_xlabel("x (Lưới ống gió 2D)", color="#94a3b8")
ax_vel.set_ylabel("y", color="#94a3b8")
im_vel = ax_vel.imshow(speed / U0, cmap="inferno", origin="lower", vmin=0.0, vmax=1.55, interpolation="bilinear")
cbar_u = fig.colorbar(im_vel, ax=ax_vel, fraction=0.022, pad=0.02)
cbar_u.set_label(r"$|\vec{u}| / U_0$", color="#cbd5e1", fontsize=9)
ax_vel.add_patch(Circle((CX_OBS, CY_OBS), R_OBS, facecolor="#1e293b", edgecolor="#38bdf8", lw=1.4, zorder=6))

QX, QY = np.meshgrid(np.arange(8, NX - 4, 10), np.arange(6, NY - 4, 9))
quiv = ax_vel.quiver(QX, QY, ux[QY, QX], uy[QY, QX], color="#e2e8f0", alpha=0.78, scale=2.2, width=0.0022, zorder=5)

# ==========================================
# 3. CẬP NHẬT HOẠT ẢNH
# ==========================================
STEPS_PER_FRAME = 26
TOTAL_FRAMES = 140
FPS = 24

def update(_frame):
    ux_c, uy_c, spd_c, vort_c = step_lbm(STEPS_PER_FRAME)
    im_vort.set_data(vort_c)
    im_vel.set_data(spd_c / U0)
    quiv.set_UVC(ux_c[QY, QX], uy_c[QY, QX])

    t_star = sim_step * U0 / D_OBS
    info_banner.set_text(
        f"Re = {REYNOLDS:.0f}   |   Bước t = {sim_step:4d} (t* = {t_star:4.1f})   |   "
        f"Quán tính ρ(u·∇)u  ↔  Áp suất −∇p  ↔  Nhớt μ∇²u"
    )
    return im_vort, im_vel, quiv, info_banner

anim = FuncAnimation(fig, update, frames=TOTAL_FRAMES, interval=1000 / FPS, blit=False)
output_gif = "navier_stokes_karman.gif"
anim.save(output_gif, writer=PillowWriter(fps=FPS))
print(f"Đã xuất hoạt ảnh Con đường xoáy Kármán thành công: {output_gif}")
plt.show()
`;

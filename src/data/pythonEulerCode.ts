export const PYTHON_EULER_CODE = String.raw`"""
Chứng minh trực quan Đơn vị ảo i (i^2 = -1) và Công thức Euler: e^(iθ) = cos(θ) + i*sin(θ)
Bản chất hình học: Nhân với i là phép quay 90° (π/2 rad) ngược chiều kim đồng hồ.
Quay liên tục e^(iωt) tạo ra đồng thời sóng Cosin (phần thực) và sóng Sin (phần ảo).
Thư viện: Chỉ sử dụng numpy và matplotlib.
"""

import numpy as np
import matplotlib.pyplot as plt
from matplotlib.patches import Arc, ConnectionPatch
from matplotlib.animation import FuncAnimation, PillowWriter

# ==========================================
# 1. CẤU HÌNH THAM SỐ & KỊCH BẢN 2 GIAI ĐOẠN
# ==========================================
FPS = 30
# Giai đoạn 1: 4 bước quay 90 độ (1 -> i -> -1 -> -i -> 1)
N_STEP_MOVE = 24
N_STEP_HOLD = 18
N_STAGE1 = 4 * (N_STEP_MOVE + N_STEP_HOLD)  # 168 khung hình (~5.6s)

# Giai đoạn 2: Quay liên tục Euler θ từ 0 -> 4π + giữ khung cuối
N_STAGE2 = 180                              # 6.0s
N_FINAL_HOLD = 75                           # 2.5s
TOTAL_FRAMES = N_STAGE1 + N_STAGE2 + N_FINAL_HOLD

def ease_in_out(t):
    return 4 * t**3 if t < 0.5 else 1 - (-2 * t + 2)**3 / 2

# ==========================================
# 2. THIẾT LẬP ĐỒ HỌA 2 KHUNG ĐỒNG BỘ
# ==========================================
plt.style.use("dark_background")
fig, (ax_arg, ax_wave) = plt.subplots(
    1, 2, figsize=(13.2, 6.0), dpi=125, gridspec_kw={"width_ratios": [1.0, 1.35]}
)
fig.patch.set_facecolor("#070b14")
plt.subplots_adjust(wspace=0.22, top=0.84, bottom=0.14, left=0.05, right=0.97)

fig.suptitle(
    r"Đơn vị ảo $i$ (Phép quay $90^\circ$) & Công thức Euler: $e^{i\theta} = \cos\theta + i\sin\theta$",
    fontsize=14, fontweight="bold", color="#f8fafc", y=0.95
)

# --- KHUNG TRÁI: MẶT PHẲNG PHỨC ARGAND (TỶ LỆ VUÔNG 1:1) ---
ax_arg.set_facecolor("#0b1120")
ax_arg.set_aspect("equal")
ax_arg.set_xlim(-1.55, 1.55)
ax_arg.set_ylim(-1.55, 1.55)

# Trục Thực (Re) và Trục Ảo (Im) + Đường tròn đơn vị R = 1
ax_arg.axhline(0, color="#475569", lw=1.3, zorder=1)
ax_arg.axvline(0, color="#475569", lw=1.3, zorder=1)
circle = plt.Circle((0, 0), 1.0, fill=False, edgecolor="#64748b", lw=1.6, ls="--", zorder=2)
ax_arg.add_patch(circle)

# Nhãn cố định tại 4 cực trên đường tròn đơn vị (đặt ngoài đường tròn để không chồng chéo)
cardinals = [
    (1.0, 0.0, r"$1$", (1.16, -0.10)),
    (0.0, 1.0, r"$i$", (-0.12, 1.18)),
    (-1.0, 0.0, r"$-1$", (-1.26, -0.10)),
    (0.0, -1.0, r"$-i$", (-0.15, -1.24)),
]
cardinal_dots = []
for cx, cy, label, (lx, ly) in cardinals:
    (dot,) = ax_arg.plot([cx], [cy], "o", color="#334155", markersize=8, zorder=4)
    ax_arg.text(lx, ly, label, color="#cbd5e1", fontsize=11.5, fontweight="bold", ha="center", va="center")
    cardinal_dots.append(dot)

# Vector quay, điểm đầu mút và các đường gióng vuông góc cos(θ), sin(θ)
vec_quiv = ax_arg.quiver([0], [0], [1], [0], color="#f8fafc", angles="xy", scale_units="xy", scale=1.0, width=0.016, zorder=6)
(tip_dot,) = ax_arg.plot([1], [0], "o", color="#fbbf24", markersize=9, markeredgecolor="#ffffff", zorder=7)
(proj_re_line,) = ax_arg.plot([], [], color="#38bdf8", lw=2.2, ls="--", zorder=5)   # Đường gióng xuống trục Thực (cosθ)
(proj_im_line,) = ax_arg.plot([], [], color="#fb923c", lw=2.2, ls="--", zorder=5)   # Đường gióng sang trục Ảo (sinθ)
(cos_bar,) = ax_arg.plot([], [], color="#38bdf8", lw=3.8, zorder=5)                 # Đoạn cosθ trên trục Thực
(sin_bar,) = ax_arg.plot([], [], color="#fb923c", lw=3.8, zorder=5)                 # Đoạn sinθ trên trục Ảo

arc_patch = Arc((0, 0), 0.55, 0.55, angle=0, theta1=0, theta2=0, color="#fbbf24", lw=2.4, zorder=4)
ax_arg.add_patch(arc_patch)

ax_arg.set_xlabel(r"Trục Thực ($\mathrm{Re}$)", fontsize=10.5, color="#38bdf8")
ax_arg.set_ylabel(r"Trục Ảo ($\mathrm{Im}$)", fontsize=10.5, color="#fb923c")
ax_arg.set_title("Mặt phẳng phức Argand (Đường tròn đơn vị)", fontsize=11, color="#e2e8f0", pad=10)
ax_arg.grid(True, color="#1e293b", lw=0.6)

eq_box = ax_arg.text(
    0.5, 0.94, "", transform=ax_arg.transAxes, ha="center", va="top",
    fontsize=10.5, fontweight="bold", color="#fde68a",
    bbox=dict(boxstyle="round,pad=0.35", facecolor="#0f172a", edgecolor="#fbbf24", alpha=0.92), zorder=9
)

# --- KHUNG PHẢI: HÌNH CHIẾU SÓNG SIN & COS THEO PHA θ ---
ax_wave.set_facecolor("#0b1120")
ax_wave.set_xlim(0, 4 * np.pi)
ax_wave.set_ylim(-1.55, 1.55)
ax_wave.axhline(0, color="#475569", lw=1.2, zorder=1)
ax_wave.set_xticks([0, np.pi, 2*np.pi, 3*np.pi, 4*np.pi])
ax_wave.set_xticklabels([r"$0$", r"$\pi$", r"$2\pi$", r"$3\pi$", r"$4\pi$"], color="#cbd5e1")
ax_wave.grid(True, color="#1e293b", lw=0.6)

(sin_line,) = ax_wave.plot([], [], color="#fb923c", lw=2.6, label=r"Phần ảo $\mathrm{Im}(e^{i\theta}) = \sin\theta$", zorder=5)
(cos_line,) = ax_wave.plot([], [], color="#38bdf8", lw=2.1, ls="-.", label=r"Phần thực $\mathrm{Re}(e^{i\theta}) = \cos\theta$", zorder=4)
(sin_dot,) = ax_wave.plot([], [], "o", color="#fb923c", markersize=8.5, markeredgecolor="#ffffff", zorder=7)
(cos_dot,) = ax_wave.plot([], [], "o", color="#38bdf8", markersize=7.5, markeredgecolor="#ffffff", zorder=6)

ax_wave.set_xlabel(r"Góc pha $\theta = \omega t$ (radian)", fontsize=10.5, color="#cbd5e1")
ax_wave.set_ylabel("Biên độ dao động", fontsize=10.5, color="#cbd5e1")
ax_wave.set_title(r"Hình chiếu tạo sóng điều hòa: $\sin\theta$ & $\cos\theta$", fontsize=11, color="#e2e8f0", pad=10)
ax_wave.legend(loc="upper right", facecolor="#0f172a", edgecolor="#334155", fontsize=9)

euler_banner = ax_wave.text(
    0.5, 0.10, "", transform=ax_wave.transAxes, ha="center", va="center",
    fontsize=11, fontweight="bold", color="#bae6fd",
    bbox=dict(boxstyle="round,pad=0.4", facecolor="#0f172a", edgecolor="#38bdf8", alpha=0.0), zorder=8
)

# Đường kết nối trực tiếp phần ảo Im(e^iθ) từ Mặt phẳng phức sang Sóng sin bên phải
bridge_line = ConnectionPatch(
    xyA=(1.0, 0.0), coordsA=ax_arg.transData,
    xyB=(0.0, 0.0), coordsB=ax_wave.transData,
    color="#fb923c", lw=1.6, ls=":", alpha=0.0, zorder=10
)
fig.add_artist(bridge_line)

# ==========================================
# 3. HÀM CẬP NHẬT HOẠT ẢNH
# ==========================================
STAGE1_EQS = [
    r"Bước 1: $1 \times i = i$  (Quay $90^\circ$)",
    r"Bước 2: $1 \times i \times i = i^2 = -1$  (Quay $180^\circ$)",
    r"Bước 3: $-1 \times i = -i$  (Quay $270^\circ$)",
    r"Bước 4: $(-i) \times i = 1$  (Quay đủ $360^\circ$)",
]

def update(frame):
    if frame < N_STAGE1:
        # --- GIAI ĐOẠN 1: CHỨNG MINH i^2 = -1 BẰNG PHÉP QUAY 90° ---
        step_len = N_STEP_MOVE + N_STEP_HOLD
        seg = frame // step_len
        local = frame % step_len
        u = ease_in_out(min(1.0, local / max(1, N_STEP_MOVE - 1)))
        theta = (seg + u) * (np.pi / 2.0)

        x, y = np.cos(theta), np.sin(theta)
        vec_quiv.set_UVC([x], [y])
        tip_dot.set_data([x], [y])
        arc_patch.theta2 = np.degrees(theta)

        # Tô sáng điểm dừng đã đạt tới
        for idx, dot in enumerate(cardinal_dots):
            reached = (idx <= seg) or (idx == seg + 1 and u > 0.92) or (seg == 3 and idx == 0 and u > 0.92)
            dot.set_color("#fbbf24" if reached else "#334155")

        proj_re_line.set_data([], [])
        proj_im_line.set_data([], [])
        cos_bar.set_data([], [])
        sin_bar.set_data([], [])
        sin_line.set_data([], [])
        cos_line.set_data([], [])
        sin_dot.set_data([], [])
        cos_dot.set_data([], [])
        bridge_line.set_alpha(0.0)

        eq_box.set_text(STAGE1_EQS[seg])
        euler_banner.set_text(r"Đơn vị ảo $i$ là toán tử quay $90^\circ$: $1 \xrightarrow{\times i} i \xrightarrow{\times i} i^2 = -1$")
        euler_banner.get_bbox_patch().set_alpha(0.85)
    else:
        # --- GIAI ĐOẠN 2: CÔNG THỨC EULER & TẠO SÓNG SIN/COS ---
        if frame < N_STAGE1 + N_STAGE2:
            u = (frame - N_STAGE1) / max(1, N_STAGE2 - 1)
            theta = u * 4.0 * np.pi
        else:
            theta = np.pi  # Giữ khung cuối tại θ = π để nổi bật e^(iπ) + 1 = 0

        x, y = np.cos(theta), np.sin(theta)
        vec_quiv.set_UVC([x], [y])
        tip_dot.set_data([x], [y])
        arc_patch.theta2 = np.degrees(theta % (2 * np.pi))

        # Đường gióng vuông góc cosθ & sinθ trên mặt phẳng phức
        proj_re_line.set_data([x, x], [0.0, y])
        proj_im_line.set_data([0.0, x], [y, y])
        cos_bar.set_data([0.0, x], [0.0, 0.0])
        sin_bar.set_data([0.0, 0.0], [0.0, y])

        wave_max = 4.0 * np.pi if frame >= N_STAGE1 + N_STAGE2 else theta
        th_arr = np.linspace(0.0, max(1e-3, wave_max), 320)
        sin_line.set_data(th_arr, np.sin(th_arr))
        cos_line.set_data(th_arr, np.cos(th_arr))
        sin_dot.set_data([theta], [y])
        cos_dot.set_data([theta], [x])

        # Kết nối đường gióng từ điểm (0, sinθ) bên trái sang (θ, sinθ) bên phải
        bridge_line.xy1 = (x, y)
        bridge_line.xy2 = (theta, y)
        bridge_line.set_alpha(0.85)

        if abs((theta % (2 * np.pi)) - np.pi) < 0.25 or frame >= N_STAGE1 + N_STAGE2:
            eq_box.set_text(r"$\theta = \pi \implies e^{i\pi} = -1 \iff e^{i\pi} + 1 = 0$")
        else:
            eq_box.set_text(rf"$e^{{i\theta}} = {x:+.2f} {y:+.2f}i$")

        euler_banner.set_text(r"$e^{i\theta} = \cos\theta + i\sin\theta$   |   $e^{i\pi} + 1 = 0$")
        euler_banner.get_bbox_patch().set_alpha(0.9)

    return (
        vec_quiv, tip_dot, arc_patch, *cardinal_dots,
        proj_re_line, proj_im_line, cos_bar, sin_bar,
        sin_line, cos_line, sin_dot, cos_dot, eq_box, euler_banner, bridge_line
    )

anim = FuncAnimation(fig, update, frames=TOTAL_FRAMES, interval=1000 / FPS, blit=False)
output_gif = "euler_complex_rotation.gif"
anim.save(output_gif, writer=PillowWriter(fps=FPS))
print(f"Đã xuất hoạt ảnh Chứng minh Số phức & Công thức Euler thành công: {output_gif}")
plt.show()
`;

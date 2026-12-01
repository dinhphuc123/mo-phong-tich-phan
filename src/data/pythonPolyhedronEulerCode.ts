export const PYTHON_POLYHEDRON_EULER_CODE = String.raw`"""
Chứng minh trực quan Công thức đa diện Euler: V - E + F = 2 (Leonhard Euler, 1751)
Phương pháp Cauchy / Euler:
  1. Khối đa diện lồi 3D ban đầu (Hình lập phương: V=8, E=12, F=6 => V-E+F = 2).
  2. Khoét bỏ 1 mặt (trở thành miền vô hạn bao ngoài nên F bảo toàn) & trải phẳng lập thể (Planar Graph).
  3. Rút gọn tôpô bảo toàn bất biến:
     - Thao tác A: Xóa cạnh ngăn cách 2 mặt (ΔE = -1, ΔF = -1, ΔV = 0 => Δχ = 0).
     - Thao tác B: Xóa đỉnh bậc 1 cùng cạnh nối (ΔV = -1, ΔE = -1, ΔF = 0 => Δχ = 0).
  4. Trạng thái tối giản: V = 1, E = 0, F = 1 => V - E + F = 1 - 0 + 1 = 2.

Thư viện: Chỉ sử dụng numpy và matplotlib.
"""

import numpy as np
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
from matplotlib.animation import FuncAnimation, PillowWriter

# ==========================================
# 1. XÂY DỰNG HÌNH LẬP PHƯƠNG 3D & CHIẾU PHẲNG
# ==========================================
# 8 đỉnh chuẩn hóa trên mặt cầu đơn vị
verts_3d = np.array([
    [-1, -1, -1],  # 0 (đáy)
    [ 1, -1, -1],  # 1 (đáy)
    [ 1,  1, -1],  # 2 (đáy)
    [-1,  1, -1],  # 3 (đáy)
    [-1, -1,  1],  # 4 (nắp F0)
    [ 1, -1,  1],  # 5 (nắp F0)
    [ 1,  1,  1],  # 6 (nắp F0)
    [-1,  1,  1],  # 7 (nắp F0)
], dtype=float) / np.sqrt(3.0)

# Phép chiếu lập thể từ cực Bắc (0, 0, 1) lên mặt phẳng z = 0 (không cạnh nào cắt nhau)
denom = np.maximum(0.1, 1.0 - verts_3d[:, 2])
verts_2d_xy = verts_3d[:, :2] / denom[:, None]
verts_2d_xy /= np.max(np.linalg.norm(verts_2d_xy, axis=1))  # Chuẩn hóa bán kính tối đa = 1.0
verts_2d = np.column_stack([verts_2d_xy * 1.15, np.zeros(8)])

# 6 mặt đa giác (F0 là mặt trên bị khoét bỏ để thành miền vô hạn bao ngoài)
faces = [
    [4, 5, 6, 7],  # F0: mặt trên (+Z) -> khoét bỏ
    [7, 6, 2, 3],  # F1: mặt sau (+Y)
    [6, 5, 1, 2],  # F2: mặt phải (+X)
    [5, 4, 0, 1],  # F3: mặt trước (-Y)
    [4, 7, 3, 0],  # F4: mặt trái (-X)
    [3, 2, 1, 0],  # F5: mặt đáy (-Z)
]
face_colors = ["#ef4444", "#38bdf8", "#34d399", "#fbbf24", "#a78bfa", "#f472b6"]

# 12 cạnh (u, v) và 2 mặt kề (faceA, faceB)
edges = [
    (4, 5, 0, 3),  # 0
    (5, 6, 0, 2),  # 1
    (6, 7, 0, 1),  # 2
    (7, 4, 0, 4),  # 3
    (0, 4, 3, 4),  # 4
    (1, 5, 2, 3),  # 5
    (2, 6, 1, 2),  # 6
    (3, 7, 1, 4),  # 7
    (0, 1, 3, 5),  # 8
    (1, 2, 2, 5),  # 9
    (2, 3, 1, 5),  # 10
    (3, 0, 4, 5),  # 11
]

# Kịch bản rút gọn 12 bước bảo toàn V - E + F = 2:
# (op, edge_idx, removed_vertex_or_None, opened_face_or_None, V_after, E_after, F_after, mô_tả)
REDUCTION_STEPS = [
    ("A", 0, None, 3, 8, 11, 5, "Thao tác A: Xóa cạnh (4,5) gộp mặt F3 vào ngoài (ΔE=-1, ΔF=-1)"),
    ("A", 1, None, 2, 8, 10, 4, "Thao tác A: Xóa cạnh (5,6) gộp mặt F2 vào ngoài (ΔE=-1, ΔF=-1)"),
    ("B", 5, 5,    None, 7,  9, 4, "Thao tác B: Xóa đỉnh bậc 1 (#5) & cạnh (1,5) (ΔV=-1, ΔE=-1)"),
    ("A", 2, None, 1, 7,  8, 3, "Thao tác A: Xóa cạnh (6,7) gộp mặt F1 vào ngoài (ΔE=-1, ΔF=-1)"),
    ("B", 6, 6,    None, 6,  7, 3, "Thao tác B: Xóa đỉnh bậc 1 (#6) & cạnh (2,6) (ΔV=-1, ΔE=-1)"),
    ("A", 3, None, 4, 6,  6, 2, "Thao tác A: Xóa cạnh (7,4) gộp mặt F4 vào ngoài (ΔE=-1, ΔF=-1)"),
    ("B", 7, 7,    None, 5,  5, 2, "Thao tác B: Xóa đỉnh bậc 1 (#7) & cạnh (3,7) (ΔV=-1, ΔE=-1)"),
    ("B", 4, 4,    None, 4,  4, 2, "Thao tác B: Xóa đỉnh bậc 1 (#4) & cạnh (0,4) (ΔV=-1, ΔE=-1)"),
    ("A", 9, None, 5, 4,  3, 1, "Thao tác A: Xóa cạnh (1,2) gộp mặt đáy F5 vào ngoài (ΔE=-1, ΔF=-1)"),
    ("B", 10, 2,   None, 3,  2, 1, "Thao tác B: Xóa đỉnh bậc 1 (#2) & cạnh (2,3) (ΔV=-1, ΔE=-1)"),
    ("B", 11, 3,   None, 2,  1, 1, "Thao tác B: Xóa đỉnh bậc 1 (#3) & cạnh (3,0) (ΔV=-1, ΔE=-1)"),
    ("B", 8, 1,    None, 1,  0, 1, "Thao tác B: Xóa đỉnh bậc 1 (#1) & cạnh (0,1) (ΔV=-1, ΔE=-1)"),
]

# ==========================================
# 2. CẤU HÌNH THỜI GIAN HOẠT ẢNH
# ==========================================
FPS = 24
N_3D = 48            # Khối 3D xoay nhẹ (2.0s)
N_PUNCTURE = 28      # Khoét mặt F0 (1.15s)
N_FLATTEN = 40       # Trải phẳng lập thể 3D -> 2D (1.65s)
FRAMES_PER_STEP = 22 # Mỗi bước xóa cạnh/đỉnh (tô đỏ + xóa + nghỉ)
N_REDUCE = len(REDUCTION_STEPS) * FRAMES_PER_STEP
N_HOLD = 72          # Giữ khung kết luận cuối (3.0s)
TOTAL_FRAMES = N_3D + N_PUNCTURE + N_FLATTEN + N_REDUCE + N_HOLD

def ease(t):
    c = np.clip(t, 0.0, 1.0)
    return 4 * c**3 if c < 0.5 else 1 - (-2 * c + 2)**3 / 2

# Chuỗi lịch sử V, E, F qua từng bước rút gọn
hist_k = np.arange(len(REDUCTION_STEPS) + 1)
hist_V = np.array([8] + [s[4] for s in REDUCTION_STEPS])
hist_E = np.array([12] + [s[5] for s in REDUCTION_STEPS])
hist_F = np.array([6] + [s[6] for s in REDUCTION_STEPS])
hist_chi = hist_V - hist_E + hist_F  # Luôn bằng 2!

# ==========================================
# 3. THIẾT LẬP 2 KHUNG HÌNH ĐỒNG BỘ
# ==========================================
plt.style.use("dark_background")
fig = plt.figure(figsize=(13.6, 6.4), dpi=120)
fig.patch.set_facecolor("#070b14")
plt.subplots_adjust(left=0.03, right=0.97, top=0.83, bottom=0.12, wspace=0.16)

ax_geom = fig.add_subplot(1, 2, 1, projection="3d")
ax_chart = fig.add_subplot(1, 2, 2)

title_main = fig.suptitle(
    r"Chứng minh Công thức đa diện Euler: $V - E + F = 2$ (Trải phẳng & Rút gọn Tôpô)",
    fontsize=14, fontweight="bold", color="#f8fafc", y=0.95
)
subtitle_txt = fig.text(0.5, 0.885, "", ha="center", va="center", fontsize=10.5, color="#cbd5e1")

# ==========================================
# 4. HÀM CẬP NHẬT TỪNG KHUNG HÌNH
# ==========================================
def update(frame):
    ax_geom.clear()
    ax_chart.clear()

    ax_geom.set_facecolor("#0b1120")
    ax_geom.set_xlim(-1.25, 1.25)
    ax_geom.set_ylim(-1.25, 1.25)
    ax_geom.set_zlim(-1.1, 1.1)
    ax_geom.set_box_aspect([1, 1, 1])
    ax_geom.set_axis_off()

    active_verts = np.ones(8, dtype=bool)
    active_edges = np.ones(12, dtype=bool)
    active_faces = np.ones(6, dtype=bool)
    highlight_edge = None
    highlight_vert = None
    cur_V, cur_E, cur_F = 8, 12, 6
    step_progress_idx = 0

    if frame < N_3D:
        u = frame / max(1, N_3D - 1)
        pos = verts_3d.copy()
        elev = 22.0
        azim = -45.0 + u * 85.0
        f0_alpha = 0.42
        subtitle_txt.set_text("Bước 1: Hình lập phương 3D (V = 8 đỉnh, E = 12 cạnh, F = 6 mặt)")
    elif frame < N_3D + N_PUNCTURE:
        u = ease((frame - N_3D) / max(1, N_PUNCTURE - 1))
        pos = verts_3d.copy()
        elev = 22.0 + 38.0 * u
        azim = 40.0 - 130.0 * u
        f0_alpha = 0.42 * (1.0 - u)
        if u > 0.92:
            active_faces[0] = False
        subtitle_txt.set_text("Bước 2a: Khoét bỏ mặt F₀ — trở thành miền vô hạn bao ngoài (F = 6 vẫn bảo toàn)")
    elif frame < N_3D + N_PUNCTURE + N_FLATTEN:
        u = ease((frame - N_3D - N_PUNCTURE) / max(1, N_FLATTEN - 1))
        pos = (1.0 - u) * verts_3d + u * verts_2d
        elev = 60.0 + 29.9 * u
        azim = -90.0
        active_faces[0] = False
        f0_alpha = 0.0
        subtitle_txt.set_text("Bước 2b: Chiếu lập thể trải phẳng thành Đồ thị phẳng (Planar Graph) không cắt nhau")
    elif frame < N_3D + N_PUNCTURE + N_FLATTEN + N_REDUCE:
        pos = verts_2d.copy()
        elev, azim = 89.9, -90.0
        active_faces[0] = False
        f0_alpha = 0.0

        rel = frame - (N_3D + N_PUNCTURE + N_FLATTEN)
        s_idx = min(len(REDUCTION_STEPS) - 1, rel // FRAMES_PER_STEP)
        local = (rel % FRAMES_PER_STEP) / max(1, FRAMES_PER_STEP - 1)

        for k in range(s_idx):
            _, eid, vid, fid, *_ = REDUCTION_STEPS[k]
            active_edges[eid] = False
            if vid is not None:
                active_verts[vid] = False
            if fid is not None:
                active_faces[fid] = False

        op, eid, vid, fid, vA, eA, fA, desc = REDUCTION_STEPS[s_idx]
        if local < 0.48:
            # Giai đoạn tô đỏ cảnh báo
            highlight_edge = eid
            highlight_vert = vid
            cur_V = hist_V[s_idx]
            cur_E = hist_E[s_idx]
            cur_F = hist_F[s_idx]
            step_progress_idx = s_idx
        else:
            # Giai đoạn xóa và tạm dừng quan sát bất biến
            active_edges[eid] = False
            if vid is not None:
                active_verts[vid] = False
            if fid is not None:
                active_faces[fid] = False
            cur_V, cur_E, cur_F = vA, eA, fA
            step_progress_idx = s_idx + 1
        subtitle_txt.set_text(f"Bước 3 ({s_idx + 1}/{len(REDUCTION_STEPS)}): {desc}")
    else:
        pos = verts_2d.copy()
        elev, azim = 89.9, -90.0
        active_verts[:] = False
        active_verts[0] = True
        active_edges[:] = False
        active_faces[:] = False
        cur_V, cur_E, cur_F = 1, 0, 1
        step_progress_idx = len(REDUCTION_STEPS)
        subtitle_txt.set_text("Bước 4: Còn lại 1 đỉnh, 0 cạnh, 1 mặt bao quanh ⇒ Đặc trưng Euler χ = V − E + F = 1 − 0 + 1 = 2!")

    ax_geom.view_init(elev=elev, azim=azim)

    # Vẽ các mặt còn lại
    for f_idx, f_verts in enumerate(faces):
        if not active_faces[f_idx]:
            continue
        poly_pts = [pos[v_idx] for v_idx in f_verts]
        alpha_val = f0_alpha if f_idx == 0 else 0.28
        poly = Poly3DCollection([poly_pts], facecolors=face_colors[f_idx], alpha=alpha_val, linewidths=0)
        ax_geom.add_collection3d(poly)

    # Vẽ các cạnh còn lại
    for e_idx, (u_v, v_v, _, _) in enumerate(edges):
        if not active_edges[e_idx]:
            continue
        is_hl = (e_idx == highlight_edge)
        col = "#ef4444" if is_hl else "#e2e8f0"
        lw = 4.2 if is_hl else 2.2
        ax_geom.plot(
            [pos[u_v, 0], pos[v_v, 0]],
            [pos[u_v, 1], pos[v_v, 1]],
            [pos[u_v, 2], pos[v_v, 2]],
            color=col, lw=lw, zorder=5
        )

    # Vẽ các đỉnh còn lại
    for v_idx in range(8):
        if not active_verts[v_idx]:
            continue
        is_hl = (v_idx == highlight_vert)
        col = "#ef4444" if is_hl else "#fbbf24"
        sz = 130 if is_hl else 75
        ax_geom.scatter([pos[v_idx, 0]], [pos[v_idx, 1]], [pos[v_idx, 2]], color=col, s=sz, edgecolors="#ffffff", linewidths=1.0, zorder=8)

    ax_geom.set_title("Không gian Biến đổi Hình học & Tôpô", fontsize=11.5, color="#e2e8f0", pad=8)

    # --- KHUNG PHẢI: BẢNG THEO DÕI BẤT BIẾN TÔPÔ V - E + F = 2 ---
    ax_chart.set_facecolor("#0b1120")
    ax_chart.set_xlim(-0.4, len(REDUCTION_STEPS) + 0.4)
    ax_chart.set_ylim(-0.6, 14.2)
    ax_chart.grid(True, color="#1e293b", lw=0.7)

    # Vẽ đường lịch sử V, E, F và đường bất biến V - E + F = 2
    kx = hist_k[:step_progress_idx + 1]
    ax_chart.plot(kx, hist_V[:step_progress_idx + 1], "-o", color="#38bdf8", lw=2.3, ms=5, label=r"$V$ (Đỉnh)")
    ax_chart.plot(kx, hist_E[:step_progress_idx + 1], "-s", color="#fb923c", lw=2.3, ms=5, label=r"$E$ (Cạnh)")
    ax_chart.plot(kx, hist_F[:step_progress_idx + 1], "-^", color="#34d399", lw=2.3, ms=5, label=r"$F$ (Mặt)")
    ax_chart.axhline(2, color="#ef4444", lw=1.2, ls="--", alpha=0.35)
    ax_chart.plot(kx, hist_chi[:step_progress_idx + 1], "-", color="#ef4444", lw=3.6, label=r"$\chi = V - E + F = 2$ (Bất biến)")

    ax_chart.set_xlabel("Số bước rút gọn tôpô", fontsize=10.5, color="#cbd5e1")
    ax_chart.set_ylabel("Số lượng (V, E, F, χ)", fontsize=10.5, color="#cbd5e1")
    ax_chart.set_title("Theo dõi Bất biến Tôpô theo thời gian thực", fontsize=11.5, color="#e2e8f0", pad=8)
    ax_chart.legend(loc="upper right", facecolor="#0f172a", edgecolor="#334155", fontsize=9)

    # Hộp công thức số học lớn & rõ ràng
    chi_val = cur_V - cur_E + cur_F
    eq_str = rf"$V - E + F \;=\; {cur_V} - {cur_E} + {cur_F} \;=\; {chi_val}$"
    ax_chart.text(
        0.5, 0.80, eq_str, transform=ax_chart.transAxes, ha="center", va="center",
        fontsize=13.5, fontweight="bold", color="#fde68a",
        bbox=dict(boxstyle="round,pad=0.45", facecolor="#0f172a", edgecolor="#ef4444", lw=1.8, alpha=0.95)
    )

    if frame >= N_3D + N_PUNCTURE + N_FLATTEN + N_REDUCE:
        ax_chart.text(
            0.5, 0.56,
            r"ĐẶC TRƯNG EULER: $\chi = V - E + F = 2$" + "\nBất biến dưới mọi phép biến dạng liên tục!",
            transform=ax_chart.transAxes, ha="center", va="center",
            fontsize=11, fontweight="bold", color="#bae6fd",
            bbox=dict(boxstyle="round,pad=0.5", facecolor="#0f172a", edgecolor="#38bdf8", lw=1.6, alpha=0.95)
        )

anim = FuncAnimation(fig, update, frames=TOTAL_FRAMES, interval=1000 / FPS, blit=False)
output_gif = "euler_polyhedron_topology.gif"
anim.save(output_gif, writer=PillowWriter(fps=FPS))
print(f"Đã xuất hoạt ảnh Chứng minh Công thức Đa diện Euler thành công: {output_gif}")
plt.show()
`;

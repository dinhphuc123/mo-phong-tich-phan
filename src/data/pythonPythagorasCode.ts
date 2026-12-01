export const PYTHON_PYTHAGORAS_CODE = `"""
Chứng minh trực quan Định lý Pythagoras (a^2 + b^2 = c^2)
Phương pháp: Sắp xếp lại diện tích trong hình vuông cạnh (a + b)
Thư viện: Chỉ sử dụng numpy và matplotlib (patches & animation).
"""

import numpy as np
import matplotlib.pyplot as plt
import matplotlib.patches as patches
from matplotlib.animation import FuncAnimation, PillowWriter

# ==========================================
# 1. THIẾT LẬP TAM GIÁC VUÔNG CHUẨN (3 - 4 - 5)
# ==========================================
a = 3.0
b = 4.0
c = np.hypot(a, b)      # c = 5.0
S = a + b               # Cạnh hình vuông lớn: S = 7.0

# Tọa độ gốc của 4 tam giác vuông bằng nhau ở Giai đoạn 1 (tạo c^2 ở giữa)
T1_base = np.array([[0.0, 0.0], [a, 0.0], [0.0, b]])       # Góc dưới-trái (đứng yên)
T2_base = np.array([[a, 0.0],   [S, 0.0], [S, a]])         # Góc dưới-phải -> dịch (0, +b)
T3_base = np.array([[S, a],     [S, S],   [b, S]])         # Góc trên-phải -> dịch (-b, -a)
T4_base = np.array([[b, S],     [0.0, S], [0.0, b]])       # Góc trên-trái -> dịch (+a, 0)

# Tọa độ hình vuông c^2 (trạng thái đầu) và a^2, b^2 (trạng thái cuối)
C2_verts = np.array([[a, 0.0], [S, a], [b, S], [0.0, b]])

# ==========================================
# 2. CẤU HÌNH ĐỒ HỌA HIỆN ĐẠI (NỀN TỐI, TỶ LỆ 1:1)
# ==========================================
plt.rcParams["font.sans-serif"] = ["DejaVu Sans"]
fig, ax = plt.subplots(figsize=(7.2, 8.0), dpi=130)
fig.patch.set_facecolor("#080c14")
ax.set_facecolor("#080c14")

# Đảm bảo tỷ lệ vuông vức tuyệt đối để hình vuông không bị méo
ax.set_aspect("equal")
ax.set_xlim(-0.6, S + 0.6)
ax.set_ylim(-1.15, S + 1.15)
ax.axis("off")

# Khung hình vuông lớn cạnh (a + b)
outer_square = patches.Rectangle(
    (0, 0), S, S,
    facecolor="#0d1320",
    edgecolor="#475569",
    linewidth=2.4,
    zorder=1,
)
ax.add_patch(outer_square)

# Các vùng diện tích c^2, a^2, b^2
patch_c2 = patches.Polygon(
    C2_verts, closed=True,
    facecolor="#f59e0b", edgecolor="#fbbf24", linewidth=2.0, alpha=0.28, zorder=2
)
patch_a2 = patches.Rectangle(
    (0.0, b), a, a,
    facecolor="#38bdf8", edgecolor="#7dd3fc", linewidth=2.0, alpha=0.0, zorder=2
)
patch_b2 = patches.Rectangle(
    (a, 0.0), b, b,
    facecolor="#34d399", edgecolor="#6ee7b7", linewidth=2.0, alpha=0.0, zorder=2
)
ax.add_patch(patch_c2)
ax.add_patch(patch_a2)
ax.add_patch(patch_b2)

# 4 tam giác vuông màu pastel hài hòa
pastel_colors = ["#93c5fd", "#a5f3fc", "#bfdbfe", "#bae6fd"]
tri_patches = []
for base_verts, col in zip([T1_base, T2_base, T3_base, T4_base], pastel_colors):
    p = patches.Polygon(
        base_verts, closed=True,
        facecolor=col, edgecolor="#0f172a", linewidth=1.8, alpha=0.92, zorder=3
    )
    ax.add_patch(p)
    tri_patches.append(p)

# Nhãn văn bản & phương trình
title_text = ax.text(
    S / 2, S + 0.62,
    "Chứng minh Định lý Pythagoras (Sắp xếp diện tích)",
    ha="center", va="center", color="#f8fafc", fontsize=13.5, fontweight="bold"
)
stage_text = ax.text(
    S / 2, S + 0.24,
    "", ha="center", va="center", color="#94a3b8", fontsize=10
)

label_c2 = ax.text(
    S / 2, S / 2,
    f"$c^2 = {int(c**2)}$",
    ha="center", va="center", color="#fde68a", fontsize=18, fontweight="bold", zorder=4
)
label_a2 = ax.text(
    a / 2, b + a / 2,
    f"$a^2 = {int(a**2)}$",
    ha="center", va="center", color="#bae6fd", fontsize=15, fontweight="bold", alpha=0.0, zorder=4
)
label_b2 = ax.text(
    a + b / 2, b / 2,
    f"$b^2 = {int(b**2)}$",
    ha="center", va="center", color="#a7f3d0", fontsize=16, fontweight="bold", alpha=0.0, zorder=4
)

# Phương trình kết luận ở cạnh dưới
conclusion_text = ax.text(
    S / 2, -0.58,
    f"$a^2 + b^2 = c^2$   ({int(a**2)} + {int(b**2)} = {int(c**2)})",
    ha="center", va="center", color="#fbbf24", fontsize=15.5, fontweight="bold", alpha=0.0
)

# ==========================================
# 3. DÒNG THỜI GIAN 4 GIAI ĐOẠN (NỘI SUY TUYẾN TÍNH + ĐỘ TRỄ NGHỈ)
# ==========================================
FPS = 30
N_STAGE1 = 45    # 1.5s: Trạng thái đầu (c^2)
N_MOVE_A = 45    # 1.5s: Tam giác 3 trượt ghép hình chữ nhật đầu tiên
N_MOVE_B = 45    # 1.5s: Tam giác 2 & 4 trượt ghép hình chữ nhật thứ hai
N_STAGE3 = 45    # 1.5s: Hiện rõ a^2 và b^2
N_STAGE4 = 75    # 2.5s: Giữ khung hình cuối & phương trình kết luận
TOTAL_FRAMES = N_STAGE1 + N_MOVE_A + N_MOVE_B + N_STAGE3 + N_STAGE4

def update(frame):
    u3 = 0.0
    u24 = 0.0
    c2_alpha = 0.30
    ab_alpha = 0.0
    concl_alpha = 0.0

    if frame < N_STAGE1:
        stage_text.set_text("Giai đoạn 1: 4 tam giác ở 4 góc tạo hình vuông trống c²")
    elif frame < N_STAGE1 + N_MOVE_A:
        u3 = (frame - N_STAGE1) / N_MOVE_A  # Nội suy tuyến tính 0 -> 1
        c2_alpha = max(0.0, 0.30 * (1.0 - 2.0 * u3))
        stage_text.set_text("Giai đoạn 2: Trượt tam giác ghép thành hình chữ nhật a × b")
    elif frame < N_STAGE1 + N_MOVE_A + N_MOVE_B:
        u3 = 1.0
        u24 = (frame - (N_STAGE1 + N_MOVE_A)) / N_MOVE_B  # Nội suy tuyến tính 0 -> 1
        c2_alpha = 0.0
        stage_text.set_text("Giai đoạn 2: Hoàn thiện cặp hình chữ nhật a × b")
    elif frame < N_STAGE1 + N_MOVE_A + N_MOVE_B + N_STAGE3:
        u3 = 1.0
        u24 = 1.0
        c2_alpha = 0.0
        t3 = (frame - (N_STAGE1 + N_MOVE_A + N_MOVE_B)) / N_STAGE3
        ab_alpha = min(1.0, t3 * 2.0)
        stage_text.set_text("Giai đoạn 3: Phần trống tách thành hai hình vuông a² và b²")
    else:
        u3 = 1.0
        u24 = 1.0
        c2_alpha = 0.0
        ab_alpha = 1.0
        t4 = (frame - (N_STAGE1 + N_MOVE_A + N_MOVE_B + N_STAGE3)) / 18.0
        concl_alpha = min(1.0, t4)
        stage_text.set_text("Giai đoạn 4: Tổng diện tích trống không đổi nên a² + b² = c²")

    # Cập nhật vị trí 4 tam giác bằng phép tịnh tiến tuyến tính
    tri_patches[0].set_xy(T1_base)
    tri_patches[1].set_xy(T2_base + np.array([0.0, b * u24]))
    tri_patches[2].set_xy(T3_base + np.array([-b * u3, -a * u3]))
    tri_patches[3].set_xy(T4_base + np.array([a * u24, 0.0]))

    # Cập nhật độ trong suốt các vùng diện tích và nhãn
    patch_c2.set_alpha(c2_alpha)
    label_c2.set_alpha(min(1.0, c2_alpha / 0.30))

    patch_a2.set_alpha(0.28 * ab_alpha)
    patch_b2.set_alpha(0.28 * ab_alpha)
    label_a2.set_alpha(ab_alpha)
    label_b2.set_alpha(ab_alpha)

    conclusion_text.set_alpha(concl_alpha)
    return (*tri_patches, patch_c2, patch_a2, patch_b2, label_c2, label_a2, label_b2, conclusion_text, stage_text)

anim = FuncAnimation(fig, update, frames=TOTAL_FRAMES, interval=1000 / FPS, blit=False)

# Xuất ra file GIF mượt mà
output_file = "pythagoras_rearrangement_proof.gif"
anim.save(output_file, writer=PillowWriter(fps=FPS))
print(f"Đã xuất hoạt ảnh chứng minh thành công: {output_file}")
plt.tight_layout()
plt.show()
`;

export const PYTHON_LOGARITHM_CODE = `"""
Chứng minh trực quan Logarit (John Napier, 1614): log_b(x * y) = log_b(x) + log_b(y)
Kết hợp 2 góc nhìn đồng bộ:
  1. Khung trên: Ánh xạ đường cong mũ f(u) = 2^u (biến cộng đoạn thẳng thành nhân giá trị)
  2. Khung dưới: Mô phỏng Thước tính Logarit (Slide Rule) chia vạch phi tuyến theo log10
Thư viện: Chỉ sử dụng numpy và matplotlib.
"""

import numpy as np
import matplotlib.pyplot as plt
import matplotlib.patches as patches
from matplotlib.animation import FuncAnimation, PillowWriter

# ==========================================
# 1. THIẾT LẬP GIÁ TRỊ PHÉP NHÂN & ĐẲNG CẤU
# ==========================================
x_val = 2.5
y_val = 3.2
prod_val = x_val * y_val        # Kết quả: 2.5 * 3.2 = 8.0

u1 = np.log2(x_val)             # log2(2.5) ~ 1.3219
u2 = np.log2(y_val)             # log2(3.2) ~ 1.6781
u_sum = u1 + u2                 # log2(8.0) = 3.0000

# Hệ số tỷ lệ log10 cho thước tính Napier (phạm vi hiển thị từ 1 đến 16)
MAX_SCALE = 16.0
ticks_main = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16]
ticks_sub = np.concatenate([
    np.arange(1.0, 3.0, 0.1),
    np.arange(3.0, 6.0, 0.2),
    np.arange(6.0, 16.0, 0.5),
])

# ==========================================
# 2. CẤU HÌNH ĐỒ HỌA 2 KHUNG HÌNH ĐỒNG BỘ
# ==========================================
plt.style.use("dark_background")
fig, (ax_curve, ax_rule) = plt.subplots(
    2, 1, figsize=(10.5, 7.8), dpi=125,
    gridspec_kw={"height_ratios": [1.25, 1.0]}
)
fig.patch.set_facecolor("#080c14")
plt.subplots_adjust(hspace=0.34, top=0.90, bottom=0.09, left=0.09, right=0.95)

fig.suptitle(
    "Logarit (John Napier, 1614): Biến Phép Nhân thành Phép Cộng",
    fontsize=14.5, fontweight="bold", color="#f8fafc", y=0.96
)

# --- KHUNG TRÊN: ĐƯỜNG CONG MŨ f(u) = 2^u ---
ax_curve.set_facecolor("#0d1320")
u_grid = np.linspace(0, 4.05, 300)
ax_curve.plot(u_grid, 2**u_grid, color="#cbd5e1", lw=2.3, label=r"$f(u) = 2^u$", zorder=2)

ax_curve.set_xlim(-0.15, 4.15)
ax_curve.set_ylim(0, 17.5)
ax_curve.set_xlabel(r"Không gian Logarit tuyến tính ($u = \log_2$)", fontsize=10.5, color="#cbd5e1")
ax_curve.set_ylabel(r"Giá trị nhân ($2^u$)", fontsize=10.5, color="#cbd5e1")
ax_curve.grid(True, color="#1e293b", lw=0.7)

# Điểm x, y và tích x*y trên đường cong
ax_curve.plot([u1, u1], [0, x_val], color="#38bdf8", ls="--", lw=1.2, alpha=0.7)
ax_curve.plot([0, u1], [x_val, x_val], color="#38bdf8", ls="--", lw=1.2, alpha=0.7)
ax_curve.scatter([u1], [x_val], color="#38bdf8", s=45, zorder=5)
ax_curve.text(u1, x_val + 0.7, f"x={x_val}", color="#7dd3fc", fontsize=9.5, ha="center")

ax_curve.plot([u2, u2], [0, y_val], color="#34d399", ls=":", lw=1.2, alpha=0.65)
ax_curve.scatter([u2], [y_val], color="#34d399", s=40, zorder=5)
ax_curve.text(u2, y_val + 0.7, f"y={y_val}", color="#6ee7b7", fontsize=9.5, ha="center")

# Hai vector cộng đoạn thẳng trên trục hoành: u1 cố định, u2 trượt sang nối đuôi u1
vec_u1 = ax_curve.annotate(
    "", xy=(u1, 0.55), xytext=(0, 0.55),
    arrowprops=dict(arrowstyle="->", color="#38bdf8", lw=2.6)
)
lbl_u1 = ax_curve.text(u1 / 2, 1.15, r"$u_1=\log_2 x$", color="#7dd3fc", fontsize=9, ha="center")

vec_u2 = ax_curve.annotate(
    "", xy=(u2, 0.55), xytext=(0, 0.55),
    arrowprops=dict(arrowstyle="->", color="#34d399", lw=2.6)
)
lbl_u2 = ax_curve.text(u2 / 2, 1.15, r"$u_2=\log_2 y$", color="#6ee7b7", fontsize=9, ha="center")

# Đường chiếu kết quả u1 + u2 -> 2^(u1+u2) = x * y
(proj_v_line,) = ax_curve.plot([], [], color="#fbbf24", ls="--", lw=2.0, zorder=4)
(proj_h_line,) = ax_curve.plot([], [], color="#fbbf24", ls="--", lw=2.0, zorder=4)
(prod_dot,) = ax_curve.plot([], [], "o", color="#fbbf24", markersize=8, zorder=6)
prod_text = ax_curve.text(0.12, prod_val + 0.75, "", color="#fde68a", fontsize=10.5, fontweight="bold")
ax_curve.legend(loc="upper left", facecolor="#0f172a", edgecolor="#334155", fontsize=9.5)

# --- KHUNG DƯỚI: THƯỚC TÍNH NAPIER / SLIDE RULE (LOG10) ---
ax_rule.set_facecolor("#080c14")
ax_rule.set_xlim(-0.08, np.log10(MAX_SCALE) + 0.95)
ax_rule.set_ylim(-0.85, 1.35)
ax_rule.axis("off")

scale_len = np.log10(MAX_SCALE)

# Thước A (Cố định bên dưới)
rule_A_rect = patches.Rectangle(
    (0, -0.35), scale_len + 0.04, 0.42,
    facecolor="#111827", edgecolor="#475569", lw=1.8, zorder=1
)
ax_rule.add_patch(rule_A_rect)
ax_rule.text(-0.02, -0.14, "Thước A\\n(Cố định)", ha="right", va="center", color="#94a3b8", fontsize=9)

for tv in ticks_sub:
    tx = np.log10(tv)
    ax_rule.plot([tx, tx], [0.0, 0.07], color="#475569", lw=0.8, zorder=2)

for tv in ticks_main:
    tx = np.log10(tv)
    ax_rule.plot([tx, tx], [-0.06, 0.07], color="#cbd5e1", lw=1.4, zorder=2)
    lbl = f"{tv:g}"
    ax_rule.text(tx, -0.18, lbl, ha="center", va="center", color="#e2e8f0", fontsize=8.5, family="monospace")

# Nhóm phần tử động của Thước B (Di động bên trên)
rule_B_rect = patches.Rectangle(
    (0, 0.12), scale_len + 0.04, 0.42,
    facecolor="#1e293b", edgecolor="#38bdf8", lw=1.8, zorder=2
)
ax_rule.add_patch(rule_B_rect)
label_B_title = ax_rule.text(-0.02, 0.33, "Thước B\\n(Di động)", ha="right", va="center", color="#7dd3fc", fontsize=9)

sub_lines_B = []
for tv in ticks_sub:
    tx = np.log10(tv)
    (ln,) = ax_rule.plot([tx, tx], [0.12, 0.19], color="#64748b", lw=0.8, zorder=3)
    sub_lines_B.append((ln, tx))

main_items_B = []
for tv in ticks_main:
    tx = np.log10(tv)
    (ln,) = ax_rule.plot([tx, tx], [0.12, 0.25], color="#bae6fd", lw=1.4, zorder=3)
    txt = ax_rule.text(tx, 0.36, f"{tv:g}", ha="center", va="center", color="#f8fafc", fontsize=8.5, family="monospace", zorder=3)
    main_items_B.append((ln, txt, tx))

# Vector biểu diễn độ dài log(x) và log(y) cộng nối tiếp trên thước
vec_rule_x = ax_rule.annotate(
    "", xy=(np.log10(x_val), 0.72), xytext=(0, 0.72),
    arrowprops=dict(arrowstyle="->", color="#38bdf8", lw=2.6)
)
lbl_rule_x = ax_rule.text(np.log10(x_val) / 2, 0.85, f"log({x_val})", color="#7dd3fc", fontsize=9.5, ha="center")

vec_rule_y = ax_rule.annotate(
    "", xy=(np.log10(x_val) + np.log10(y_val), 0.72), xytext=(np.log10(x_val), 0.72),
    arrowprops=dict(arrowstyle="->", color="#34d399", lw=2.6)
)
lbl_rule_y = ax_rule.text(np.log10(x_val) + np.log10(y_val) / 2, 0.85, f"log({y_val})", color="#6ee7b7", fontsize=9.5, ha="center")

# Đường gióng đọc kết quả trên thước A
(cursor_line,) = ax_rule.plot([], [], color="#fbbf24", lw=2.4, ls="-", zorder=5)
(cursor_dot_A,) = ax_rule.plot([], [], "o", color="#fbbf24", markersize=8, zorder=6)
result_banner = ax_rule.text(
    scale_len * 0.55, -0.64, "", ha="center", va="center",
    color="#fbbf24", fontsize=12.5, fontweight="bold"
)
stage_caption = ax_rule.text(
    scale_len * 0.55, 1.16, "", ha="center", va="center",
    color="#cbd5e1", fontsize=10.5
)

# ==========================================
# 3. HOẠT ẢNH 4 GIAI ĐOẠN (MƯỢT MÀ + KHOẢNG NGHỈ)
# ==========================================
FPS = 30
N_S1 = 45    # 1.5s: Trùng tại vạch 1
N_S2 = 60    # 2.0s: Trượt thước B sang phải đoạn log(x)
N_S3 = 50    # 1.7s: Chiếu từ y trên B xuống tích x*y trên A
N_S4 = 75    # 2.5s: Giữ khung hình cuối & phương trình chứng minh
TOTAL_FRAMES = N_S1 + N_S2 + N_S3 + N_S4

log10_x = np.log10(x_val)
log10_y = np.log10(y_val)
log10_prod = log10_x + log10_y

def update(frame):
    slide_t = 0.0
    proj_t = 0.0
    concl_t = 0.0

    if frame < N_S1:
        stage_caption.set_text("Giai đoạn 1: Hai thước A và B nằm trùng khớp tại vạch số 1")
    elif frame < N_S1 + N_S2:
        slide_t = (frame - N_S1) / N_S2
        stage_caption.set_text(f"Giai đoạn 2: Trượt thước B sang phải đoạn log({x_val}) để vạch 1 trùng với {x_val}")
    elif frame < N_S1 + N_S2 + N_S3:
        slide_t = 1.0
        proj_t = (frame - (N_S1 + N_S2)) / N_S3
        stage_caption.set_text(f"Giai đoạn 3: Cộng tiếp đoạn log({y_val}) và chiếu đọc kết quả {x_val} × {y_val} = {prod_val:g}")
    else:
        slide_t = 1.0
        proj_t = 1.0
        concl_t = min(1.0, (frame - (N_S1 + N_S2 + N_S3)) / 18.0)
        stage_caption.set_text("Giai đoạn 4: Đẳng cấu Logarit biến phép nhân thành phép cộng")

    # 1. Cập nhật trượt vector u2 trên khung trên
    u2_start = u1 * slide_t
    u2_end = u2_start + u2
    vec_u2.xy = (u2_end, 1.35 if slide_t > 0.05 else 0.55)
    vec_u2.set_position((u2_start, 1.35 if slide_t > 0.05 else 0.55))
    lbl_u2.set_position(((u2_start + u2_end) / 2, 1.95 if slide_t > 0.05 else 1.15))

    if proj_t > 0.05:
        cur_y = prod_val * proj_t
        proj_v_line.set_data([u_sum, u_sum], [0, cur_y])
        proj_h_line.set_data([0, u_sum], [prod_val, prod_val] if proj_t > 0.7 else [[], []])
        if proj_t > 0.7:
            prod_dot.set_data([u_sum], [prod_val])
            prod_text.set_text(f"2^(u₁+u₂) = {prod_val:g}")
        else:
            prod_dot.set_data([], [])
            prod_text.set_text("")
    else:
        proj_v_line.set_data([], [])
        proj_h_line.set_data([], [])
        prod_dot.set_data([], [])
        prod_text.set_text("")

    # 2. Cập nhật vị trí trượt của Thước B trên khung dưới
    shift_x = log10_x * slide_t
    rule_B_rect.set_x(shift_x)
    label_B_title.set_x(shift_x - 0.02)
    for ln, base_x in sub_lines_B:
        ln.set_xdata([base_x + shift_x, base_x + shift_x])
    for ln, txt, base_x in main_items_B:
        ln.set_xdata([base_x + shift_x, base_x + shift_x])
        txt.set_x(base_x + shift_x)

    # Hiển thị vector log(x) và log(y)
    vec_rule_x.set_alpha(min(1.0, slide_t * 2.5))
    lbl_rule_x.set_alpha(min(1.0, slide_t * 2.5))
    vec_rule_y.set_alpha(proj_t)
    lbl_rule_y.set_alpha(proj_t)

    if proj_t > 0.25:
        cursor_line.set_data([log10_prod, log10_prod], [-0.35, 0.58])
        cursor_dot_A.set_data([log10_prod], [0.0])
    else:
        cursor_line.set_data([], [])
        cursor_dot_A.set_data([], [])

    if concl_t > 0.05:
        result_banner.set_text(f"log({x_val}) + log({y_val}) = log({x_val} × {y_val}) = log({prod_val:g})")
        result_banner.set_alpha(concl_t)
    else:
        result_banner.set_text("")

    return (
        vec_u2, lbl_u2, proj_v_line, proj_h_line, prod_dot, prod_text,
        rule_B_rect, label_B_title, cursor_line, cursor_dot_A, result_banner, stage_caption
    )

anim = FuncAnimation(fig, update, frames=TOTAL_FRAMES, interval=1000 / FPS, blit=False)
output_gif = "logarithm_slide_rule_proof.gif"
anim.save(output_gif, writer=PillowWriter(fps=FPS))
print(f"Đã xuất hoạt ảnh chứng minh Logarit thành công: {output_gif}")
plt.show()
`;

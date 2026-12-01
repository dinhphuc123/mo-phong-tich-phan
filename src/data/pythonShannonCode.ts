export const PYTHON_SHANNON_CODE = String.raw`"""
Chứng minh trực quan Lý thuyết Thông tin & Entropy Shannon (Claude Shannon, 1948–1949):
  1. Tiên đề Lượng thông tin tự thân (Surprisal):
       I(x) = -log₂ P(x),   I(x, y) = -log₂(P(x)P(y)) = I(x) + I(y)
       => Kỳ vọng toán học là Entropy Shannon: H(X) = E[I(X)] = -Σ P(x_i) log₂ P(x_i)
  2. Định lý Mã hóa Nguồn & Mã hóa Huffman tối ưu:
       H(X) <= L_avg < H(X) + 1   (Giới hạn nén không lỗi tuyệt đối)
  3. Định lý Dung lượng Kênh Shannon–Hartley:
       C / B = log₂(1 + SNR)       (Ngưỡng truyền dữ liệu không lỗi qua kênh nhiễu)

Thư viện: Chỉ sử dụng numpy, matplotlib và thư viện chuẩn heapq.
"""

import heapq
import numpy as np
import matplotlib.pyplot as plt
from matplotlib.animation import FuncAnimation, PillowWriter

# ==========================================
# 1. CÂY MÃ HÓA HUFFMAN THUẦN PYTHON (KHÔNG DÙNG THƯ VIỆN NGOÀI)
# ==========================================
SYMBOLS = ["A", "B", "C", "D"]
P_SKEW = np.array([0.85, 0.10, 0.03, 0.02], dtype=float)     # Nguồn dễ đoán (H ≈ 0.78 bits)
P_UNIF = np.array([0.25, 0.25, 0.25, 0.25], dtype=float)     # Nguồn ngẫu nhiên đều (H = 2.00 bits)
FIXED_CODES = {"A": "00", "B": "01", "C": "10", "D": "11"}

def build_huffman_codes(probs):
    """Xây dựng cây nhị phân Huffman từ phân phối xác suất P = [p_A, p_B, p_C, p_D]."""
    heap = [[float(probs[i]), i, SYMBOLS[i]] for i in range(len(SYMBOLS))]
    heapq.heapify(heap)
    uid = len(SYMBOLS)
    while len(heap) > 1:
        left = heapq.heappop(heap)
        right = heapq.heappop(heap)
        merged = [left[0] + right[0], uid, (left[2], right[2])]
        uid += 1
        heapq.heappush(heap, merged)

    codes = {}
    def traverse(node, prefix):
        if isinstance(node, str):
            codes[node] = prefix if prefix else "0"
        else:
            traverse(node[0], prefix + "0")
            traverse(node[1], prefix + "1")

    traverse(heap[0][2], "")
    return codes

def shannon_entropy(probs):
    p = np.asarray(probs, dtype=float)
    mask = p > 1e-12
    return float(-np.sum(p[mask] * np.log2(p[mask])))

# ==========================================
# 2. ĐƯỜNG CONG LÝ THUYẾT H(X), HUFFMAN L_avg & SHANNON–HARTLEY
# ==========================================
alphas = np.linspace(0.0, 1.0, 180)
H_curve = np.zeros_like(alphas)
L_curve = np.zeros_like(alphas)

for idx, a in enumerate(alphas):
    p_a = (1.0 - a) * P_SKEW + a * P_UNIF
    H_curve[idx] = shannon_entropy(p_a)
    c_a = build_huffman_codes(p_a)
    L_curve[idx] = sum(p_a[k] * len(c_a[SYMBOLS[k]]) for k in range(4))

# Dung lượng kênh Shannon–Hartley tại SNR = 10 dB (SNR_linear = 10)
SNR_DB = 10.0
SNR_LIN = 10.0 ** (SNR_DB / 10.0)
C_PER_B = np.log2(1.0 + SNR_LIN)  # ≈ 3.459 bits/s/Hz

# ==========================================
# 3. THIẾT LẬP 3 KHUNG ĐỒ HỌA CYBER DARK MODE
# ==========================================
plt.style.use("dark_background")
fig = plt.figure(figsize=(14.2, 8.0), dpi=120)
fig.patch.set_facecolor("#050811")
gs = fig.add_gridspec(2, 2, width_ratios=[1.15, 1.05], height_ratios=[1.15, 0.95],
                      hspace=0.38, wspace=0.22, left=0.06, right=0.96, top=0.81, bottom=0.09)

ax_bars = fig.add_subplot(gs[0, 0])
ax_stream = fig.add_subplot(gs[1, 0])
ax_curve = fig.add_subplot(gs[:, 1])

fig.suptitle(
    r"Lý thuyết Thông tin & Entropy Shannon (1948):  $H(X) = -\sum P(x_i)\log_2 P(x_i)$  &  $H(X) \leq L_{\mathrm{avg}} < H(X) + 1$",
    fontsize=12.8, fontweight="bold", color="#f8fafc", y=0.955
)
status_txt = fig.text(
    0.50, 0.885, "", ha="center", va="center",
    fontsize=9.3, fontfamily="monospace", color="#67e8f9",
    bbox=dict(boxstyle="round,pad=0.35", facecolor="#0f172a", edgecolor="#14b8a6", alpha=0.95)
)

# --- KHUNG TRÊN TRÁI: PHÂN PHỐI XÁC SUẤT & MÃ BIT HUFFMAN ---
ax_bars.set_facecolor("#090f1d")
ax_bars.set_ylim(0.0, 1.04)
ax_bars.set_xlim(-0.6, 3.6)
ax_bars.grid(True, axis="y", color="#1e293b", lw=0.65)
ax_bars.set_xticks(range(4))
ax_bars.set_xticklabels(["A", "B", "C", "D"], fontsize=11, fontweight="bold", color="#e2e8f0")
ax_bars.set_ylabel("Xác suất P(x)", color="#cbd5e1", fontsize=9.5)
ax_bars.set_title("1. Phân phối Nguồn tin & Cây Mã Huffman Động", fontsize=10.5, color="#e2e8f0", pad=8)

bar_colors = ["#14b8a6", "#38bdf8", "#f59e0b", "#f43f5e"]
bars = ax_bars.bar(range(4), P_SKEW, width=0.55, color=bar_colors, edgecolor="#e2e8f0", linewidth=0.9)
code_labels = [
    ax_bars.text(i, 0.1, "", ha="center", va="bottom", fontsize=9.2,
                 fontfamily="monospace", fontweight="bold", color="#fef08a")
    for i in range(4)
]

# --- KHUNG DƯỚI TRÁI: BĂNG CHUYỀN LUỒNG KÝ TỰ & CHUỖI BIT NÉN ---
ax_stream.set_facecolor("#070c18")
ax_stream.set_xlim(0.0, 1.0)
ax_stream.set_ylim(0.0, 1.0)
ax_stream.set_xticks([])
ax_stream.set_yticks([])
ax_stream.set_title("2. Luồng Truyền Bit Số & Hiệu quả Nén Thời gian thực", fontsize=10.5, color="#e2e8f0", pad=8)

ax_stream.axhline(0.62, color="#1e293b", lw=1.0, ls="--")
ax_stream.text(0.02, 0.87, "Nguồn ký tự gốc:", color="#94a3b8", fontsize=9.0, fontweight="bold")
txt_chars = ax_stream.text(0.02, 0.72, "", color="#f8fafc", fontsize=11.0, fontfamily="monospace", fontweight="bold")
ax_stream.text(0.02, 0.50, "Mã Huffman nén tối ưu:", color="#2dd4bf", fontsize=9.0, fontweight="bold")
txt_huff = ax_stream.text(0.02, 0.35, "", color="#fef08a", fontsize=10.4, fontfamily="monospace", fontweight="bold")
ax_stream.text(0.02, 0.18, "Mã 2-bit cố định (00/01/10/11):", color="#64748b", fontsize=8.5)
txt_fixed = ax_stream.text(0.02, 0.06, "", color="#94a3b8", fontsize=9.0, fontfamily="monospace")
txt_ratio = ax_stream.text(0.98, 0.87, "", ha="right", color="#34d399", fontsize=9.4,
                           fontfamily="monospace", fontweight="bold")

# --- KHUNG PHẢI: ĐƯỜNG CONG GIỚI HẠN SHANNON H(X) & L_avg ---
ax_curve.set_facecolor("#090f1d")
ax_curve.set_xlim(-0.02, 1.02)
ax_curve.set_ylim(0.45, 2.38)
ax_curve.grid(True, color="#1e293b", lw=0.65)
ax_curve.fill_between(alphas, 0.45, H_curve, color="#ef4444", alpha=0.14,
                      label=r"Vùng bất khả thi ($L < H(X)$: Cấm nén không lỗi)")
ax_curve.plot(alphas, H_curve, color="#2dd4bf", lw=2.8,
              label=r"Giới hạn Shannon $H(X) = -\sum P \log_2 P$")
ax_curve.plot(alphas, L_curve, color="#f59e0b", lw=2.3, ls="-",
              label=r"Độ dài trung bình Huffman $L_{\mathrm{avg}} = \sum P_i l_i$")
ax_curve.axhline(2.0, color="#64748b", ls=":", lw=1.5, label="Mã chuẩn 2-bit cố định (2.00 bits/ký tự)")
(dot_H,) = ax_curve.plot([0.0], [H_curve[0]], "o", color="#2dd4bf", ms=9.5,
                         markeredgecolor="#ffffff", markeredgewidth=1.4)
(dot_L,) = ax_curve.plot([0.0], [L_curve[0]], "o", color="#facc15", ms=9.5,
                         markeredgecolor="#ffffff", markeredgewidth=1.4)

ax_curve.text(0.45, 0.68, "VÙNG CẤM (Bất khả thi)\nKhông thể nén < H(X)", ha="center",
              color="#fca5a5", fontsize=9.2, fontweight="bold")
ax_curve.text(0.03, 2.25,
              rf"Shannon–Hartley (SNR={SNR_DB:.0f} dB):  $C/B = \log_2(1+\mathrm{{SNR}}) = {C_PER_B:.2f}$ b/s/Hz",
              color="#7dd3fc", fontsize=8.8, fontfamily="monospace",
              bbox=dict(boxstyle="round,pad=0.25", facecolor="#0f172a", edgecolor="#0284c7", alpha=0.9))
final_banner = ax_curve.text(
    0.50, 1.48, "", ha="center", va="center", fontsize=9.2, fontweight="bold", color="#fef08a",
    bbox=dict(boxstyle="round,pad=0.4", facecolor="#0f172a", edgecolor="#f59e0b", alpha=0.0)
)
ax_curve.set_xlabel(r"Độ đồng đều nguồn tin $\alpha$  (0: Thiên lệch cao $\to$ 1: Ngẫu nhiên đều)", color="#cbd5e1", fontsize=9.3)
ax_curve.set_ylabel("Số bit trung bình / ký tự (bits)", color="#cbd5e1", fontsize=9.5)
ax_curve.set_title(r"3. Giới hạn Nén Nguồn Shannon & Bất đẳng thức Huffman", fontsize=10.5, color="#e2e8f0", pad=8)
ax_curve.legend(loc="lower right", facecolor="#0f172a", edgecolor="#334155", fontsize=8.1)

# ==========================================
# 4. HOẠT ẢNH ĐỒNG BỘ (150 FRAME CHUYỂN ĐỔI + 45 FRAME DỪNG KẾT LUẬN)
# ==========================================
SWEEP_FRAMES = 150
HOLD_FRAMES = 45
TOTAL_FRAMES = SWEEP_FRAMES + HOLD_FRAMES
rng = np.random.default_rng(1948)
UNIFORM_NOISE = rng.random(400)

def update(frame):
    if frame < SWEEP_FRAMES:
        t = frame / (SWEEP_FRAMES - 1)
        alpha = t * t * (3.0 - 2.0 * t)  # Smoothstep
        holding = False
    else:
        alpha = 1.0
        holding = True

    probs = (1.0 - alpha) * P_SKEW + alpha * P_UNIF
    H_val = shannon_entropy(probs)
    codes = build_huffman_codes(probs)
    L_val = sum(probs[i] * len(codes[SYMBOLS[i]]) for i in range(4))
    savings = (2.0 - L_val) / 2.0 * 100.0

    # 1. Cập nhật cột xác suất & nhãn Huffman
    for i, b in enumerate(bars):
        p_i = probs[i]
        b.set_height(p_i)
        code_labels[i].set_position((i, p_i + 0.025))
        code_labels[i].set_text(f"{SYMBOLS[i]}: {codes[SYMBOLS[i]]}\n({p_i*100:4.1f}%)")

    # 2. Sinh dòng ký tự trôi liên tục trên băng chuyền theo xác suất hiện tại
    shift = frame // 2
    cdf = np.cumsum(probs)
    seq = []
    for k in range(11):
        u = UNIFORM_NOISE[(shift + k) % len(UNIFORM_NOISE)]
        sym_idx = int(np.searchsorted(cdf, u, side="right"))
        sym_idx = min(sym_idx, 3)
        seq.append(SYMBOLS[sym_idx])

    huff_stream = " ".join(codes[s] for s in seq)
    fix_stream = " ".join(FIXED_CODES[s] for s in seq)
    n_huff_bits = sum(len(codes[s]) for s in seq)
    n_fix_bits = 2 * len(seq)

    txt_chars.set_text("  ".join(seq))
    txt_huff.set_text(huff_stream[:44])
    txt_fixed.set_text(fix_stream[:44])
    txt_ratio.set_text(f"Tiết kiệm: {savings:4.1f}%  ({n_huff_bits}b / {n_fix_bits}b)")

    # 3. Cập nhật điểm sáng trên đường cong Shannon
    dot_H.set_data([alpha], [H_val])
    dot_L.set_data([alpha], [L_val])

    if holding:
        final_banner.set_text("KẾT LUẬN: Khi nguồn hoàn toàn ngẫu nhiên (H = 2.00 bits),\nkhông thể nén nhỏ hơn giới hạn Shannon!")
        final_banner.get_bbox_patch().set_alpha(0.94)
        final_banner.set_alpha(1.0)
    else:
        final_banner.set_alpha(0.0)
        final_banner.get_bbox_patch().set_alpha(0.0)

    status_txt.set_text(
        f"α = {alpha:4.2f}  |  H(X) = {H_val:4.2f} bits  |  L_avg(Huffman) = {L_val:4.2f} bits  |  Chuẩn 2-bit = 2.00  |  Nén: {savings:4.1f}%"
    )
    return (*bars, *code_labels, txt_chars, txt_huff, txt_fixed, txt_ratio, dot_H, dot_L, final_banner, status_txt)

anim = FuncAnimation(fig, update, frames=TOTAL_FRAMES, interval=1000 / 24, blit=False)
output_gif = "shannon_information_entropy.gif"
anim.save(output_gif, writer=PillowWriter(fps=24))
print(f"Đã xuất hoạt ảnh Lý thuyết Thông tin & Entropy Shannon thành công: {output_gif}")
plt.show()
`;

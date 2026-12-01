export const PYTHON_BLACK_SCHOLES_CODE = String.raw`"""
Chứng minh trực quan Phương trình Black–Scholes (1973):
    ∂V/∂t + 1/2 * σ² * S² * ∂²V/∂S² + r * S * ∂V/∂S - r * V = 0

Kết nối 3 trụ cột Toán Tài chính:
  1. Chuyển động Brown hình học (GBM): dS = μ S dt + σ S dW_t.
  2. Bổ đề Itô & Phòng ngừa Delta (Π = V - Δ·S, Δ = ∂V/∂S) triệt tiêu dW_t và μ.
  3. Kiểm chứng song song: Giải tích Black–Scholes, Monte Carlo (N = 20,000) & Sai phân Ngược (FD).

Thư viện: Chỉ sử dụng numpy và matplotlib (tự viết hàm N(d) bằng xấp xỉ Abramowitz & Stegun).
"""

import numpy as np
import matplotlib.pyplot as plt
from matplotlib.animation import FuncAnimation, PillowWriter

# ==========================================
# 1. HÀM PHÂN PHỐI CHUẨN TÍCH LŨY N(x) BẰNG NUMPY THUẦN (SAI SỐ < 1.5e-7)
# ==========================================
def norm_cdf(x):
    """Xấp xỉ Abramowitz & Stegun 7.1.26 cho N(x) không cần scipy."""
    x_arr = np.asarray(x, dtype=float)
    sign = np.where(x_arr < 0.0, -1.0, 1.0)
    z = np.abs(x_arr) / np.sqrt(2.0)
    p = 0.3275911
    t = 1.0 / (1.0 + p * z)
    a1, a2, a3, a4, a5 = 0.254829592, -0.284496736, 1.421413741, -1.453152027, 1.061405429
    erf_approx = 1.0 - (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t) * np.exp(-z * z)
    return 0.5 * (1.0 + sign * erf_approx)

def norm_pdf(x):
    return np.exp(-0.5 * np.asarray(x, dtype=float) ** 2) / np.sqrt(2.0 * np.pi)

def bs_call_analytical(S, K, r, sigma, tau):
    S_arr = np.asarray(S, dtype=float)
    intrinsic = np.maximum(0.0, S_arr - K)
    if tau <= 1e-4:
        delta = np.where(S_arr > K, 1.0, np.where(S_arr < K, 0.0, 0.5))
        gamma = np.zeros_like(S_arr)
        return intrinsic, delta, gamma

    vol_sqrt = sigma * np.sqrt(tau)
    d1 = (np.log(np.maximum(S_arr, 1e-8) / K) + (r + 0.5 * sigma ** 2) * tau) / vol_sqrt
    d2 = d1 - vol_sqrt
    nd1 = norm_cdf(d1)
    nd2 = norm_cdf(d2)
    price = S_arr * nd1 - K * np.exp(-r * tau) * nd2
    gamma = norm_pdf(d1) / (np.maximum(S_arr, 1e-8) * vol_sqrt)
    return np.maximum(intrinsic, price), nd1, gamma

# ==========================================
# 2. THAM SỐ THỊ TRƯỜNG & KIỂM CHỨNG MONTE CARLO + SAI PHÂN HỮU HẠN
# ==========================================
S0 = 100.0
K = 100.0
r = 0.05
sigma = 0.25
T = 1.0

# --- 2A. Mô phỏng 45 quỹ đạo GBM hiển thị + 20,000 kịch bản Monte Carlo ---
rng = np.random.default_rng(1973)
N_VIS = 45
N_STEPS = 80
t_grid = np.linspace(0.0, T, N_STEPS + 1)
dt = T / N_STEPS
Z_vis = rng.standard_normal((N_VIS, N_STEPS))
log_inc = (r - 0.5 * sigma ** 2) * dt + sigma * np.sqrt(dt) * Z_vis
S_paths = np.empty((N_VIS, N_STEPS + 1), dtype=float)
S_paths[:, 0] = S0
S_paths[:, 1:] = S0 * np.exp(np.cumsum(log_inc, axis=1))

# Kiểm chứng Monte Carlo chính xác (Antithetic Variates, 20,000 mẫu)
Z_mc = rng.standard_normal(10000)
Z_mc = np.concatenate([Z_mc, -Z_mc])
S_T_mc = S0 * np.exp((r - 0.5 * sigma ** 2) * T + sigma * np.sqrt(T) * Z_mc)
C_mc_t0 = np.exp(-r * T) * np.mean(np.maximum(S_T_mc - K, 0.0))
C_bs_t0, delta_t0, gamma_t0 = bs_call_analytical(S0, K, r, sigma, T)

# --- 2B. Sai phân Hữu hạn Ngược thời gian (Implicit Backward FD) ---
def solve_bs_backward_fd(s_out, K_val, r_val, sig_val, tau_val):
    if tau_val <= 1e-4:
        return np.maximum(0.0, s_out - K_val)
    M, S_max = 120, 220.0
    dS = S_max / M
    n_t = max(14, int(tau_val * 36))
    dt_fd = tau_val / n_t
    V = np.maximum(0.0, np.arange(M + 1) * dS - K_val)

    idx = np.arange(1, M)
    sig2i2 = (sig_val ** 2) * (idx ** 2)
    ri = r_val * idx
    a = -0.5 * dt_fd * (sig2i2 - ri)
    b = 1.0 + dt_fd * (sig2i2 + r_val)
    c = -0.5 * dt_fd * (sig2i2 + ri)

    c_p = np.empty(M - 1)
    d_p = np.empty(M - 1)
    for step in range(1, n_t + 1):
        rhs = V[1:M].copy()
        upper = S_max - K_val * np.exp(-r_val * step * dt_fd)
        rhs[-1] -= c[-1] * upper
        c_p[0] = c[0] / b[0]
        d_p[0] = rhs[0] / b[0]
        for j in range(1, M - 1):
            denom = b[j] - a[j] * c_p[j - 1]
            c_p[j] = c[j] / denom
            d_p[j] = (rhs[j] - a[j] * d_p[j - 1]) / denom
        V[0], V[M], V[M - 1] = 0.0, upper, d_p[-1]
        for j in range(M - 3, -1, -1):
            V[j + 1] = d_p[j] - c_p[j] * V[j + 2]
    return np.interp(s_out, np.arange(M + 1) * dS, V)

print(f"Kiểm chứng tại t=0: C_BS = {C_bs_t0:.4f} | C_MonteCarlo = {C_mc_t0:.4f} | C_FD = {solve_bs_backward_fd([S0], K, r, sigma, T)[0]:.4f}")

# ==========================================
# 3. THIẾT LẬP 3 KHUNG ĐỒ HỌA WALL STREET DARK MODE
# ==========================================
plt.style.use("dark_background")
fig = plt.figure(figsize=(14.2, 8.2), dpi=120)
fig.patch.set_facecolor("#050811")
gs = fig.add_gridspec(2, 2, width_ratios=[1.12, 1.0], height_ratios=[1.05, 0.95],
                      hspace=0.34, wspace=0.20, left=0.06, right=0.96, top=0.80, bottom=0.08)

ax_gbm = fig.add_subplot(gs[:, 0])
ax_price = fig.add_subplot(gs[0, 1])
ax_delta = fig.add_subplot(gs[1, 1])

fig.suptitle(
    r"Phương trình Black–Scholes (1973):   $\frac{\partial V}{\partial t} + \frac{1}{2}\sigma^2 S^2 \frac{\partial^2 V}{\partial S^2} + r S \frac{\partial V}{\partial S} - r V = 0$",
    fontsize=13.2, fontweight="bold", color="#f8fafc", y=0.955
)
status_txt = fig.text(
    0.50, 0.880, "", ha="center", va="center",
    fontsize=9.2, fontfamily="monospace", color="#fde68a",
    bbox=dict(boxstyle="round,pad=0.35", facecolor="#0f172a", edgecolor="#38bdf8", alpha=0.95)
)

# --- KHUNG TRÁI: QUỸ ĐẠO GBM & PHÂN PHỐI LOGNORMAL TẠI ĐÁO HẠN T ---
ax_gbm.set_facecolor("#080e1c")
ax_gbm.set_xlim(0.0, 1.24)
ax_gbm.set_ylim(45.0, 170.0)
ax_gbm.grid(True, color="#172033", lw=0.6)
ax_gbm.axhline(K, color="#f8fafc", ls="--", lw=1.3, alpha=0.85, label=f"Giá thực hiện K = {K:.0f}")
ax_gbm.axvline(T, color="#475569", ls=":", lw=1.1)

gbm_lines = []
for p in range(N_VIS):
    is_itm = S_paths[p, -1] > K
    col = "#34d399" if is_itm else "#f87171"
    alp = 0.62 if is_itm else 0.30
    (ln,) = ax_gbm.plot([], [], color=col, lw=1.15, alpha=alp)
    gbm_lines.append(ln)

# Mật độ Lognormal thẳng đứng ở mép phải t = T
s_pdf = np.linspace(45.0, 170.0, 220)
log_mu = np.log(S0) + (r - 0.5 * sigma ** 2) * T
log_sd = sigma * np.sqrt(T)
pdf_vals = np.exp(-0.5 * ((np.log(s_pdf) - log_mu) / log_sd) ** 2) / (s_pdf * log_sd * np.sqrt(2 * np.pi))
pdf_scaled = T + 0.21 * (pdf_vals / np.max(pdf_vals))
ax_gbm.fill_betweenx(s_pdf, T, pdf_scaled, where=(s_pdf >= K), color="#10b981", alpha=0.28, label="ITM (S_T > K)")
ax_gbm.fill_betweenx(s_pdf, T, pdf_scaled, where=(s_pdf < K), color="#ef4444", alpha=0.20, label="OTM (S_T ≤ K)")
ax_gbm.plot(pdf_scaled, s_pdf, color="#38bdf8", lw=1.6)
time_vline = ax_gbm.axvline(0.0, color="#facc15", lw=1.8, alpha=0.9)

ax_gbm.set_xlabel("Thời gian t (năm) & Phân phối Lognormal tại T", color="#cbd5e1", fontsize=9.5)
ax_gbm.set_ylabel("Giá tài sản cơ sở S_t", color="#cbd5e1", fontsize=9.5)
ax_gbm.set_title("1. Chuyển động Brown Hình học (GBM) & Phân phối Đáo hạn", fontsize=10.5, color="#e2e8f0", pad=7)
ax_gbm.legend(loc="upper left", facecolor="#0f172a", edgecolor="#334155", fontsize=7.8)

# --- KHUNG TRÊN PHẢI: ĐƯỜNG CONG GIÁ QUYỀN CHỌN V(S,t) & KIỂM CHỨNG FD ---
S_curve = np.linspace(50.0, 155.0, 160)
S_fd_pts = np.linspace(55.0, 150.0, 15)
ax_price.set_facecolor("#080e1c")
ax_price.set_xlim(50.0, 155.0)
ax_price.set_ylim(-3.0, 62.0)
ax_price.grid(True, color="#172033", lw=0.6)
ax_price.plot(S_curve, np.maximum(0.0, S_curve - K), color="#f8fafc", ls="--", lw=1.4, label=r"Payoff $\max(S-K, 0)$")
(bs_curve_line,) = ax_price.plot([], [], color="#facc15", lw=2.5, label="Giải tích Black–Scholes C(S,t)")
(fd_dots,) = ax_price.plot([], [], "o", color="#2dd4bf", ms=4.2, alpha=0.9, label="Sai phân ngược FD")
(spot_price_dot,) = ax_price.plot([], [], "o", color="#fb923c", ms=7.2, markeredgecolor="#ffffff", markeredgewidth=1.0)
tv_text = ax_price.text(53.0, 52.0, "", color="#fde68a", fontsize=8.3, fontfamily="monospace")
ax_price.set_ylabel("Giá quyền chọn C(S, t)", color="#cbd5e1", fontsize=9.2)
ax_price.set_title(r"2. Giá trị Quyền chọn C(S,t), Giá trị Thời gian & Độ cong Gamma ($\Gamma$)", fontsize=10.3, color="#e2e8f0", pad=6)
ax_price.legend(loc="upper left", facecolor="#0f172a", edgecolor="#334155", fontsize=7.6)

# --- KHUNG DƯỚI PHẢI: DELTA HEDGING Δ = ∂V/∂S = N(d₁) ---
ax_delta.set_facecolor("#080e1c")
ax_delta.set_xlim(50.0, 155.0)
ax_delta.set_ylim(-0.06, 1.08)
ax_delta.grid(True, color="#172033", lw=0.6)
ax_delta.axvline(K, color="#64748b", ls=":", lw=1.1)
ax_delta.step([50.0, K, 155.0], [0.0, 0.0, 1.0], where="post", color="#475569", ls="--", lw=1.2, label="Delta tại đáo hạn")
(delta_line,) = ax_delta.plot([], [], color="#38bdf8", lw=2.4, label=r"$\Delta(S,t) = \partial V / \partial S = N(d_1)$")
(delta_dot,) = ax_delta.plot([], [], "o", color="#facc15", ms=7.0, markeredgecolor="#ffffff", markeredgewidth=1.0)
ax_delta.set_xlabel("Giá cổ phiếu S", color="#cbd5e1", fontsize=9.5)
ax_delta.set_ylabel(r"Hệ số phòng ngừa $\Delta$", color="#cbd5e1", fontsize=9.2)
ax_delta.set_title(r"3. Phòng ngừa Rủi ro Động ($\Pi = V - \Delta \cdot S \implies d\Pi = r\Pi dt$)", fontsize=10.3, color="#e2e8f0", pad=6)
ax_delta.legend(loc="upper left", facecolor="#0f172a", edgecolor="#334155", fontsize=7.8)

# ==========================================
# 4. CẬP NHẬT HOẠT ẢNH ĐỒNG BỘ (160 FRAMES)
# ==========================================
TOTAL_FRAMES = 160
t_sweep = np.linspace(0.0, 0.992 * T, TOTAL_FRAMES)

def update(frame):
    t_cur = float(t_sweep[frame])
    tau_cur = max(0.008, T - t_cur)

    k_step = max(2, int(2 + (t_cur / T) * (N_STEPS - 1)))
    for p, ln in enumerate(gbm_lines):
        ln.set_data(t_grid[:k_step + 1], S_paths[p, :k_step + 1])
    time_vline.set_xdata([t_cur, t_cur])

    c_vals, d_vals, _ = bs_call_analytical(S_curve, K, r, sigma, tau_cur)
    bs_curve_line.set_data(S_curve, c_vals)
    fd_dots.set_data(S_fd_pts, solve_bs_backward_fd(S_fd_pts, K, r, sigma, tau_cur))

    c_s0, d_s0, g_s0 = bs_call_analytical(S0, K, r, sigma, tau_cur)
    c_s0, d_s0, g_s0 = float(c_s0), float(d_s0), float(g_s0)
    spot_price_dot.set_data([S0], [c_s0])
    tv_text.set_text(f"Time Value = {c_s0 - max(0.0, S0 - K):.2f}\nGamma Γ    = {g_s0:.4f}")

    delta_line.set_data(S_curve, d_vals)
    delta_dot.set_data([S0], [d_s0])

    status_txt.set_text(
        f"T - t = {tau_cur:5.3f} yr | S = {S0:.0f}, K = {K:.0f} | C_BS = {c_s0:5.2f} (MC: {C_mc_t0:5.2f} tại t=0) | Δ = {d_s0:.3f} | Γ = {g_s0:.4f}"
    )
    return (*gbm_lines, time_vline, bs_curve_line, fd_dots, spot_price_dot, tv_text, delta_line, delta_dot, status_txt)

anim = FuncAnimation(fig, update, frames=TOTAL_FRAMES, interval=1000 / 24, blit=False)
output_gif = "black_scholes_pde_hedging.gif"
anim.save(output_gif, writer=PillowWriter(fps=24))
print(f"Đã xuất hoạt ảnh Phương trình Black–Scholes thành công: {output_gif}")
plt.show()
`;

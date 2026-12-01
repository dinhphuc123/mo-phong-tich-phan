export const PYTHON_SCHRODINGER_CODE = `"""
Mô phỏng Phương trình Schrödinger phụ thuộc thời gian 1 chiều (1D TDSE)
Phương trình: i * hbar * d(psi)/dt = -(hbar^2 / 2m) * d^2(psi)/dx^2 + V(x) * psi
Thế năng tự do: V(x) = 0
Phương pháp số: Tích phân Split-Step Fourier (tặng kèm hàm RK4 để tham khảo)
Hiển thị: Hoạt ảnh mượt mà mật độ xác suất |psi(x, t)|^2 và xuất file GIF.
"""

import numpy as np
import matplotlib.pyplot as plt
from matplotlib.animation import FuncAnimation, PillowWriter

# ==========================================
# 1. THIẾT LẬP HẰNG SỐ VẬT LÝ & LƯỚI KHÔNG GIAN
# ==========================================
hbar = 1.0          # Hằng số Planck rút gọn (đơn vị tự nhiên)
m = 1.0             # Khối lượng hạt

N = 1024            # Số điểm lưới không gian (lũy thừa của 2 để tối ưu FFT)
L = 80.0            # Chiều dài miền không gian [-L/2, L/2]
dx = L / N
x = np.linspace(-L / 2, L / 2, N, endpoint=False)

# Lưới số sóng k cho phép biến đổi Fourier
k = 2 * np.pi * np.fft.fftfreq(N, d=dx)

# Thế năng V(x) = 0 (hệ hạt tự do)
V = np.zeros_like(x)

# ==========================================
# 2. KHỞI TẠO GÓI SÓNG GAUSS TẠI t = 0
# ==========================================
x0 = -18.0          # Vị trí tâm gói sóng ban đầu
sigma0 = 1.4        # Độ rộng chuẩn ban đầu (Delta x_0)
k0 = 2.2            # Số sóng trung tâm (xung lượng p0 = hbar * k0)

norm_factor = (2 * np.pi * sigma0**2) ** (-0.25)
psi0 = norm_factor * np.exp(-((x - x0) ** 2) / (4 * sigma0**2)) * np.exp(1j * k0 * x)

# Chuẩn hóa rời rạc chính xác sao cho integral(|psi|^2 dx) = 1
psi = psi0 / np.sqrt(np.sum(np.abs(psi0) ** 2) * dx)

# ==========================================
# 3. BỘ GIẢI PHƯƠNG TRÌNH SCHRÖDINGER (SPLIT-STEP & RK4)
# ==========================================
def step_split_fourier(psi_curr, dt):
    """Phương pháp Split-Step Fourier (bảo toàn chuẩn xác suất tuyệt đối)."""
    # Nửa bước thế năng
    psi_half = psi_curr * np.exp(-1j * V * dt / (2 * hbar))
    # Bước động năng trong không gian xung lượng k
    psi_k = np.fft.fft(psi_half)
    psi_k *= np.exp(-1j * (hbar * k**2 / (2 * m)) * dt)
    psi_space = np.fft.ifft(psi_k)
    # Nửa bước thế năng còn lại
    return psi_space * np.exp(-1j * V * dt / (2 * hbar))

def rhs_tdse(psi_curr):
    """Vế phải của d(psi)/dt cho phương pháp RK4 (sai phân bậc 4)."""
    laplacian = (
        -np.roll(psi_curr, -2)
        + 16 * np.roll(psi_curr, -1)
        - 30 * psi_curr
        + 16 * np.roll(psi_curr, 1)
        - np.roll(psi_curr, 2)
    ) / (12 * dx**2)
    H_psi = -(hbar**2 / (2 * m)) * laplacian + V * psi_curr
    return -1j * H_psi / hbar

def step_rk4(psi_curr, dt):
    """Phương pháp Runge-Kutta bậc 4 (yêu cầu dt <= 0.4 * dx^2 để ổn định)."""
    k1 = rhs_tdse(psi_curr)
    k2 = rhs_tdse(psi_curr + 0.5 * dt * k1)
    k3 = rhs_tdse(psi_curr + 0.5 * dt * k2)
    k4 = rhs_tdse(psi_curr + dt * k3)
    return psi_curr + (dt / 6.0) * (k1 + 2 * k2 + 2 * k3 + k4)

# ==========================================
# 4. CẤU HÌNH ĐỒ HỌA & HOẠT ẢNH MATPLOTLIB
# ==========================================
dt_frame = 0.08     # Bước thời gian giữa 2 khung hình
n_frames = 180      # Tổng số khung hình (~14.4 giây vật lý, 30 fps -> 6 giây video)

plt.style.use("dark_background")
fig, ax = plt.subplots(figsize=(10, 5.4), dpi=120)
fig.patch.set_facecolor("#080c14")
ax.set_facecolor("#0d1320")

prob_init = np.abs(psi) ** 2
max_y = np.max(prob_init) * 1.15

# Đường bao mật độ xác suất |psi(x, t)|^2 và phần thực Re(psi)
(line_prob,) = ax.plot(x, prob_init, color="#38bdf8", lw=2.4, label=r"$|\psi(x,t)|^2$ (Mật độ xác suất)")
(line_real,) = ax.plot(x, np.real(psi) * 0.35, color="#f59e0b", lw=1.0, alpha=0.65, label=r"$0.35\,\mathrm{Re}[\psi(x,t)]$ (Pha sóng)")
fill_prob = ax.fill_between(x, 0, prob_init, color="#38bdf8", alpha=0.22)

# Đường tham chiếu đỉnh xác suất ban đầu
ax.axhline(np.max(prob_init), color="#64748b", ls="--", lw=0.9, alpha=0.6, label=r"Đỉnh ban đầu $|\psi(x,0)|_{\max}^2$")

ax.set_xlim(-30, 30)
ax.set_ylim(-0.22, max_y)
ax.set_xlabel("Vị trí không gian $x$ (đơn vị tự nhiên)", fontsize=11, color="#e2e8f0")
ax.set_ylabel(r"Mật độ xác suất $|\psi(x, t)|^2$", fontsize=11, color="#e2e8f0")
ax.set_title(
    r"Sự lan truyền và phân tán của gói sóng Gauss ($V(x)=0$)",
    fontsize=13,
    fontweight="bold",
    color="#f8fafc",
    pad=12,
)
ax.grid(True, color="#1e293b", linestyle="-", linewidth=0.7)
ax.legend(loc="upper right", frameon=True, facecolor="#0f172a", edgecolor="#334155", fontsize=9.5)

info_text = ax.text(
    0.02,
    0.93,
    "",
    transform=ax.transAxes,
    color="#e2e8f0",
    fontsize=10,
    family="monospace",
    verticalalignment="top",
    bbox=dict(boxstyle="round,pad=0.4", facecolor="#0f172a", edgecolor="#334155", alpha=0.9),
)

def update(frame):
    global psi, fill_prob
    if frame > 0:
        # Dùng step_split_fourier cho độ chính xác tán sắc tuyệt đối
        psi = step_split_fourier(psi, dt_frame)

    t = frame * dt_frame
    prob = np.abs(psi) ** 2
    norm = np.sum(prob) * dx
    mean_x = np.sum(x * prob) * dx
    sigma_t = np.sqrt(np.maximum(0.0, np.sum((x**2) * prob) * dx - mean_x**2))

    line_prob.set_ydata(prob)
    line_real.set_ydata(np.real(psi) * 0.35)

    # Cập nhật vùng tô màu dưới đường cong mật độ xác suất
    fill_prob.remove()
    fill_prob = ax.fill_between(x, 0, prob, color="#38bdf8", alpha=0.22)

    info_text.set_text(
        f"t = {t:5.2f} | <x> = {mean_x:+6.2f} | sigma(t) = {sigma_t:4.2f} | Norm = {norm:.5f}"
    )
    return line_prob, line_real, fill_prob, info_text

anim = FuncAnimation(fig, update, frames=n_frames, interval=33, blit=False)

# Lưu ra file GIF chất lượng cao (không cần FFmpeg)
output_gif = "schrodinger_1d_dispersion.gif"
anim.save(output_gif, writer=PillowWriter(fps=30))
print(f"Đã tạo hoạt ảnh thành công: {output_gif}")
plt.tight_layout()
plt.show()
`;

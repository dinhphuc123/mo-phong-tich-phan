export const PYTHON_INTEGRAL_FILENAME = 'riemann_integral_convergence.py';

export const PYTHON_INTEGRAL_CODE = `"""
Mô phỏng Hội tụ Tổng Riemann & Tích phân xác định
Xuất hoạt ảnh GIF (chỉ dùng numpy + matplotlib + pillow)
"""
import numpy as np
import matplotlib.pyplot as plt
from matplotlib.animation import FuncAnimation, PillowWriter

# Hàm số f(x) = 0.25*x^2 + 0.5 trên đoạn [a, b]
f = lambda x: 0.25 * x**2 + 0.5
a, b = 0.0, 4.0
exact_val = (0.25 / 3.0) * (b**3 - a**3) + 0.5 * (b - a)

n_values = [2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 28, 40, 60, 80]

fig, ax = plt.subplots(figsize=(8, 5), dpi=110)
fig.patch.set_facecolor('#0f172a')

xs = np.linspace(a - 0.5, b + 0.5, 400)
ys = f(xs)

def update(frame_idx):
    ax.clear()
    ax.set_facecolor('#0f172a')
    n = n_values[frame_idx]
    dx = (b - a) / n
    x_left = np.linspace(a, b - dx, n)
    h_left = f(x_left)
    approx = np.sum(h_left * dx)
    err = abs(approx - exact_val)

    ax.plot(xs, ys, color='#34d399', lw=2.5, label='y = 0.25x² + 0.5')
    ax.bar(x_left, h_left, width=dx, align='edge',
           color='#38bdf8', alpha=0.35, edgecolor='#38bdf8', lw=1.0)
    ax.axhline(0, color='#64748b', lw=1)
    ax.axvline(a, color='#fbbf24', ls='--', lw=1)
    ax.axvline(b, color='#fbbf24', ls='--', lw=1)

    ax.set_xlim(a - 0.5, b + 0.5)
    ax.set_ylim(-0.4, max(ys) + 0.8)
    ax.tick_params(colors='#cbd5e1')
    for spine in ax.spines.values():
        spine.set_color('#334155')

    ax.set_title(
        f'Tổng Riemann Trái (n = {n}) | S_n = {approx:.4f} | ∫f(x)dx = {exact_val:.4f} | Sai số = {err:.4f}',
        color='#f1f5f9', fontsize=10, pad=10
    )
    ax.legend(loc='upper left', facecolor='#1e293b', edgecolor='#334155', labelcolor='#f1f5f9')

anim = FuncAnimation(fig, update, frames=len(n_values), interval=550, repeat=True)
anim.save('riemann_integral_convergence.gif', writer=PillowWriter(fps=2))
print('Đã xuất tệp riemann_integral_convergence.gif thành công!')
plt.show()
`;

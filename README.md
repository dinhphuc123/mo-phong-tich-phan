# 17 Phương trình Thay đổi Thế giới — Phòng Thí nghiệm Mô phỏng 3D & Mã Python

Bộ mã nguồn mở trực quan hóa và chứng minh sinh động **17 phương trình kinh điển của Toán học, Vật lý, Kỹ thuật và Tài chính định lượng**, kết hợp:

- **Ứng dụng Web 3D tương tác (React + TypeScript + Three.js WebGL)**: cho phép xoay góc nhìn, điều chỉnh tham số thời gian thực, tạm dừng/chạy từng bước và quan sát các đại lượng vật lý/toán học tức thời.
- **17 kịch bản Python độc lập (`numpy` + `matplotlib`)**: tự động xuất hoạt ảnh `.gif` minh họa từng chứng minh mà không cần cài đặt thêm `scipy` hay `pandas`.

---

## Danh sách 17 Phương trình tích hợp

| # | Chủ đề | Phương trình biểu tượng | Tệp Python tải về từ ứng dụng |
|---|---|---|---|
| 1 | **Định lý Pythagoras** | $a^2 + b^2 = c^2$ | `pythagoras_rearrangement_proof.py` |
| 2 | **Logarit (Napier)** | $\log(xy) = \log x + \log y$ | `logarithm_slide_rule_proof.py` |
| 3 | **Đạo hàm (Newton)** | $f'(x_0) = \lim_{\Delta x \to 0} \frac{f(x_0+\Delta x)-f(x_0)}{\Delta x}$ | `newton_derivative_convergence.py` |
| 4 | **Vạn vật Hấp dẫn (Newton)** | $F = G\frac{Mm}{r^2}$ | `newton_universal_gravitation.py` |
| 5 | **Số phức & Công thức Euler** | $i^2 = -1,\; e^{i\theta} = \cos\theta + i\sin\theta$ | `euler_complex_rotation.py` |
| 6 | **Công thức Đa diện Euler** | $V - E + F = 2$ | `euler_polyhedron_topology.py` |
| 7 | **Phân phối Chuẩn Gauss & CLT** | $f(x) = \frac{1}{\sigma\sqrt{2\pi}} e^{-\frac{1}{2}\left(\frac{x-\mu}{\sigma}\right)^2}$ | `galton_gaussian_clt.py` |
| 8 | **Phương trình Sóng 1D (d’Alembert)** | $\frac{\partial^2 u}{\partial t^2} = c^2 \frac{\partial^2 u}{\partial x^2}$ | `wave_1d_dalembert.py` |
| 9 | **Biến đổi & Chuỗi Fourier** | $\hat{f}(\xi) = \int_{-\infty}^{\infty} f(x)e^{-2\pi i x \xi}\,dx$ | `fourier_epicycles_fft.py` |
| 10 | **Navier–Stokes (CFD 2D)** | $\rho(\partial_t \vec{u} + (\vec{u}\cdot\nabla)\vec{u}) = -\nabla p + \mu\nabla^2\vec{u} + \vec{f}$ | `navier_stokes_karman.py` |
| 11 | **Hệ phương trình Maxwell** | $\nabla\times\vec{E}=-\frac{\partial\vec{B}}{\partial t},\; \nabla\times\vec{B}=\mu_0\epsilon_0\frac{\partial\vec{E}}{\partial t}$ | `maxwell_em_wave.py` |
| 12 | **Định luật II Nhiệt động học & Boltzmann** | $\Delta S \ge 0,\; S = k_B \ln \Omega$ | `boltzmann_entropy_2nd_law.py` |
| 13 | **Thuyết Tương đối Hẹp (Einstein)** | $\Delta t = \gamma \Delta t_0,\; E = mc^2$ | `einstein_relativity_emc2.py` |
| 14 | **Phương trình Schrödinger 1D** | $i\hbar\frac{\partial\psi}{\partial t} = -\frac{\hbar^2}{2m}\frac{\partial^2\psi}{\partial x^2} + V(x)\psi$ | `schrodinger_1d_dispersion.py` |
| 15 | **Lý thuyết Thông tin & Entropy Shannon** | $H(X) = -\sum P(x_i)\log_2 P(x_i)$ | `shannon_information_entropy.py` |
| 16 | **Lý thuyết Hỗn loạn (Ánh xạ Logistic)** | $x_{n+1} = r x_n(1 - x_n)$ | `logistic_map_chaos_bifurcation.py` |
| 17 | **Phương trình Black–Scholes** | $\frac{\partial V}{\partial t} + \frac{1}{2}\sigma^2 S^2\frac{\partial^2 V}{\partial S^2} + rS\frac{\partial V}{\partial S} - rV = 0$ | `black_scholes_pde_hedging.py` |

---

## Yêu cầu Hệ thống

- **Chạy ứng dụng Web 3D**: [Node.js](https://nodejs.org/) phiên bản **18 trở lên** (khuyên dùng Node 20 LTS) và `npm`.
- **Chạy các tệp Python xuất GIF** *(tùy chọn)*: [Python](https://www.python.org/) phiên bản **3.9 trở lên** cùng thư viện `numpy`, `matplotlib`, `pillow`.

---

## Hướng dẫn Cài đặt & Chạy Ứng dụng Web 3D

```bash
# 1. Tải mã nguồn về máy
git clone https://github.com/<ten-tai-khoan-github>/<ten-repo>.git
cd <ten-repo>

# 2. Cài đặt toàn bộ thư viện phụ thuộc
npm install

# 3. Khởi chạy máy chủ phát triển cục bộ
npm run dev
```

Sau khi chạy lệnh `npm run dev`, mở trình duyệt và truy cập:

```text
http://localhost:3000
```

### Các lệnh khác

```bash
# Kiểm tra kiểu dữ liệu TypeScript
npm run lint

# Đóng gói bản sản phẩm (thư mục dist/)
npm run build

# Xem trước bản sản phẩm sau khi build
npm run preview
```

### Phím tắt trong ứng dụng
- `Space`: Tạm dừng / Chạy tiếp mô phỏng
- `R`: Đặt lại mô phỏng hiện tại
- `H`: Ẩn / Hiện bảng điều khiển phía dưới
- `Esc`: Đóng hộp thoại mã Python

---

## Hướng dẫn Chạy Mã Python & Xuất Hoạt ảnh GIF

Trong giao diện Web 3D, chọn bất kỳ phương trình nào trên thanh chế độ và nhấn nút **Mã Python** ở thanh điều khiển dưới cùng để xem hoặc tải tệp `.py` tương ứng.

```bash
# Tạo môi trường ảo Python (khuyến nghị)
python -m venv .venv

# Kích hoạt môi trường ảo:
# - Windows (PowerShell):
.\.venv\Scripts\Activate.ps1
# - macOS / Linux:
source .venv/bin/activate

# Cài đặt thư viện tiêu chuẩn
pip install numpy matplotlib pillow

# Chạy một tệp mô phỏng bất kỳ đã tải về (ví dụ Black-Scholes)
python black_scholes_pde_hedging.py
```

Tệp hoạt ảnh `.gif` sẽ được xuất ngay trong thư mục hiện tại kèm cửa sổ đồ thị tương tác.

---

## Giấy phép

Phát hành theo giấy phép mã nguồn mở **MIT License** — xem chi tiết trong tệp [LICENSE](./LICENSE).

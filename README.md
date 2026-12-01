# Phòng thí nghiệm Tích phân 3D — Toán 12 THPT

Ứng dụng Web 3D tương tác (React + TypeScript + Three.js WebGL + KaTeX) hỗ trợ giáo viên và học sinh trực quan hóa các khái niệm trọng tâm của **Tích phân – Toán 12 THPT**.

---

## Tính năng nổi bật

- **Tổng Riemann & Hội tụ tích phân:**
  - Trực quan hóa các hình chữ nhật Riemann 3D (phân biệt phần dương $f(x) \ge 0$ và phần âm $f(x) < 0$).
  - Hỗ trợ 4 phương pháp xấp xỉ: **Tổng Trái**, **Tổng Phải**, **Trung Điểm**, **Hình Thang**.
  - Thanh trượt số phần chia $n$ ($1 \to 80$) kèm hoạt ảnh tăng dần $n$ và thanh **Độ chính xác hội tụ (%)**.
- **Diện tích hình phẳng 2 đồ thị ($f(x)$ và $g(x)$):**
  - Bật/tắt hàm thứ hai $g(x)$, tự động dò tìm giao điểm và nút 1 chạm **Đặt cận $[a, b]$ theo giao điểm**.
  - Tính đồng thời $S = \int_a^b |f(x) - g(x)|\,dx$ và thể tích $V = \pi \int_a^b |f^2(x) - g^2(x)|\,dx$.
- **Khối tròn xoay 3D quanh trục $Ox$ ($\theta: 0^\circ \to 360^\circ$):**
  - Hiển thị hình phẳng $(H)$ trên mặt phẳng $Oxy$ và lá phẳng $(H_\theta)$ xoay trực tiếp quanh trục $Ox$ tạo thành vật thể tròn xoay 3D.
- **Nhập hàm số $f(x), g(x)$ tùy ý & Hiển thị KaTeX chuẩn SGK:**
  - Hỗ trợ `^`, `sin`, `cos`, `tan`, `sqrt`, `abs`, `ln`, `log`, `exp`, `pi`, `e`.
  - Cảnh báo toán học thông minh khi hàm có điểm gián đoạn/tiệm cận hoặc khi $f(x), g(x)$ khác phía so với $Ox$ trong bài toán thể tích.
- **Công cụ dạy học trên lớp:**
  - Chuyển đổi giao diện **Sáng / Tối** đồng bộ cả không gian 3D (tối ưu cho máy chiếu).
  - **Chế độ Trình chiếu** phóng to công thức và số liệu.
  - **Chia sẻ bài giảng qua URL** (lưu hàm số, cận, góc quay) & **Chụp ảnh PNG** trực tiếp từ khung cảnh 3D.
  - Tích hợp **Mã Python** (`riemann_integral_convergence.py`) để xuất hoạt ảnh `.gif`.

---

## Phím tắt khi giảng bài

- `Space`: Chạy / Tạm dừng mô phỏng (tăng dần $n$ hoặc quay $0^\circ \to 360^\circ$)
- `H`: Ẩn / Hiện thanh điều khiển bên trái để chiếu toàn màn hình 3D
- `R`: Đặt lại thông số mặc định
- `Esc`: Đóng hộp thoại Mã Python

---

## Cài đặt & Chạy cục bộ

```bash
# 1. Cài đặt thư viện phụ thuộc
npm install --legacy-peer-deps

# 2. Khởi chạy máy chủ phát triển
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`.

### Đóng gói & Triển khai GitHub Pages

```bash
npm run build
```

Kho lưu trữ đã cấu hình sẵn workflow tại `.github/workflows/deploy.yml` để tự động triển khai lên **GitHub Pages** khi đẩy mã nguồn lên nhánh `main`.

Trước lần triển khai đầu tiên, người quản trị cần mở **Settings → Pages**, chọn **GitHub Actions** trong **Build and deployment → Source** để bật GitHub Pages. Sau đó chạy lại workflow thất bại trong tab **Actions** hoặc đẩy thay đổi lên `main`.

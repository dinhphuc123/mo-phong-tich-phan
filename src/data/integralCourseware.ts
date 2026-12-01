import { IntegralFrameState, IntegralParams } from '../physics/integralProof';

export interface IntegralQuizQuestion {
  prompt: string;
  optionsTex: string[];
  correctIndex: number;
  explanationTex: string;
}

export type StationInteractiveControl =
  | 'riemann_n_and_method'
  | 'bounds_ab'
  | 'bounds_intersections'
  | 'revolve_theta'
  | 'g_constant_and_theta';

export interface IntegralStation {
  id: string;
  number: number;
  title: string;
  observeText: string;
  observeTex?: string;
  missionPrompt: string;
  hintText: string;
  takeawayTitle: string;
  takeawayTex: string;
  controlKind: StationInteractiveControl;
  initialParams: IntegralParams;
  evaluate3D: (
    params: IntegralParams,
    state: IntegralFrameState,
  ) => { solved: boolean; liveReadoutTex: string };
  quiz: IntegralQuizQuestion;
}

export const INTEGRAL_STATIONS: IntegralStation[] = [
  {
    id: 'int_st1_riemann',
    number: 1,
    title: 'Tổng Riemann & Quá trình Hội tụ (n → ∞)',
    observeText:
      'Miền phẳng dưới parabol y = 0.25x² + 0.5 trên [0; 4] đang được xấp xỉ thô bằng n = 4 khối chữ nhật (Tổng Trái), nên phần bậc thang bị hụt làm sai số khá lớn.',
    observeTex: 'S_n = \\sum_{i=1}^n f(x_i^*)\\Delta x \\xrightarrow{n \\to +\\infty} I = \\int_0^4 (0.25x^2 + 0.5)\\,dx',
    missionPrompt:
      'Hãy kéo tăng số hình chữ nhật n (hoặc kết hợp chọn phương pháp Trung điểm / Hình thang) sao cho sai số |S_n − I| giảm xuống nhỏ hơn 0.05!',
    hintText:
      'Với Tổng Trái, hãy kéo n lên khoảng 55–80; hoặc nếu chọn phương pháp "Giữa" (Trung điểm) / "Thang" (Hình thang), chỉ cần n ≥ 6 là sai số đã nhỏ hơn 0.05!',
    takeawayTitle: 'Bản chất Hình học của Tích phân Xác định',
    takeawayTex:
      '\\int_a^b f(x)\\,dx = \\lim_{n\\to+\\infty} \\sum_{i=1}^n f(x_i^*)\\Delta x = F(b) - F(a)',
    controlKind: 'riemann_n_and_method',
    initialParams: {
      funcKey: 'parabola',
      customExpr: '0.25x^2 + 0.5',
      enableG: false,
      gExpr: '0',
      a: 0,
      b: 4,
      n: 4,
      method: 'left',
      showSolid: false,
      revolveAngle: 360,
    },
    evaluate3D: (_params, state) => ({
      solved: !state.showSolid && state.absError < 0.05,
      liveReadoutTex: `n = ${state.n} \\implies |S_{${state.n}} - I| = ${state.absError.toFixed(4)}`,
    }),
    quiz: {
      prompt: 'Khi số khoảng chia đều n tăng dần ra vô cực (n → +∞), độ rộng mỗi hình chữ nhật Δx = (b − a)/n thay đổi như thế nào?',
      optionsTex: [
        '\\Delta x \\to 0 \\text{ và sai số xấp xỉ tiến về } 0',
        '\\Delta x \\to +\\infty',
        '\\Delta x \\text{ không đổi bằng } b - a',
        '\\Delta x \\to 1',
      ],
      correctIndex: 0,
      explanationTex:
        '\\Delta x = \\frac{b-a}{n} \\xrightarrow{n\\to+\\infty} 0,\\text{ các bậc thang mịn dần và hội tụ khít vào đường cong }y=f(x).',
    },
  },
  {
    id: 'int_st2_signed',
    number: 2,
    title: 'Tích phân có dấu vs. Diện tích Hình phẳng',
    observeText:
      'Xét hàm bậc ba f(x) = 0.2x³ − 0.8x có cả phần dương (khối màu xanh nằm trên Ox) và phần âm (khối màu đỏ nằm dưới Ox). Hiện cận đang là a = −1.0 và b = 2.0.',
    observeTex: 'f(-x) = -f(x) \\quad (\\text{Hàm số lẻ đối xứng qua gốc } O)',
    missionPrompt:
      'Hãy điều chỉnh cận dưới a về −2.0 (đối xứng với b = 2.0) để phần dương và phần âm triệt tiêu nhau hoàn toàn, làm cho tích phân I = 0!',
    hintText:
      'Kéo thanh trượt cận a sang trái đến đúng giá trị a = −2.0 (giữ nguyên b = 2.0). Vì f(x) là hàm lẻ nên tích phân trên đoạn đối xứng [-2; 2] bằng 0!',
    takeawayTitle: 'Phân biệt Tích phân và Diện tích Hình phẳng',
    takeawayTex:
      'I = \\int_a^b f(x)\\,dx \\text{ (có thể âm hoặc bằng 0)} \\quad\\neq\\quad S = \\int_a^b |f(x)|\\,dx \\ge 0',
    controlKind: 'bounds_ab',
    initialParams: {
      funcKey: 'cubic',
      customExpr: '0.2x^3 - 0.8x',
      enableG: false,
      gExpr: '0',
      a: -1.0,
      b: 2.0,
      n: 40,
      method: 'mid',
      showSolid: false,
      revolveAngle: 360,
    },
    evaluate3D: (params, state) => ({
      solved:
        Math.abs(params.a - -2.0) < 0.08 &&
        Math.abs(params.b - 2.0) < 0.08 &&
        Math.abs(state.exactIntegral) < 0.02,
      liveReadoutTex: `\\int_{${state.a.toFixed(1)}}^{${state.b.toFixed(1)}} f(x)\\,dx = ${state.exactIntegral.toFixed(4)}`,
    }),
    quiz: {
      prompt: 'Trên đoạn [−2; 2], tích phân ∫f(x)dx = 0. Hỏi diện tích hình phẳng S giới hạn bởi y = f(x), trục Ox và x = −2, x = 2 bằng bao nhiêu?',
      optionsTex: [
        'S = \\int_{-2}^{2} |f(x)|\\,dx = 2\\int_{0}^{2} |f(x)|\\,dx > 0',
        'S = 0 \\text{ vì hai miền triệt tiêu nhau}',
        'S < 0',
        'S = \\int_{-2}^{2} f(x)\\,dx = 0',
      ],
      correctIndex: 0,
      explanationTex:
        '\\text{Diện tích hình học luôn dương! Phải lấy dấu giá trị tuyệt đối }S = \\int_{-2}^{2} |0.2x^3 - 0.8x|\\,dx = 1.6 > 0.',
    },
  },
  {
    id: 'int_st3_two_curves',
    number: 3,
    title: 'Diện tích giới hạn bởi 2 Đồ thị & Giao điểm',
    observeText:
      'Cho parabol f(x) = 0.25x² + 0.5 (xanh lục) và đường thẳng g(x) = 0.5x + 1.25 (tím). Hai đồ thị cắt nhau tại 2 chấm tròn màu vàng trên không gian 3D.',
    observeTex: '0.25x^2 + 0.5 = 0.5x + 1.25 \\iff x^2 - 2x - 3 = 0',
    missionPrompt:
      'Hãy điều chỉnh cận a và cận b (hoặc bấm nút khớp giao điểm) trùng đúng với 2 hoành độ giao điểm của hai đồ thị để tính diện tích miền phẳng khép kín!',
    hintText:
      'Phương trình x² − 2x − 3 = 0 có 2 nghiệm x = −1 và x = 3. Hãy chỉnh a = −1.0 và b = 3.0!',
    takeawayTitle: 'Quy trình Tính Diện tích giữa Hai Đồ thị (Không cho trước cận)',
    takeawayTex:
      '\\text{Bước 1: Giải } f(x)=g(x) \\to x_1, x_2 \\quad;\\quad \\text{Bước 2: } S = \\int_{x_1}^{x_2} |f(x)-g(x)|\\,dx',
    controlKind: 'bounds_intersections',
    initialParams: {
      funcKey: 'parabola',
      customExpr: '0.25x^2 + 0.5',
      enableG: true,
      gExpr: '0.5x + 1.25',
      a: 0.0,
      b: 4.0,
      n: 36,
      method: 'mid',
      showSolid: false,
      revolveAngle: 360,
    },
    evaluate3D: (params, state) => ({
      solved:
        params.enableG &&
        Math.abs(state.a - -1.0) < 0.08 &&
        Math.abs(state.b - 3.0) < 0.08,
      liveReadoutTex: `[a;\\, b] = [${state.a.toFixed(1)};\\, ${state.b.toFixed(1)}] \\implies S = ${state.exactIntegral.toFixed(4)}`,
    }),
    quiz: {
      prompt: 'Diện tích hình phẳng khép kín giới hạn bởi f(x) = 0.25x² + 0.5 và g(x) = 0.5x + 1.25 trên đoạn giao điểm [−1; 3] bằng:',
      optionsTex: [
        'S = \\frac{8}{3} \\approx 2.6667',
        'S = 4',
        'S = \\frac{4}{3} \\approx 1.3333',
        'S = 0',
      ],
      correctIndex: 0,
      explanationTex:
        'S = \\int_{-1}^{3} |(0.25x^2+0.5) - (0.5x+1.25)|\\,dx = 0.25\\int_{-1}^{3} (3 + 2x - x^2)\\,dx = \\frac{8}{3} \\approx 2.6667.',
    },
  },
  {
    id: 'int_st4_solid',
    number: 4,
    title: 'Quay Hình phẳng 0° → 360° tạo Khối tròn xoay',
    observeText:
      'Miền phẳng (H) giới hạn bởi y = √(x + 1), trục Ox và x = 0, x = 3 đang bắt đầu quay quanh trục Ox một góc θ = 60°, tạo thành vệt mặt cắt tròn màu vàng.',
    observeTex: 'R(x) = f(x) = \\sqrt{x + 1} \\implies S_{\\text{mặt cắt}}(x) = \\pi [R(x)]^2 = \\pi(x + 1)',
    missionPrompt:
      'Hãy kéo thanh trượt góc quay θ (hoặc bấm nút Quay đủ 360°) để lá phẳng (H) quét trọn một vòng 360° quanh trục Ox, khép kín khối paraboloid 3D!',
    hintText:
      'Kéo thanh trượt góc θ sang phải đến hết mức θ = 360° để đóng kín vật thể tròn xoay.',
    takeawayTitle: 'Công thức Thể tích Khối tròn xoay quanh trục Ox',
    takeawayTex: 'V = \\pi \\int_a^b [f(x)]^2\\,dx \\quad (\\text{Lưu ý tuyệt đối không quên thừa số } \\pi!)',
    controlKind: 'revolve_theta',
    initialParams: {
      funcKey: 'custom',
      customExpr: 'sqrt(x + 1)',
      enableG: false,
      gExpr: '0',
      a: 0,
      b: 3,
      n: 30,
      method: 'mid',
      showSolid: true,
      revolveAngle: 60,
    },
    evaluate3D: (params, state) => ({
      solved: params.showSolid && params.revolveAngle >= 358,
      liveReadoutTex: `\\theta = ${Math.round(params.revolveAngle)}^\\circ \\implies V_{360^\\circ} = ${state.volume3D.toFixed(3)}`,
    }),
    quiz: {
      prompt: 'Tính chính xác thể tích V của khối tròn xoay khi quay hình phẳng giới hạn bởi y = √(x + 1), y = 0, x = 0, x = 3 quanh trục Ox:',
      optionsTex: [
        'V = \\frac{15\\pi}{2} \\approx 23.562',
        'V = \\frac{15}{2} = 7.5',
        'V = 9\\pi',
        'V = \\pi \\int_0^3 \\sqrt{x+1}\\,dx',
      ],
      correctIndex: 0,
      explanationTex:
        'V = \\pi \\int_0^3 (\\sqrt{x+1})^2\\,dx = \\pi \\int_0^3 (x+1)\\,dx = \\pi \\left[\\frac{x^2}{2} + x\\right]_0^3 = \\frac{15\\pi}{2} \\approx 23.562.',
    },
  },
  {
    id: 'int_st5_washer',
    number: 5,
    title: 'Thể tích Khối rỗng 2 Đồ thị & Điều kiện Cùng dấu',
    observeText:
      'Xét f(x) = 0.25x² + 1 (nằm trên Ox) và đường thẳng ngang g(x) = −1.0 (nằm dưới Ox). Khi quay quanh Ox, xuất hiện cảnh báo vì hai đồ thị nằm khác phía so với Ox!',
    observeTex: 'V = \\pi \\int_a^b |f^2(x) - g^2(x)|\\,dx \\quad \\text{chỉ đúng khi } f(x)\\cdot g(x) \\ge 0',
    missionPrompt:
      'Hãy nâng đường thẳng g(x) = k từ k = −1.0 lên mức dương k ≥ 0.5 (cùng nằm phía trên Ox với f(x)) và kéo góc quay θ = 360° để tạo khối rỗng chuẩn xác!',
    hintText:
      'Tăng giá trị k của g(x) lên 0.5 hoặc 1.0 (cảnh báo trái dấu sẽ biến mất!), sau đó kéo góc quay θ đến 360°.',
    takeawayTitle: 'Bẫy Sai lầm Thường gặp trong Đề thi Tốt nghiệp THPT',
    takeawayTex:
      'f(x), g(x) \\text{ cùng phía } Ox \\; (f(x)\\cdot g(x) \\ge 0 \\; \\forall x \\in [a,b]) \\implies V = \\pi \\int_a^b |f^2(x) - g^2(x)|\\,dx',
    controlKind: 'g_constant_and_theta',
    initialParams: {
      funcKey: 'custom',
      customExpr: '0.25x^2 + 1',
      enableG: true,
      gExpr: '-1.0',
      a: 0,
      b: 3,
      n: 30,
      method: 'mid',
      showSolid: true,
      revolveAngle: 240,
    },
    evaluate3D: (params, state) => {
      const kVal = Number(params.gExpr);
      const okSign = Number.isFinite(kVal) && kVal >= 0.45 && state.mathWarnings.length === 0;
      return {
        solved: params.showSolid && okSign && params.revolveAngle >= 358,
        liveReadoutTex: `g(x) = ${params.gExpr},\\; \\theta = ${Math.round(params.revolveAngle)}^\\circ \\implies V = ${state.volume3D.toFixed(3)}`,
      };
    },
    quiz: {
      prompt: 'Cho hình phẳng giới hạn bởi y = f(x) và y = g(x) trên [a; b]. Điều kiện để áp dụng trực tiếp công thức V = π∫|f²(x) − g²(x)|dx khi quay quanh Ox là:',
      optionsTex: [
        'f(x) \\text{ và } g(x) \\text{ cùng dấu }(f(x)\\cdot g(x) \\ge 0)\\text{ trên }[a;\\,b]',
        'f(x) \\text{ và } g(x) \\text{ trái dấu trên }[a;\\,b]',
        '\\text{Áp dụng được cho mọi hàm số bất kỳ không cần điều kiện}',
        'f(x) = -g(x)',
      ],
      correctIndex: 0,
      explanationTex:
        '\\text{Khi }f(x), g(x)\\text{ nằm cùng một phía với trục quay }Ox,\\text{ thể tích khối rỗng bằng hiệu thể tích khối ngoài và khối trong: }V = \\pi\\int_a^b |f^2(x) - g^2(x)|\\,dx.',
    },
  },
];

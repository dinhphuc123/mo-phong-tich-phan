import { analyzePair, OxyzObject, vNorm, vSub } from '../physics/oxyzMath';

export interface QuizQuestion {
  prompt: string;
  optionsTex: string[];
  correctIndex: number;
  explanationTex: string;
}

export interface OxyzStation {
  id: string;
  number: number;
  title: string;
  observeText: string;
  observeTex?: string;
  missionPrompt: string;
  hintText: string;
  takeawayTitle: string;
  takeawayTex: string;
  initialObjects: OxyzObject[];
  pairIds: [string, string];
  focusPointId: string;
  /** Returns live progress readout & whether the 3D hands-on mission is solved */
  evaluate3D: (objects: OxyzObject[]) => { solved: boolean; liveReadoutTex: string };
  quiz: QuizQuestion;
}

export const OXYZ_STATIONS: OxyzStation[] = [
  {
    id: 'st1_coords',
    number: 1,
    title: 'Tọa độ Điểm & Hình chiếu lên (Oxy)',
    observeText:
      'Quan sát điểm M(3; 2; 3.5) màu tím có hộp đường gióng nét đứt xuống mặt đáy (Oxy), và điểm A màu đỏ đang gắn mũi tên kéo 3D.',
    observeTex: 'M(3;\\, 2;\\, 3.5) \\xrightarrow{\\text{chiếu vuông góc lên }(Oxy)} H(?;\\, ?;\\, ?)',
    missionPrompt:
      'Hãy cầm mũi tên X, Y, Z kéo điểm A màu đỏ đến đúng vị trí hình chiếu vuông góc của điểm M(3; 2; 3.5) trên mặt phẳng (Oxy).',
    hintText:
      'Mọi điểm nằm trên mặt phẳng đáy (Oxy) đều có cao độ z = 0, còn hoành độ x và tung độ y giữ nguyên giống điểm M: tức là A(3; 2; 0).',
    takeawayTitle: 'Quy tắc Hình chiếu lên Mặt phẳng Tọa độ',
    takeawayTex:
      'M(x_0; y_0; z_0) \\implies \\begin{cases} M_{Oxy}(x_0; y_0; 0) \\\\ M_{Oyz}(0; y_0; z_0) \\\\ M_{Ozx}(x_0; 0; z_0) \\end{cases}',
    initialObjects: [
      {
        id: 'pM',
        type: 'point',
        name: 'M',
        color: '#9333ea',
        visible: true,
        showGuideBox: true,
        coords: { x: 3, y: 2, z: 3.5 },
      },
      {
        id: 'pA',
        type: 'point',
        name: 'A',
        color: '#e11d48',
        visible: true,
        showGuideBox: true,
        coords: { x: 1, y: 1, z: 2 },
      },
    ],
    pairIds: ['pA', 'pM'],
    focusPointId: 'pA',
    evaluate3D: (objs) => {
      const a = objs.find((o) => o.id === 'pA');
      if (!a || a.type !== 'point') return { solved: false, liveReadoutTex: '' };
      const target = { x: 3, y: 2, z: 0 };
      const err = vNorm(vSub(a.coords, target));
      return {
        solved: err < 0.08,
        liveReadoutTex: `A(${a.coords.x.toFixed(1)};\\, ${a.coords.y.toFixed(1)};\\, ${a.coords.z.toFixed(1)})`,
      };
    },
    quiz: {
      prompt: 'Hình chiếu vuông góc của điểm P(4; -3; 5) lên mặt phẳng (Ozx) có tọa độ là:',
      optionsTex: ['(4;\\, 0;\\, 5)', '(4;\\, -3;\\, 0)', '(0;\\, -3;\\, 5)', '(0;\\, 0;\\, 5)'],
      correctIndex: 0,
      explanationTex:
        '\\text{Chiếu lên }(Ozx)\\text{ thì giữ nguyên }x, z\\text{ và cho tung độ }y = 0 \\implies (4;\\, 0;\\, 5).',
    },
  },
  {
    id: 'st2_plane',
    number: 2,
    title: 'Mặt phẳng (P) & Điểm thuộc Mặt phẳng',
    observeText:
      'Cho mặt phẳng (P): x + y + z - 4 = 0 (có vectơ pháp tuyến n⃗ = (1; 1; 1)) và điểm A(1; 1; 4) hiện đang nằm phía trên mặt phẳng (P).',
    observeTex: '(P): x + y + z - 4 = 0 \\quad;\\quad \\vec{n} = (1;\\, 1;\\, 1)',
    missionPrompt:
      'Giữ nguyên x = 1, y = 1, hãy cầm mũi tên xanh dương (trục Z) kéo điểm A hạ xuống sao cho A nằm đúng trên mặt phẳng (P)!',
    hintText:
      'Để A(1; 1; z) thuộc (P): x + y + z - 4 = 0 thì 1 + 1 + z - 4 = 0 ⇔ z = 2. Hãy kéo A đến (1; 1; 2).',
    takeawayTitle: 'Phương trình Tổng quát của Mặt phẳng',
    takeawayTex:
      'M(x_0;y_0;z_0) \\in (P): Ax+By+Cz+D=0 \\iff Ax_0+By_0+Cz_0+D=0',
    initialObjects: [
      {
        id: 'pA',
        type: 'point',
        name: 'A',
        color: '#e11d48',
        visible: true,
        showGuideBox: true,
        coords: { x: 1, y: 1, z: 4 },
      },
      {
        id: 'plP',
        type: 'plane',
        name: 'P',
        color: '#0284c7',
        visible: true,
        showNormal: true,
        a: 1,
        b: 1,
        c: 1,
        d: -4,
      },
    ],
    pairIds: ['pA', 'plP'],
    focusPointId: 'pA',
    evaluate3D: (objs) => {
      const a = objs.find((o) => o.id === 'pA');
      if (!a || a.type !== 'point') return { solved: false, liveReadoutTex: '' };
      const val = a.coords.x + a.coords.y + a.coords.z - 4;
      const dist = Math.abs(val) / Math.sqrt(3);
      return {
        solved: Math.abs(val) < 0.08,
        liveReadoutTex: `x_A + y_A + z_A - 4 = ${val.toFixed(2)} \\quad (d = ${dist.toFixed(2)})`,
      };
    },
    quiz: {
      prompt: 'Cho mặt phẳng (Q): 2x - 3y + z - 6 = 0. Vectơ nào dưới đây là một vectơ pháp tuyến của (Q)?',
      optionsTex: [
        '\\vec{n} = (2;\\, -3;\\, 1)',
        '\\vec{n} = (2;\\, 3;\\, 1)',
        '\\vec{n} = (2;\\, -3;\\, -6)',
        '\\vec{n} = (-2;\\, -3;\\, 1)',
      ],
      correctIndex: 0,
      explanationTex:
        '\\text{Hệ số của }x, y, z\\text{ lần lượt là }A=2,\\; B=-3,\\; C=1 \\implies \\vec{n}=(2;\\,-3;\\,1).',
    },
  },
  {
    id: 'st3_distance',
    number: 3,
    title: 'Khoảng cách từ Điểm đến Mặt phẳng',
    observeText:
      'Mặt phẳng (P): z - 1 = 0 nằm ngang ở độ cao z = 1. Đoạn vuông góc AH (có ký hiệu góc vuông màu xanh tại H) biểu diễn khoảng cách từ A đến (P).',
    observeTex: 'd(A,(P)) = AH',
    missionPrompt:
      'Hãy kéo điểm A lên phía trên mặt phẳng (P) sao cho khoảng cách d(A, (P)) đúng bằng 2.5 đơn vị (với z_A > 1).',
    hintText:
      'Vì mặt phẳng (P) có độ cao z = 1, để A nằm phía trên và cách (P) một khoảng 2.5 thì cao độ z_A = 1 + 2.5 = 3.5.',
    takeawayTitle: 'Công thức Khoảng cách từ Điểm đến Mặt phẳng',
    takeawayTex: 'd(A,(P)) = \\frac{|Ax_A + By_A + Cz_A + D|}{\\sqrt{A^2 + B^2 + C^2}}',
    initialObjects: [
      {
        id: 'pA',
        type: 'point',
        name: 'A',
        color: '#e11d48',
        visible: true,
        showGuideBox: true,
        coords: { x: 2, y: 1.5, z: 2 },
      },
      {
        id: 'plP',
        type: 'plane',
        name: 'P',
        color: '#0284c7',
        visible: true,
        showNormal: false,
        a: 0,
        b: 0,
        c: 1,
        d: -1,
      },
    ],
    pairIds: ['pA', 'plP'],
    focusPointId: 'pA',
    evaluate3D: (objs) => {
      const a = objs.find((o) => o.id === 'pA');
      if (!a || a.type !== 'point') return { solved: false, liveReadoutTex: '' };
      const dist = Math.abs(a.coords.z - 1);
      return {
        solved: a.coords.z > 1 && Math.abs(dist - 2.5) < 0.08,
        liveReadoutTex: `z_A = ${a.coords.z.toFixed(1)} \\implies d(A,(P)) = ${dist.toFixed(2)}`,
      };
    },
    quiz: {
      prompt: 'Tính khoảng cách từ điểm A(1; 2; 2) đến mặt phẳng (P): 2x + 2y + z - 1 = 0:',
      optionsTex: ['d = \\frac{7}{3}', 'd = 3', 'd = \\frac{8}{3}', 'd = \\frac{7}{9}'],
      correctIndex: 0,
      explanationTex:
        'd(A,(P)) = \\frac{|2(1) + 2(2) + 1(2) - 1|}{\\sqrt{2^2 + 2^2 + 1^2}} = \\frac{|7|}{\\sqrt{9}} = \\frac{7}{3}.',
    },
  },
  {
    id: 'st4_angle',
    number: 4,
    title: 'Góc giữa Đường thẳng và Mặt phẳng',
    observeText:
      'Đường thẳng động AB đi qua gốc O(0; 0; 0) và điểm B(2.5; 1.5; 1.5), cắt mặt phẳng đáy (Oxy): z = 0.',
    observeTex: '\\sin(d,(P)) = \\frac{|\\vec{u}\\cdot\\vec{n}|}{|\\vec{u}|\\cdot|\\vec{n}|}',
    missionPrompt:
      'Hãy kéo điểm B trong không gian 3D sao cho đường thẳng OB vuông góc với mặt phẳng (Oxy) (tức góc giữa OB và (Oxy) bằng 90°, với z_B > 0)!',
    hintText:
      'Để đường thẳng OB vuông góc với mặt phẳng (Oxy) tại O, điểm B phải nằm ngay trên trục Oz dương: tức x_B = 0, y_B = 0 và z_B > 0 (ví dụ B(0; 0; 3)).',
    takeawayTitle: 'Lưu ý Trọng tâm Thi THPT: Dùng hàm sin cho Góc Đường – Mặt',
    takeawayTex:
      '\\sin(d,(P)) = |\\cos(\\vec{u}_d,\\vec{n}_P)| = \\frac{|\\vec{u}_d\\cdot\\vec{n}_P|}{|\\vec{u}_d|\\cdot|\\vec{n}_P|} \\quad (0^\\circ \\le \\varphi \\le 90^\\circ)',
    initialObjects: [
      {
        id: 'pO',
        type: 'point',
        name: 'O_1',
        color: '#64748b',
        visible: true,
        showGuideBox: false,
        coords: { x: 0, y: 0, z: 0 },
      },
      {
        id: 'pB',
        type: 'point',
        name: 'B',
        color: '#e11d48',
        visible: true,
        showGuideBox: true,
        coords: { x: 2.5, y: 1.5, z: 1.5 },
      },
      {
        id: 'dOB',
        type: 'line',
        name: 'OB',
        color: '#d97706',
        visible: true,
        showDirVec: true,
        m0: { x: 0, y: 0, z: 0 },
        u: { x: 2.5, y: 1.5, z: 1.5 },
        fromPoints: ['pO', 'pB'],
      },
      {
        id: 'plOxy',
        type: 'plane',
        name: 'P',
        color: '#0284c7',
        visible: true,
        showNormal: true,
        a: 0,
        b: 0,
        c: 1,
        d: 0,
      },
    ],
    pairIds: ['dOB', 'plOxy'],
    focusPointId: 'pB',
    evaluate3D: (objs) => {
      const b = objs.find((o) => o.id === 'pB');
      if (!b || b.type !== 'point') return { solved: false, liveReadoutTex: '' };
      const len = vNorm(b.coords);
      if (len < 0.2) return { solved: false, liveReadoutTex: '\\text{Điểm B trùng gốc O}' };
      const sinPhi = Math.abs(b.coords.z) / len;
      const deg = (Math.asin(Math.min(1, sinPhi)) * 180) / Math.PI;
      return {
        solved: b.coords.z > 0.4 && deg >= 89,
        liveReadoutTex: `B(${b.coords.x.toFixed(1)};\\,${b.coords.y.toFixed(1)};\\,${b.coords.z.toFixed(1)}) \\implies \\varphi \\approx ${deg.toFixed(1)}^\\circ`,
      };
    },
    quiz: {
      prompt: 'Vì sao công thức góc φ giữa đường thẳng d và mặt phẳng (P) lại tính theo sin(φ) thay vì cos(φ)?',
      optionsTex: [
        '\\text{Vì }\\varphi\\text{ và góc giữa }(\\vec{u}_d, \\vec{n}_P)\\text{ phụ nhau }(\\sin\\varphi = |\\cos(\\vec{u}_d,\\vec{n}_P)|)',
        '\\text{Vì tích vô hướng hai vectơ luôn bằng }\\sin',
        '\\text{Vì góc giữa đường và mặt có thể tù }(> 90^\\circ)',
        '\\text{Cả }\\sin\\varphi\\text{ và }\\cos\\varphi\\text{ đều cho cùng một giá trị}',
      ],
      correctIndex: 0,
      explanationTex:
        '\\vec{n}_P \\perp (P)\\text{ nên góc nhọn }\\alpha\\text{ giữa }\\vec{u}_d\\text{ và }\\vec{n}_P\\text{ phụ với góc }\\varphi: \\varphi = 90^\\circ - \\alpha \\implies \\sin\\varphi = \\cos\\alpha = \\frac{|\\vec{u}_d\\cdot\\vec{n}_P|}{|\\vec{u}_d||\\vec{n}_P|}.',
    },
  },
  {
    id: 'st5_skew',
    number: 5,
    title: 'Hai Đường thẳng Chéo nhau & Đoạn Vuông góc chung',
    observeText:
      'Đường thẳng d₁ (màu xanh, độ cao z = 1) và đường thẳng động AB (màu cam, đi qua A(0; 2; 3) và B(2.5; 2; 3)) đang chéo nhau với đoạn vuông góc chung MN màu đỏ.',
    observeTex: 'd(d_1, AB) = MN',
    missionPrompt:
      'Hãy cầm mũi tên xanh dương (trục Z) kéo điểm A hạ xuống sao cho đường thẳng AB cắt đường thẳng d₁ (khoảng cách giữa hai đường giảm về 0)!',
    hintText:
      'Đường thẳng d₁ đi qua điểm (0; 2; 1) ở độ cao z = 1. Chỉ cần kéo điểm A(0; 2; 3) hạ thẳng xuống A(0; 2; 1), hai đường thẳng sẽ cắt nhau ngay tại (0; 2; 1)!',
    takeawayTitle: 'Khoảng cách giữa Hai Đường thẳng Chéo nhau',
    takeawayTex:
      'd(d_1, d_2) = \\frac{|[\\vec{u}_1, \\vec{u}_2] \\cdot \\overrightarrow{M_1 M_2}|}{|[\\vec{u}_1, \\vec{u}_2]|}',
    initialObjects: [
      {
        id: 'd1',
        type: 'line',
        name: 'd_1',
        color: '#0284c7',
        visible: true,
        showDirVec: true,
        m0: { x: 0, y: 0, z: 1 },
        u: { x: 0, y: 1, z: 0 },
      },
      {
        id: 'pA',
        type: 'point',
        name: 'A',
        color: '#e11d48',
        visible: true,
        showGuideBox: true,
        coords: { x: 0, y: 2, z: 3 },
      },
      {
        id: 'pB',
        type: 'point',
        name: 'B',
        color: '#16a34a',
        visible: true,
        showGuideBox: false,
        coords: { x: 2.5, y: 2, z: 3 },
      },
      {
        id: 'dAB',
        type: 'line',
        name: 'AB',
        color: '#d97706',
        visible: true,
        showDirVec: true,
        m0: { x: 0, y: 2, z: 3 },
        u: { x: 2.5, y: 0, z: 0 },
        fromPoints: ['pA', 'pB'],
      },
    ],
    pairIds: ['d1', 'dAB'],
    focusPointId: 'pA',
    evaluate3D: (objs) => {
      const l1 = objs.find((o) => o.id === 'd1');
      const l2 = objs.find((o) => o.id === 'dAB');
      if (!l1 || !l2) return { solved: false, liveReadoutTex: '' };
      const res = analyzePair(l1, l2);
      const isIntersecting = res?.summaryText.includes('cắt nhau') ?? false;
      const formula = res?.formulasTex[0] ?? '';
      return {
        solved: isIntersecting,
        liveReadoutTex: isIntersecting ? 'd(d_1, AB) = 0 \\text{ (Hai đường cắt nhau!)}' : formula,
      };
    },
    quiz: {
      prompt: 'Điều kiện cần và đủ để hai đường thẳng d₁ (qua M₁, VTCP u⃗₁) và d₂ (qua M₂, VTCP u⃗₂) chéo nhau là:',
      optionsTex: [
        '[\\vec{u}_1, \\vec{u}_2] \\cdot \\overrightarrow{M_1 M_2} \\neq 0',
        '[\\vec{u}_1, \\vec{u}_2] = \\vec{0}',
        '\\vec{u}_1 \\cdot \\vec{u}_2 = 0',
        '[\\vec{u}_1, \\vec{u}_2] \\cdot \\overrightarrow{M_1 M_2} = 0',
      ],
      correctIndex: 0,
      explanationTex:
        '\\text{Tích hỗn tạp }[\\vec{u}_1, \\vec{u}_2] \\cdot \\overrightarrow{M_1 M_2} \\neq 0 \\iff \\text{ba vectơ không đồng phẳng }\\iff d_1, d_2 \\text{ chéo nhau.}',
    },
  },
];

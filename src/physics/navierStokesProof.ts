export type ObstacleKind = 'cylinder' | 'airfoil';

export interface NavierStokesParams {
  reynolds: number; // 35..180
  obstacle: ObstacleKind;
  showVectors: boolean;
  showTracers: boolean;
}

export interface NavierStokesObservables {
  steps: number;
  convectiveTime: number;
  reynolds: number;
  tau: number;
  u0: number;
  maxSpeedRatio: number;
  maxVorticity: number;
  stagnationPressure: number;
  regimeLabel: string;
}

export const CFD_NX = 192;
export const CFD_NY = 68;
export const CFD_CX = 46;
export const CFD_CY = 33.8; // Slight 0.3-cell offset triggers natural Kármán shedding
export const CFD_RADIUS = 7.5;
export const CFD_DIAMETER = CFD_RADIUS * 2;
export const CFD_U0 = 0.108;

// D2Q9 lattice constants
const CX = new Int8Array([0, 1, 0, -1, 0, 1, -1, -1, 1]);
const CY = new Int8Array([0, 0, 1, 0, -1, 1, 1, -1, -1]);
const W = new Float32Array([
  4 / 9,
  1 / 9,
  1 / 9,
  1 / 9,
  1 / 9,
  1 / 36,
  1 / 36,
  1 / 36,
  1 / 36,
]);
const OPP = new Uint8Array([0, 3, 4, 1, 2, 7, 8, 5, 6]);

export const NUM_TRACERS = 96;

export class NavierStokesSolver {
  public readonly nx = CFD_NX;
  public readonly ny = CFD_NY;
  public readonly nCells = CFD_NX * CFD_NY;

  public params: NavierStokesParams;
  public steps = 0;

  public readonly solid = new Uint8Array(CFD_NX * CFD_NY);
  public readonly rho = new Float32Array(CFD_NX * CFD_NY);
  public readonly ux = new Float32Array(CFD_NX * CFD_NY);
  public readonly uy = new Float32Array(CFD_NX * CFD_NY);
  public readonly speed = new Float32Array(CFD_NX * CFD_NY);
  public readonly vorticity = new Float32Array(CFD_NX * CFD_NY);

  public readonly tracerX = new Float32Array(NUM_TRACERS);
  public readonly tracerY = new Float32Array(NUM_TRACERS);

  private f = new Float32Array(9 * CFD_NX * CFD_NY);
  private fStar = new Float32Array(9 * CFD_NX * CFD_NY);
  private fNext = new Float32Array(9 * CFD_NX * CFD_NY);

  constructor(initialParams: NavierStokesParams, warmupSteps = 920) {
    this.params = { ...initialParams };
    this.buildObstacleMask(initialParams.obstacle);
    this.resetFields();
    if (warmupSteps > 0) {
      this.step(warmupSteps);
    }
  }

  public buildObstacleMask(obstacle: ObstacleKind): void {
    const { nx, ny, solid } = this;
    solid.fill(0);

    if (obstacle === 'cylinder') {
      const r2 = CFD_RADIUS * CFD_RADIUS;
      for (let y = 0; y < ny; y++) {
        const dy = y - CFD_CY;
        for (let x = 0; x < nx; x++) {
          const dx = x - CFD_CX;
          if (dx * dx + dy * dy <= r2) {
            solid[y * nx + x] = 1;
          }
        }
      }
    } else {
      // NACA 0016 cambered/tilted airfoil at 13 deg angle of attack
      const chord = 26;
      const alpha = (13 * Math.PI) / 180;
      const cosA = Math.cos(alpha);
      const sinA = Math.sin(alpha);
      const leX = CFD_CX - 8;
      const leY = CFD_CY + 2.5;
      const tRatio = 0.17;

      for (let y = 0; y < ny; y++) {
        for (let x = 0; x < nx; x++) {
          const rx = x - leX;
          const ry = y - leY;
          const xp = rx * cosA - ry * sinA;
          const yp = rx * sinA + ry * cosA;
          const s = xp / chord;
          if (s >= 0 && s <= 1) {
            const yt =
              5 *
              tRatio *
              (0.2969 * Math.sqrt(s) -
                0.126 * s -
                0.3516 * s * s +
                0.2843 * s * s * s -
                0.1015 * s * s * s * s);
            if (Math.abs(yp / chord) <= yt) {
              solid[y * nx + x] = 1;
            }
          }
        }
      }
    }
  }

  public reset(nextParams?: NavierStokesParams, warmupSteps = 0): void {
    if (nextParams) {
      this.params = { ...nextParams };
    }
    this.buildObstacleMask(this.params.obstacle);
    this.resetFields();
    if (warmupSteps > 0) {
      this.step(warmupSteps);
    }
  }

  private resetFields(): void {
    const { nx, ny, nCells, solid, rho, ux, uy, f } = this;
    this.steps = 0;

    for (let y = 0; y < ny; y++) {
      // Smooth slight initial perturbation so symmetric flows can break symmetry naturally
      const pert = 0.002 * Math.sin((2 * Math.PI * y) / ny);
      for (let x = 0; x < nx; x++) {
        const idx = y * nx + x;
        const isSolid = solid[idx] === 1;
        const u = isSolid ? 0 : CFD_U0;
        const v = isSolid ? 0 : x > CFD_CX && x < CFD_CX + 26 ? pert : 0;
        rho[idx] = 1.0;
        ux[idx] = u;
        uy[idx] = v;

        const u2 = u * u + v * v;
        for (let i = 0; i < 9; i++) {
          const cu = CX[i] * u + CY[i] * v;
          f[i * nCells + idx] = W[i] * (1.0 + 3 * cu + 4.5 * cu * cu - 1.5 * u2);
        }
      }
    }

    // Seed tracers evenly across inlet & mid-channel
    for (let t = 0; t < NUM_TRACERS; t++) {
      const col = t % 8;
      const row = Math.floor(t / 8);
      this.tracerX[t] = 4 + (col / 8) * (nx - 14);
      this.tracerY[t] = 4 + ((row + 0.5) / 12) * (ny - 8);
    }

    this.computeDerivedFields();
  }

  public getTau(): number {
    const re = Math.max(30, Math.min(200, this.params.reynolds));
    const nu = (CFD_U0 * CFD_DIAMETER) / re;
    return 3 * nu + 0.5;
  }

  public step(numSteps: number): void {
    const { nx, ny, nCells, solid, f, fStar, fNext, rho, ux, uy } = this;
    const invTau = 1.0 / this.getTau();
    const uIn = CFD_U0;

    for (let s = 0; s < numSteps; s++) {
      this.steps++;

      // 1. Macroscopic moments + BGK Collision + Solid Bounce-Back
      for (let idx = 0; idx < nCells; idx++) {
        if (solid[idx] === 1) {
          for (let i = 0; i < 9; i++) {
            fStar[i * nCells + idx] = f[OPP[i] * nCells + idx];
          }
          rho[idx] = 1.0;
          ux[idx] = 0;
          uy[idx] = 0;
          continue;
        }

        const f0 = f[idx];
        const f1 = f[nCells + idx];
        const f2 = f[2 * nCells + idx];
        const f3 = f[3 * nCells + idx];
        const f4 = f[4 * nCells + idx];
        const f5 = f[5 * nCells + idx];
        const f6 = f[6 * nCells + idx];
        const f7 = f[7 * nCells + idx];
        const f8 = f[8 * nCells + idx];

        const r = f0 + f1 + f2 + f3 + f4 + f5 + f6 + f7 + f8;
        const invR = r > 1e-6 ? 1.0 / r : 1.0;
        const u = (f1 + f5 + f8 - (f3 + f6 + f7)) * invR;
        const v = (f2 + f5 + f6 - (f4 + f7 + f8)) * invR;

        rho[idx] = r;
        ux[idx] = u;
        uy[idx] = v;

        const u2 = 1.5 * (u * u + v * v);
        for (let i = 0; i < 9; i++) {
          const cu = CX[i] * u + CY[i] * v;
          const feq = r * W[i] * (1.0 + 3.0 * cu + 4.5 * cu * cu - u2);
          const fi = f[i * nCells + idx];
          fStar[i * nCells + idx] = fi - invTau * (fi - feq);
        }
      }

      // 2. Streaming step across 9 directions
      // i = 0 stays in place
      fNext.set(fStar.subarray(0, nCells), 0);

      for (let i = 1; i < 9; i++) {
        const dx = CX[i];
        const dy = CY[i];
        const srcBase = i * nCells;
        const dstBase = i * nCells;

        for (let y = 0; y < ny; y++) {
          let nyIdx = y + dy;
          if (nyIdx < 0) nyIdx += ny;
          else if (nyIdx >= ny) nyIdx -= ny;

          const srcRow = srcBase + y * nx;
          const dstRow = dstBase + nyIdx * nx;

          if (dx === 0) {
            for (let x = 0; x < nx; x++) {
              fNext[dstRow + x] = fStar[srcRow + x];
            }
          } else if (dx === 1) {
            fNext[dstRow] = fStar[srcRow + nx - 1];
            for (let x = 0; x < nx - 1; x++) {
              fNext[dstRow + x + 1] = fStar[srcRow + x];
            }
          } else {
            // dx === -1
            for (let x = 1; x < nx; x++) {
              fNext[dstRow + x - 1] = fStar[srcRow + x];
            }
            fNext[dstRow + nx - 1] = fStar[srcRow];
          }
        }
      }

      // 3. Top & Bottom Free-Slip Wall BCs (specular bounce in y)
      const topRow = (ny - 1) * nx;
      for (let x = 0; x < nx; x++) {
        // y = 0: bounce 4->2, 8->5, 7->6
        fNext[2 * nCells + x] = fNext[4 * nCells + x];
        fNext[5 * nCells + x] = fNext[8 * nCells + x];
        fNext[6 * nCells + x] = fNext[7 * nCells + x];

        // y = ny - 1: bounce 2->4, 6->7, 5->8
        fNext[4 * nCells + topRow + x] = fNext[2 * nCells + topRow + x];
        fNext[7 * nCells + topRow + x] = fNext[6 * nCells + topRow + x];
        fNext[8 * nCells + topRow + x] = fNext[5 * nCells + topRow + x];
      }

      // 4. Outlet BC (x = nx - 1): zero-gradient outflow for incoming left populations (3, 6, 7)
      for (let y = 0; y < ny; y++) {
        const outIdx = y * nx + (nx - 1);
        const prevIdx = outIdx - 1;
        fNext[3 * nCells + outIdx] = fNext[3 * nCells + prevIdx];
        fNext[6 * nCells + outIdx] = fNext[6 * nCells + prevIdx];
        fNext[7 * nCells + outIdx] = fNext[7 * nCells + prevIdx];
      }

      // 5. Inlet BC (x = 0): Zou-He constant velocity (uIn, 0)
      for (let y = 0; y < ny; y++) {
        const inIdx = y * nx;
        const f0 = fNext[inIdx];
        const f2 = fNext[2 * nCells + inIdx];
        const f4 = fNext[4 * nCells + inIdx];
        const f3 = fNext[3 * nCells + inIdx];
        const f6 = fNext[6 * nCells + inIdx];
        const f7 = fNext[7 * nCells + inIdx];

        const rhoIn = (f0 + f2 + f4 + 2.0 * (f3 + f6 + f7)) / (1.0 - uIn);
        fNext[nCells + inIdx] = f3 + (2.0 / 3.0) * rhoIn * uIn;
        fNext[5 * nCells + inIdx] = f7 - 0.5 * (f2 - f4) + (1.0 / 6.0) * rhoIn * uIn;
        fNext[8 * nCells + inIdx] = f6 + 0.5 * (f2 - f4) + (1.0 / 6.0) * rhoIn * uIn;
      }

      // Swap buffers
      const tmp = this.f;
      this.f = fNext;
      this.fNext = tmp;
    }

    this.computeDerivedFields();
    this.advectTracers(numSteps);
  }

  private computeDerivedFields(): void {
    const { nx, ny, nCells, solid, f, rho, ux, uy, speed, vorticity } = this;

    // Refresh macroscopic fields from current f
    for (let idx = 0; idx < nCells; idx++) {
      if (solid[idx] === 1) {
        ux[idx] = 0;
        uy[idx] = 0;
        speed[idx] = 0;
        rho[idx] = 1.0;
        continue;
      }
      const f0 = f[idx];
      const f1 = f[nCells + idx];
      const f2 = f[2 * nCells + idx];
      const f3 = f[3 * nCells + idx];
      const f4 = f[4 * nCells + idx];
      const f5 = f[5 * nCells + idx];
      const f6 = f[6 * nCells + idx];
      const f7 = f[7 * nCells + idx];
      const f8 = f[8 * nCells + idx];

      const r = f0 + f1 + f2 + f3 + f4 + f5 + f6 + f7 + f8;
      const invR = r > 1e-6 ? 1.0 / r : 1.0;
      const u = (f1 + f5 + f8 - (f3 + f6 + f7)) * invR;
      const v = (f2 + f5 + f6 - (f4 + f7 + f8)) * invR;
      rho[idx] = r;
      ux[idx] = u;
      uy[idx] = v;
      speed[idx] = Math.hypot(u, v);
    }

    // Central-difference curl: omega = dv/dx - du/dy
    vorticity.fill(0);
    for (let y = 1; y < ny - 1; y++) {
      for (let x = 1; x < nx - 1; x++) {
        const idx = y * nx + x;
        if (solid[idx] === 1) {
          vorticity[idx] = 0;
          continue;
        }
        const dvdx = 0.5 * (uy[idx + 1] - uy[idx - 1]);
        const dudy = 0.5 * (ux[idx + nx] - ux[idx - nx]);
        vorticity[idx] = dvdx - dudy;
      }
    }
  }

  private advectTracers(subSteps: number): void {
    const { nx, ny, ux, uy, solid, tracerX, tracerY } = this;
    const dt = subSteps * 1.15;
    for (let i = 0; i < NUM_TRACERS; i++) {
      let x = tracerX[i];
      let y = tracerY[i];

      const ix = Math.max(0, Math.min(nx - 2, Math.floor(x)));
      const iy = Math.max(0, Math.min(ny - 2, Math.floor(y)));
      const idx = iy * nx + ix;

      const vx = ux[idx];
      const vy = uy[idx];
      x += vx * dt;
      y += vy * dt;

      const nxIdx = Math.max(0, Math.min(nx - 1, Math.round(x)));
      const nyIdx = Math.max(0, Math.min(ny - 1, Math.round(y)));
      if (x >= nx - 2 || x < 1 || y <= 1 || y >= ny - 2 || solid[nyIdx * nx + nxIdx] === 1) {
        x = 2 + ((i * 7) % 10) * 0.4;
        y = 4 + ((i + 0.5) / NUM_TRACERS) * (ny - 8);
      }

      tracerX[i] = x;
      tracerY[i] = y;
    }
  }

  public getObservables(): NavierStokesObservables {
    const { nx, ny, solid, speed, vorticity, rho } = this;
    let maxSpd = 0;
    let maxVort = 0;

    for (let i = 0; i < this.nCells; i++) {
      if (solid[i] === 1) continue;
      if (speed[i] > maxSpd) maxSpd = speed[i];
      const av = Math.abs(vorticity[i]);
      if (av > maxVort) maxVort = av;
    }

    // Probe stagnation pressure right upstream of obstacle nose
    const stagX = Math.max(2, Math.round(CFD_CX - CFD_RADIUS - 2));
    const stagY = Math.round(CFD_CY);
    const stagRho = rho[stagY * nx + stagX] || 1.0;
    const stagnationPressure = ((stagRho - 1.0) / 3.0) * 1000; // scaled c_s^2 * Δρ

    const re = this.params.reynolds;
    const regimeLabel =
      re < 47
        ? 'Dòng chảy tầng ổn định (Cặp xoáy đối xứng)'
        : re < 150
          ? 'Con đường xoáy Kármán tuần hoàn (St ≈ 0.17)'
          : 'Xoáy Kármán năng lượng cao (Sắp chuyển rối)';

    return {
      steps: this.steps,
      convectiveTime: (this.steps * CFD_U0) / CFD_DIAMETER,
      reynolds: re,
      tau: this.getTau(),
      u0: CFD_U0,
      maxSpeedRatio: maxSpd / CFD_U0,
      maxVorticity: maxVort,
      stagnationPressure,
      regimeLabel,
    };
  }
}

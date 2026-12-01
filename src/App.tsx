/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { BlackScholesHUD } from './components/BlackScholesHUD';
import { ChaosHUD } from './components/ChaosHUD';
import { DerivativeHUD } from './components/DerivativeHUD';
import { EntropyHUD } from './components/EntropyHUD';
import { EulerHUD } from './components/EulerHUD';
import { FourierHUD } from './components/FourierHUD';
import { GaussianHUD } from './components/GaussianHUD';
import { GravityHUD } from './components/GravityHUD';
import { LogarithmHUD } from './components/LogarithmHUD';
import { MaxwellHUD } from './components/MaxwellHUD';
import { NavierStokesHUD } from './components/NavierStokesHUD';
import { PolyhedronHUD } from './components/PolyhedronHUD';
import { PythagorasHUD } from './components/PythagorasHUD';
import { LabMode, PythonCodeModal } from './components/PythonCodeModal';
import { QuantumLabHUD } from './components/QuantumLabHUD';
import { RelativityHUD } from './components/RelativityHUD';
import { ShannonHUD } from './components/ShannonHUD';
import { WaveHUD } from './components/WaveHUD';
import {
  BlackScholesFrameState,
  BlackScholesParams,
  computeBlackScholesState,
} from './physics/blackScholesProof';
import {
  ChaosFrameState,
  ChaosParams,
  computeChaosState,
} from './physics/chaosProof';
import {
  computeDerivativeState,
  DerivativeFrameState,
  DerivativeParams,
} from './physics/derivativeProof';
import {
  ENTROPY_N,
  EntropyObservables,
  EntropyParams,
  EntropySolver,
} from './physics/entropyProof';
import {
  computeEulerState,
  EulerFrameState,
  EulerParams,
} from './physics/eulerProof';
import {
  computeFourierState,
  FOURIER_WAVE_N,
  FourierFrameState,
  FourierParams,
} from './physics/fourierProof';
import {
  computeGaussianState,
  GaussianFrameState,
  GaussianParams,
} from './physics/gaussianProof';
import {
  computeGravityState,
  GravityFrameState,
  GravityParams,
} from './physics/gravityProof';
import {
  computeLogarithmState,
  LogarithmFrameState,
  LogarithmParams,
} from './physics/logarithmProof';
import {
  MaxwellObservables,
  MaxwellParams,
  MaxwellSolver,
} from './physics/maxwellProof';
import {
  CFD_U0,
  NavierStokesObservables,
  NavierStokesParams,
  NavierStokesSolver,
} from './physics/navierStokesProof';
import {
  computePolyhedronEulerState,
  PolyhedronFrameState,
  PolyhedronKind,
} from './physics/polyhedronEulerProof';
import {
  computePythagorasState,
  PythagorasFrameState,
  PythagorasParams,
} from './physics/pythagorasProof';
import {
  computeRelativityState,
  REL_MIRROR_GAP,
  REL_LIGHT_SPEED,
  RelativityFrameState,
  RelativityParams,
} from './physics/relativityProof';
import {
  QuantumObservables,
  Schrodinger1DSolver,
  WavepacketParams,
} from './physics/schrodinger1d';
import {
  computeShannonState,
  ShannonFrameState,
  ShannonParams,
} from './physics/shannonProof';
import {
  computeWaveState,
  WaveFrameState,
  WaveParams,
} from './physics/waveProof';
import {
  BlackScholesBenchScene,
  BlackScholesCameraPreset,
  BlackScholesProjectedLabel,
} from './scene/BlackScholesBenchScene';
import {
  ChaosBenchScene,
  ChaosCameraPreset,
  ChaosProjectedLabel,
} from './scene/ChaosBenchScene';
import {
  DerivativeBenchScene,
  DerivativeCameraPreset,
  DerivProjectedLabel,
} from './scene/DerivativeBenchScene';
import {
  EntropyBenchScene,
  EntropyCameraPreset,
  EntropyProjectedLabel,
} from './scene/EntropyBenchScene';
import {
  EulerBenchScene,
  EulerCameraPreset,
  EulerProjectedLabel,
} from './scene/EulerBenchScene';
import {
  FourierBenchScene,
  FourierCameraPreset,
  FourierProjectedLabel,
} from './scene/FourierBenchScene';
import {
  GaussianBenchScene,
  GaussianCameraPreset,
  GaussianProjectedLabel,
} from './scene/GaussianBenchScene';
import {
  GravityBenchScene,
  GravityCameraPreset,
  GravityProjectedLabel,
} from './scene/GravityBenchScene';
import {
  LogarithmBenchScene,
  LogarithmCameraPreset,
  LogProjectedLabel,
} from './scene/LogarithmBenchScene';
import {
  MaxwellBenchScene,
  MaxwellCameraPreset,
  MaxwellProjectedLabel,
} from './scene/MaxwellBenchScene';
import {
  NavierStokesBenchScene,
  NavierStokesCameraPreset,
  NavierStokesProjectedLabel,
} from './scene/NavierStokesBenchScene';
import {
  PolyhedronCameraPreset,
  PolyhedronEulerBenchScene,
  PolyhedronProjectedLabel,
} from './scene/PolyhedronEulerBenchScene';
import {
  ProjectedLabel,
  PythagorasBenchScene,
  PythagorasCameraPreset,
} from './scene/PythagorasBenchScene';
import {
  CameraPreset,
  QuantumBenchScene,
  SceneDisplayOptions,
} from './scene/QuantumBenchScene';
import {
  RelativityBenchScene,
  RelativityCameraPreset,
  RelativityProjectedLabel,
} from './scene/RelativityBenchScene';
import {
  ShannonBenchScene,
  ShannonCameraPreset,
  ShannonProjectedLabel,
} from './scene/ShannonBenchScene';
import {
  WaveBenchScene,
  WaveCameraPreset,
  WaveProjectedLabel,
} from './scene/WaveBenchScene';

const INITIAL_WAVE_PARAMS: WavepacketParams = {
  sigma0: 1.35,
  k0: 2.2,
  x0: -14.0,
  potential: 'free',
  method: 'split-step',
};

const INITIAL_DISPLAY: SceneDisplayOptions = {
  showDensity: true,
  showHelix: true,
  showComponents: true,
  showDispersionMarkers: true,
};

const INITIAL_PYTHAGORAS_PARAMS: PythagorasParams = {
  a: 3,
  b: 4,
};

const INITIAL_LOG_PARAMS: LogarithmParams = {
  x: 2.5,
  y: 3.2,
};

const INITIAL_DERIVATIVE_PARAMS: DerivativeParams = {
  x0: 1.0,
};

const INITIAL_GRAVITY_PARAMS: GravityParams = {
  customMode: false,
  customRatio: 1.0,
};

const INITIAL_EULER_PARAMS: EulerParams = {
  omega: 1.0,
};

const INITIAL_POLYHEDRON_KIND: PolyhedronKind = 'cube';

const INITIAL_GAUSSIAN_PARAMS: GaussianParams = {
  rows: 12,
  cltSource: 'exponential',
};

const INITIAL_WAVE_EQ_PARAMS: WaveParams = {
  waveSpeed: 2.5,
  pulseKind: 'gaussian',
  showComponents: true,
};

const INITIAL_FOURIER_PARAMS: FourierParams = {
  subMode: 'synthesis',
  harmonicPreset: 'auto',
  noiseLevel: 0.25,
};

const INITIAL_NS_PARAMS: NavierStokesParams = {
  reynolds: 120,
  obstacle: 'cylinder',
  showVectors: true,
  showTracers: true,
};

const INITIAL_MAXWELL_PARAMS: MaxwellParams = {
  source: 'dipole',
  medium: 'vacuum',
  frequency: 1.0,
  showVectors: true,
  showPoynting: true,
};

const INITIAL_ENTROPY_PARAMS: EntropyParams = {
  scenario: 'expansion',
  apertureSize: 0.42,
};

const INITIAL_RELATIVITY_PARAMS: RelativityParams = {
  beta: 0.8,
  showTriangle: true,
};

const INITIAL_SHANNON_PARAMS: ShannonParams = {
  alpha: 0,
  snrDb: 10,
  autoSweep: true,
};

const INITIAL_CHAOS_PARAMS: ChaosParams = {
  r: 3.2,
  x0: 0.28,
  autoSweep: true,
  showButterfly: true,
};

const INITIAL_BS_PARAMS: BlackScholesParams = {
  spot: 100,
  strike: 100,
  sigma: 0.25,
  rate: 0.05,
  tau: 1.0,
  autoSweep: true,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [mode, setMode] = useState<LabMode>('black_scholes');
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isPythonModalOpen, setIsPythonModalOpen] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  // Schrödinger 1D state
  const solverRef = useRef<Schrodinger1DSolver | null>(null);
  const quantumSceneRef = useRef<QuantumBenchScene | null>(null);
  const [waveParams, setWaveParams] = useState<WavepacketParams>(INITIAL_WAVE_PARAMS);
  const [displayOptions, setDisplayOptions] = useState<SceneDisplayOptions>(INITIAL_DISPLAY);
  const [quantumCamera, setQuantumCamera] = useState<CameraPreset>('overview');
  const [observables, setObservables] = useState<QuantumObservables>({
    time: 0,
    norm: 1,
    meanX: INITIAL_WAVE_PARAMS.x0,
    sigmaX: INITIAL_WAVE_PARAMS.sigma0,
    analyticSigmaX: INITIAL_WAVE_PARAMS.sigma0,
    maxDensity: 0.295,
  });

  // Pythagoras Proof state
  const pythagorasSceneRef = useRef<PythagorasBenchScene | null>(null);
  const [pythParams, setPythParams] = useState<PythagorasParams>(INITIAL_PYTHAGORAS_PARAMS);
  const [pythCamera, setPythCamera] = useState<PythagorasCameraPreset>('top-2d');
  const pythProgressRef = useRef(0);
  const pythParamsRef = useRef(pythParams);
  const pythStateRef = useRef<PythagorasFrameState>(
    computePythagorasState(INITIAL_PYTHAGORAS_PARAMS.a, INITIAL_PYTHAGORAS_PARAMS.b, 0),
  );
  const [pythFrameState, setPythFrameState] = useState<PythagorasFrameState>(pythStateRef.current);
  const [pythLabels, setPythLabels] = useState<ProjectedLabel[]>([]);

  // Logarithm & Slide Rule state
  const logSceneRef = useRef<LogarithmBenchScene | null>(null);
  const [logParams, setLogParams] = useState<LogarithmParams>(INITIAL_LOG_PARAMS);
  const [logCamera, setLogCamera] = useState<LogarithmCameraPreset>('front');
  const logProgressRef = useRef(0);
  const logParamsRef = useRef(logParams);
  const logStateRef = useRef<LogarithmFrameState>(
    computeLogarithmState(INITIAL_LOG_PARAMS.x, INITIAL_LOG_PARAMS.y, 0),
  );
  const [logFrameState, setLogFrameState] = useState<LogarithmFrameState>(logStateRef.current);
  const [logLabels, setLogLabels] = useState<LogProjectedLabel[]>([]);

  // Derivative (Newton Fluxions) state
  const derivSceneRef = useRef<DerivativeBenchScene | null>(null);
  const [derivParams, setDerivParams] = useState<DerivativeParams>(INITIAL_DERIVATIVE_PARAMS);
  const [derivCamera, setDerivCamera] = useState<DerivativeCameraPreset>('front');
  const derivProgressRef = useRef(0);
  const derivParamsRef = useRef(derivParams);
  const derivStateRef = useRef<DerivativeFrameState>(
    computeDerivativeState(INITIAL_DERIVATIVE_PARAMS.x0, 0),
  );
  const [derivFrameState, setDerivFrameState] = useState<DerivativeFrameState>(derivStateRef.current);
  const [derivLabels, setDerivLabels] = useState<DerivProjectedLabel[]>([]);

  // Universal Gravitation (Newton's Cannonball) state
  const gravitySceneRef = useRef<GravityBenchScene | null>(null);
  const [gravityParams, setGravityParams] = useState<GravityParams>(INITIAL_GRAVITY_PARAMS);
  const [gravityCamera, setGravityCamera] = useState<GravityCameraPreset>('front');
  const gravityProgressRef = useRef(0);
  const gravityParamsRef = useRef(gravityParams);
  const gravityStateRef = useRef<GravityFrameState>(
    computeGravityState(INITIAL_GRAVITY_PARAMS, 0),
  );
  const [gravityFrameState, setGravityFrameState] = useState<GravityFrameState>(
    gravityStateRef.current,
  );
  const [gravityLabels, setGravityLabels] = useState<GravityProjectedLabel[]>([]);

  // Euler's Formula & Complex Rotation state
  const eulerSceneRef = useRef<EulerBenchScene | null>(null);
  const [eulerParams, setEulerParams] = useState<EulerParams>(INITIAL_EULER_PARAMS);
  const [eulerCamera, setEulerCamera] = useState<EulerCameraPreset>('front');
  const eulerProgressRef = useRef(0);
  const eulerParamsRef = useRef(eulerParams);
  const eulerStateRef = useRef<EulerFrameState>(
    computeEulerState(INITIAL_EULER_PARAMS, 0),
  );
  const [eulerFrameState, setEulerFrameState] = useState<EulerFrameState>(eulerStateRef.current);
  const [eulerLabels, setEulerLabels] = useState<EulerProjectedLabel[]>([]);

  // Euler's Polyhedron Formula (V - E + F = 2) state
  const polySceneRef = useRef<PolyhedronEulerBenchScene | null>(null);
  const [polyKind, setPolyKind] = useState<PolyhedronKind>(INITIAL_POLYHEDRON_KIND);
  const [polyCamera, setPolyCamera] = useState<PolyhedronCameraPreset>('front');
  const polyProgressRef = useRef(0);
  const polyKindRef = useRef(polyKind);
  const polyStateRef = useRef<PolyhedronFrameState>(
    computePolyhedronEulerState(INITIAL_POLYHEDRON_KIND, 0),
  );
  const [polyFrameState, setPolyFrameState] = useState<PolyhedronFrameState>(polyStateRef.current);
  const [polyLabels, setPolyLabels] = useState<PolyhedronProjectedLabel[]>([]);

  // Gaussian Distribution (Galton Board + CLT) state
  const gaussSceneRef = useRef<GaussianBenchScene | null>(null);
  const [gaussParams, setGaussParams] = useState<GaussianParams>(INITIAL_GAUSSIAN_PARAMS);
  const [gaussCamera, setGaussCamera] = useState<GaussianCameraPreset>('front');
  const gaussProgressRef = useRef(0);
  const gaussParamsRef = useRef(gaussParams);
  const gaussStateRef = useRef<GaussianFrameState>(
    computeGaussianState(INITIAL_GAUSSIAN_PARAMS, 0),
  );
  const [gaussFrameState, setGaussFrameState] = useState<GaussianFrameState>(gaussStateRef.current);
  const [gaussLabels, setGaussLabels] = useState<GaussianProjectedLabel[]>([]);

  // 1D Wave Equation (d'Alembert) state
  const waveSceneRef = useRef<WaveBenchScene | null>(null);
  const [waveEqParams, setWaveEqParams] = useState<WaveParams>(INITIAL_WAVE_EQ_PARAMS);
  const [waveCamera, setWaveCamera] = useState<WaveCameraPreset>('front');
  const waveProgressRef = useRef(0);
  const waveEqParamsRef = useRef(waveEqParams);
  const waveStateRef = useRef<WaveFrameState>(
    computeWaveState(INITIAL_WAVE_EQ_PARAMS, 0),
  );
  const [waveFrameState, setWaveFrameState] = useState<WaveFrameState>(waveStateRef.current);
  const [waveLabels, setWaveLabels] = useState<WaveProjectedLabel[]>([]);

  // Fourier Transform & Epicycles state
  const fourierSceneRef = useRef<FourierBenchScene | null>(null);
  const [fourierParams, setFourierParams] = useState<FourierParams>(INITIAL_FOURIER_PARAMS);
  const [fourierCamera, setFourierCamera] = useState<FourierCameraPreset>('front');
  const fourierProgressRef = useRef(0);
  const fourierParamsRef = useRef(fourierParams);
  const fourierStateRef = useRef<FourierFrameState>(
    computeFourierState(INITIAL_FOURIER_PARAMS, 0),
  );
  const [fourierFrameState, setFourierFrameState] = useState<FourierFrameState>(
    fourierStateRef.current,
  );
  const [fourierLabels, setFourierLabels] = useState<FourierProjectedLabel[]>([]);

  // Navier-Stokes CFD state
  const nsSolverRef = useRef<NavierStokesSolver | null>(null);
  const nsSceneRef = useRef<NavierStokesBenchScene | null>(null);
  const [nsParams, setNsParams] = useState<NavierStokesParams>(INITIAL_NS_PARAMS);
  const [nsCamera, setNsCamera] = useState<NavierStokesCameraPreset>('front');
  const nsParamsRef = useRef(nsParams);
  const [nsObservables, setNsObservables] = useState<NavierStokesObservables>({
    steps: 920,
    convectiveTime: 6.6,
    reynolds: INITIAL_NS_PARAMS.reynolds,
    tau: 0.541,
    u0: CFD_U0,
    maxSpeedRatio: 1.4,
    maxVorticity: 0.025,
    stagnationPressure: 1.8,
    regimeLabel: 'Con đường xoáy Kármán tuần hoàn (St ≈ 0.17)',
  });
  const [nsLabels, setNsLabels] = useState<NavierStokesProjectedLabel[]>([]);

  // Maxwell EM Wave 3D FDTD state
  const maxwellSolverRef = useRef<MaxwellSolver | null>(null);
  const maxwellSceneRef = useRef<MaxwellBenchScene | null>(null);
  const [maxwellParams, setMaxwellParams] = useState<MaxwellParams>(INITIAL_MAXWELL_PARAMS);
  const [maxwellCamera, setMaxwellCamera] = useState<MaxwellCameraPreset>('3d-em');
  const maxwellParamsRef = useRef(maxwellParams);
  const [maxwellObservables, setMaxwellObservables] = useState<MaxwellObservables>({
    steps: 180,
    time: 153.0,
    refractiveIndex: 1.0,
    waveSpeedRatio: 1.0,
    maxE: 1.0,
    maxB: 1.0,
    maxS: 1.0,
    dEdtSource: 0,
    dBdtSource: 0,
  });
  const [maxwellLabels, setMaxwellLabels] = useState<MaxwellProjectedLabel[]>([]);

  // Boltzmann 2nd Law & Entropy MD state
  const entropySolverRef = useRef<EntropySolver | null>(null);
  const entropySceneRef = useRef<EntropyBenchScene | null>(null);
  const [entropyParams, setEntropyParams] = useState<EntropyParams>(INITIAL_ENTROPY_PARAMS);
  const [entropyCamera, setEntropyCamera] = useState<EntropyCameraPreset>('3d-iso');
  const entropyParamsRef = useRef(entropyParams);
  const [entropyObservables, setEntropyObservables] = useState<EntropyObservables>({
    steps: 0,
    time: 0,
    nTotal: ENTROPY_N,
    nL: ENTROPY_N,
    nR: 0,
    sOverKb: 0,
    sMaxOverKb: 80.1,
    omegaLabel: '1',
    returnProbLabel: '7.52 × 10^-37',
    tLeft: 340,
    tRight: 0,
    carnotMaxEff: 0,
  });
  const [entropyLabels, setEntropyLabels] = useState<EntropyProjectedLabel[]>([]);

  // Special Relativity & E=mc^2 Light Clock state
  const relativitySceneRef = useRef<RelativityBenchScene | null>(null);
  const [relativityParams, setRelativityParams] = useState<RelativityParams>(
    INITIAL_RELATIVITY_PARAMS,
  );
  const [relativityCamera, setRelativityCamera] = useState<RelativityCameraPreset>('3d-iso');
  const relativityParamsRef = useRef(relativityParams);
  const relativityTimeRef = useRef(0);
  const relativityStateRef = useRef<RelativityFrameState>(
    computeRelativityState(INITIAL_RELATIVITY_PARAMS, 0),
  );
  const [relativityFrameState, setRelativityFrameState] = useState<RelativityFrameState>(
    relativityStateRef.current,
  );
  const [relativityLabels, setRelativityLabels] = useState<RelativityProjectedLabel[]>([]);

  // Shannon Information Theory & Huffman state
  const shannonSceneRef = useRef<ShannonBenchScene | null>(null);
  const [shannonParams, setShannonParams] = useState<ShannonParams>(INITIAL_SHANNON_PARAMS);
  const [shannonCamera, setShannonCamera] = useState<ShannonCameraPreset>('3d-iso');
  const shannonParamsRef = useRef(shannonParams);
  const shannonTimeRef = useRef(0);
  const shannonStateRef = useRef<ShannonFrameState>(
    computeShannonState(INITIAL_SHANNON_PARAMS, 0),
  );
  const [shannonFrameState, setShannonFrameState] = useState<ShannonFrameState>(
    shannonStateRef.current,
  );
  const [shannonLabels, setShannonLabels] = useState<ShannonProjectedLabel[]>([]);

  // Robert May Logistic Map & Chaos Theory state
  const chaosSceneRef = useRef<ChaosBenchScene | null>(null);
  const [chaosParams, setChaosParams] = useState<ChaosParams>(INITIAL_CHAOS_PARAMS);
  const [chaosCamera, setChaosCamera] = useState<ChaosCameraPreset>('3d-iso');
  const chaosParamsRef = useRef(chaosParams);
  const chaosTimeRef = useRef(0);
  const chaosStateRef = useRef<ChaosFrameState>(
    computeChaosState(INITIAL_CHAOS_PARAMS, 0),
  );
  const [chaosFrameState, setChaosFrameState] = useState<ChaosFrameState>(
    chaosStateRef.current,
  );
  const [chaosLabels, setChaosLabels] = useState<ChaosProjectedLabel[]>([]);

  // Black-Scholes PDE & Delta Hedging state
  const bsSceneRef = useRef<BlackScholesBenchScene | null>(null);
  const [bsParams, setBsParams] = useState<BlackScholesParams>(INITIAL_BS_PARAMS);
  const [bsCamera, setBsCamera] = useState<BlackScholesCameraPreset>('3d-iso');
  const bsParamsRef = useRef(bsParams);
  const bsTimeRef = useRef(0);
  const bsStateRef = useRef<BlackScholesFrameState>(
    computeBlackScholesState(INITIAL_BS_PARAMS, 0),
  );
  const [bsFrameState, setBsFrameState] = useState<BlackScholesFrameState>(
    bsStateRef.current,
  );
  const [bsLabels, setBsLabels] = useState<BlackScholesProjectedLabel[]>([]);

  // Mutable refs for animation loop
  const isPlayingRef = useRef(isPlaying);
  const speedRef = useRef(speed);
  const displayRef = useRef(displayOptions);

  useEffect(() => {
    bsParamsRef.current = bsParams;
  }, [bsParams]);

  useEffect(() => {
    chaosParamsRef.current = chaosParams;
  }, [chaosParams]);

  useEffect(() => {
    shannonParamsRef.current = shannonParams;
  }, [shannonParams]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    displayRef.current = displayOptions;
  }, [displayOptions]);

  useEffect(() => {
    pythParamsRef.current = pythParams;
  }, [pythParams]);

  useEffect(() => {
    logParamsRef.current = logParams;
  }, [logParams]);

  useEffect(() => {
    derivParamsRef.current = derivParams;
  }, [derivParams]);

  useEffect(() => {
    gravityParamsRef.current = gravityParams;
  }, [gravityParams]);

  useEffect(() => {
    eulerParamsRef.current = eulerParams;
  }, [eulerParams]);

  useEffect(() => {
    polyKindRef.current = polyKind;
  }, [polyKind]);

  useEffect(() => {
    gaussParamsRef.current = gaussParams;
  }, [gaussParams]);

  useEffect(() => {
    waveEqParamsRef.current = waveEqParams;
  }, [waveEqParams]);

  useEffect(() => {
    fourierParamsRef.current = fourierParams;
  }, [fourierParams]);

  useEffect(() => {
    relativityParamsRef.current = relativityParams;
  }, [relativityParams]);

  useEffect(() => {
    nsParamsRef.current = nsParams;
  }, [nsParams]);

  useEffect(() => {
    maxwellParamsRef.current = maxwellParams;
  }, [maxwellParams]);

  useEffect(() => {
    entropyParamsRef.current = entropyParams;
  }, [entropyParams]);

  // Mount active Three.js scene based on selected lab mode
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let lastUiSync = 0;

    const createAfterDraw = (renderer: { getContext: () => WebGLRenderingContext | WebGL2RenderingContext }) => {
      return (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) {
              if (sync) gl.deleteSync(sync);
              return;
            }
            const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
            if (state === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          frameId = window.setTimeout(cb, 80);
        }
      };
    };

    if (mode === 'schrodinger') {
      const solver = new Schrodinger1DSolver(512, -30, 30, waveParams);
      solverRef.current = solver;

      const benchScene = new QuantumBenchScene(container, solver.n, {
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
      quantumSceneRef.current = benchScene;
      const afterDraw = createAfterDraw(benchScene.renderer);

      const tick = () => {
        if (disposed) return;

        const now = performance.now();
        const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (isPlayingRef.current) {
          solver.step(rawDt * 1.4 * speedRef.current);
          const probeObs = solver.getObservables();
          if (
            solver.params.potential === 'free' &&
            (probeObs.meanX > 24.0 || probeObs.meanX < -24.0 || solver.time > 26)
          ) {
            solver.reset();
          }
        }

        const obs = solver.getObservables();
        benchScene.update(solver, displayRef.current, obs.meanX, obs.sigmaX, rawDt);

        if (now - lastUiSync > 66) {
          lastUiSync = now;
          setObservables(obs);
        }

        if (benchScene.isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      const handleResize = () => benchScene.resize();
      window.addEventListener('resize', handleResize);

      const initObs = solver.getObservables();
      setObservables(initObs);
      benchScene.update(solver, displayRef.current, initObs.meanX, initObs.sigmaX, 0.016);

      if (benchScene.isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        benchScene.dispose();
        quantumSceneRef.current = null;
        solverRef.current = null;
      };
    } else if (mode === 'pythagoras') {
      const pythScene = new PythagorasBenchScene(container, {
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
      pythagorasSceneRef.current = pythScene;
      pythScene.setCameraPreset(pythCamera, pythParamsRef.current.a + pythParamsRef.current.b);
      const afterDraw = createAfterDraw(pythScene.renderer);

      const tick = () => {
        if (disposed) return;

        const now = performance.now();
        const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (isPlayingRef.current) {
          pythProgressRef.current += (rawDt * speedRef.current) / 9.5;
          if (pythProgressRef.current >= 1) pythProgressRef.current = 0;
        }

        const { a, b } = pythParamsRef.current;
        const st = computePythagorasState(a, b, pythProgressRef.current);
        pythStateRef.current = st;
        const projected = pythScene.update(st, rawDt);

        if (now - lastUiSync > 33) {
          lastUiSync = now;
          setPythFrameState(st);
          setPythLabels(projected);
        }

        if (pythScene.isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      const handleResize = () => pythScene.resize();
      window.addEventListener('resize', handleResize);

      const initSt = computePythagorasState(
        pythParamsRef.current.a,
        pythParamsRef.current.b,
        pythProgressRef.current,
      );
      pythStateRef.current = initSt;
      setPythFrameState(initSt);
      setPythLabels(pythScene.update(initSt, 0.016));

      if (pythScene.isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        pythScene.dispose();
        pythagorasSceneRef.current = null;
      };
    } else if (mode === 'logarithm') {
      const logScene = new LogarithmBenchScene(container, {
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
      logSceneRef.current = logScene;
      logScene.setCameraPreset(logCamera);
      const afterDraw = createAfterDraw(logScene.renderer);

      const tick = () => {
        if (disposed) return;

        const now = performance.now();
        const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (isPlayingRef.current) {
          logProgressRef.current += (rawDt * speedRef.current) / 9.0;
          if (logProgressRef.current >= 1) logProgressRef.current = 0;
        }

        const { x, y } = logParamsRef.current;
        const st = computeLogarithmState(x, y, logProgressRef.current);
        logStateRef.current = st;
        const projected = logScene.update(st, rawDt);

        if (now - lastUiSync > 33) {
          lastUiSync = now;
          setLogFrameState(st);
          setLogLabels(projected);
        }

        if (logScene.isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      const handleResize = () => logScene.resize();
      window.addEventListener('resize', handleResize);

      const initSt = computeLogarithmState(
        logParamsRef.current.x,
        logParamsRef.current.y,
        logProgressRef.current,
      );
      logStateRef.current = initSt;
      setLogFrameState(initSt);
      setLogLabels(logScene.update(initSt, 0.016));

      if (logScene.isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        logScene.dispose();
        logSceneRef.current = null;
      };
    } else if (mode === 'derivative') {
      const derivScene = new DerivativeBenchScene(container, {
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
      derivSceneRef.current = derivScene;
      derivScene.setCameraPreset(derivCamera);
      const afterDraw = createAfterDraw(derivScene.renderer);

      const tick = () => {
        if (disposed) return;

        const now = performance.now();
        const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (isPlayingRef.current) {
          derivProgressRef.current += (rawDt * speedRef.current) / 9.5;
          if (derivProgressRef.current >= 1) derivProgressRef.current = 0;
        }

        const { x0 } = derivParamsRef.current;
        const st = computeDerivativeState(x0, derivProgressRef.current);
        derivStateRef.current = st;
        const projected = derivScene.update(st, rawDt);

        if (now - lastUiSync > 33) {
          lastUiSync = now;
          setDerivFrameState(st);
          setDerivLabels(projected);
        }

        if (derivScene.isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      const handleResize = () => derivScene.resize();
      window.addEventListener('resize', handleResize);

      const initSt = computeDerivativeState(
        derivParamsRef.current.x0,
        derivProgressRef.current,
      );
      derivStateRef.current = initSt;
      setDerivFrameState(initSt);
      setDerivLabels(derivScene.update(initSt, 0.016));

      if (derivScene.isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        derivScene.dispose();
        derivSceneRef.current = null;
      };
    } else if (mode === 'gravity') {
      const gravityScene = new GravityBenchScene(container, {
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
      gravitySceneRef.current = gravityScene;
      gravityScene.setCameraPreset(gravityCamera);
      const afterDraw = createAfterDraw(gravityScene.renderer);

      const tick = () => {
        if (disposed) return;

        const now = performance.now();
        const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (isPlayingRef.current) {
          const cycleSeconds = gravityParamsRef.current.customMode ? 5.5 : 13.0;
          gravityProgressRef.current += (rawDt * speedRef.current) / cycleSeconds;
          if (gravityProgressRef.current >= 1) gravityProgressRef.current = 0;
        }

        const st = computeGravityState(gravityParamsRef.current, gravityProgressRef.current);
        gravityStateRef.current = st;
        const projected = gravityScene.update(st, rawDt);

        if (now - lastUiSync > 33) {
          lastUiSync = now;
          setGravityFrameState(st);
          setGravityLabels(projected);
        }

        if (gravityScene.isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      const handleResize = () => gravityScene.resize();
      window.addEventListener('resize', handleResize);

      const initSt = computeGravityState(
        gravityParamsRef.current,
        gravityProgressRef.current,
      );
      gravityStateRef.current = initSt;
      setGravityFrameState(initSt);
      setGravityLabels(gravityScene.update(initSt, 0.016));

      if (gravityScene.isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        gravityScene.dispose();
        gravitySceneRef.current = null;
      };
    } else if (mode === 'euler') {
      const eulerScene = new EulerBenchScene(container, {
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
      eulerSceneRef.current = eulerScene;
      eulerScene.setCameraPreset(eulerCamera);
      const afterDraw = createAfterDraw(eulerScene.renderer);

      const tick = () => {
        if (disposed) return;

        const now = performance.now();
        const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (isPlayingRef.current) {
          eulerProgressRef.current += (rawDt * speedRef.current) / 13.0;
          if (eulerProgressRef.current >= 1) eulerProgressRef.current = 0;
        }

        const st = computeEulerState(eulerParamsRef.current, eulerProgressRef.current);
        eulerStateRef.current = st;
        const projected = eulerScene.update(st, rawDt);

        if (now - lastUiSync > 33) {
          lastUiSync = now;
          setEulerFrameState(st);
          setEulerLabels(projected);
        }

        if (eulerScene.isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      const handleResize = () => eulerScene.resize();
      window.addEventListener('resize', handleResize);

      const initSt = computeEulerState(
        eulerParamsRef.current,
        eulerProgressRef.current,
      );
      eulerStateRef.current = initSt;
      setEulerFrameState(initSt);
      setEulerLabels(eulerScene.update(initSt, 0.016));

      if (eulerScene.isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        eulerScene.dispose();
        eulerSceneRef.current = null;
      };
    } else if (mode === 'polyhedron') {
      const polyScene = new PolyhedronEulerBenchScene(container, {
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
      polySceneRef.current = polyScene;
      polyScene.setCameraPreset(polyCamera);
      const afterDraw = createAfterDraw(polyScene.renderer);

      const tick = () => {
        if (disposed) return;

        const now = performance.now();
        const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (isPlayingRef.current) {
          const cycleSeconds = polyKindRef.current === 'dodecahedron' ? 24.0 : 16.0;
          polyProgressRef.current += (rawDt * speedRef.current) / cycleSeconds;
          if (polyProgressRef.current >= 1) polyProgressRef.current = 0;
        }

        const st = computePolyhedronEulerState(polyKindRef.current, polyProgressRef.current);
        polyStateRef.current = st;
        const projected = polyScene.update(st, rawDt);

        if (now - lastUiSync > 33) {
          lastUiSync = now;
          setPolyFrameState(st);
          setPolyLabels(projected);
        }

        if (polyScene.isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      const handleResize = () => polyScene.resize();
      window.addEventListener('resize', handleResize);

      const initSt = computePolyhedronEulerState(
        polyKindRef.current,
        polyProgressRef.current,
      );
      polyStateRef.current = initSt;
      setPolyFrameState(initSt);
      setPolyLabels(polyScene.update(initSt, 0.016));

      if (polyScene.isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        polyScene.dispose();
        polySceneRef.current = null;
      };
    } else if (mode === 'gaussian') {
      const gaussScene = new GaussianBenchScene(container, {
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
      gaussSceneRef.current = gaussScene;
      gaussScene.setCameraPreset(gaussCamera);
      const afterDraw = createAfterDraw(gaussScene.renderer);

      const binBuf = new Int32Array(20);
      const cltBuf = new Float32Array(36);

      const tick = () => {
        if (disposed) return;

        const now = performance.now();
        const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (isPlayingRef.current) {
          gaussProgressRef.current += (rawDt * speedRef.current) / 14.0;
          if (gaussProgressRef.current >= 1) gaussProgressRef.current = 0;
        }

        const st = computeGaussianState(
          gaussParamsRef.current,
          gaussProgressRef.current,
          binBuf,
          cltBuf,
        );
        gaussStateRef.current = st;
        const projected = gaussScene.update(st, rawDt);

        if (now - lastUiSync > 33) {
          lastUiSync = now;
          setGaussFrameState(st);
          setGaussLabels(projected);
        }

        if (gaussScene.isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      const handleResize = () => gaussScene.resize();
      window.addEventListener('resize', handleResize);

      const initSt = computeGaussianState(
        gaussParamsRef.current,
        gaussProgressRef.current,
      );
      gaussStateRef.current = initSt;
      setGaussFrameState(initSt);
      setGaussLabels(gaussScene.update(initSt, 0.016));

      if (gaussScene.isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        gaussScene.dispose();
        gaussSceneRef.current = null;
      };
    } else if (mode === 'wave') {
      const waveScene = new WaveBenchScene(container, {
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
      waveSceneRef.current = waveScene;
      waveScene.setCameraPreset(waveCamera);
      const afterDraw = createAfterDraw(waveScene.renderer);

      const waveOutBufs = {
        uFdm: new Float32Array(201),
        uAnalytic: new Float32Array(201),
        uRight: new Float32Array(201),
        uLeft: new Float32Array(201),
      };

      const tick = () => {
        if (disposed) return;

        const now = performance.now();
        const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (isPlayingRef.current) {
          waveProgressRef.current += (rawDt * speedRef.current) / 10.5;
          if (waveProgressRef.current >= 1) waveProgressRef.current = 0;
        }

        const st = computeWaveState(
          waveEqParamsRef.current,
          waveProgressRef.current,
          waveOutBufs,
        );
        waveStateRef.current = st;
        const projected = waveScene.update(st, rawDt);

        if (now - lastUiSync > 33) {
          lastUiSync = now;
          setWaveFrameState(st);
          setWaveLabels(projected);
        }

        if (waveScene.isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      const handleResize = () => waveScene.resize();
      window.addEventListener('resize', handleResize);

      const initSt = computeWaveState(
        waveEqParamsRef.current,
        waveProgressRef.current,
        waveOutBufs,
      );
      waveStateRef.current = initSt;
      setWaveFrameState(initSt);
      setWaveLabels(waveScene.update(initSt, 0.016));

      if (waveScene.isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        waveScene.dispose();
        waveSceneRef.current = null;
      };
      } else if (mode === 'fourier') {
      const fourierScene = new FourierBenchScene(container, {
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
      fourierSceneRef.current = fourierScene;
      fourierScene.setCameraPreset(fourierCamera);
      const afterDraw = createAfterDraw(fourierScene.renderer);

      const outWave = new Float32Array(FOURIER_WAVE_N);
      const outIdeal = new Float32Array(FOURIER_WAVE_N);

      const tick = () => {
        if (disposed) return;

        const now = performance.now();
        const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (isPlayingRef.current) {
          const cycleSecs = fourierParamsRef.current.subMode === 'analysis' ? 5.0 : 18.0;
          fourierProgressRef.current += (rawDt * speedRef.current) / cycleSecs;
          if (fourierProgressRef.current >= 1) fourierProgressRef.current = 0;
        }

        const st = computeFourierState(
          fourierParamsRef.current,
          fourierProgressRef.current,
          outWave,
          outIdeal,
        );
        fourierStateRef.current = st;
        const projected = fourierScene.update(st, rawDt);

        if (now - lastUiSync > 33) {
          lastUiSync = now;
          setFourierFrameState(st);
          setFourierLabels(projected);
        }

        if (fourierScene.isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      const handleResize = () => fourierScene.resize();
      window.addEventListener('resize', handleResize);

      const initSt = computeFourierState(
        fourierParamsRef.current,
        fourierProgressRef.current,
        outWave,
        outIdeal,
      );
      fourierStateRef.current = initSt;
      setFourierFrameState(initSt);
      setFourierLabels(fourierScene.update(initSt, 0.016));

      if (fourierScene.isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        fourierScene.dispose();
        fourierSceneRef.current = null;
      };
    } else if (mode === 'navier_stokes') {
      const nsSolver = new NavierStokesSolver(nsParamsRef.current, 920);
      nsSolverRef.current = nsSolver;

      const nsScene = new NavierStokesBenchScene(container, {
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
      nsSceneRef.current = nsScene;
      nsScene.setCameraPreset(nsCamera);
      const afterDraw = createAfterDraw(nsScene.renderer);

      const tick = () => {
        if (disposed) return;

        const now = performance.now();
        const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (isPlayingRef.current) {
          const subSteps = Math.max(4, Math.round(10 * speedRef.current));
          nsSolver.step(subSteps);
        }

        const p = nsParamsRef.current;
        const projected = nsScene.update(
          nsSolver,
          p.obstacle,
          p.showVectors,
          p.showTracers,
          rawDt,
        );

        if (now - lastUiSync > 66) {
          lastUiSync = now;
          setNsObservables(nsSolver.getObservables());
          setNsLabels(projected);
        }

        if (nsScene.isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      const handleResize = () => nsScene.resize();
      window.addEventListener('resize', handleResize);

      setNsObservables(nsSolver.getObservables());
      setNsLabels(
        nsScene.update(
          nsSolver,
          nsParamsRef.current.obstacle,
          nsParamsRef.current.showVectors,
          nsParamsRef.current.showTracers,
          0.016,
        ),
      );

      if (nsScene.isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        nsScene.dispose();
        nsSceneRef.current = null;
        nsSolverRef.current = null;
      };
    } else if (mode === 'maxwell') {
      const maxwellSolver = new MaxwellSolver(maxwellParamsRef.current, 180);
      maxwellSolverRef.current = maxwellSolver;

      const maxwellScene = new MaxwellBenchScene(container, {
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
      maxwellSceneRef.current = maxwellScene;
      maxwellScene.setCameraPreset(maxwellCamera);
      const afterDraw = createAfterDraw(maxwellScene.renderer);

      const tick = () => {
        if (disposed) return;

        const now = performance.now();
        const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (isPlayingRef.current) {
          const subSteps = Math.max(1, Math.round(2 * speedRef.current));
          maxwellSolver.step(subSteps);
        }

        const p = maxwellParamsRef.current;
        const projected = maxwellScene.update(
          maxwellSolver,
          p.medium,
          p.showVectors,
          p.showPoynting,
          rawDt,
        );

        if (now - lastUiSync > 66) {
          lastUiSync = now;
          setMaxwellObservables(maxwellSolver.getObservables());
          setMaxwellLabels(projected);
        }

        if (maxwellScene.isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      const handleResize = () => maxwellScene.resize();
      window.addEventListener('resize', handleResize);

      setMaxwellObservables(maxwellSolver.getObservables());
      setMaxwellLabels(
        maxwellScene.update(
          maxwellSolver,
          maxwellParamsRef.current.medium,
          maxwellParamsRef.current.showVectors,
          maxwellParamsRef.current.showPoynting,
          0.016,
        ),
      );

      if (maxwellScene.isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        maxwellScene.dispose();
        maxwellSceneRef.current = null;
        maxwellSolverRef.current = null;
      };
    } else if (mode === 'entropy') {
      const entropySolver = new EntropySolver(entropyParamsRef.current);
      entropySolverRef.current = entropySolver;

      const entropyScene = new EntropyBenchScene(container, {
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
      entropySceneRef.current = entropyScene;
      entropyScene.setCameraPreset(entropyCamera);
      const afterDraw = createAfterDraw(entropyScene.renderer);

      const tick = () => {
        if (disposed) return;

        const now = performance.now();
        const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (isPlayingRef.current) {
          entropySolver.step(rawDt * speedRef.current, 3);
        }

        const p = entropyParamsRef.current;
        const projected = entropyScene.update(
          entropySolver,
          p.scenario,
          p.apertureSize,
          rawDt,
        );

        if (now - lastUiSync > 66) {
          lastUiSync = now;
          setEntropyObservables(entropySolver.getObservables());
          setEntropyLabels(projected);
        }

        if (entropyScene.isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      const handleResize = () => entropyScene.resize();
      window.addEventListener('resize', handleResize);

      setEntropyObservables(entropySolver.getObservables());
      setEntropyLabels(
        entropyScene.update(
          entropySolver,
          entropyParamsRef.current.scenario,
          entropyParamsRef.current.apertureSize,
          0.016,
        ),
      );

      if (entropyScene.isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        entropyScene.dispose();
        entropySceneRef.current = null;
        entropySolverRef.current = null;
      };
    } else if (mode === 'relativity') {
      const relativityScene = new RelativityBenchScene(container, {
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
      relativitySceneRef.current = relativityScene;
      relativityScene.setCameraPreset(relativityCamera);
      const afterDraw = createAfterDraw(relativityScene.renderer);

      const tick = () => {
        if (disposed) return;

        const now = performance.now();
        const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (isPlayingRef.current) {
          relativityTimeRef.current += rawDt * speedRef.current * 0.9;
        }

        const p = relativityParamsRef.current;
        const st = computeRelativityState(p, relativityTimeRef.current);
        relativityStateRef.current = st;
        const projected = relativityScene.update(st, p.showTriangle, rawDt);

        if (now - lastUiSync > 66) {
          lastUiSync = now;
          setRelativityFrameState(st);
          setRelativityLabels(projected);
        }

        if (relativityScene.isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      const handleResize = () => relativityScene.resize();
      window.addEventListener('resize', handleResize);

      const st0 = computeRelativityState(relativityParamsRef.current, relativityTimeRef.current);
      relativityStateRef.current = st0;
      setRelativityFrameState(st0);
      setRelativityLabels(
        relativityScene.update(st0, relativityParamsRef.current.showTriangle, 0.016),
      );

      if (relativityScene.isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        relativityScene.dispose();
        relativitySceneRef.current = null;
      };
    } else if (mode === 'shannon') {
      const shannonScene = new ShannonBenchScene(container, {
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
      shannonSceneRef.current = shannonScene;
      shannonScene.setCameraPreset(shannonCamera);
      const afterDraw = createAfterDraw(shannonScene.renderer);

      const tick = () => {
        if (disposed) return;

        const now = performance.now();
        const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (isPlayingRef.current) {
          shannonTimeRef.current += rawDt * speedRef.current;
        }

        const st = computeShannonState(shannonParamsRef.current, shannonTimeRef.current);
        shannonStateRef.current = st;
        const projected = shannonScene.update(st, rawDt);

        if (now - lastUiSync > 66) {
          lastUiSync = now;
          setShannonFrameState(st);
          setShannonLabels(projected);
        }

        if (shannonScene.isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      const handleResize = () => shannonScene.resize();
      window.addEventListener('resize', handleResize);

      const st0 = computeShannonState(shannonParamsRef.current, shannonTimeRef.current);
      shannonStateRef.current = st0;
      setShannonFrameState(st0);
      setShannonLabels(shannonScene.update(st0, 0.016));

      if (shannonScene.isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        shannonScene.dispose();
        shannonSceneRef.current = null;
      };
    } else if (mode === 'chaos') {
      const chaosScene = new ChaosBenchScene(container, {
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
      chaosSceneRef.current = chaosScene;
      chaosScene.setCameraPreset(chaosCamera);
      const afterDraw = createAfterDraw(chaosScene.renderer);

      const tick = () => {
        if (disposed) return;

        const now = performance.now();
        const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (isPlayingRef.current) {
          chaosTimeRef.current += rawDt * speedRef.current;
        }

        const p = chaosParamsRef.current;
        const st = computeChaosState(p, chaosTimeRef.current);
        chaosStateRef.current = st;
        const projected = chaosScene.update(st, p.showButterfly, rawDt);

        if (now - lastUiSync > 66) {
          lastUiSync = now;
          setChaosFrameState(st);
          setChaosLabels(projected);
        }

        if (chaosScene.isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      const handleResize = () => chaosScene.resize();
      window.addEventListener('resize', handleResize);

      const p0 = chaosParamsRef.current;
      const st0 = computeChaosState(p0, chaosTimeRef.current);
      chaosStateRef.current = st0;
      setChaosFrameState(st0);
      setChaosLabels(chaosScene.update(st0, p0.showButterfly, 0.016));

      if (chaosScene.isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        chaosScene.dispose();
        chaosSceneRef.current = null;
      };
    } else {
      const bsScene = new BlackScholesBenchScene(container, {
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
      bsSceneRef.current = bsScene;
      bsScene.setCameraPreset(bsCamera);
      const afterDraw = createAfterDraw(bsScene.renderer);

      const tick = () => {
        if (disposed) return;

        const now = performance.now();
        const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (isPlayingRef.current) {
          bsTimeRef.current += rawDt * speedRef.current;
        }

        const st = computeBlackScholesState(bsParamsRef.current, bsTimeRef.current);
        bsStateRef.current = st;
        const projected = bsScene.update(st, rawDt);

        if (now - lastUiSync > 66) {
          lastUiSync = now;
          setBsFrameState(st);
          setBsLabels(projected);
        }

        if (bsScene.isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      const handleResize = () => bsScene.resize();
      window.addEventListener('resize', handleResize);

      const st0 = computeBlackScholesState(bsParamsRef.current, bsTimeRef.current);
      bsStateRef.current = st0;
      setBsFrameState(st0);
      setBsLabels(bsScene.update(st0, 0.016));

      if (bsScene.isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        bsScene.dispose();
        bsSceneRef.current = null;
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => !prev);
  }, []);

  const handleReset = useCallback(() => {
    if (mode === 'schrodinger') {
      const solver = solverRef.current;
      if (!solver) return;
      solver.reset();
      setObservables(solver.getObservables());
    } else if (mode === 'pythagoras') {
      pythProgressRef.current = 0;
      const st = computePythagorasState(pythParamsRef.current.a, pythParamsRef.current.b, 0);
      pythStateRef.current = st;
      setPythFrameState(st);
    } else if (mode === 'logarithm') {
      logProgressRef.current = 0;
      const st = computeLogarithmState(logParamsRef.current.x, logParamsRef.current.y, 0);
      logStateRef.current = st;
      setLogFrameState(st);
    } else if (mode === 'derivative') {
      derivProgressRef.current = 0;
      const st = computeDerivativeState(derivParamsRef.current.x0, 0);
      derivStateRef.current = st;
      setDerivFrameState(st);
    } else if (mode === 'gravity') {
      gravityProgressRef.current = 0;
      const st = computeGravityState(gravityParamsRef.current, 0);
      gravityStateRef.current = st;
      setGravityFrameState(st);
    } else if (mode === 'euler') {
      eulerProgressRef.current = 0;
      const st = computeEulerState(eulerParamsRef.current, 0);
      eulerStateRef.current = st;
      setEulerFrameState(st);
    } else if (mode === 'polyhedron') {
      polyProgressRef.current = 0;
      const st = computePolyhedronEulerState(polyKindRef.current, 0);
      polyStateRef.current = st;
      setPolyFrameState(st);
    } else if (mode === 'gaussian') {
      gaussProgressRef.current = 0;
      const st = computeGaussianState(gaussParamsRef.current, 0);
      gaussStateRef.current = st;
      setGaussFrameState(st);
    } else if (mode === 'wave') {
      waveProgressRef.current = 0;
      const st = computeWaveState(waveEqParamsRef.current, 0);
      waveStateRef.current = st;
      setWaveFrameState(st);
    } else if (mode === 'fourier') {
      fourierProgressRef.current = 0;
      const st = computeFourierState(fourierParamsRef.current, 0);
      fourierStateRef.current = st;
      setFourierFrameState(st);
    } else if (mode === 'navier_stokes') {
      const solver = nsSolverRef.current;
      if (!solver) return;
      solver.reset(nsParamsRef.current, 0);
      setNsObservables(solver.getObservables());
    } else if (mode === 'maxwell') {
      const solver = maxwellSolverRef.current;
      if (!solver) return;
      solver.reset(maxwellParamsRef.current, 0);
      setMaxwellObservables(solver.getObservables());
    } else if (mode === 'entropy') {
      const solver = entropySolverRef.current;
      if (!solver) return;
      solver.reset(entropyParamsRef.current);
      setEntropyObservables(solver.getObservables());
    } else if (mode === 'relativity') {
      relativityTimeRef.current = 0;
      const st = computeRelativityState(relativityParamsRef.current, 0);
      relativityStateRef.current = st;
      setRelativityFrameState(st);
    } else if (mode === 'shannon') {
      shannonTimeRef.current = 0;
      const st = computeShannonState(shannonParamsRef.current, 0);
      shannonStateRef.current = st;
      setShannonFrameState(st);
    } else if (mode === 'chaos') {
      chaosTimeRef.current = 0;
      const st = computeChaosState(chaosParamsRef.current, 0);
      chaosStateRef.current = st;
      setChaosFrameState(st);
    } else {
      bsTimeRef.current = 0;
      const st = computeBlackScholesState(bsParamsRef.current, 0);
      bsStateRef.current = st;
      setBsFrameState(st);
    }
  }, [mode]);

  // Schrödinger handlers
  const handleWaveStep = useCallback(() => {
    const solver = solverRef.current;
    if (!solver) return;
    solver.step(0.08);
    setObservables(solver.getObservables());
  }, []);

  const handleChangeWaveParams = useCallback(
    (next: Partial<WavepacketParams>, resetWave = true) => {
      setWaveParams((prev) => {
        const merged = { ...prev, ...next };
        const solver = solverRef.current;
        if (solver) {
          if (resetWave) {
            solver.reset(merged);
            setObservables(solver.getObservables());
          } else {
            solver.params = merged;
          }
        }
        return merged;
      });
    },
    [],
  );

  const handleChangeDisplay = useCallback((next: Partial<SceneDisplayOptions>) => {
    setDisplayOptions((prev) => ({ ...prev, ...next }));
  }, []);

  const handleSelectQuantumCamera = useCallback((preset: CameraPreset) => {
    setQuantumCamera(preset);
    quantumSceneRef.current?.setCameraPreset(preset);
  }, []);

  // Pythagoras handlers
  const handlePythStepStage = useCallback(() => {
    setIsPlaying(false);
    const cur = pythProgressRef.current;
    const nextStop = cur < 0.22 ? 0.44 : cur < 0.66 ? 0.72 : cur < 0.82 ? 0.9 : 0.0;
    pythProgressRef.current = nextStop;
    const st = computePythagorasState(pythParamsRef.current.a, pythParamsRef.current.b, nextStop);
    pythStateRef.current = st;
    setPythFrameState(st);
  }, []);

  const handlePythScrub = useCallback((progress: number) => {
    setIsPlaying(false);
    pythProgressRef.current = progress;
    const st = computePythagorasState(pythParamsRef.current.a, pythParamsRef.current.b, progress);
    pythStateRef.current = st;
    setPythFrameState(st);
  }, []);

  const handleChangePythParams = useCallback((next: Partial<PythagorasParams>) => {
    setPythParams((prev) => {
      const merged = { ...prev, ...next };
      pythParamsRef.current = merged;
      const st = computePythagorasState(merged.a, merged.b, pythProgressRef.current);
      pythStateRef.current = st;
      setPythFrameState(st);
      return merged;
    });
  }, []);

  const handleSelectPythCamera = useCallback((preset: PythagorasCameraPreset) => {
    setPythCamera(preset);
    pythagorasSceneRef.current?.setCameraPreset(
      preset,
      pythParamsRef.current.a + pythParamsRef.current.b,
    );
  }, []);

  // Logarithm handlers
  const handleLogStepStage = useCallback(() => {
    setIsPlaying(false);
    const cur = logProgressRef.current;
    const nextStop = cur < 0.20 ? 0.52 : cur < 0.52 ? 0.75 : cur < 0.78 ? 0.90 : 0.0;
    logProgressRef.current = nextStop;
    const st = computeLogarithmState(logParamsRef.current.x, logParamsRef.current.y, nextStop);
    logStateRef.current = st;
    setLogFrameState(st);
  }, []);

  const handleLogScrub = useCallback((progress: number) => {
    setIsPlaying(false);
    logProgressRef.current = progress;
    const st = computeLogarithmState(logParamsRef.current.x, logParamsRef.current.y, progress);
    logStateRef.current = st;
    setLogFrameState(st);
  }, []);

  const handleChangeLogParams = useCallback((next: Partial<LogarithmParams>) => {
    setLogParams((prev) => {
      const merged = { ...prev, ...next };
      logParamsRef.current = merged;
      const st = computeLogarithmState(merged.x, merged.y, logProgressRef.current);
      logStateRef.current = st;
      setLogFrameState(st);
      return merged;
    });
  }, []);

  const handleSelectLogCamera = useCallback((preset: LogarithmCameraPreset) => {
    setLogCamera(preset);
    logSceneRef.current?.setCameraPreset(preset);
  }, []);

  // Derivative handlers
  const handleDerivStepStage = useCallback(() => {
    setIsPlaying(false);
    const cur = derivProgressRef.current;
    const nextStop = cur < 0.16 ? 0.44 : cur < 0.72 ? 0.78 : cur < 0.84 ? 0.92 : 0.0;
    derivProgressRef.current = nextStop;
    const st = computeDerivativeState(derivParamsRef.current.x0, nextStop);
    derivStateRef.current = st;
    setDerivFrameState(st);
  }, []);

  const handleDerivScrub = useCallback((progress: number) => {
    setIsPlaying(false);
    derivProgressRef.current = progress;
    const st = computeDerivativeState(derivParamsRef.current.x0, progress);
    derivStateRef.current = st;
    setDerivFrameState(st);
  }, []);

  const handleChangeDerivParams = useCallback((next: Partial<DerivativeParams>) => {
    setDerivParams((prev) => {
      const merged = { ...prev, ...next };
      derivParamsRef.current = merged;
      const st = computeDerivativeState(merged.x0, derivProgressRef.current);
      derivStateRef.current = st;
      setDerivFrameState(st);
      return merged;
    });
  }, []);

  const handleSelectDerivCamera = useCallback((preset: DerivativeCameraPreset) => {
    setDerivCamera(preset);
    derivSceneRef.current?.setCameraPreset(preset);
  }, []);

  // Gravity handlers
  const handleGravityStepStage = useCallback(() => {
    setIsPlaying(false);
    setGravityParams((prev) => {
      const merged = { ...prev, customMode: false };
      gravityParamsRef.current = merged;
      const cur = gravityProgressRef.current;
      const nextStop = cur < 0.2 ? 0.34 : cur < 0.46 ? 0.62 : cur < 0.74 ? 0.89 : 0.08;
      gravityProgressRef.current = nextStop;
      const st = computeGravityState(merged, nextStop);
      gravityStateRef.current = st;
      setGravityFrameState(st);
      return merged;
    });
  }, []);

  const handleGravityScrub = useCallback((progress: number) => {
    setIsPlaying(false);
    gravityProgressRef.current = progress;
    const st = computeGravityState(gravityParamsRef.current, progress);
    gravityStateRef.current = st;
    setGravityFrameState(st);
  }, []);

  const handleChangeGravityParams = useCallback((next: Partial<GravityParams>) => {
    setGravityParams((prev) => {
      const merged = { ...prev, ...next };
      gravityParamsRef.current = merged;
      gravityProgressRef.current = 0;
      const st = computeGravityState(merged, 0);
      gravityStateRef.current = st;
      setGravityFrameState(st);
      return merged;
    });
    setIsPlaying(true);
  }, []);

  const handleSelectGravityCamera = useCallback((preset: GravityCameraPreset) => {
    setGravityCamera(preset);
    gravitySceneRef.current?.setCameraPreset(preset);
  }, []);

  // Euler handlers
  const handleEulerStepStage = useCallback(() => {
    setIsPlaying(false);
    const cur = eulerProgressRef.current;
    const nextStop =
      cur < 0.08
        ? 0.085
        : cur < 0.18
          ? 0.185
          : cur < 0.28
            ? 0.285
            : cur < 0.38
              ? 0.385
              : cur < 0.65
                ? 0.65
                : cur < 0.9
                  ? 0.94
                  : 0.0;
    eulerProgressRef.current = nextStop;
    const st = computeEulerState(eulerParamsRef.current, nextStop);
    eulerStateRef.current = st;
    setEulerFrameState(st);
  }, []);

  const handleEulerScrub = useCallback((progress: number) => {
    setIsPlaying(false);
    eulerProgressRef.current = progress;
    const st = computeEulerState(eulerParamsRef.current, progress);
    eulerStateRef.current = st;
    setEulerFrameState(st);
  }, []);

  const handleChangeEulerParams = useCallback((next: Partial<EulerParams>) => {
    setEulerParams((prev) => {
      const merged = { ...prev, ...next };
      eulerParamsRef.current = merged;
      const st = computeEulerState(merged, eulerProgressRef.current);
      eulerStateRef.current = st;
      setEulerFrameState(st);
      return merged;
    });
  }, []);

  const handleSelectEulerCamera = useCallback((preset: EulerCameraPreset) => {
    setEulerCamera(preset);
    eulerSceneRef.current?.setCameraPreset(preset);
  }, []);

  // Polyhedron Euler Topology handlers
  const handlePolyStepStage = useCallback(() => {
    setIsPlaying(false);
    const cur = polyProgressRef.current;
    const totalSteps = polyStateRef.current.model.steps.length;
    let nextStop = 0;
    if (cur < 0.12) {
      nextStop = 0.19;
    } else if (cur < 0.24) {
      nextStop = 0.365;
    } else if (cur < 0.87) {
      const u = Math.max(0, (cur - 0.36) / 0.52);
      const nextStepIdx = Math.floor(u * totalSteps) + 1;
      if (nextStepIdx < totalSteps) {
        nextStop = 0.36 + ((nextStepIdx + 0.85) / totalSteps) * 0.52;
      } else {
        nextStop = 0.94;
      }
    } else {
      nextStop = 0.0;
    }
    polyProgressRef.current = nextStop;
    const st = computePolyhedronEulerState(polyKindRef.current, nextStop);
    polyStateRef.current = st;
    setPolyFrameState(st);
  }, []);

  const handlePolyScrub = useCallback((progress: number) => {
    setIsPlaying(false);
    polyProgressRef.current = progress;
    const st = computePolyhedronEulerState(polyKindRef.current, progress);
    polyStateRef.current = st;
    setPolyFrameState(st);
  }, []);

  const handleChangePolyKind = useCallback((nextKind: PolyhedronKind) => {
    setPolyKind(nextKind);
    polyKindRef.current = nextKind;
    polyProgressRef.current = 0;
    const st = computePolyhedronEulerState(nextKind, 0);
    polyStateRef.current = st;
    setPolyFrameState(st);
    setIsPlaying(true);
  }, []);

  const handleSelectPolyCamera = useCallback((preset: PolyhedronCameraPreset) => {
    setPolyCamera(preset);
    polySceneRef.current?.setCameraPreset(preset);
  }, []);

  // Gaussian Galton Board & CLT handlers
  const handleGaussStepStage = useCallback(() => {
    setIsPlaying(false);
    const cur = gaussProgressRef.current;
    const nextStop = cur < 0.2 ? 0.38 : cur < 0.48 ? 0.72 : cur < 0.85 ? 0.92 : 0.0;
    gaussProgressRef.current = nextStop;
    const st = computeGaussianState(gaussParamsRef.current, nextStop);
    gaussStateRef.current = st;
    setGaussFrameState(st);
  }, []);

  const handleGaussScrub = useCallback((progress: number) => {
    setIsPlaying(false);
    gaussProgressRef.current = progress;
    const st = computeGaussianState(gaussParamsRef.current, progress);
    gaussStateRef.current = st;
    setGaussFrameState(st);
  }, []);

  const handleChangeGaussParams = useCallback((next: Partial<GaussianParams>) => {
    setGaussParams((prev) => {
      const merged = { ...prev, ...next };
      gaussParamsRef.current = merged;
      gaussProgressRef.current = 0;
      const st = computeGaussianState(merged, 0);
      gaussStateRef.current = st;
      setGaussFrameState(st);
      return merged;
    });
    setIsPlaying(true);
  }, []);

  const handleSelectGaussCamera = useCallback((preset: GaussianCameraPreset) => {
    setGaussCamera(preset);
    gaussSceneRef.current?.setCameraPreset(preset);
  }, []);

  // 1D Wave Equation (d'Alembert) handlers
  const handleWaveEqStepStage = useCallback(() => {
    setIsPlaying(false);
    const cur = waveProgressRef.current;
    const nextStop = cur < 0.06 ? 0.14 : cur < 0.25 ? 0.36 : cur < 0.56 ? 0.72 : 0.0;
    waveProgressRef.current = nextStop;
    const st = computeWaveState(waveEqParamsRef.current, nextStop);
    waveStateRef.current = st;
    setWaveFrameState(st);
  }, []);

  const handleWaveEqScrub = useCallback((progress: number) => {
    setIsPlaying(false);
    waveProgressRef.current = progress;
    const st = computeWaveState(waveEqParamsRef.current, progress);
    waveStateRef.current = st;
    setWaveFrameState(st);
  }, []);

  const handleChangeWaveEqParams = useCallback((next: Partial<WaveParams>) => {
    setWaveEqParams((prev) => {
      const merged = { ...prev, ...next };
      waveEqParamsRef.current = merged;
      const st = computeWaveState(merged, waveProgressRef.current);
      waveStateRef.current = st;
      setWaveFrameState(st);
      return merged;
    });
  }, []);

  const handleSelectWaveCamera = useCallback((preset: WaveCameraPreset) => {
    setWaveCamera(preset);
    waveSceneRef.current?.setCameraPreset(preset);
  }, []);

  // Fourier Transform & Epicycles handlers
  const handleFourierStepStage = useCallback(() => {
    setIsPlaying(false);
    const cur = fourierProgressRef.current;
    const nextStop =
      cur < 0.14 ? 0.22 : cur < 0.32 ? 0.42 : cur < 0.52 ? 0.62 : cur < 0.74 ? 0.84 : 0.0;
    fourierProgressRef.current = nextStop;
    const st = computeFourierState(fourierParamsRef.current, nextStop);
    fourierStateRef.current = st;
    setFourierFrameState(st);
  }, []);

  const handleFourierScrub = useCallback((progress: number) => {
    setIsPlaying(false);
    fourierProgressRef.current = progress;
    const st = computeFourierState(fourierParamsRef.current, progress);
    fourierStateRef.current = st;
    setFourierFrameState(st);
  }, []);

  const handleChangeFourierParams = useCallback((next: Partial<FourierParams>) => {
    setFourierParams((prev) => {
      const merged = { ...prev, ...next };
      fourierParamsRef.current = merged;
      const st = computeFourierState(merged, fourierProgressRef.current);
      fourierStateRef.current = st;
      setFourierFrameState(st);
      return merged;
    });
  }, []);

  const handleSelectFourierCamera = useCallback((preset: FourierCameraPreset) => {
    setFourierCamera(preset);
    fourierSceneRef.current?.setCameraPreset(preset);
  }, []);

  // Navier-Stokes CFD handlers
  const handleNsStep = useCallback(() => {
    setIsPlaying(false);
    const solver = nsSolverRef.current;
    if (!solver) return;
    solver.step(40);
    setNsObservables(solver.getObservables());
  }, []);

  const handleChangeNsParams = useCallback(
    (next: Partial<NavierStokesParams>, resetSim = false) => {
      setNsParams((prev) => {
        const merged = { ...prev, ...next };
        nsParamsRef.current = merged;
        const solver = nsSolverRef.current;
        if (solver) {
          if (resetSim) {
            solver.reset(merged, 600);
          } else {
            solver.params = merged;
          }
          setNsObservables(solver.getObservables());
        }
        return merged;
      });
    },
    [],
  );

  const handleSelectNsCamera = useCallback((preset: NavierStokesCameraPreset) => {
    setNsCamera(preset);
    nsSceneRef.current?.setCameraPreset(preset);
  }, []);

  // Maxwell EM Wave handlers
  const handleMaxwellStep = useCallback(() => {
    setIsPlaying(false);
    const solver = maxwellSolverRef.current;
    if (!solver) return;
    solver.step(8);
    setMaxwellObservables(solver.getObservables());
  }, []);

  const handleChangeMaxwellParams = useCallback(
    (next: Partial<MaxwellParams>, resetSim = false) => {
      setMaxwellParams((prev) => {
        const merged = { ...prev, ...next };
        maxwellParamsRef.current = merged;
        const solver = maxwellSolverRef.current;
        if (solver) {
          if (resetSim) {
            solver.reset(merged, merged.source === 'dipole' ? 140 : 0);
          } else {
            solver.params = merged;
          }
          setMaxwellObservables(solver.getObservables());
        }
        return merged;
      });
    },
    [],
  );

  const handleSelectMaxwellCamera = useCallback((preset: MaxwellCameraPreset) => {
    setMaxwellCamera(preset);
    maxwellSceneRef.current?.setCameraPreset(preset);
  }, []);

  // Boltzmann 2nd Law Entropy handlers
  const handleEntropyStep = useCallback(() => {
    setIsPlaying(false);
    const solver = entropySolverRef.current;
    if (!solver) return;
    solver.step(0.08, 4);
    setEntropyObservables(solver.getObservables());
  }, []);

  const handleChangeEntropyParams = useCallback(
    (next: Partial<EntropyParams>, resetSim = false) => {
      setEntropyParams((prev) => {
        const merged = { ...prev, ...next };
        entropyParamsRef.current = merged;
        const solver = entropySolverRef.current;
        if (solver) {
          if (resetSim) {
            solver.reset(merged);
          } else {
            solver.params = merged;
          }
          setEntropyObservables(solver.getObservables());
        }
        return merged;
      });
    },
    [],
  );

  const handleSelectEntropyCamera = useCallback((preset: EntropyCameraPreset) => {
    setEntropyCamera(preset);
    entropySceneRef.current?.setCameraPreset(preset);
  }, []);

  const handleRelativityStep = useCallback(() => {
    const restHalfPeriod = REL_MIRROR_GAP / REL_LIGHT_SPEED;
    relativityTimeRef.current += restHalfPeriod * 0.5;
    const st = computeRelativityState(
      relativityParamsRef.current,
      relativityTimeRef.current,
    );
    relativityStateRef.current = st;
    setRelativityFrameState(st);
  }, []);

  const handleChangeRelativityParams = useCallback((next: Partial<RelativityParams>) => {
    setRelativityParams((prev) => {
      const merged = { ...prev, ...next };
      relativityParamsRef.current = merged;
      const st = computeRelativityState(merged, relativityTimeRef.current);
      relativityStateRef.current = st;
      setRelativityFrameState(st);
      return merged;
    });
  }, []);

  const handleSelectRelativityCamera = useCallback((preset: RelativityCameraPreset) => {
    setRelativityCamera(preset);
    relativitySceneRef.current?.setCameraPreset(preset);
  }, []);

  const handleShannonStep = useCallback(() => {
    shannonTimeRef.current += 0.65;
    const st = computeShannonState(shannonParamsRef.current, shannonTimeRef.current);
    shannonStateRef.current = st;
    setShannonFrameState(st);
  }, []);

  const handleChangeShannonParams = useCallback((next: Partial<ShannonParams>) => {
    setShannonParams((prev) => {
      const merged = { ...prev, ...next };
      shannonParamsRef.current = merged;
      const st = computeShannonState(merged, shannonTimeRef.current);
      shannonStateRef.current = st;
      setShannonFrameState(st);
      return merged;
    });
  }, []);

  const handleSelectShannonCamera = useCallback((preset: ShannonCameraPreset) => {
    setShannonCamera(preset);
    shannonSceneRef.current?.setCameraPreset(preset);
  }, []);

  const handleChaosStep = useCallback(() => {
    chaosTimeRef.current += 0.7;
    const st = computeChaosState(chaosParamsRef.current, chaosTimeRef.current);
    chaosStateRef.current = st;
    setChaosFrameState(st);
  }, []);

  const handleChangeChaosParams = useCallback((next: Partial<ChaosParams>) => {
    setChaosParams((prev) => {
      const merged = { ...prev, ...next };
      chaosParamsRef.current = merged;
      const st = computeChaosState(merged, chaosTimeRef.current);
      chaosStateRef.current = st;
      setChaosFrameState(st);
      return merged;
    });
  }, []);

  const handleSelectChaosCamera = useCallback((preset: ChaosCameraPreset) => {
    setChaosCamera(preset);
    chaosSceneRef.current?.setCameraPreset(preset);
  }, []);

  const handleBsStep = useCallback(() => {
    bsTimeRef.current += 0.7;
    const st = computeBlackScholesState(bsParamsRef.current, bsTimeRef.current);
    bsStateRef.current = st;
    setBsFrameState(st);
  }, []);

  const handleChangeBsParams = useCallback((next: Partial<BlackScholesParams>) => {
    setBsParams((prev) => {
      const merged = { ...prev, ...next };
      bsParamsRef.current = merged;
      const st = computeBlackScholesState(merged, bsTimeRef.current);
      bsStateRef.current = st;
      setBsFrameState(st);
      return merged;
    });
  }, []);

  const handleSelectBsCamera = useCallback((preset: BlackScholesCameraPreset) => {
    setBsCamera(preset);
    bsSceneRef.current?.setCameraPreset(preset);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setIsCollapsed((prev) => !prev);
      } else if (e.code === 'Space' && !isPythonModalOpen) {
        e.preventDefault();
        handleTogglePlay();
      } else if ((e.key === 'r' || e.key === 'R') && !isPythonModalOpen) {
        handleReset();
      } else if (e.key === 'Escape' && isPythonModalOpen) {
        setIsPythonModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleReset, handleTogglePlay, isPythonModalOpen]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#080c14]">
      <div ref={mountRef} className="fixed inset-0 h-full w-full" />

      {/* Top-Left Compact 17-Mode Switcher */}
      <div className="fixed top-4 left-5 z-20 flex max-w-[calc(100vw-40px)] flex-wrap items-center gap-1 rounded-lg border border-slate-700/80 bg-[#0b101b]/95 p-1">
        {(
          [
            ['black_scholes', 'Black–Scholes (1973)'],
            ['chaos', 'Hỗn loạn (Logistic)'],
            ['shannon', 'Thông tin (Shannon)'],
            ['relativity', 'Tương đối hẹp (Einstein)'],
            ['entropy', 'Nhiệt động học (Boltzmann)'],
            ['maxwell', 'Maxwell (1865)'],
            ['navier_stokes', 'Navier–Stokes (CFD)'],
            ['fourier', 'Biến đổi Fourier'],
            ['wave', 'Sóng 1D (d’Alembert)'],
            ['gaussian', 'Phân phối Gauss'],
            ['polyhedron', 'Đa diện Euler'],
            ['euler', 'Số phức & Euler'],
            ['gravity', 'Vạn vật Hấp dẫn'],
            ['derivative', 'Đạo hàm (Newton)'],
            ['logarithm', 'Logarit (Napier)'],
            ['pythagoras', 'Định lý Pythagoras'],
            ['schrodinger', 'Schrödinger 1D'],
          ] as Array<[LabMode, string]>
        ).map(([mKey, label]) => (
          <button
            key={mKey}
            type="button"
            onClick={() => {
              setMode(mKey);
              setIsPlaying(true);
            }}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === mKey
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {contextLost && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#080c14]/90 text-slate-200">
          <div className="rounded-xl border border-slate-700 bg-slate-900 px-6 py-4 text-sm">
            Đang khôi phục ngữ cảnh đồ họa WebGL...
          </div>
        </div>
      )}

      {mode === 'schrodinger' && (
        <QuantumLabHUD
          observables={observables}
          isPlaying={isPlaying}
          speed={speed}
          params={waveParams}
          displayOptions={displayOptions}
          cameraPreset={quantumCamera}
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
          onTogglePlay={handleTogglePlay}
          onStep={handleWaveStep}
          onReset={handleReset}
          onChangeSpeed={setSpeed}
          onChangeParams={handleChangeWaveParams}
          onChangeDisplay={handleChangeDisplay}
          onSelectCamera={handleSelectQuantumCamera}
          onOpenPythonModal={() => setIsPythonModalOpen(true)}
        />
      )}

      {mode === 'pythagoras' && (
        <PythagorasHUD
          frameState={pythFrameState}
          labels={pythLabels}
          params={pythParams}
          isPlaying={isPlaying}
          speed={speed}
          cameraPreset={pythCamera}
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
          onTogglePlay={handleTogglePlay}
          onStepStage={handlePythStepStage}
          onReset={handleReset}
          onScrubProgress={handlePythScrub}
          onChangeSpeed={setSpeed}
          onChangeParams={handleChangePythParams}
          onSelectCamera={handleSelectPythCamera}
          onOpenPythonModal={() => setIsPythonModalOpen(true)}
        />
      )}

      {mode === 'logarithm' && (
        <LogarithmHUD
          frameState={logFrameState}
          labels={logLabels}
          params={logParams}
          isPlaying={isPlaying}
          speed={speed}
          cameraPreset={logCamera}
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
          onTogglePlay={handleTogglePlay}
          onStepStage={handleLogStepStage}
          onReset={handleReset}
          onScrubProgress={handleLogScrub}
          onChangeSpeed={setSpeed}
          onChangeParams={handleChangeLogParams}
          onSelectCamera={handleSelectLogCamera}
          onOpenPythonModal={() => setIsPythonModalOpen(true)}
        />
      )}

      {mode === 'derivative' && (
        <DerivativeHUD
          frameState={derivFrameState}
          labels={derivLabels}
          params={derivParams}
          isPlaying={isPlaying}
          speed={speed}
          cameraPreset={derivCamera}
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
          onTogglePlay={handleTogglePlay}
          onStepStage={handleDerivStepStage}
          onReset={handleReset}
          onScrubProgress={handleDerivScrub}
          onChangeSpeed={setSpeed}
          onChangeParams={handleChangeDerivParams}
          onSelectCamera={handleSelectDerivCamera}
          onOpenPythonModal={() => setIsPythonModalOpen(true)}
        />
      )}

      {mode === 'gravity' && (
        <GravityHUD
          frameState={gravityFrameState}
          labels={gravityLabels}
          params={gravityParams}
          isPlaying={isPlaying}
          speed={speed}
          cameraPreset={gravityCamera}
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
          onTogglePlay={handleTogglePlay}
          onStepStage={handleGravityStepStage}
          onReset={handleReset}
          onScrubProgress={handleGravityScrub}
          onChangeSpeed={setSpeed}
          onChangeParams={handleChangeGravityParams}
          onSelectCamera={handleSelectGravityCamera}
          onOpenPythonModal={() => setIsPythonModalOpen(true)}
        />
      )}

      {mode === 'euler' && (
        <EulerHUD
          frameState={eulerFrameState}
          labels={eulerLabels}
          params={eulerParams}
          isPlaying={isPlaying}
          speed={speed}
          cameraPreset={eulerCamera}
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
          onTogglePlay={handleTogglePlay}
          onStepStage={handleEulerStepStage}
          onReset={handleReset}
          onScrubProgress={handleEulerScrub}
          onChangeSpeed={setSpeed}
          onChangeParams={handleChangeEulerParams}
          onSelectCamera={handleSelectEulerCamera}
          onOpenPythonModal={() => setIsPythonModalOpen(true)}
        />
      )}

      {mode === 'polyhedron' && (
        <PolyhedronHUD
          frameState={polyFrameState}
          labels={polyLabels}
          kind={polyKind}
          isPlaying={isPlaying}
          speed={speed}
          cameraPreset={polyCamera}
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
          onTogglePlay={handleTogglePlay}
          onStepStage={handlePolyStepStage}
          onReset={handleReset}
          onScrubProgress={handlePolyScrub}
          onChangeSpeed={setSpeed}
          onChangeKind={handleChangePolyKind}
          onSelectCamera={handleSelectPolyCamera}
          onOpenPythonModal={() => setIsPythonModalOpen(true)}
        />
      )}

      {mode === 'gaussian' && (
        <GaussianHUD
          frameState={gaussFrameState}
          labels={gaussLabels}
          params={gaussParams}
          isPlaying={isPlaying}
          speed={speed}
          cameraPreset={gaussCamera}
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
          onTogglePlay={handleTogglePlay}
          onStepStage={handleGaussStepStage}
          onReset={handleReset}
          onScrubProgress={handleGaussScrub}
          onChangeSpeed={setSpeed}
          onChangeParams={handleChangeGaussParams}
          onSelectCamera={handleSelectGaussCamera}
          onOpenPythonModal={() => setIsPythonModalOpen(true)}
        />
      )}

      {mode === 'wave' && (
        <WaveHUD
          frameState={waveFrameState}
          labels={waveLabels}
          params={waveEqParams}
          isPlaying={isPlaying}
          speed={speed}
          cameraPreset={waveCamera}
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
          onTogglePlay={handleTogglePlay}
          onStepStage={handleWaveEqStepStage}
          onReset={handleReset}
          onScrubProgress={handleWaveEqScrub}
          onChangeSpeed={setSpeed}
          onChangeParams={handleChangeWaveEqParams}
          onSelectCamera={handleSelectWaveCamera}
          onOpenPythonModal={() => setIsPythonModalOpen(true)}
        />
      )}

      {mode === 'fourier' && (
        <FourierHUD
          frameState={fourierFrameState}
          labels={fourierLabels}
          params={fourierParams}
          isPlaying={isPlaying}
          speed={speed}
          cameraPreset={fourierCamera}
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
          onTogglePlay={handleTogglePlay}
          onStepStage={handleFourierStepStage}
          onReset={handleReset}
          onScrubProgress={handleFourierScrub}
          onChangeSpeed={setSpeed}
          onChangeParams={handleChangeFourierParams}
          onSelectCamera={handleSelectFourierCamera}
          onOpenPythonModal={() => setIsPythonModalOpen(true)}
        />
      )}

      {mode === 'navier_stokes' && (
        <NavierStokesHUD
          observables={nsObservables}
          labels={nsLabels}
          params={nsParams}
          isPlaying={isPlaying}
          speed={speed}
          cameraPreset={nsCamera}
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
          onTogglePlay={handleTogglePlay}
          onStep={handleNsStep}
          onReset={handleReset}
          onChangeSpeed={setSpeed}
          onChangeParams={handleChangeNsParams}
          onSelectCamera={handleSelectNsCamera}
          onOpenPythonModal={() => setIsPythonModalOpen(true)}
        />
      )}

      {mode === 'maxwell' && (
        <MaxwellHUD
          observables={maxwellObservables}
          labels={maxwellLabels}
          params={maxwellParams}
          isPlaying={isPlaying}
          speed={speed}
          cameraPreset={maxwellCamera}
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
          onTogglePlay={handleTogglePlay}
          onStep={handleMaxwellStep}
          onReset={handleReset}
          onChangeSpeed={setSpeed}
          onChangeParams={handleChangeMaxwellParams}
          onSelectCamera={handleSelectMaxwellCamera}
          onOpenPythonModal={() => setIsPythonModalOpen(true)}
        />
      )}

      {mode === 'entropy' && (
        <EntropyHUD
          observables={entropyObservables}
          labels={entropyLabels}
          params={entropyParams}
          isPlaying={isPlaying}
          speed={speed}
          cameraPreset={entropyCamera}
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
          onTogglePlay={handleTogglePlay}
          onStep={handleEntropyStep}
          onReset={handleReset}
          onChangeSpeed={setSpeed}
          onChangeParams={handleChangeEntropyParams}
          onSelectCamera={handleSelectEntropyCamera}
          onOpenPythonModal={() => setIsPythonModalOpen(true)}
        />
      )}

      {mode === 'relativity' && (
        <RelativityHUD
          frameState={relativityFrameState}
          labels={relativityLabels}
          params={relativityParams}
          isPlaying={isPlaying}
          speed={speed}
          cameraPreset={relativityCamera}
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
          onTogglePlay={handleTogglePlay}
          onStep={handleRelativityStep}
          onReset={handleReset}
          onChangeSpeed={setSpeed}
          onChangeParams={handleChangeRelativityParams}
          onSelectCamera={handleSelectRelativityCamera}
          onOpenPythonModal={() => setIsPythonModalOpen(true)}
        />
      )}

      {mode === 'shannon' && (
        <ShannonHUD
          frameState={shannonFrameState}
          labels={shannonLabels}
          params={shannonParams}
          isPlaying={isPlaying}
          speed={speed}
          cameraPreset={shannonCamera}
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
          onTogglePlay={handleTogglePlay}
          onStep={handleShannonStep}
          onReset={handleReset}
          onChangeSpeed={setSpeed}
          onChangeParams={handleChangeShannonParams}
          onSelectCamera={handleSelectShannonCamera}
          onOpenPythonModal={() => setIsPythonModalOpen(true)}
        />
      )}

      {mode === 'chaos' && (
        <ChaosHUD
          frameState={chaosFrameState}
          labels={chaosLabels}
          params={chaosParams}
          isPlaying={isPlaying}
          speed={speed}
          cameraPreset={chaosCamera}
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
          onTogglePlay={handleTogglePlay}
          onStep={handleChaosStep}
          onReset={handleReset}
          onChangeSpeed={setSpeed}
          onChangeParams={handleChangeChaosParams}
          onSelectCamera={handleSelectChaosCamera}
          onOpenPythonModal={() => setIsPythonModalOpen(true)}
        />
      )}

      {mode === 'black_scholes' && (
        <BlackScholesHUD
          frameState={bsFrameState}
          labels={bsLabels}
          params={bsParams}
          isPlaying={isPlaying}
          speed={speed}
          cameraPreset={bsCamera}
          isCollapsed={isCollapsed}
          onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
          onTogglePlay={handleTogglePlay}
          onStep={handleBsStep}
          onReset={handleReset}
          onChangeSpeed={setSpeed}
          onChangeParams={handleChangeBsParams}
          onSelectCamera={handleSelectBsCamera}
          onOpenPythonModal={() => setIsPythonModalOpen(true)}
        />
      )}

      <PythonCodeModal
        mode={mode}
        isOpen={isPythonModalOpen}
        onClose={() => setIsPythonModalOpen(false)}
        solverRef={solverRef}
        observables={observables}
        pythagorasStateRef={pythStateRef}
        logarithmStateRef={logStateRef}
        derivativeStateRef={derivStateRef}
        gravityStateRef={gravityStateRef}
        eulerStateRef={eulerStateRef}
        polyhedronStateRef={polyStateRef}
        gaussianStateRef={gaussStateRef}
        waveStateRef={waveStateRef}
        fourierStateRef={fourierStateRef}
        nsSolverRef={nsSolverRef}
        nsObservables={nsObservables}
        maxwellSolverRef={maxwellSolverRef}
        maxwellObservables={maxwellObservables}
        entropySolverRef={entropySolverRef}
        entropyObservables={entropyObservables}
        relativityStateRef={relativityStateRef}
        shannonStateRef={shannonStateRef}
        chaosStateRef={chaosStateRef}
        blackScholesStateRef={bsStateRef}
        isPlaying={isPlaying}
        onTogglePlay={handleTogglePlay}
      />
    </main>
  );
}

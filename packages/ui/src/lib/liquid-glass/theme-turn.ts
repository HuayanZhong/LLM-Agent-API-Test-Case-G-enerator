// Original theme switch: bilalgursen/liquid-glass, MIT. Preserve palette and timing.
export const THEME_TURN = {
  look: 'band' as const,
  gather: 620, hold: 1, strike: 1, snap: 440, release: 220, run: 2700,
  tight: 28, curve: 0.12, alpha: 1.1, brightness: 1.15, dim: 1.15,
  swell: 0.15, tones: 0, soft: 1.2, dusk: 0.09,
};
export const THEME_PALETTE = {
  dark: { a: [0.6845, 0.4668, 0.5485], b: [0.3523, 0.3275, 0.4449], c: [0.5, 0.5, 0.5], d: [0.8777, 0.2144, 0.525] },
  light: { a: [0.2145, 0.5587, 0.8347], b: [0.258, 0.2285, 0.173], c: [0.5, 0.5, 0.5], d: [0.3511, 0.9302, 0.6401] },
};
export const loadThemeSweep = () => import('../../components/liquid-glass/glass-sweep');
export const warmThemeSweep = () => { void loadThemeSweep().catch(() => {}); };

export type GlassTheme = 'light' | 'dark';

// 光带内核按需加载，第二次点击可能早于 sweepPage 就绪。只让最新一次请求提交，旧光带结束时不能覆盖后一次选择。
let latestTurn = 0;

/** The callback commits the host's theme inside the engine's view transition. */
export function turnGlassTheme(next: GlassTheme, control: HTMLElement | undefined, change: () => void) {
  const turn = ++latestTurn;
  const commit = () => { if (turn === latestTurn) change(); };
  if (!control || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    commit();
    return;
  }
  void loadThemeSweep().then(({sweepFrom, sweepPage}) => {
    const {at,keep,above}=sweepFrom(control,'center');
    if (!sweepPage({at,keep,above,from:'top',colors:null,tune:{...THEME_TURN,palette:THEME_PALETTE[next]},work:Promise.resolve(),change:commit})) commit();
  }, commit);
}

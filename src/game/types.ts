export type Choice = 'stone' | 'paper' | 'scissor';
export type GameMode = 'pvc' | 'pvp';
export type DeskTheme = 'christmas' | 'classic' | 'night';

export type RoundOutcome =
  | { winner: 1 | 2; reason: 'cut' | 'wrap' | 'smash' }
  | { winner: 0; reason: 'tie' };

export function evaluateRound(p1: Choice, p2: Choice): RoundOutcome {
  if (p1 === p2) {
    return { winner: 0, reason: 'tie' };
  }
  if (p1 === 'scissor' && p2 === 'paper') return { winner: 1, reason: 'cut' };
  if (p1 === 'paper' && p2 === 'scissor') return { winner: 2, reason: 'cut' };
  if (p1 === 'paper' && p2 === 'stone') return { winner: 1, reason: 'wrap' };
  if (p1 === 'stone' && p2 === 'paper') return { winner: 2, reason: 'wrap' };
  if (p1 === 'stone' && p2 === 'scissor') return { winner: 1, reason: 'smash' };
  return { winner: 2, reason: 'smash' };
}

import './style.css';
import * as THREE from 'three';
import { SOUND_SLOTS, soundEngine, SoundKey } from './audio/soundEngine';
import { Choice, DeskTheme, evaluateRound, GameMode, RoundOutcome } from './game/types';
import { GameScene } from './scene/gameScene';

// --- DOM References ---
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const fxLayer = document.getElementById('fx-layer') as HTMLDivElement;

const modePvcBtn = document.getElementById('mode-pvc') as HTMLButtonElement;
const modePvpBtn = document.getElementById('mode-pvp') as HTMLButtonElement;
const themeBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.theme-btn'));

const targetInput = document.getElementById('target-points') as HTMLInputElement;
const targetDecBtn = document.getElementById('target-dec') as HTMLButtonElement;
const targetIncBtn = document.getElementById('target-inc') as HTMLButtonElement;
const targetDisplays = Array.from(document.querySelectorAll<HTMLElement>('.target-display'));

const btnSound = document.getElementById('btn-sound') as HTMLButtonElement;
const btnBgm = document.getElementById('btn-bgm') as HTMLButtonElement;
const btnSoundsModal = document.getElementById('btn-sounds-modal') as HTMLButtonElement;
const btnReset = document.getElementById('btn-reset') as HTMLButtonElement;

const soundsModal = document.getElementById('sounds-modal') as HTMLDivElement;
const btnCloseSounds = document.getElementById('btn-close-sounds') as HTMLButtonElement;
const btnResetSounds = document.getElementById('btn-reset-sounds') as HTMLButtonElement;
const volumeSlider = document.getElementById('volume-slider') as HTMLInputElement;
const volumePct = document.getElementById('volume-pct') as HTMLElement;
const bgmFileLabel = document.getElementById('bgm-file-label') as HTMLElement;
const btnBgmPlay = document.getElementById('btn-bgm-play') as HTMLButtonElement;
const btnBgmChoose = document.getElementById('btn-bgm-choose') as HTMLButtonElement;
const btnBgmClear = document.getElementById('btn-bgm-clear') as HTMLButtonElement;
const inputBgmFile = document.getElementById('input-bgm-file') as HTMLInputElement;
const bgmVolumeSlider = document.getElementById('bgm-volume-slider') as HTMLInputElement;
const bgmVolumePct = document.getElementById('bgm-volume-pct') as HTMLElement;
const mp3Dropzone = document.getElementById('mp3-dropzone') as HTMLDivElement;
const btnBulkMp3 = document.getElementById('btn-bulk-mp3') as HTMLButtonElement;
const inputBulkMp3 = document.getElementById('input-bulk-mp3') as HTMLInputElement;
const soundSlotsList = document.getElementById('sound-slots-list') as HTMLDivElement;

const p1Card = document.getElementById('p1-card') as HTMLDivElement;
const p2Card = document.getElementById('p2-card') as HTMLDivElement;
const p1NameEl = document.getElementById('p1-name') as HTMLElement;
const p2NameEl = document.getElementById('p2-name') as HTMLElement;
const p1StatusEl = document.getElementById('p1-status') as HTMLElement;
const p2StatusEl = document.getElementById('p2-status') as HTMLElement;
const p1ScoreEl = document.getElementById('p1-score') as HTMLElement;
const p2ScoreEl = document.getElementById('p2-score') as HTMLElement;
const p1ProgressEl = document.getElementById('p1-progress') as HTMLElement;
const p2ProgressEl = document.getElementById('p2-progress') as HTMLElement;

const roundLabelEl = document.getElementById('round-label') as HTMLElement;
const clashBannerEl = document.getElementById('clash-banner') as HTMLElement;

const outcomeToast = document.getElementById('outcome-toast') as HTMLDivElement;
const outcomeTitle = document.getElementById('outcome-title') as HTMLElement;
const outcomeSub = document.getElementById('outcome-sub') as HTMLElement;

const promptText = document.getElementById('prompt-text') as HTMLElement;
const promptKeys = document.getElementById('prompt-keys') as HTMLElement;
const singlePicker = document.getElementById('single-picker') as HTMLDivElement;
const choiceBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.choice-btn'));

const pvpPanel = document.getElementById('pvp-dual-panel') as HTMLDivElement;
const pvpBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.mini-choice'));
const p1LockBadge = document.getElementById('p1-lock-badge') as HTMLElement;
const p2LockBadge = document.getElementById('p2-lock-badge') as HTMLElement;

const winnerModal = document.getElementById('winner-modal') as HTMLDivElement;
const winnerEmoji = document.getElementById('winner-emoji') as HTMLElement;
const winnerHeading = document.getElementById('winner-heading') as HTMLElement;
const winnerSummary = document.getElementById('winner-summary') as HTMLElement;
const btnPlayAgain = document.getElementById('btn-play-again') as HTMLButtonElement;

// --- Initialize 3D Scene ---
const gameScene = new GameScene(canvas);

// --- Game State ---
let mode: GameMode = 'pvc';
let theme: DeskTheme = 'christmas';
let targetPoints = 5;
let round = 1;
let p1Score = 0;
let p2Score = 0;
let isAnimating = false;
let matchOver = false;
let activeRoundSeq = 0;

let pvpP1Choice: Choice | null = null;
let pvpP2Choice: Choice | null = null;
let toastTimer: number | null = null;

const CHOICES: Choice[] = ['stone', 'paper', 'scissor'];

function setInputsDisabled(disabled: boolean): void {
  choiceBtns.forEach((btn) => (btn.disabled = disabled));
  pvpBtns.forEach((btn) => {
    const player = Number(btn.dataset.player);
    if (disabled) {
      btn.disabled = true;
    } else if (mode === 'pvp') {
      btn.disabled = (player === 1 && pvpP1Choice !== null) || (player === 2 && pvpP2Choice !== null);
    }
  });
}

function updateScoreboardUI(): void {
  p1NameEl.textContent = mode === 'pvc' ? 'YOU' : 'PLAYER 1';
  p2NameEl.textContent = mode === 'pvc' ? 'COMPUTER' : 'PLAYER 2';
  p1ScoreEl.textContent = String(p1Score);
  p2ScoreEl.textContent = String(p2Score);
  targetDisplays.forEach((el) => (el.textContent = String(targetPoints)));

  const p1Pct = Math.min(100, (p1Score / targetPoints) * 100);
  const p2Pct = Math.min(100, (p2Score / targetPoints) * 100);
  p1ProgressEl.style.width = `${p1Pct}%`;
  p2ProgressEl.style.width = `${p2Pct}%`;

  roundLabelEl.textContent = `ROUND ${round}`;
}

function updatePromptUI(): void {
  if (matchOver) return;

  if (mode === 'pvc') {
    singlePicker.classList.remove('hidden');
    pvpPanel.classList.add('hidden');
    promptText.textContent = isAnimating ? 'Clash in progress...' : `Pick your move for Round ${round}`;
    promptKeys.textContent = 'Keys: 1 Stone · 2 Paper · 3 Scissor';
    p1StatusEl.textContent = isAnimating ? 'Locked!' : 'Choose a weapon';
    p2StatusEl.textContent = isAnimating ? 'Revealing...' : 'Ready to play';
  } else {
    singlePicker.classList.add('hidden');
    pvpPanel.classList.remove('hidden');
    promptText.textContent = isAnimating
      ? 'Clash in progress...'
      : 'Both players pick secretly — reveal happens together!';
    promptKeys.textContent = 'P1: A/S/D · P2: J/K/L (or click secretly)';

    p1LockBadge.textContent = pvpP1Choice ? 'Locked ✓' : 'Pick (A / S / D)';
    p1LockBadge.classList.toggle('locked', pvpP1Choice !== null);
    p2LockBadge.textContent = pvpP2Choice ? 'Locked ✓' : 'Pick (J / K / L)';
    p2LockBadge.classList.toggle('locked', pvpP2Choice !== null);

    p1StatusEl.textContent = pvpP1Choice ? 'Secretly locked!' : 'Choosing...';
    p2StatusEl.textContent = pvpP2Choice ? 'Secretly locked!' : 'Choosing...';
  }
}

function showToast(title: string, sub: string, duration = 2000): void {
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  outcomeTitle.textContent = title;
  outcomeSub.textContent = sub;
  outcomeToast.classList.remove('hidden');
  toastTimer = window.setTimeout(() => {
    outcomeToast.classList.add('hidden');
  }, duration);
}

/**
 * Spawns a glowing "+1" badge over the winning 3D piece on the desk
 * and animates it flying into the winning player's scoreboard card.
 */
function launchFlyingPointAnimation(winner: 1 | 2): void {
  const start = gameScene.projectWinnerPoint(winner);
  const targetCard = winner === 1 ? p1Card : p2Card;
  const rect = targetCard.getBoundingClientRect();
  const endX = rect.left + rect.width * 0.78;
  const endY = rect.top + rect.height * 0.5;

  const badge = document.createElement('div');
  badge.className = 'flying-point';
  badge.textContent = '+1';
  badge.style.left = `${start.x}px`;
  badge.style.top = `${start.y}px`;
  fxLayer.appendChild(badge);

  soundEngine.playPointScored();
  if (theme === 'christmas') {
    gameScene.triggerSantaCheer(1.8);
  }

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      badge.style.left = `${endX}px`;
      badge.style.top = `${endY}px`;
      badge.style.transform = 'translate(-50%, -50%) scale(1.35)';
      badge.style.opacity = '0';
    });
  });

  window.setTimeout(() => {
    targetCard.classList.add('pulse');
    updateScoreboardUI();
    window.setTimeout(() => targetCard.classList.remove('pulse'), 380);
  }, 520);

  window.setTimeout(() => {
    badge.remove();
  }, 850);
}

function getOutcomeText(outcome: RoundOutcome): { title: string; sub: string } {
  if (outcome.winner === 0) {
    return { title: 'IT’S A TIE!', sub: 'Clink! Replay this round — no points awarded' };
  }
  const winName = outcome.winner === 1 ? (mode === 'pvc' ? 'You' : 'Player 1') : mode === 'pvc' ? 'Computer' : 'Player 2';
  if (outcome.reason === 'cut') {
    return { title: 'SCISSOR CUTS PAPER!', sub: `+1 Point to ${winName}` };
  }
  if (outcome.reason === 'wrap') {
    return { title: 'PAPER WRAPS STONE!', sub: `+1 Point to ${winName}` };
  }
  return { title: 'STONE BREAKS SCISSOR!', sub: `+1 Point to ${winName}` };
}

function triggerClash(p1Choice: Choice, p2Choice: Choice): void {
  const seq = ++activeRoundSeq;
  isAnimating = true;
  setInputsDisabled(true);
  clashBannerEl.textContent = 'CLASH!';
  updatePromptUI();

  const outcome = evaluateRound(p1Choice, p2Choice);
  const labels = getOutcomeText(outcome);

  const finishRound = () => {
    if (seq !== activeRoundSeq || !isAnimating) return;
    soundEngine.stopClashSounds();
    pvpP1Choice = null;
    pvpP2Choice = null;
    isAnimating = false;

    if (p1Score >= targetPoints || p2Score >= targetPoints) {
      matchOver = true;
      clashBannerEl.textContent = 'MATCH OVER';
      const p1Won = p1Score >= targetPoints;
      const champ = p1Won ? (mode === 'pvc' ? 'YOU WIN!' : 'PLAYER 1 WINS!') : mode === 'pvc' ? 'COMPUTER WINS!' : 'PLAYER 2 WINS!';
      winnerEmoji.textContent = theme === 'christmas' ? '🎅🏆🎄' : '🏆';
      winnerHeading.textContent = champ;
      winnerSummary.textContent = `Final Score: ${p1Score} – ${p2Score} (Target: ${targetPoints})`;
      winnerModal.classList.remove('hidden');
      soundEngine.playVictory();
      if (theme === 'christmas') {
        gameScene.triggerSantaCheer(5.0);
      }
      gameScene.spawnParticles(
        new THREE.Vector3(0, 1.2, 0.3),
        45,
        [0xfacc15, 0xef4444, 0x22c55e, 0x38bdf8, 0xffffff],
        0.09,
        4.8
      );
    } else {
      if (outcome.winner !== 0) round += 1;
      clashBannerEl.textContent = 'READY';
      updateScoreboardUI();
      setInputsDisabled(false);
      updatePromptUI();
    }
  };

  // Watchdog ensures a round never stays stuck if requestAnimationFrame is throttled
  window.setTimeout(finishRound, 3400);

  gameScene.playRoundAnimation(p1Choice, p2Choice, outcome, {
    onDrop: () => {
      if (seq !== activeRoundSeq) return;
      soundEngine.playDeskDrop();
    },
    onClashSound: () => {
      if (seq !== activeRoundSeq) return;
      if (outcome.reason === 'cut') soundEngine.playScissorCutPaper();
      else if (outcome.reason === 'wrap') soundEngine.playPaperWrapStone();
      else if (outcome.reason === 'smash') soundEngine.playStoneBreakScissor();
      else soundEngine.playTie();
    },
    onScoreAction: () => {
      if (seq !== activeRoundSeq) return;
      showToast(labels.title, labels.sub, 1900);

      if (outcome.winner === 1) {
        p1Score += 1;
        launchFlyingPointAnimation(1);
      } else if (outcome.winner === 2) {
        p2Score += 1;
        launchFlyingPointAnimation(2);
      }
    },
    onComplete: finishRound,
  });
}

function handlePvcPick(choice: Choice): void {
  if (isAnimating || matchOver || mode !== 'pvc') return;
  soundEngine.unlock();
  soundEngine.playSelect();
  const cpuChoice = CHOICES[Math.floor(Math.random() * CHOICES.length)];
  triggerClash(choice, cpuChoice);
}

function handlePvpPick(player: 1 | 2, choice: Choice): void {
  if (isAnimating || matchOver || mode !== 'pvp') return;
  soundEngine.unlock();
  if (player === 1 && pvpP1Choice === null) {
    pvpP1Choice = choice;
    soundEngine.playSelect();
  } else if (player === 2 && pvpP2Choice === null) {
    pvpP2Choice = choice;
    soundEngine.playSelect();
  } else {
    return;
  }

  setInputsDisabled(false);
  updatePromptUI();

  if (pvpP1Choice && pvpP2Choice) {
    triggerClash(pvpP1Choice, pvpP2Choice);
  }
}

function resetMatch(showStandby = true): void {
  activeRoundSeq += 1;
  soundEngine.stopClashSounds();
  p1Score = 0;
  p2Score = 0;
  round = 1;
  pvpP1Choice = null;
  pvpP2Choice = null;
  isAnimating = false;
  matchOver = false;
  winnerModal.classList.add('hidden');
  outcomeToast.classList.add('hidden');
  clashBannerEl.textContent = 'READY';
  if (showStandby) gameScene.showStandbyShowcase();
  setInputsDisabled(false);
  updateScoreboardUI();
  updatePromptUI();
}

function setTargetPoints(next: number): void {
  const clamped = Math.max(1, Math.min(99, Math.round(next || 5)));
  targetPoints = clamped;
  targetInput.value = String(clamped);
  // If current score already meets lowered target, reset cleanly; otherwise continue live
  if (p1Score >= targetPoints || p2Score >= targetPoints) {
    resetMatch(true);
  } else {
    updateScoreboardUI();
  }
}

// --- Event Listeners ---
modePvcBtn.addEventListener('click', () => {
  soundEngine.unlock();
  soundEngine.playSelect();
  mode = 'pvc';
  modePvcBtn.classList.add('active');
  modePvpBtn.classList.remove('active');
  resetMatch(true);
});

modePvpBtn.addEventListener('click', () => {
  soundEngine.unlock();
  soundEngine.playSelect();
  mode = 'pvp';
  modePvpBtn.classList.add('active');
  modePvcBtn.classList.remove('active');
  resetMatch(true);
});

themeBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    soundEngine.unlock();
    soundEngine.playSelect();
    const nextTheme = btn.dataset.theme as DeskTheme;
    theme = nextTheme;
    document.body.setAttribute('data-theme', nextTheme);
    themeBtns.forEach((b) => b.classList.toggle('active', b === btn));
    gameScene.setTheme(nextTheme);
  });
});

targetDecBtn.addEventListener('click', () => {
  soundEngine.unlock();
  soundEngine.playSelect();
  setTargetPoints(targetPoints - 1);
});

targetIncBtn.addEventListener('click', () => {
  soundEngine.unlock();
  soundEngine.playSelect();
  setTargetPoints(targetPoints + 1);
});

targetInput.addEventListener('change', () => {
  setTargetPoints(Number(targetInput.value));
});

btnSound.addEventListener('click', () => {
  const muted = soundEngine.toggleMute();
  btnSound.textContent = muted ? '🔇' : '🔊';
  if (!muted) soundEngine.playSelect();
});

btnReset.addEventListener('click', () => {
  soundEngine.unlock();
  soundEngine.playSelect();
  resetMatch(true);
});

function syncBgmUI(): void {
  const hasBgm = soundEngine.hasBgm();
  const playing = soundEngine.isBgmPlaying();
  const bgmName = soundEngine.getBgmName();

  btnBgm.classList.toggle('active-music', playing);
  btnBgm.title = hasBgm
    ? playing
      ? `Background Music Playing (${bgmName}) — Click to Pause`
      : `Background Music Paused (${bgmName}) — Click to Play`
    : 'Add Background Music MP3';

  if (bgmName) {
    bgmFileLabel.textContent = `Active: ${bgmName}`;
    bgmFileLabel.classList.add('custom');
  } else {
    bgmFileLabel.textContent = 'No background MP3 added yet (or place public/sounds/bgm.mp3)';
    bgmFileLabel.classList.remove('custom');
  }

  btnBgmPlay.textContent = playing ? '⏸ Pause' : '▶ Play';
  btnBgmPlay.disabled = !hasBgm;
  btnBgmClear.classList.toggle('hidden', !hasBgm);
}

soundEngine.onStateChange(syncBgmUI);

btnBgm.addEventListener('click', () => {
  soundEngine.unlock();
  if (!soundEngine.hasBgm()) {
    renderSoundSlots();
    soundsModal.classList.remove('hidden');
    return;
  }
  soundEngine.toggleBgm();
  syncBgmUI();
});

btnBgmPlay.addEventListener('click', () => {
  soundEngine.unlock();
  soundEngine.toggleBgm();
  syncBgmUI();
});

btnBgmChoose.addEventListener('click', () => inputBgmFile.click());
inputBgmFile.addEventListener('change', async () => {
  const f = inputBgmFile.files?.[0];
  if (!f) return;
  await soundEngine.setCustomSound('bgm', f);
  syncBgmUI();
  inputBgmFile.value = '';
});

btnBgmClear.addEventListener('click', async () => {
  await soundEngine.clearCustomSound('bgm');
  syncBgmUI();
});

bgmVolumeSlider.addEventListener('input', () => {
  const pct = Number(bgmVolumeSlider.value);
  bgmVolumePct.textContent = `${pct}%`;
  soundEngine.setBgmVolume(pct / 100);
});

function renderSoundSlots(): void {
  syncBgmUI();
  soundSlotsList.innerHTML = '';
  SOUND_SLOTS.forEach((slot) => {
    const customName = soundEngine.getCustomName(slot.key);
    const row = document.createElement('div');
    row.className = 'sound-slot';

    const info = document.createElement('div');
    info.className = 'sound-slot-info';

    const title = document.createElement('div');
    title.className = 'sound-slot-title';
    title.textContent = slot.label;

    const fileLabel = document.createElement('div');
    fileLabel.className = customName ? 'sound-slot-file custom' : 'sound-slot-file';
    fileLabel.textContent = customName ? `Custom: ${customName}` : `Default: /sounds/${slot.key}.wav`;

    info.append(title, fileLabel);

    const actions = document.createElement('div');
    actions.className = 'sound-slot-actions';

    const playBtn = document.createElement('button');
    playBtn.className = 'slot-btn';
    playBtn.textContent = '▶ Test';
    playBtn.addEventListener('click', () => soundEngine.preview(slot.key));

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'audio/*';
    fileInput.style.display = 'none';
    fileInput.addEventListener('change', async () => {
      const f = fileInput.files?.[0];
      if (!f) return;
      await soundEngine.setCustomSound(slot.key as SoundKey, f);
      renderSoundSlots();
      soundEngine.preview(slot.key);
    });

    const uploadBtn = document.createElement('button');
    uploadBtn.className = 'slot-btn upload';
    uploadBtn.textContent = 'Choose File';
    uploadBtn.addEventListener('click', () => fileInput.click());

    actions.append(playBtn, uploadBtn, fileInput);

    if (customName) {
      const clearBtn = document.createElement('button');
      clearBtn.className = 'slot-btn';
      clearBtn.textContent = '↺';
      clearBtn.title = 'Revert to default';
      clearBtn.addEventListener('click', async () => {
        await soundEngine.clearCustomSound(slot.key);
        renderSoundSlots();
      });
      actions.append(clearBtn);
    }

    row.append(info, actions);
    soundSlotsList.appendChild(row);
  });
}

btnSoundsModal.addEventListener('click', () => {
  soundEngine.unlock();
  renderSoundSlots();
  soundsModal.classList.remove('hidden');
});

btnCloseSounds.addEventListener('click', () => {
  soundsModal.classList.add('hidden');
});

soundsModal.addEventListener('click', (e) => {
  if (e.target === soundsModal) soundsModal.classList.add('hidden');
});

btnResetSounds.addEventListener('click', async () => {
  await soundEngine.clearAllCustomSounds();
  renderSoundSlots();
});

volumeSlider.addEventListener('input', () => {
  const pct = Number(volumeSlider.value);
  volumePct.textContent = `${pct}%`;
  soundEngine.setVolume(pct / 100);
});

function matchSoundSlot(filename: string): SoundKey | 'bgm' | null {
  const n = filename.toLowerCase();
  if (n.includes('bgm') || n.includes('background') || n.includes('music') || n.includes('theme') || n.includes('xmas') || n.includes('christmas')) return 'bgm';
  if (n.includes('cut') || n.includes('scissor') || n.includes('snip')) return 'cut';
  if (n.includes('wrap') || n.includes('paper')) return 'wrap';
  if (n.includes('smash') || n.includes('break') || n.includes('stone') || n.includes('rock')) return 'smash';
  if (n.includes('drop') || n.includes('throw') || n.includes('land')) return 'drop';
  if (n.includes('point') || n.includes('score') || n.includes('coin')) return 'point';
  if (n.includes('victory') || n.includes('win') || n.includes('fanfare')) return 'victory';
  if (n.includes('tie') || n.includes('draw') || n.includes('clink')) return 'tie';
  if (n.includes('select') || n.includes('click') || n.includes('lock')) return 'select';
  return null;
}

async function handleBulkAudioFiles(files: FileList | null): Promise<void> {
  if (!files || files.length === 0) return;
  let matched = 0;
  for (const file of Array.from(files)) {
    const key = matchSoundSlot(file.name);
    if (key) {
      await soundEngine.setCustomSound(key, file);
      matched += 1;
    }
  }
  renderSoundSlots();
  if (matched > 0) {
    soundEngine.preview('point');
  }
}

btnBulkMp3.addEventListener('click', () => inputBulkMp3.click());
inputBulkMp3.addEventListener('change', () => {
  void handleBulkAudioFiles(inputBulkMp3.files);
  inputBulkMp3.value = '';
});

mp3Dropzone.addEventListener('dragover', (e) => {
  e.preventDefault();
  mp3Dropzone.classList.add('dragover');
});
mp3Dropzone.addEventListener('dragleave', () => {
  mp3Dropzone.classList.remove('dragover');
});
mp3Dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  mp3Dropzone.classList.remove('dragover');
  void handleBulkAudioFiles(e.dataTransfer?.files ?? null);
});

btnPlayAgain.addEventListener('click', () => {
  soundEngine.unlock();
  soundEngine.playSelect();
  resetMatch(true);
});

choiceBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    handlePvcPick(btn.dataset.choice as Choice);
  });
});

pvpBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const player = Number(btn.dataset.player) as 1 | 2;
    const choice = btn.dataset.choice as Choice;
    handlePvpPick(player, choice);
  });
});

window.addEventListener('pointerdown', () => soundEngine.unlock(), { passive: true });
window.addEventListener('click', () => soundEngine.unlock(), { passive: true });
window.addEventListener('touchstart', () => soundEngine.unlock(), { passive: true });
window.addEventListener('keydown', (e) => {
  soundEngine.unlock();
  if (document.activeElement === targetInput) return;
  const k = e.key.toLowerCase();
  if (mode === 'pvc') {
    if (k === '1') handlePvcPick('stone');
    else if (k === '2') handlePvcPick('paper');
    else if (k === '3') handlePvcPick('scissor');
  } else {
    if (k === 'a') handlePvpPick(1, 'stone');
    else if (k === 's') handlePvpPick(1, 'paper');
    else if (k === 'd') handlePvpPick(1, 'scissor');
    else if (k === 'j') handlePvpPick(2, 'stone');
    else if (k === 'k') handlePvpPick(2, 'paper');
    else if (k === 'l') handlePvpPick(2, 'scissor');
  }
});

// Initial UI sync
syncBgmUI();
updateScoreboardUI();
updatePromptUI();

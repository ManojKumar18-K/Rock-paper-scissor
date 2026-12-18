export type SoundKey =
  | 'cut'
  | 'wrap'
  | 'smash'
  | 'drop'
  | 'point'
  | 'victory'
  | 'tie'
  | 'select';

type StoredAudioKey = SoundKey | 'bgm';

export interface SoundSlotInfo {
  key: SoundKey;
  label: string;
  description: string;
}

export const SOUND_SLOTS: SoundSlotInfo[] = [
  { key: 'cut', label: 'Scissor Cuts Paper', description: 'Synced with scissor slicing paper' },
  { key: 'wrap', label: 'Paper Wraps Stone', description: 'Synced with paper enveloping stone' },
  { key: 'smash', label: 'Stone Breaks Scissor', description: 'Synced with stone smashing scissor' },
  { key: 'drop', label: 'Desk Drop / Throw', description: 'Played when pieces hit the table' },
  { key: 'point', label: 'Point Scored (+1)', description: 'Played during flying point animation' },
  { key: 'victory', label: 'Match Victory', description: 'Played when a player wins the match' },
  { key: 'tie', label: 'Tie / Clash', description: 'Played on a draw round' },
  { key: 'select', label: 'Button / Lock-in', description: 'Played on UI selection' },
];

const SOUND_BASE = `${import.meta.env.BASE_URL}sounds/`;

const DB_NAME = 'desk-clash-sounds-v1';
const STORE_NAME = 'custom-audio';

interface StoredAudio {
  key: StoredAudioKey;
  name: string;
  blob: Blob;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Hybrid Audio Engine:
 * - Plays real audio files via HTMLAudioElement (either user-uploaded custom MP3/WAV/OGG files
 *   saved in IndexedDB, or files placed in /public/sounds/).
 * - Supports a dedicated looping Background Music (BGM) MP3 channel with independent volume.
 */
class SoundEngine {
  public muted = false;
  private volume = 0.9;
  private bgmVolume = 0.35;
  private customUrls = new Map<StoredAudioKey, { url: string; name: string }>();
  private defaultUrls: Record<SoundKey, string> = {
    cut: `${SOUND_BASE}cut.wav`,
    wrap: `${SOUND_BASE}wrap.wav`,
    smash: `${SOUND_BASE}smash.wav`,
    drop: `${SOUND_BASE}drop.wav`,
    point: `${SOUND_BASE}point.wav`,
    victory: `${SOUND_BASE}victory.wav`,
    tie: `${SOUND_BASE}tie.wav`,
    select: `${SOUND_BASE}select.wav`,
  };

  private defaultBgmUrl: string | null = `${SOUND_BASE}bgm.wav`;
  private defaultBgmName: string | null = 'bgm.wav (default)';
  private bgmAudio: HTMLAudioElement | null = null;
  private bgmUserPaused = false;
  private activeClashAudios = new Set<HTMLAudioElement>();

  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public lastError: string | null = null;
  private onStateChangeCb: (() => void) | null = null;

  constructor() {
    void this.loadPersistedCustomSounds();
    void this.detectStaticMp3s();
  }

  public onStateChange(cb: () => void): void {
    this.onStateChangeCb = cb;
  }

  private async detectStaticMp3s(): Promise<void> {
    const keys = Object.keys(this.defaultUrls) as SoundKey[];
    await Promise.all(
      keys.map(async (key) => {
        const mp3Url = `${SOUND_BASE}${key}.mp3`;
        try {
          const res = await fetch(mp3Url, { method: 'HEAD' });
          const ctype = res.headers.get('content-type') || '';
          if (res.ok && !ctype.includes('text/html')) {
            this.defaultUrls[key] = mp3Url;
          }
        } catch {
          // Keep .wav default
        }
      })
    );

    // Check common background MP3 filenames in /public/sounds/
    for (const candidate of ['bgm.mp3', 'background.mp3', 'music.mp3']) {
      const url = `${SOUND_BASE}${candidate}`;
      try {
        const res = await fetch(url, { method: 'HEAD' });
        const ctype = res.headers.get('content-type') || '';
        if (res.ok && !ctype.includes('text/html')) {
          this.defaultBgmUrl = url;
          this.defaultBgmName = candidate;
          break;
        }
      } catch {
        // continue
      }
    }
    this.startBgmIfAvailable();
    this.onStateChangeCb?.();
  }

  private async loadPersistedCustomSounds(): Promise<void> {
    try {
      const db = await openDb();
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const allReq = store.getAll();
      allReq.onsuccess = () => {
        const rows = (allReq.result as StoredAudio[]) || [];
        rows.forEach((row) => {
          const url = URL.createObjectURL(row.blob);
          this.customUrls.set(row.key, { url, name: row.name });
        });
        this.startBgmIfAvailable();
        this.onStateChangeCb?.();
      };
    } catch {
      // IndexedDB unavailable; static files still work
    }
  }

  public async setCustomSound(key: StoredAudioKey, file: File): Promise<void> {
    const prev = this.customUrls.get(key);
    if (prev) URL.revokeObjectURL(prev.url);

    const url = URL.createObjectURL(file);
    this.customUrls.set(key, { url, name: file.name });

    if (key === 'bgm') {
      this.restartBgmElement();
    }

    try {
      const db = await openDb();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({ key, name: file.name, blob: file } as StoredAudio);
    } catch {
      // Still active for current session
    }
    this.onStateChangeCb?.();
  }

  public async clearCustomSound(key: StoredAudioKey): Promise<void> {
    const prev = this.customUrls.get(key);
    if (prev) {
      URL.revokeObjectURL(prev.url);
      this.customUrls.delete(key);
    }
    if (key === 'bgm') {
      this.stopBgm();
      if (this.defaultBgmUrl) this.restartBgmElement();
    }
    try {
      const db = await openDb();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
    } catch {
      // ignore
    }
    this.onStateChangeCb?.();
  }

  public async clearAllCustomSounds(): Promise<void> {
    for (const key of Array.from(this.customUrls.keys())) {
      await this.clearCustomSound(key);
    }
  }

  public getCustomName(key: SoundKey): string | null {
    return this.customUrls.get(key)?.name ?? null;
  }

  public getBgmName(): string | null {
    return this.customUrls.get('bgm')?.name ?? this.defaultBgmName ?? null;
  }

  public hasBgm(): boolean {
    return Boolean(this.customUrls.get('bgm') || this.defaultBgmUrl);
  }

  public isBgmPlaying(): boolean {
    return Boolean(this.bgmAudio && !this.bgmAudio.paused && !this.muted);
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
  }

  public getVolume(): number {
    return this.volume;
  }

  public setBgmVolume(v: number): void {
    this.bgmVolume = Math.max(0, Math.min(1, v));
    if (this.bgmAudio) {
      this.bgmAudio.volume = this.muted ? 0 : this.bgmVolume;
    }
  }

  public getBgmVolume(): number {
    return this.bgmVolume;
  }

  private getBgmSrc(): string | null {
    return this.customUrls.get('bgm')?.url ?? this.defaultBgmUrl;
  }

  private restartBgmElement(): void {
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio = null;
    }
    const src = this.getBgmSrc();
    if (!src) return;
    const audio = new Audio(src);
    audio.loop = true;
    audio.volume = this.muted ? 0 : this.bgmVolume;
    this.bgmAudio = audio;
    this.bgmUserPaused = false;
    if (!this.muted) {
      void audio.play().then(() => this.onStateChangeCb?.()).catch(() => {});
    }
  }

  public startBgmIfAvailable(): void {
    if (this.muted || this.bgmUserPaused) return;
    const src = this.getBgmSrc();
    if (!src) return;
    if (!this.bgmAudio) {
      this.restartBgmElement();
      return;
    }
    if (this.bgmAudio.paused) {
      this.bgmAudio.volume = this.bgmVolume;
      void this.bgmAudio.play().then(() => this.onStateChangeCb?.()).catch(() => {});
    }
  }

  public stopBgm(): void {
    if (this.bgmAudio) {
      this.bgmAudio.pause();
    }
    this.onStateChangeCb?.();
  }

  public toggleBgm(): boolean {
    if (!this.hasBgm()) return false;
    if (!this.bgmAudio) {
      this.bgmUserPaused = false;
      this.restartBgmElement();
      return true;
    }
    if (this.bgmAudio.paused) {
      this.bgmUserPaused = false;
      this.bgmAudio.volume = this.muted ? 0 : this.bgmVolume;
      void this.bgmAudio.play().then(() => this.onStateChangeCb?.()).catch(() => {});
      return true;
    } else {
      this.bgmUserPaused = true;
      this.bgmAudio.pause();
      this.onStateChangeCb?.();
      return false;
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.bgmAudio) {
      this.bgmAudio.volume = this.muted ? 0 : this.bgmVolume;
    }
    this.onStateChangeCb?.();
    return this.muted;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.startBgmIfAvailable();
  }

  public play(key: SoundKey, isClash = false): void {
    if (this.muted) return;
    const custom = this.customUrls.get(key);
    const src = custom ? custom.url : this.defaultUrls[key];

    try {
      const audio = new Audio(src);
      audio.volume = this.volume;
      if (isClash) {
        this.activeClashAudios.add(audio);
        audio.addEventListener('ended', () => this.activeClashAudios.delete(audio));
      }
      const playPromise = audio.play();
      if (playPromise) {
        playPromise.catch((err) => {
          this.activeClashAudios.delete(audio);
          this.lastError = String(err?.message || err);
          this.playWebAudioFallback(key);
        });
      }
    } catch (err) {
      this.lastError = String(err);
      this.playWebAudioFallback(key);
    }
  }

  /**
   * Smoothly fades out & stops any currently playing animation/clash SFX
   * as soon as the 3D round animation finishes.
   */
  public stopClashSounds(): void {
    const items = Array.from(this.activeClashAudios);
    this.activeClashAudios.clear();
    items.forEach((audio) => {
      const startVol = audio.volume;
      const steps = 6;
      let step = 0;
      const fadeId = window.setInterval(() => {
        step += 1;
        audio.volume = Math.max(0, startVol * (1 - step / steps));
        if (step >= steps) {
          window.clearInterval(fadeId);
          audio.pause();
          audio.currentTime = 0;
        }
      }, 18);
    });
  }

  public preview(key: SoundKey): void {
    const wasMuted = this.muted;
    this.muted = false;
    this.play(key, false);
    this.muted = wasMuted;
  }

  public playSelect(): void {
    this.play('select', false);
  }

  public playDeskDrop(): void {
    this.play('drop', true);
  }

  public playScissorCutPaper(): void {
    this.play('cut', true);
  }

  public playPaperWrapStone(): void {
    this.play('wrap', true);
  }

  public playStoneBreakScissor(): void {
    this.play('smash', true);
  }

  public playTie(): void {
    this.play('tie', true);
  }

  public playPointScored(): void {
    this.play('point');
  }

  public playVictory(): void {
    this.play('victory');
  }

  private playWebAudioFallback(key: SoundKey): void {
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;

    if (!this.noiseBuffer) {
      const len = ctx.sampleRate;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }

    const run = () => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const freqMap: Record<SoundKey, [number, number]> = {
        select: [520, 820],
        drop: [180, 55],
        cut: [1500, 720],
        wrap: [360, 620],
        smash: [140, 38],
        tie: [440, 420],
        point: [587, 1046],
        victory: [523, 1046],
      };
      const [f0, f1] = freqMap[key];
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f1, now + 0.2);
      gain.gain.setValueAtTime(0.45 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    };

    if (ctx.state === 'suspended') {
      void ctx.resume().then(run);
    } else {
      run();
    }
  }
}

export const soundEngine = new SoundEngine();

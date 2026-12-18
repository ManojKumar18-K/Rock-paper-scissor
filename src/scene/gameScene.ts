import * as THREE from 'three';
import { Choice, DeskTheme, RoundOutcome } from '../game/types';
import { createDeskEnvironment, DeskEnvironment } from './deskThemes';
import {
  createPaperPiece,
  createScissorPiece,
  createStonePiece,
  PaperPiece,
  ScissorPiece,
  StonePiece,
} from './pieces';

interface PlayerRig {
  stone: StonePiece;
  paper: PaperPiece;
  scissor: ScissorPiece;
  root: THREE.Group;
}

interface ActiveBurst {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export class GameScene {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private deskEnv: DeskEnvironment;
  private p1Rig: PlayerRig;
  private p2Rig: PlayerRig;

  private baseCamPos = new THREE.Vector3(0, 4.05, 5.75);
  private camLookAt = new THREE.Vector3(0, 0.42, -0.4);
  private shakeIntensity = 0;

  private bursts: ActiveBurst[] = [];
  private animState:
    | {
        active: false;
      }
    | {
        active: true;
        elapsed: number;
        p1Choice: Choice;
        p2Choice: Choice;
        outcome: RoundOutcome;
        dropSoundPlayed: boolean;
        actionSoundPlayed: boolean;
        scoreTriggered: boolean;
        impactTriggered: boolean;
        onComplete: () => void;
      } = { active: false };

  private lastTime = performance.now();
  private totalTime = 0;
  private rafId = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 60);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.camLookAt);

    this.deskEnv = createDeskEnvironment(this.scene);

    this.p1Rig = this.createPlayerRig(0x2563eb); // Blue plastic scissor handle for P1
    this.p2Rig = this.createPlayerRig(0xdc2626); // Red plastic scissor handle for P2 / CPU
    this.scene.add(this.p1Rig.root, this.p2Rig.root);

    this.showStandbyShowcase();

    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    this.loop();
  }

  private createPlayerRig(scissorHandleColor: number): PlayerRig {
    const root = new THREE.Group();
    const stone = createStonePiece();
    const paper = createPaperPiece();
    const scissor = createScissorPiece(scissorHandleColor);
    root.add(stone.group, paper.group, scissor.group);
    return { stone, paper, scissor, root };
  }

  private handleResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };

  public setTheme(theme: DeskTheme): void {
    this.deskEnv.setTheme(theme);
  }

  public triggerSantaCheer(duration = 2.0): void {
    this.deskEnv.triggerSantaCheer(duration);
  }

  /**
   * Displays subtle standby showcase pieces on the desk before a round starts.
   */
  public showStandbyShowcase(): void {
    this.hideAllPieces();
    this.p1Rig.stone.reset();
    this.p1Rig.stone.group.position.set(-1.55, 0, 0.55);
    this.p1Rig.stone.group.scale.setScalar(0.82);

    this.p2Rig.scissor.reset();
    this.p2Rig.scissor.group.position.set(1.55, 0, 0.55);
    this.p2Rig.scissor.group.rotation.y = Math.PI * 0.85;
    this.p2Rig.scissor.group.scale.setScalar(0.9);
  }

  private hideAllPieces(): void {
    [this.p1Rig, this.p2Rig].forEach((rig) => {
      rig.stone.group.visible = false;
      rig.paper.group.visible = false;
      rig.scissor.group.visible = false;
    });
  }

  private getPieceGroup(rig: PlayerRig, choice: Choice): THREE.Group {
    if (choice === 'stone') return rig.stone.group;
    if (choice === 'paper') return rig.paper.group;
    return rig.scissor.group;
  }

  /**
   * Projects a 3D world point onto 2D viewport coordinates for flying "+1" score badges.
   */
  public projectWinnerPoint(winner: 1 | 2): { x: number; y: number } {
    const targetX = winner === 1 ? -1.35 : 1.35;
    const vec = new THREE.Vector3(targetX, 0.9, 0.5);
    vec.project(this.camera);
    return {
      x: (vec.x * 0.5 + 0.5) * window.innerWidth,
      y: (-vec.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  /**
   * Spawns temporary 3D sparks / paper shreds / festive confetti on the desk.
   */
  public spawnParticles(
    origin: THREE.Vector3,
    count: number,
    colors: number[],
    size = 0.08,
    upward = 3.2
  ): void {
    for (let i = 0; i < count; i++) {
      const col = colors[i % colors.length];
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(size, size * 0.45, size * 1.1),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 })
      );
      mesh.position.copy(origin);
      this.scene.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const speed = 0.9 + Math.random() * 2.6;
      this.bursts.push({
        mesh,
        vel: new THREE.Vector3(
          Math.cos(angle) * speed,
          upward * (0.6 + Math.random() * 0.7),
          Math.sin(angle) * speed
        ),
        rotVel: new THREE.Vector3(Math.random() * 9, Math.random() * 9, Math.random() * 9),
        life: 0,
        maxLife: 0.85 + Math.random() * 0.65,
      });
    }
  }

  /**
   * Plays the full 3D throw + victory animation sequence for the round.
   */
  public playRoundAnimation(
    p1Choice: Choice,
    p2Choice: Choice,
    outcome: RoundOutcome,
    callbacks: {
      onDrop: () => void;
      onClashSound: () => void;
      onScoreAction: () => void;
      onComplete: () => void;
    }
  ): void {
    this.hideAllPieces();

    this.p1Rig.stone.reset();
    this.p1Rig.paper.reset();
    this.p1Rig.scissor.reset();
    this.p2Rig.stone.reset();
    this.p2Rig.paper.reset();
    this.p2Rig.scissor.reset();

    // Hide unused models
    (['stone', 'paper', 'scissor'] as Choice[]).forEach((c) => {
      this.getPieceGroup(this.p1Rig, c).visible = c === p1Choice;
      this.getPieceGroup(this.p2Rig, c).visible = c === p2Choice;
    });

    // Initial high position before drop
    const p1Obj = this.getPieceGroup(this.p1Rig, p1Choice);
    const p2Obj = this.getPieceGroup(this.p2Rig, p2Choice);
    p1Obj.position.set(-1.45, 2.4, 0.55);
    p2Obj.position.set(1.45, 2.4, 0.55);

    // Orient scissors facing inward slightly
    if (p1Choice === 'scissor') p1Obj.rotation.y = 0.15;
    if (p2Choice === 'scissor') p2Obj.rotation.y = Math.PI - 0.15;

    this.animState = {
      active: true,
      elapsed: 0,
      p1Choice,
      p2Choice,
      outcome,
      dropSoundPlayed: false,
      actionSoundPlayed: false,
      scoreTriggered: false,
      impactTriggered: false,
      onComplete: callbacks.onComplete,
    };

    // Stash audio triggers on the instance via callbacks
    this.pendingDropCb = callbacks.onDrop;
    this.pendingActionCb = callbacks.onClashSound;
    this.pendingScoreCb = callbacks.onScoreAction;
  }

  private pendingDropCb: (() => void) | null = null;
  private pendingActionCb: (() => void) | null = null;
  private pendingScoreCb: (() => void) | null = null;

  private updateRoundAnimation(dt: number): void {
    if (!this.animState.active) return;

    const st = this.animState;
    st.elapsed += dt;
    const t = st.elapsed;

    const p1Obj = this.getPieceGroup(this.p1Rig, st.p1Choice);
    const p2Obj = this.getPieceGroup(this.p2Rig, st.p2Choice);

    const p1BaseX = -1.42;
    const p2BaseX = 1.42;
    const baseZ = 0.55;

    // Phase 1: Drop onto the wooden desk (0.0s -> 0.40s)
    if (t < 0.42) {
      const p = Math.min(1, t / 0.36);
      // Bounce ease-out
      const dropY = (1 - p * p) * 2.2 + Math.abs(Math.sin(p * Math.PI * 1.5)) * (1 - p) * 0.28;
      p1Obj.position.set(p1BaseX, dropY, baseZ);
      p2Obj.position.set(p2BaseX, dropY, baseZ);

      if (p >= 0.88 && !st.dropSoundPlayed) {
        st.dropSoundPlayed = true;
        this.pendingDropCb?.();
      }
      return;
    }

    // Phase 2: Clash Animation (0.42s -> 2.07s)
    const clashDur = 1.65;
    const u = Math.min(1, (t - 0.42) / clashDur);

    // Trigger each clash SFX precisely at the moment of visual contact/impact
    const soundTriggerU =
      st.outcome.reason === 'cut'
        ? 0.22
        : st.outcome.reason === 'wrap'
          ? 0.34
          : st.outcome.reason === 'smash'
            ? 0.42
            : 0.44;
    if (!st.actionSoundPlayed && u >= soundTriggerU) {
      st.actionSoundPlayed = true;
      this.pendingActionCb?.();
    }

    // Trigger toast & flying "+1" point right after the clash impact
    if (!st.scoreTriggered && u >= 0.8) {
      st.scoreTriggered = true;
      this.pendingScoreCb?.();
    }

    if (st.outcome.winner === 0) {
      // TIE: bump together in the center and bounce back
      const bump = Math.sin(u * Math.PI);
      p1Obj.position.set(THREE.MathUtils.lerp(p1BaseX, -0.58, bump), bump * 0.16, baseZ);
      p2Obj.position.set(THREE.MathUtils.lerp(p2BaseX, 0.58, bump), bump * 0.16, baseZ);
      if (u > 0.46 && !st.impactTriggered) {
        st.impactTriggered = true;
        this.spawnParticles(new THREE.Vector3(0, 0.35, baseZ), 12, [0xfbbf24, 0xf8fafc], 0.06, 2.2);
      }
    } else {
      const winIsP1 = st.outcome.winner === 1;
      const winRig = winIsP1 ? this.p1Rig : this.p2Rig;
      const loseRig = winIsP1 ? this.p2Rig : this.p1Rig;
      const winObj = this.getPieceGroup(winRig, winIsP1 ? st.p1Choice : st.p2Choice);
      const loseObj = this.getPieceGroup(loseRig, winIsP1 ? st.p2Choice : st.p1Choice);
      const winStartX = winIsP1 ? p1BaseX : p2BaseX;
      const loseX = winIsP1 ? p2BaseX : p1BaseX;

      if (st.outcome.reason === 'cut') {
        // SCISSOR CUTS PAPER: Scissor aligns to paper seam (0..0.22), then snips 3 times while slicing!
        const approach = Math.min(1, u / 0.22);
        const cutSweep = Math.max(0, Math.min(1, (u - 0.22) / 0.72));

        // Scissor approaches paper center and slides forward along Z seam
        const curX = THREE.MathUtils.lerp(winStartX, loseX, approach);
        const curZ = THREE.MathUtils.lerp(baseZ - 0.65, baseZ + 0.65, cutSweep);
        winObj.position.set(curX, 0.14 + Math.sin(approach * Math.PI) * 0.18, curZ);
        // Point blades along +Z (down the paper seam)
        winObj.rotation.y = -Math.PI / 2;

        // Rapid 3x snipping motion synced with cutSweep
        const snipWave = Math.abs(Math.sin(cutSweep * Math.PI * 3));
        winRig.scissor.setSnipAngle(0.04 + snipWave * 0.36);

        // Slice paper into two curling halves
        loseRig.paper.setCutProgress(cutSweep);

        if (cutSweep > 0.25 && !st.impactTriggered) {
          st.impactTriggered = true;
          this.spawnParticles(new THREE.Vector3(loseX, 0.18, baseZ), 16, [0xffffff, 0xe2e8f0], 0.065, 2.0);
        }
      } else if (st.outcome.reason === 'wrap') {
        // PAPER WRAPS STONE: Paper swoops over the stone (0..0.38), then folds tightly around it!
        const fly = Math.min(1, u / 0.38);
        const wrap = Math.max(0, Math.min(1, (u - 0.34) / 0.6));
        const arcY = Math.sin(fly * Math.PI) * 0.95;

        winObj.position.set(THREE.MathUtils.lerp(winStartX, loseX, fly), arcY, baseZ);
        winRig.paper.setWrapProgress(wrap);

        // Subtle celebratory squash on stone once wrapped
        const squeeze = wrap > 0.7 ? 1 - Math.sin(((wrap - 0.7) / 0.3) * Math.PI) * 0.08 : 1;
        loseObj.scale.set(1, squeeze, 1);

        if (wrap > 0.75 && !st.impactTriggered) {
          st.impactTriggered = true;
          this.spawnParticles(new THREE.Vector3(loseX, 0.45, baseZ), 14, [0xfef08a, 0xffffff], 0.055, 2.1);
        }
      } else if (st.outcome.reason === 'smash') {
        // STONE HITS & BREAKS SCISSOR: Stone leaps (0..0.45), slams down right at u=0.45, snapping scissor!
        const arc = Math.min(1, u / 0.45);
        const impactU = Math.max(0, Math.min(1, (u - 0.45) / 0.52));

        const stoneX = THREE.MathUtils.lerp(winStartX, loseX, arc);
        const stoneY =
          arc < 1
            ? Math.sin(arc * Math.PI) * 1.95
            : Math.abs(Math.sin(impactU * Math.PI * 2)) * (1 - impactU) * 0.16;

        winObj.position.set(stoneX, stoneY, baseZ);
        winObj.rotation.z = winIsP1 ? -arc * Math.PI * 1.2 : arc * Math.PI * 1.2;

        if (u >= 0.45) {
          if (!st.impactTriggered) {
            st.impactTriggered = true;
            this.shakeIntensity = 0.24;
            this.spawnParticles(
              new THREE.Vector3(loseX, 0.2, baseZ),
              22,
              [0xd1d5db, 0xfbbf24, 0xef4444],
              0.075,
              3.8
            );
          }
          loseRig.scissor.setBreakProgress(Math.min(1, impactU * 1.25));
        }
      }
    }

    if (t >= 0.42 + clashDur + 0.28) {
      this.animState = { active: false };
      st.onComplete();
    }
  }

  private loop = (): void => {
    this.rafId = requestAnimationFrame(this.loop);

    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.totalTime += dt;

    this.deskEnv.update(this.totalTime, dt);
    this.updateRoundAnimation(dt);

    // Update particle bursts
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life += dt;
      b.vel.y -= 9.5 * dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.mesh.rotation.x += b.rotVel.x * dt;
      b.mesh.rotation.y += b.rotVel.y * dt;
      if (b.mesh.position.y < 0.02) {
        b.mesh.position.y = 0.02;
        b.vel.y *= -0.35;
        b.vel.x *= 0.7;
        b.vel.z *= 0.7;
      }
      const fade = 1 - b.life / b.maxLife;
      b.mesh.scale.setScalar(Math.max(0.01, fade));
      if (b.life >= b.maxLife) {
        this.scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
        this.bursts.splice(i, 1);
      }
    }

    // Camera micro-shake on heavy stone smash
    if (this.shakeIntensity > 0.002) {
      this.camera.position.set(
        this.baseCamPos.x + (Math.random() - 0.5) * this.shakeIntensity,
        this.baseCamPos.y + (Math.random() - 0.5) * this.shakeIntensity,
        this.baseCamPos.z
      );
      this.shakeIntensity *= Math.pow(0.04, dt);
    } else {
      this.camera.position.copy(this.baseCamPos);
    }
    this.camera.lookAt(this.camLookAt);

    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
  }
}

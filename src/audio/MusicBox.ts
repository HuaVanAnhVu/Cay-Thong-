/**
 * Self-contained Web Audio API Christmas Music Box / Celesta synthesizer.
 * Plays a gentle medley of "Jingle Bells" & "We Wish You a Merry Christmas"
 * plus magical chime sound effects for gifts, star topper, and wishes.
 */

interface NoteStep {
  midi: number; // 0 = rest
  beats: number;
  bass?: number;
}

// MIDI note helper: C4=60, D4=62, E4=64, F4=65, G4=67, A4=69, B4=71, C5=72, D5=74, E5=76, F5=77, G5=79
const MELODY_SEQUENCE: NoteStep[] = [
  // --- Jingle Bells Chorus (C Major) ---
  { midi: 76, beats: 1, bass: 60 },
  { midi: 76, beats: 1 },
  { midi: 76, beats: 2, bass: 67 },
  { midi: 76, beats: 1, bass: 60 },
  { midi: 76, beats: 1 },
  { midi: 76, beats: 2, bass: 67 },
  { midi: 76, beats: 1, bass: 60 },
  { midi: 79, beats: 1 },
  { midi: 72, beats: 1.5, bass: 64 },
  { midi: 74, beats: 0.5 },
  { midi: 76, beats: 4, bass: 60 },

  { midi: 77, beats: 1, bass: 65 },
  { midi: 77, beats: 1 },
  { midi: 77, beats: 1.5, bass: 69 },
  { midi: 77, beats: 0.5 },
  { midi: 77, beats: 1, bass: 60 },
  { midi: 76, beats: 1 },
  { midi: 76, beats: 1, bass: 67 },
  { midi: 76, beats: 1 },
  { midi: 76, beats: 1, bass: 62 },
  { midi: 74, beats: 1 },
  { midi: 74, beats: 1, bass: 67 },
  { midi: 76, beats: 1 },
  { midi: 74, beats: 2, bass: 62 },
  { midi: 79, beats: 2, bass: 67 },

  { midi: 76, beats: 1, bass: 60 },
  { midi: 76, beats: 1 },
  { midi: 76, beats: 2, bass: 67 },
  { midi: 76, beats: 1, bass: 60 },
  { midi: 76, beats: 1 },
  { midi: 76, beats: 2, bass: 67 },
  { midi: 76, beats: 1, bass: 60 },
  { midi: 79, beats: 1 },
  { midi: 72, beats: 1.5, bass: 64 },
  { midi: 74, beats: 0.5 },
  { midi: 76, beats: 4, bass: 60 },

  { midi: 77, beats: 1, bass: 65 },
  { midi: 77, beats: 1 },
  { midi: 77, beats: 1.5, bass: 69 },
  { midi: 77, beats: 0.5 },
  { midi: 77, beats: 1, bass: 60 },
  { midi: 76, beats: 1 },
  { midi: 76, beats: 1, bass: 67 },
  { midi: 76, beats: 1 },
  { midi: 79, beats: 1, bass: 67 },
  { midi: 79, beats: 1 },
  { midi: 77, beats: 1, bass: 62 },
  { midi: 74, beats: 1 },
  { midi: 72, beats: 4, bass: 60 },

  { midi: 0, beats: 1.5 },

  // --- We Wish You a Merry Christmas (G Major -> C cadence) ---
  { midi: 67, beats: 1 },
  { midi: 72, beats: 1, bass: 60 },
  { midi: 72, beats: 0.5 },
  { midi: 74, beats: 0.5 },
  { midi: 72, beats: 0.5 },
  { midi: 71, beats: 0.5 },
  { midi: 69, beats: 1, bass: 65 },
  { midi: 69, beats: 1 },
  { midi: 69, beats: 1 },

  { midi: 74, beats: 1, bass: 62 },
  { midi: 74, beats: 0.5 },
  { midi: 76, beats: 0.5 },
  { midi: 74, beats: 0.5 },
  { midi: 72, beats: 0.5 },
  { midi: 71, beats: 1, bass: 67 },
  { midi: 67, beats: 1 },
  { midi: 67, beats: 1 },

  { midi: 76, beats: 1, bass: 64 },
  { midi: 76, beats: 0.5 },
  { midi: 77, beats: 0.5 },
  { midi: 76, beats: 0.5 },
  { midi: 74, beats: 0.5 },
  { midi: 72, beats: 1, bass: 69 },
  { midi: 69, beats: 1 },
  { midi: 67, beats: 0.5 },
  { midi: 67, beats: 0.5 },

  { midi: 69, beats: 1, bass: 65 },
  { midi: 74, beats: 1, bass: 67 },
  { midi: 71, beats: 1 },
  { midi: 72, beats: 3, bass: 60 },
  { midi: 0, beats: 2 },
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class MusicBox {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private playing = false;
  private stepIndex = 0;
  private timerId: number | null = null;
  private unlockBound = false;
  private readonly beatSec = 0.36;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.28;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /**
   * Automatically starts music on page entry. If the browser's autoplay policy
   * suspends Web Audio until a user gesture, seamlessly resumes & starts on
   * the very first tap/click/drag/key press anywhere on the page.
   */
  public enableAutoPlay(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const tryStart = () => {
      if (!this.ctx) return;
      if (this.ctx.state === 'running') {
        this.startMusic();
        removeUnlockListeners();
        return;
      }
      this.ctx
        .resume()
        .then(() => {
          if (this.ctx?.state === 'running') {
            this.startMusic();
            removeUnlockListeners();
          }
        })
        .catch(() => {
          // Wait for user interaction
        });
    };

    const removeUnlockListeners = () => {
      if (!this.unlockBound) return;
      this.unlockBound = false;
      window.removeEventListener('pointerdown', tryStart, true);
      window.removeEventListener('touchstart', tryStart, true);
      window.removeEventListener('click', tryStart, true);
      window.removeEventListener('keydown', tryStart, true);
    };

    tryStart();

    if (!this.playing && !this.unlockBound) {
      this.unlockBound = true;
      window.addEventListener('pointerdown', tryStart, { capture: true, passive: true });
      window.addEventListener('touchstart', tryStart, { capture: true, passive: true });
      window.addEventListener('click', tryStart, { capture: true, passive: true });
      window.addEventListener('keydown', tryStart, { capture: true, passive: true });
    }
  }

  private playBellNote(freq: number, startTime: number, duration: number, volume = 0.28): void {
    if (!this.ctx || !this.masterGain) return;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, startTime);

    // Subtle crystalline celesta overtone (octave + shimmer)
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2.0, startTime);

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.16, startTime);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, startTime + Math.min(duration, 0.55));

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    osc1.connect(gain);
    osc2.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + duration + 0.04);
    osc2.stop(startTime + duration + 0.04);
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public toggleMusic(): boolean {
    if (this.playing) {
      this.stopMusic();
    } else {
      this.startMusic();
    }
    return this.playing;
  }

  public startMusic(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.playing) return;
    this.playing = true;
    this.scheduleNextStep();
  }

  public stopMusic(): void {
    this.playing = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  private scheduleNextStep(): void {
    if (!this.playing || !this.ctx) return;
    if (this.ctx.state !== 'running') {
      this.timerId = window.setTimeout(() => this.scheduleNextStep(), 250);
      return;
    }

    const step = MELODY_SEQUENCE[this.stepIndex % MELODY_SEQUENCE.length];
    const now = this.ctx.currentTime + 0.03;
    const dur = step.beats * this.beatSec;

    if (step.midi > 0) {
      this.playBellNote(midiToFreq(step.midi), now, Math.max(0.55, dur * 1.45), 0.28);
    }
    if (step.bass) {
      this.playBellNote(midiToFreq(step.bass), now, Math.max(0.9, dur * 2.1), 0.14);
    }

    this.stepIndex = (this.stepIndex + 1) % MELODY_SEQUENCE.length;
    this.timerId = window.setTimeout(() => this.scheduleNextStep(), dur * 1000);
  }

  /** Joyful sparkling arpeggio when opening a gift box */
  public playGiftOpenChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.01;
    const notes = [72, 76, 79, 84, 88];
    notes.forEach((m, i) => {
      this.playBellNote(midiToFreq(m), now + i * 0.068, 0.9, 0.24);
    });
  }

  /** Shimmering cascade when clicking the star or triggering sparkle wave */
  public playStarChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.01;
    const notes = [79, 83, 86, 91, 95];
    notes.forEach((m, i) => {
      this.playBellNote(midiToFreq(m), now + i * 0.055, 1.1, 0.2);
    });
  }

  /** Dreamy ascending notes when launching a wish star */
  public playWishLaunch(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.01;
    const notes = [67, 71, 74, 79, 83, 86];
    notes.forEach((m, i) => {
      this.playBellNote(midiToFreq(m), now + i * 0.09, 1.25, 0.22);
    });
  }
}

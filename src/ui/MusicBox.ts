/**
 * Gentle synthesized Christmas music box using Web Audio API.
 * Plays a soft looping "We Wish You a Merry Christmas" music-box chime.
 */
const MELODY: Array<[number, number]> = [
  // [frequency Hz, duration in beats]
  [392.0, 1], // G4
  [523.25, 1], // C5
  [523.25, 0.5], // C5
  [587.33, 0.5], // D5
  [523.25, 0.5], // C5
  [493.88, 0.5], // B4
  [440.0, 1], // A4
  [440.0, 1], // A4

  [440.0, 1], // A4
  [587.33, 1], // D5
  [587.33, 0.5], // D5
  [659.25, 0.5], // E5
  [587.33, 0.5], // D5
  [523.25, 0.5], // C5
  [493.88, 1], // B4
  [392.0, 1], // G4

  [392.0, 1], // G4
  [659.25, 1], // E5
  [659.25, 0.5], // E5
  [698.46, 0.5], // F5
  [659.25, 0.5], // E5
  [587.33, 0.5], // D5
  [523.25, 1], // C5
  [440.0, 1], // A4

  [392.0, 0.5], // G4
  [392.0, 0.5], // G4
  [440.0, 1], // A4
  [587.33, 1], // D5
  [493.88, 1], // B4
  [523.25, 2], // C5
  [0, 1], // rest
];

export class MusicBox {
  private ctx: AudioContext | null = null;
  private isPlaying = false;
  private noteIndex = 0;
  private timerId: number | null = null;

  public toggle(): boolean {
    if (this.isPlaying) {
      this.stop();
    } else {
      this.start();
    }
    return this.isPlaying;
  }

  public start() {
    if (this.isPlaying) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.isPlaying = true;
    this.scheduleNextNote();
  }

  public stop() {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  private scheduleNextNote() {
    if (!this.isPlaying || !this.ctx) return;

    const [freq, beats] = MELODY[this.noteIndex];
    const beatMs = 420;

    if (freq > 0) {
      this.playChime(freq);
    }

    this.noteIndex = (this.noteIndex + 1) % MELODY.length;
    this.timerId = window.setTimeout(() => {
      this.scheduleNextNote();
    }, beats * beatMs);
  }

  private playChime(freq: number) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.085, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);
    gain.connect(this.ctx.destination);

    // Primary pure bell tone
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc1.connect(gain);
    osc1.start(now);
    osc1.stop(now + 1.4);

    // Delicate music-box overtone
    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.0001, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.022, now + 0.01);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    overtoneGain.connect(this.ctx.destination);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);
    osc2.connect(overtoneGain);
    osc2.start(now);
    osc2.stop(now + 0.5);
  }
}

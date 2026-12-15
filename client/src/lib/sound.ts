/**
 * Zero-dependency 16-bit retro Web Audio synthesizer for Catan Island.
 * Produces crisp, cozy chiptune & wooden tabletop sound effects.
 */

const MUTE_KEY = 'catan_sound_muted';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = localStorage.getItem(MUTE_KEY) === 'true';

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    localStorage.setItem(MUTE_KEY, String(this.muted));
    if (!this.muted) this.playClick();
    return this.muted;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    volume = 0.08,
    delay = 0,
    slideToFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(slideToFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Subtle crisp pixel UI tick */
  public playClick() {
    this.playTone(620, 0.045, 'square', 0.04, 0, 740);
  }

  /** Wooden dice tumble & rattle */
  public playDiceRoll() {
    const clicks = [0, 0.06, 0.13, 0.21, 0.3, 0.4];
    clicks.forEach((d, i) => {
      const base = 220 + (i % 3) * 90 + Math.random() * 60;
      this.playTone(base, 0.045, 'triangle', 0.12, d, base * 0.65);
      this.playTone(base * 2.1, 0.025, 'square', 0.03, d);
    });
  }

  /** Bright 16-bit coin/resource chime */
  public playResourceGain() {
    this.playTone(587.33, 0.09, 'square', 0.055, 0);     // D5
    this.playTone(880.0, 0.14, 'square', 0.06, 0.07);    // A5
  }

  /** Crisp double wooden clack-clack for placing a Road */
  public playBuildRoad() {
    this.playTone(195, 0.055, 'triangle', 0.14, 0, 125);
    this.playTone(260, 0.065, 'square', 0.05, 0.055, 220);
  }

  /** Warm hammer thud + cozy rising home chord for placing a Settlement (House) */
  public playBuildSettlement() {
    this.playTone(155, 0.09, 'triangle', 0.17, 0, 88);
    this.playTone(392.0, 0.09, 'triangle', 0.1, 0.05);   // G4
    this.playTone(493.88, 0.09, 'triangle', 0.1, 0.12);  // B4
    this.playTone(587.33, 0.15, 'square', 0.06, 0.19);   // D5
  }

  /** Heavy stone-fortress boom + royal brass chord for upgrading to a City */
  public playBuildCity() {
    this.playTone(110, 0.16, 'triangle', 0.22, 0, 62);   // Deep stone thud
    this.playTone(261.63, 0.11, 'sawtooth', 0.055, 0.06); // C4
    this.playTone(329.63, 0.11, 'sawtooth', 0.055, 0.13); // E4
    this.playTone(392.0, 0.12, 'sawtooth', 0.06, 0.20);   // G4
    this.playTone(523.25, 0.26, 'square', 0.065, 0.27);   // C5
    this.playTone(261.63, 0.26, 'triangle', 0.09, 0.27);  // C4 bass
  }

  /** Fallback generic build sound */
  public playBuild() {
    this.playBuildSettlement();
  }

  /** Warm merchant chime for completed Bank or Player trade */
  public playTrade() {
    this.playTone(523.25, 0.09, 'triangle', 0.11, 0);     // C5
    this.playTone(659.25, 0.09, 'triangle', 0.11, 0.08);  // E5
    this.playTone(783.99, 0.16, 'triangle', 0.12, 0.16);  // G5
  }

  /** Dramatic retro robber / 7-rolled / steal sound */
  public playRobber() {
    this.playTone(311.13, 0.14, 'sawtooth', 0.065, 0, 277.18);   // Eb4 -> C#4
    this.playTone(233.08, 0.26, 'sawtooth', 0.07, 0.14, 185.0);  // Bb3 -> F#3
  }

  /** Mystical sparkling chime for Development Cards */
  public playDevCard() {
    this.playTone(659.25, 0.08, 'triangle', 0.09, 0);     // E5
    this.playTone(783.99, 0.08, 'triangle', 0.09, 0.07);  // G5
    this.playTone(1046.5, 0.18, 'triangle', 0.1, 0.14);   // C6
  }

  /** Gentle two-note chime when it becomes your turn */
  public playYourTurn() {
    this.playTone(440, 0.09, 'triangle', 0.08, 0);        // A4
    this.playTone(659.25, 0.15, 'triangle', 0.09, 0.09);  // E5
  }

  /** Bright, unmistakable 16-bit alert chime when it's your 5s window to ROLL DICE */
  public playYourRoll() {
    this.playTone(523.25, 0.07, 'square', 0.065, 0);       // C5
    this.playTone(659.25, 0.07, 'square', 0.065, 0.075);   // E5
    this.playTone(783.99, 0.08, 'square', 0.07, 0.15);     // G5
    this.playTone(1046.5, 0.18, 'triangle', 0.11, 0.23);   // C6 bell
  }

  /** Crisp notification ping when another player proposes a trade */
  public playTradeOffer() {
    this.playTone(740, 0.07, 'triangle', 0.08, 0);        // F#5
    this.playTone(987.77, 0.11, 'triangle', 0.08, 0.07);  // B5
  }

  /** Triumphant fanfare for Longest Road / Largest Army claim or steal */
  public playAward() {
    const notes: Array<[number, number, number]> = [
      [523.25, 0.1, 0],     // C5
      [659.25, 0.1, 0.09],  // E5
      [783.99, 0.1, 0.18],  // G5
      [1046.5, 0.28, 0.27], // C6
    ];
    for (const [freq, dur, delay] of notes) {
      this.playTone(freq, dur, 'square', 0.06, delay);
      this.playTone(freq / 2, dur, 'triangle', 0.07, delay);
    }
  }

  /**
   * Escalating 16-bit "hurry up!" tension ramp during the final 10 seconds of your turn.
   * Pitch, tempo, and urgency build steadily from 10s down to 1s.
   */
  public playTimerTick(secondsLeft = 5) {
    const clamped = Math.max(1, Math.min(10, secondsLeft));
    // Urgency progresses 0.0 (at 10s) -> 1.0 (at 1s)
    const urgency = (10 - clamped) / 9;
    // Rising semitone scale so every second sounds noticeably tenser
    const baseBass = 146.83 * Math.pow(2, urgency * 0.5); // D3 -> ~G3
    const leadFreq = 440 * Math.pow(2, urgency * 0.75);   // A4 -> ~F#5
    const vol = 0.045 + urgency * 0.055;

    if (clamped >= 6) {
      // 10s–6s: single tension heartbeat bass + crisp chiptune tick
      this.playTone(baseBass, 0.14, 'triangle', vol * 1.4, 0, baseBass * 0.85);
      this.playTone(leadFreq, 0.07, 'square', vol * 0.7, 0);
    } else if (clamped >= 4) {
      // 5s–4s: double-time pulse (2 beats per second)
      this.playTone(baseBass, 0.12, 'triangle', vol * 1.5, 0);
      this.playTone(leadFreq, 0.08, 'square', vol * 0.85, 0);
      this.playTone(baseBass * 1.12, 0.1, 'triangle', vol * 1.3, 0.45);
      this.playTone(leadFreq * 1.12, 0.08, 'square', vol * 0.85, 0.45);
    } else {
      // 3s–1s: rapid triple-beat urgent arcade countdown ramp
      const offsets = [0, 0.3, 0.6];
      offsets.forEach((d, idx) => {
        const mult = 1 + idx * 0.12;
        this.playTone(baseBass * mult, 0.1, 'sawtooth', vol * 0.9, d);
        this.playTone(leadFreq * mult, 0.09, 'square', vol * 0.95, d);
      });
    }
  }

  /** Triumphant 16-bit victory fanfare */
  public playVictory() {
    const notes: Array<[number, number, number]> = [
      [523.25, 0.11, 0],     // C5
      [659.25, 0.11, 0.11],  // E5
      [783.99, 0.11, 0.22],  // G5
      [1046.5, 0.35, 0.34],  // C6
      [783.99, 0.11, 0.55],  // G5
      [1046.5, 0.45, 0.67],  // C6
    ];
    for (const [freq, dur, delay] of notes) {
      this.playTone(freq, dur, 'square', 0.065, delay);
      this.playTone(freq / 2, dur, 'triangle', 0.08, delay);
    }
  }
}

export const sound = new SoundEngine();

// Callouts are spoken with the browser's built-in speech (offline voices on macOS and Windows) and shown on screen,
// so the game works in a loud hall and for players who cannot hear. Effects are synthesised with Web Audio: no files.

export class Sound {
  muted = false;
  /** Voice callouts off (attract mode), effects still allowed. */
  private quiet = false;
  private ctx: AudioContext | null = null;
  private voice: SpeechSynthesisVoice | null = null;

  /** Browsers only allow audio after a user gesture; call this on the first click. */
  unlock(): void {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
      } catch {
        this.ctx = null;
      }
    }
    void this.ctx?.resume();
    this.pickVoice();
  }

  setQuiet(quiet: boolean): void {
    this.quiet = quiet;
    if (quiet && typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  }

  private pickVoice(): void {
    if (this.voice || typeof speechSynthesis === 'undefined') return;
    const voices = speechSynthesis.getVoices();
    this.voice =
      voices.find((v) => v.localService && v.lang === 'en-US') ??
      voices.find((v) => v.localService && v.lang.startsWith('en')) ??
      voices.find((v) => v.lang.startsWith('en')) ??
      null;
  }

  callout(words: string): void {
    if (this.muted || this.quiet || typeof speechSynthesis === 'undefined') return;
    this.pickVoice();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(words.toLowerCase());
    u.rate = 1.35;
    u.volume = 1;
    if (this.voice) u.voice = this.voice;
    speechSynthesis.speak(u);
  }

  private tone(freq: number, ms: number, type: OscillatorType, gain: number, slideTo?: number): void {
    const ctx = this.ctx;
    if (this.muted || !ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + ms / 1000);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + ms / 1000 + 0.02);
  }

  hit(streak: number): void {
    this.tone(660 + Math.min(streak, 20) * 20, 110, 'triangle', 0.25, 1320);
  }

  miss(): void {
    this.tone(180, 140, 'sawtooth', 0.12, 120);
  }

  teammate(): void {
    this.tone(300, 260, 'square', 0.12, 150);
  }

  late(): void {
    this.tone(240, 120, 'sine', 0.12, 200);
  }

  tick(): void {
    this.tone(880, 60, 'sine', 0.15);
  }

  go(): void {
    this.tone(990, 220, 'triangle', 0.22, 1480);
  }

  phase(): void {
    this.tone(520, 120, 'triangle', 0.18, 780);
  }

  end(): void {
    this.tone(784, 160, 'triangle', 0.2, 392);
  }
}

// ---------------------------------------------------------------------------
// Procedural WebAudio engine — no external sound assets.
//
// Buses:  music / sfx / ambience / voice  ->  master  ->  destination
// Layers: generative adaptive music, location ambience beds with randomised
//         detail events (keyboards, phone, traffic, rain…), material-aware
//         footsteps, distinct UI / world / gameplay SFX and per-character
//         voice blips.
// ---------------------------------------------------------------------------

export type AmbienceKind = "city" | "office" | "cafe" | "bank" | "lab" | "home" | "venue" | "mall" | "garage";
export type MusicMood =
  | "tense"
  | "hopeful"
  | "corporate"
  | "night"
  | "triumph"
  | "menu"
  | "city"
  | "office"
  | "politics"
  | "crisis"
  | "negotiation"
  | "success"
  | "failure"
  | "promotion"
  | null;

type FootstepSurface = "indoor" | "outdoor" | "marble" | "wood" | "carpet" | "concrete" | "wet" | "tile";

interface MusicProfile {
  root: number;
  scale: number[];
  stepMs: number;
  noteLen: number;
  gain: number;
  pattern: number[];
  chords: number[][];
  padGain: number;
  padType: OscillatorType;
  leadType: OscillatorType;
  bassGain: number;
  percussion: "none" | "soft" | "tense" | "triumph" | "club";
  octave: number;
}

const MUSIC_PROFILES: Record<Exclude<MusicMood, null>, MusicProfile> = {
  menu: {
    root: 196,
    scale: [0, 2, 5, 7, 9, 12, 14],
    stepMs: 420,
    noteLen: 1.0,
    gain: 0.055,
    pattern: [0, 2, 4, 2, 5, 4, 2, 1, 0, 3, 4, 2],
    chords: [
      [0, 7, 12, 16],
      [-3, 4, 9, 12],
      [-7, 0, 5, 9],
      [-5, 2, 7, 11],
    ],
    padGain: 0.05,
    padType: "sine",
    leadType: "sine",
    bassGain: 0.05,
    percussion: "none",
    octave: 1.5,
  },
  corporate: {
    root: 220,
    scale: [0, 2, 4, 7, 9, 12, 14],
    stepMs: 380,
    noteLen: 0.8,
    gain: 0.048,
    pattern: [0, 2, 4, 2, 5, 4, 2, 1, 0, 3, 4, 2],
    chords: [
      [0, 4, 7, 11],
      [-3, 2, 7, 9],
      [-5, 0, 4, 7],
      [-7, 0, 5, 9],
    ],
    padGain: 0.045,
    padType: "sine",
    leadType: "sine",
    bassGain: 0.055,
    percussion: "soft",
    octave: 1,
  },
  office: {
    root: 246.94,
    scale: [0, 2, 4, 7, 9, 11, 14],
    stepMs: 500,
    noteLen: 1.1,
    gain: 0.036,
    pattern: [0, 4, 2, 5, 4, 2, 6, 4],
    chords: [
      [0, 4, 7, 14],
      [-5, 2, 7, 11],
      [-3, 4, 9, 12],
      [-7, 0, 5, 9],
    ],
    padGain: 0.036,
    padType: "sine",
    leadType: "triangle",
    bassGain: 0.035,
    percussion: "none",
    octave: 1,
  },
  city: {
    root: 174.61,
    scale: [0, 2, 3, 7, 9, 10, 14],
    stepMs: 440,
    noteLen: 0.95,
    gain: 0.042,
    pattern: [0, 2, 5, 3, 4, 2, 6, 4, 1, 3, 5, 2],
    chords: [
      [0, 7, 12, 15],
      [-4, 3, 7, 12],
      [-2, 5, 9, 12],
      [-5, 2, 7, 10],
    ],
    padGain: 0.05,
    padType: "triangle",
    leadType: "sine",
    bassGain: 0.055,
    percussion: "soft",
    octave: 1,
  },
  hopeful: {
    root: 261.63,
    scale: [0, 2, 4, 7, 9, 11, 12, 14, 16],
    stepMs: 360,
    noteLen: 0.85,
    gain: 0.05,
    pattern: [0, 2, 4, 2, 5, 4, 6, 4, 3, 5, 4, 2],
    chords: [
      [0, 4, 7, 14],
      [5, 9, 12, 16],
      [-3, 4, 9, 12],
      [-7, 0, 4, 9],
    ],
    padGain: 0.045,
    padType: "sine",
    leadType: "triangle",
    bassGain: 0.05,
    percussion: "soft",
    octave: 1,
  },
  night: {
    root: 174.61,
    scale: [0, 3, 5, 7, 10, 12, 15],
    stepMs: 520,
    noteLen: 1.3,
    gain: 0.045,
    pattern: [0, 3, 2, 5, 4, 2, 6, 3],
    chords: [
      [0, 3, 7, 10],
      [-2, 3, 8, 12],
      [-4, 3, 7, 12],
      [-5, 2, 7, 10],
    ],
    padGain: 0.05,
    padType: "sine",
    leadType: "sine",
    bassGain: 0.045,
    percussion: "none",
    octave: 1,
  },
  tense: {
    root: 146.83,
    scale: [0, 1, 3, 5, 7, 8, 10],
    stepMs: 290,
    noteLen: 0.4,
    gain: 0.046,
    pattern: [0, 1, 0, 2, 0, 1, 3, 1, 0, 2, 1, 4],
    chords: [
      [0, 3, 7, 10],
      [0, 1, 7, 11],
      [-2, 1, 7, 10],
      [0, 3, 8, 12],
    ],
    padGain: 0.052,
    padType: "sawtooth",
    leadType: "triangle",
    bassGain: 0.075,
    percussion: "tense",
    octave: 1,
  },
  politics: {
    root: 155.56,
    scale: [0, 2, 3, 5, 7, 8, 11],
    stepMs: 330,
    noteLen: 0.5,
    gain: 0.045,
    pattern: [0, 2, 1, 4, 3, 1, 5, 3, 2, 4, 1, 3],
    chords: [
      [0, 3, 7, 10],
      [-2, 5, 8, 12],
      [-4, 3, 7, 11],
      [0, 4, 7, 10],
    ],
    padGain: 0.05,
    padType: "triangle",
    leadType: "triangle",
    bassGain: 0.07,
    percussion: "tense",
    octave: 1,
  },
  crisis: {
    root: 138.59,
    scale: [0, 1, 3, 5, 6, 8, 10],
    stepMs: 280,
    noteLen: 0.42,
    gain: 0.05,
    pattern: [0, 1, 2, 1, 0, 3, 2, 4, 0, 1, 5, 2],
    chords: [
      [0, 3, 6, 10],
      [1, 4, 8, 11],
      [0, 3, 7, 9],
      [-1, 3, 6, 10],
    ],
    padGain: 0.06,
    padType: "sawtooth",
    leadType: "square",
    bassGain: 0.085,
    percussion: "tense",
    octave: 1,
  },
  negotiation: {
    root: 164.81,
    scale: [0, 2, 3, 7, 9, 10, 12],
    stepMs: 360,
    noteLen: 0.65,
    gain: 0.044,
    pattern: [0, 3, 2, 4, 0, 5, 3, 2],
    chords: [
      [0, 3, 7, 10],
      [-3, 2, 7, 10],
      [-5, 2, 5, 10],
      [0, 3, 7, 12],
    ],
    padGain: 0.05,
    padType: "triangle",
    leadType: "triangle",
    bassGain: 0.07,
    percussion: "soft",
    octave: 1,
  },
  triumph: {
    root: 293.66,
    scale: [0, 4, 7, 11, 12, 14, 16, 19],
    stepMs: 225,
    noteLen: 0.5,
    gain: 0.06,
    pattern: [0, 2, 4, 3, 5, 4, 6, 5, 4, 3, 2, 4],
    chords: [
      [0, 4, 7, 12],
      [5, 9, 12, 16],
      [7, 11, 14, 19],
      [5, 9, 12, 16],
    ],
    padGain: 0.05,
    padType: "triangle",
    leadType: "triangle",
    bassGain: 0.065,
    percussion: "triumph",
    octave: 1.5,
  },
  success: {
    root: 261.63,
    scale: [0, 4, 7, 11, 12, 14, 16, 19],
    stepMs: 240,
    noteLen: 0.55,
    gain: 0.058,
    pattern: [0, 2, 4, 5, 4, 2, 3, 5, 6, 4, 2, 4],
    chords: [
      [0, 4, 7, 12],
      [5, 9, 12, 16],
      [-3, 4, 9, 12],
      [7, 11, 14, 19],
    ],
    padGain: 0.05,
    padType: "sine",
    leadType: "triangle",
    bassGain: 0.06,
    percussion: "triumph",
    octave: 1.5,
  },
  promotion: {
    root: 329.63,
    scale: [0, 4, 7, 9, 12, 16, 19, 21],
    stepMs: 200,
    noteLen: 0.55,
    gain: 0.062,
    pattern: [0, 2, 4, 2, 5, 4, 6, 4, 5, 3, 4, 2],
    chords: [
      [0, 4, 7, 12],
      [2, 5, 9, 14],
      [5, 9, 12, 17],
      [4, 7, 11, 16],
    ],
    padGain: 0.055,
    padType: "triangle",
    leadType: "triangle",
    bassGain: 0.06,
    percussion: "triumph",
    octave: 1.5,
  },
  failure: {
    root: 130.81,
    scale: [0, 1, 3, 5, 6, 8, 10],
    stepMs: 520,
    noteLen: 1.4,
    gain: 0.05,
    pattern: [4, 3, 2, 1, 0, 1, 0, 2],
    chords: [
      [0, 3, 6, 10],
      [-2, 1, 6, 9],
      [0, 3, 7, 9],
      [-4, 0, 3, 8],
    ],
    padGain: 0.06,
    padType: "sine",
    leadType: "sine",
    bassGain: 0.065,
    percussion: "none",
    octave: 1,
  },
};

// Backwards-compatible scale table for any external consumer.
export const MUSIC_SCALES: Record<string, number[]> = Object.fromEntries(
  (Object.keys(MUSIC_PROFILES) as Exclude<MusicMood, null>[]).map((k) => [k, MUSIC_PROFILES[k].scale])
);

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicGain!: GainNode;
  private sfxGain!: GainNode;
  private ambienceGain!: GainNode;
  private voiceGain!: GainNode;

  private ambienceNodes: AudioNode[] = [];
  private ambienceBed: GainNode | null = null;
  private ambienceTimer: number | null = null;
  private rainGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainTarget = 0;

  private musicTimer: number | null = null;
  private padNodes: { osc: OscillatorNode; gain: GainNode; stopAt: number }[] = [];
  private musicStep = 0;
  private musicChordIdx = 0;
  private musicGeneration = 0;

  private currentAmbience: AmbienceKind | null = null;
  private currentMood: MusicMood = null;
  private volumes = { master: 0.8, music: 0.45, sfx: 0.7, ambience: 0.7, voice: 0.8 };
  private muted = false;
  private noiseBuffer: AudioBuffer | null = null;

  get ready() {
    return this.ctx !== null;
  }
  get isMuted() {
    return this.muted;
  }

  /** Must be called from a user gesture. */
  init() {
    if (this.ctx || typeof window === "undefined") return;
    const AC: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch {
      this.ctx = null;
      return;
    }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volumes.master;
    this.master.connect(ctx.destination);

    const bus = () => {
      const g = ctx.createGain();
      g.connect(this.master);
      return g;
    };
    this.musicGain = bus();
    this.musicGain.gain.value = this.volumes.music;
    this.sfxGain = bus();
    this.sfxGain.gain.value = this.volumes.sfx;
    this.ambienceGain = bus();
    this.ambienceGain.gain.value = this.volumes.ambience;
    this.voiceGain = bus();
    this.voiceGain.gain.value = this.volumes.voice;

    // shared white-noise buffer
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;

    // rain layer: looping band-limited noise with its own gain
    const rain = ctx.createBufferSource();
    rain.buffer = buf;
    rain.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 900;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 7200;
    const rg = ctx.createGain();
    rg.gain.value = 0.0001;
    rain.connect(hp).connect(lp).connect(rg).connect(this.ambienceGain);
    rain.start();
    this.rainSource = rain;
    this.rainGain = rg;

    if (this.currentAmbience) {
      const kind = this.currentAmbience;
      this.currentAmbience = null;
      this.setAmbience(kind);
    }
    if (this.currentMood) {
      const mood = this.currentMood;
      this.currentMood = null;
      this.setMusic(mood);
    }
    this.applyRain();
  }

  resume() {
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(() => undefined);
  }

  setVolumes(v: Partial<{ master: number; music: number; sfx: number; ambience: number; voice: number }>) {
    this.volumes = { ...this.volumes, ...v };
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted ? 0 : this.volumes.master, t, 0.05);
    this.musicGain.gain.setTargetAtTime(this.volumes.music, t, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.volumes.sfx, t, 0.04);
    this.ambienceGain.gain.setTargetAtTime(this.volumes.ambience, t, 0.2);
    this.voiceGain.gain.setTargetAtTime(this.volumes.voice, t, 0.04);
  }

  /** Applies the full user audio settings block in one call. */
  applySettings(v: { master: number; music: number; sfx: number; ambience: number; voice: number; muted: boolean }) {
    this.setVolumes({ master: v.master, music: v.music, sfx: v.sfx, ambience: v.ambience, voice: v.voice });
    this.setMuted(v.muted);
  }

  setMuted(m: boolean) {
    if (this.muted === m) return;
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : this.volumes.master, this.ctx.currentTime, 0.04);
  }

  toggleMuted(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  // ------------------------------------------------------------------ rain

  /** 0..1 rain bed volume, driven by the weather system. */
  setRain(amount: number) {
    this.rainTarget = Math.max(0, Math.min(1, amount));
    this.applyRain();
  }

  private applyRain() {
    if (!this.ctx || !this.rainGain) return;
    this.rainGain.gain.setTargetAtTime(this.rainTarget > 0.01 ? 0.16 + this.rainTarget * 0.32 : 0.0001, this.ctx.currentTime, 1.4);
  }

  // ------------------------------ Ambience --------------------------------

  private busForTarget(target?: GainNode): GainNode {
    return target ?? this.sfxGain;
  }

  private ambienceNoise(freq: number, q: number, gain: number, type: BiquadFilterType = "lowpass", dest?: AudioNode) {
    if (!this.ctx || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(dest ?? this.ambienceBed ?? this.ambienceGain);
    src.start();
    this.ambienceNodes.push(src);
  }

  private ambiencePad(freq: number, gain: number, detune = 0, type: OscillatorType = "sine", dest?: AudioNode) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    osc.detune.value = detune;
    // slow amplitude LFO so beds breathe instead of sitting static
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07 + Math.random() * 0.08;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = gain * 0.35;
    const g = ctx.createGain();
    g.gain.value = gain;
    lfo.connect(lfoGain).connect(g.gain);
    osc.connect(g).connect(dest ?? this.ambienceBed ?? this.ambienceGain);
    osc.start();
    lfo.start();
    this.ambienceNodes.push(osc, lfo);
  }

  setAmbience(kind: AmbienceKind | null) {
    if (this.currentAmbience === kind) return;
    this.currentAmbience = kind;
    if (!this.ctx) return;
    const ctx = this.ctx;
    const old = this.ambienceNodes;
    const oldBed = this.ambienceBed;
    this.ambienceNodes = [];
    if (this.ambienceTimer) {
      window.clearInterval(this.ambienceTimer);
      this.ambienceTimer = null;
    }
    if (oldBed) {
      oldBed.gain.setTargetAtTime(0, ctx.currentTime, 0.5);
      window.setTimeout(() => {
        try {
          oldBed.disconnect();
        } catch {
          /* noop */
        }
      }, 2400);
    }
    for (const n of old) {
      try {
        if (typeof (n as OscillatorNode).stop === "function") (n as OscillatorNode).stop(ctx.currentTime + 2.2);
      } catch {
        /* noop */
      }
    }
    if (!kind) return;

    const bed = ctx.createGain();
    bed.gain.value = 0.0001;
    bed.connect(this.ambienceGain);
    bed.gain.setTargetAtTime(0.55, ctx.currentTime, 1.4);
    this.ambienceBed = bed;

    const noise = (freq: number, q: number, gain: number, type: BiquadFilterType = "lowpass") =>
      this.ambienceNoise(freq, q, gain, type, bed);
    const pad = (freq: number, gain: number, detune = 0, type: OscillatorType = "sine") =>
      this.ambiencePad(freq, gain, detune, type, bed);

    switch (kind) {
      case "city":
        // traffic wash + low engine rumble + high wind + distant construction bed
        noise(360, 0.4, 0.22);
        noise(85, 0.7, 0.26);
        noise(1100, 0.3, 0.055, "bandpass");
        pad(55, 0.035);
        pad(82.4, 0.018, 5, "triangle");
        break;
      case "office":
        // HVAC + server hum + cool fluorescent buzz + typing bed
        noise(620, 0.5, 0.06);
        noise(180, 0.8, 0.05);
        noise(3400, 0.7, 0.014, "bandpass");
        pad(50, 0.04);
        pad(100, 0.016, 4);
        pad(120, 0.008, -6, "triangle");
        break;
      case "cafe":
        // espresso hiss + warm chatter band + refrigerator hum
        noise(760, 0.45, 0.085, "bandpass");
        noise(2300, 0.5, 0.022, "bandpass");
        noise(140, 0.6, 0.06);
        pad(65, 0.022);
        break;
      case "bank":
        // hushed, reverent: low air + soft chime pad
        noise(300, 0.8, 0.045);
        pad(46, 0.045);
        pad(138, 0.01, 3, "triangle");
        break;
      case "lab":
        // startup floor: data fans, soft pulses
        noise(1250, 1.4, 0.035, "bandpass");
        noise(240, 0.7, 0.045);
        pad(110, 0.014);
        pad(55, 0.03);
        break;
      case "home":
        noise(380, 0.3, 0.05);
        noise(120, 0.6, 0.04);
        pad(60, 0.022);
        break;
      case "venue":
        noise(520, 0.4, 0.1);
        noise(1500, 1, 0.028, "bandpass");
        pad(98, 0.018, 0, "triangle");
        break;
      case "mall":
        noise(560, 0.5, 0.08);
        noise(1900, 0.8, 0.02, "bandpass");
        pad(58, 0.02);
        break;
      case "garage":
        noise(170, 0.4, 0.15);
        noise(60, 0.6, 0.12);
        pad(42, 0.045);
        break;
    }

    // randomised layered detail events per location
    let nextAt = performance.now() + 1400 + Math.random() * 2200;
    this.ambienceTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== "running" || this.currentAmbience !== kind) return;
      const now = performance.now();
      if (now < nextAt) return;
      const r = Math.random();
      switch (kind) {
        case "office":
          if (r < 0.34) this.keyboardBurst(4 + Math.floor(Math.random() * 5), 0.032, true);
          else if (r < 0.5) this.mouseClick(0.028, true);
          else if (r < 0.62) this.murmurSwell(0.05);
          else if (r < 0.72) this.phoneRing(0.022);
          else if (r < 0.8) this.printerSound(0.035);
          else if (r < 0.88) this.coffeeMachine(0.03);
          else if (r < 0.94) this.paperRustle(0.03);
          else this.chairRoll(0.025);
          break;
        case "city":
          if (r < 0.36) this.carPassBy();
          else if (r < 0.5) this.horn(0.032, true);
          else if (r < 0.62) this.murmurSwell(0.045);
          else if (r < 0.72) this.footstepsCrowd();
          else if (r < 0.8) this.distantConstruction();
          else if (r < 0.86) this.bicycleBell(0.025);
          else if (r < 0.92) this.distantSiren();
          else this.windGust();
          break;
        case "cafe":
          if (r < 0.3) this.murmurSwell(0.07);
          else if (r < 0.52) this.coffeeMachine(0.05);
          else if (r < 0.7) this.cupClink(0.045);
          else if (r < 0.82) this.keyboardBurst(3, 0.025, true);
          else this.doorChime(0.04);
          break;
        case "bank":
          if (r < 0.3) this.keyboardBurst(4, 0.028, true);
          else if (r < 0.5) this.cupClink(0.025);
          else if (r < 0.68) this.murmurSwell(0.035);
          else if (r < 0.8) this.chimeTone(880, 0.02);
          else this.paperRustle(0.03);
          break;
        case "lab":
          if (r < 0.34) this.dataBeep(0.03);
          else if (r < 0.62) this.keyboardBurst(5, 0.035, true);
          else if (r < 0.78) this.murmurSwell(0.045);
          else if (r < 0.9) this.mouseClick(0.025, true);
          else this.chairRoll(0.03);
          break;
        case "home":
          if (r < 0.3) this.keyboardBurst(3, 0.025, true);
          else if (r < 0.5) this.cupClink(0.03);
          else if (r < 0.68) this.chimeTone(660, 0.016);
          else this.paperRustle(0.025);
          break;
        case "venue":
          if (r < 0.42) this.murmurSwell(0.09);
          else if (r < 0.62) this.cupClink(0.055);
          else if (r < 0.76) this.laughCrowd();
          else if (r < 0.88) this.carPassBy(0.5);
          else this.chimeTone(740, 0.025);
          break;
        case "mall":
          if (r < 0.32) this.footstepsCrowd();
          else if (r < 0.54) this.murmurSwell(0.06);
          else if (r < 0.72) this.chimeTone(988, 0.03);
          else if (r < 0.86) this.keyboardBurst(3, 0.025, true);
          else this.carPassBy(0.4);
          break;
        case "garage":
          if (r < 0.34) this.carPassBy(0.8);
          else if (r < 0.56) this.horn(0.022, true);
          else if (r < 0.72) this.metalClang();
          else this.footstepsCrowd();
          break;
      }
      nextAt = now + 2200 + Math.random() * 3600;
    }, 600);
  }

  // ---- ambience detail synth (all routed to ambience or chosen bus) ----

  private keyboardBurst(count = 5, gain = 0.04, ambient = false) {
    if (!this.ctx || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const target = ambient ? this.ambienceBed ?? this.ambienceGain : this.sfxGain;
    for (let i = 0; i < count; i++) {
      const t0 = ctx.currentTime + i * (0.055 + Math.random() * 0.05);
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = 1900 + Math.random() * 1800;
      f.Q.value = 3.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain * (0.7 + Math.random() * 0.6), t0 + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.035);
      src.connect(f).connect(g).connect(target);
      src.start(t0, Math.random());
      src.stop(t0 + 0.06);
      // key bottom-out thock
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(150 + Math.random() * 60, t0);
      osc.frequency.exponentialRampToValueAtTime(70, t0 + 0.03);
      const og = ctx.createGain();
      og.gain.setValueAtTime(gain * 0.55, t0);
      og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.04);
      osc.connect(og).connect(target);
      osc.start(t0);
      osc.stop(t0 + 0.05);
    }
  }

  private murmurSwell(gain = 0.05, ambient = true) {
    if (!this.ctx || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f1 = ctx.createBiquadFilter();
    f1.type = "bandpass";
    f1.frequency.value = 380 + Math.random() * 380;
    f1.Q.value = 1.8;
    const f2 = ctx.createBiquadFilter();
    f2.type = "bandpass";
    f2.frequency.value = 900 + Math.random() * 700;
    f2.Q.value = 2.5;
    const g = ctx.createGain();
    const dur = 1.0 + Math.random() * 1.8;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.4);
    g.gain.linearRampToValueAtTime(gain * 0.6, t0 + dur * 0.6);
    g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    // syllabic modulation
    const lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 3 + Math.random() * 3;
    const lg = ctx.createGain();
    lg.gain.value = gain * 0.45;
    lfo.connect(lg).connect(g.gain);
    src.connect(f1).connect(f2).connect(g).connect(ambient ? this.ambienceBed ?? this.ambienceGain : this.sfxGain);
    src.start(t0, Math.random());
    lfo.start(t0);
    src.stop(t0 + dur + 0.1);
    lfo.stop(t0 + dur + 0.1);
  }

  private carPassBy(level = 1) {
    if (!this.ctx || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const dur = 1.6 + Math.random() * 1.6;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    const f0 = 240 + Math.random() * 260;
    lp.frequency.setValueAtTime(f0 * 0.5, t0);
    lp.frequency.linearRampToValueAtTime(f0 * 2.4, t0 + dur * 0.45);
    lp.frequency.linearRampToValueAtTime(f0 * 0.4, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.11 * level, t0 + dur * 0.42);
    g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    const pan = ctx.createStereoPanner?.();
    if (pan) {
      pan.pan.setValueAtTime(Math.random() > 0.5 ? -0.8 : 0.8, t0);
      pan.pan.linearRampToValueAtTime(Math.random() > 0.5 ? 0.8 : -0.8, t0 + dur);
      src.connect(lp).connect(g).connect(pan).connect(this.ambienceBed ?? this.ambienceGain);
    } else {
      src.connect(lp).connect(g).connect(this.ambienceBed ?? this.ambienceGain);
    }
    src.start(t0, Math.random());
    src.stop(t0 + dur + 0.05);
    // engine throb
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(58 + Math.random() * 20, t0);
    osc.frequency.linearRampToValueAtTime(84 + Math.random() * 26, t0 + dur * 0.45);
    osc.frequency.linearRampToValueAtTime(50, t0 + dur);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t0);
    og.gain.linearRampToValueAtTime(0.028 * level, t0 + dur * 0.4);
    og.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    const olp = ctx.createBiquadFilter();
    olp.type = "lowpass";
    olp.frequency.value = 220;
    osc.connect(olp).connect(og).connect(this.ambienceBed ?? this.ambienceGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  private horn(gain = 0.05, soft = false) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + Math.random() * 0.2;
    const dur = soft ? 0.18 + Math.random() * 0.25 : 0.35 + Math.random() * 0.3;
    const base = soft ? 360 + Math.random() * 160 : 420 + Math.random() * 90;
    const out = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1700;
    out.gain.setValueAtTime(0.0001, t0);
    out.gain.linearRampToValueAtTime(soft ? gain * 0.5 : gain, t0 + 0.02);
    out.gain.setValueAtTime(soft ? gain * 0.5 : gain, t0 + dur * 0.7);
    out.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    out.connect(lp).connect(this.ambienceBed ?? this.ambienceGain);
    for (const mul of [1, 1.26]) {
      const osc = ctx.createOscillator();
      osc.type = "square";
      osc.frequency.value = base * mul;
      osc.connect(out);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }
  }

  private distantConstruction() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(90, t0 + i * 0.45);
      osc.frequency.exponentialRampToValueAtTime(42, t0 + i * 0.45 + 0.28);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0 + i * 0.45);
      g.gain.exponentialRampToValueAtTime(0.09, t0 + i * 0.45 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.45 + 0.32);
      osc.connect(g).connect(this.ambienceBed ?? this.ambienceGain);
      osc.start(t0 + i * 0.45);
      osc.stop(t0 + i * 0.45 + 0.36);
    }
  }

  private footstepsCrowd() {
    if (!this.ctx || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const n = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const t0 = ctx.currentTime + i * (0.24 + Math.random() * 0.14);
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = 420 + Math.random() * 280;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07);
      src.connect(f).connect(g).connect(this.ambienceBed ?? this.ambienceGain);
      src.start(t0, Math.random());
      src.stop(t0 + 0.09);
    }
  }

  private windGust() {
    if (!this.ctx || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const dur = 2.5;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(420, t0);
    f.frequency.linearRampToValueAtTime(980, t0 + dur * 0.5);
    f.frequency.linearRampToValueAtTime(360, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.06, t0 + dur * 0.5);
    g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(this.ambienceBed ?? this.ambienceGain);
    src.start(t0, Math.random());
    src.stop(t0 + dur + 0.05);
  }

  private laughCrowd() {
    if (!this.ctx || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = 700 + Math.random() * 500;
      f.Q.value = 3;
      const g = ctx.createGain();
      const s = t0 + i * 0.12;
      g.gain.setValueAtTime(0.0001, s);
      g.gain.linearRampToValueAtTime(0.06, s + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.32);
      src.connect(f).connect(g).connect(this.ambienceBed ?? this.ambienceGain);
      src.start(s, Math.random());
      src.stop(s + 0.36);
    }
  }

  private cupClink(gain = 0.04) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + Math.random() * 0.15;
    const freq = 2200 + Math.random() * 1800;
    this.toneAt({ freq, type: "sine", duration: 0.16, gain, delay: 0, target: this.ambienceBed ?? this.ambienceGain });
    this.toneAt({ freq: freq * 1.48, type: "sine", duration: 0.1, gain: gain * 0.5, delay: 0.005, target: this.ambienceBed ?? this.ambienceGain });
    const osc = ctx.createOscillator();
    osc.frequency.value = freq * 0.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain * 0.4, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
    osc.connect(g).connect(this.ambienceBed ?? this.ambienceGain);
    osc.start(t0);
    osc.stop(t0 + 0.14);
  }

  private doorChime(gain = 0.04) {
    this.toneAt({ freq: 1174.7, type: "sine", duration: 0.6, gain, delay: 0, target: this.ambienceBed ?? this.ambienceGain });
    this.toneAt({ freq: 880, type: "sine", duration: 0.8, gain: gain * 0.8, delay: 0.16, target: this.ambienceBed ?? this.ambienceGain });
  }

  private chimeTone(freq: number, gain = 0.03) {
    this.toneAt({ freq, type: "sine", duration: 1.4, gain, delay: 0, target: this.ambienceBed ?? this.ambienceGain });
    this.toneAt({ freq: freq * 1.5, type: "sine", duration: 1.1, gain: gain * 0.45, delay: 0.12, target: this.ambienceBed ?? this.ambienceGain });
  }

  private dataBeep(gain = 0.03) {
    const f = 1400 + Math.floor(Math.random() * 4) * 240;
    this.toneAt({ freq: f, type: "square", duration: 0.05, gain, delay: 0, target: this.ambienceBed ?? this.ambienceGain });
    this.toneAt({ freq: f * 1.25, type: "square", duration: 0.05, gain, delay: 0.09, target: this.ambienceBed ?? this.ambienceGain });
  }

  private bicycleBell(gain = 0.03) {
    this.toneAt({ freq: 2093, type: "sine", duration: 0.35, gain, delay: 0, target: this.ambienceBed ?? this.ambienceGain });
    this.toneAt({ freq: 2093, type: "sine", duration: 0.35, gain, delay: 0.14, target: this.ambienceBed ?? this.ambienceGain });
  }

  private distantSiren() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(620, t0);
    osc.frequency.linearRampToValueAtTime(880, t0 + 0.6);
    osc.frequency.linearRampToValueAtTime(640, t0 + 1.2);
    osc.frequency.linearRampToValueAtTime(860, t0 + 1.8);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.018, t0 + 0.4);
    g.gain.linearRampToValueAtTime(0.0001, t0 + 1.9);
    osc.connect(g).connect(this.ambienceBed ?? this.ambienceGain);
    osc.start(t0);
    osc.stop(t0 + 2);
  }

  private metalClang() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    for (const [f, gv] of [
      [320, 0.05],
      [487, 0.03],
      [911, 0.018],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = "square";
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gv, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5 + Math.random() * 0.2);
      osc.connect(g).connect(this.ambienceBed ?? this.ambienceGain);
      osc.start(t0);
      osc.stop(t0 + 0.75);
    }
  }

  // ------------------------------ SFX core ---------------------------------

  private toneAt(opts: {
    freq: number;
    endFreq?: number;
    type?: OscillatorType;
    duration: number;
    gain?: number;
    delay?: number;
    target?: GainNode;
    attack?: number;
  }) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + (opts.delay ?? 0);
    const osc = ctx.createOscillator();
    osc.type = opts.type ?? "sine";
    osc.frequency.setValueAtTime(opts.freq, t0);
    if (opts.endFreq !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), t0 + opts.duration);
    const g = ctx.createGain();
    const peak = opts.gain ?? 0.2;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + (opts.attack ?? 0.012));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.duration);
    osc.connect(g).connect(opts.target ?? this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + opts.duration + 0.05);
  }

  private noiseAt(
    duration: number,
    freq: number,
    gain: number,
    opts: { type?: BiquadFilterType; q?: number; delay?: number; target?: GainNode; sweepTo?: number } = {}
  ) {
    if (!this.ctx || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = opts.type ?? "bandpass";
    filter.frequency.setValueAtTime(freq, t0);
    if (opts.sweepTo) filter.frequency.exponentialRampToValueAtTime(opts.sweepTo, t0 + duration);
    filter.Q.value = opts.q ?? 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0002, gain), t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter).connect(g).connect(opts.target ?? this.sfxGain);
    src.start(t0, Math.random());
    src.stop(t0 + duration + 0.02);
  }

  // ------------------------------ UI SFX -----------------------------------

  click() {
    this.toneAt({ freq: 880, endFreq: 660, type: "triangle", duration: 0.06, gain: 0.08 });
    this.noiseAt(0.02, 3200, 0.02, { type: "highpass" });
  }
  hover() {
    this.toneAt({ freq: 1200, endFreq: 1120, type: "sine", duration: 0.035, gain: 0.03 });
  }
  confirm() {
    this.toneAt({ freq: 660, type: "triangle", duration: 0.1, gain: 0.1 });
    this.toneAt({ freq: 990, type: "triangle", duration: 0.16, gain: 0.09, delay: 0.07 });
  }
  cancel() {
    this.toneAt({ freq: 420, endFreq: 280, type: "triangle", duration: 0.12, gain: 0.08 });
  }
  open() {
    this.toneAt({ freq: 520, endFreq: 800, type: "sine", duration: 0.13, gain: 0.065 });
    this.noiseAt(0.12, 900, 0.025, { type: "bandpass", sweepTo: 2200 });
  }
  close() {
    this.toneAt({ freq: 720, endFreq: 440, type: "sine", duration: 0.13, gain: 0.065 });
    this.noiseAt(0.1, 1800, 0.02, { type: "bandpass", sweepTo: 700 });
  }
  error() {
    this.toneAt({ freq: 180, endFreq: 140, type: "sawtooth", duration: 0.2, gain: 0.07 });
    this.toneAt({ freq: 150, endFreq: 120, type: "sawtooth", duration: 0.2, gain: 0.05, delay: 0.11 });
  }
  notification() {
    this.toneAt({ freq: 740, type: "sine", duration: 0.12, gain: 0.06 });
    this.toneAt({ freq: 988, type: "sine", duration: 0.2, gain: 0.06, delay: 0.09 });
  }
  toast(icon?: string) {
    // distinct notification tones by category
    if (icon === "wallet" || icon === "money" || icon === "trending-up") {
      this.cash();
      return;
    }
    if (icon === "heart" || icon === "users") {
      this.toneAt({ freq: 659.25, type: "sine", duration: 0.22, gain: 0.055 });
      this.toneAt({ freq: 880, type: "sine", duration: 0.3, gain: 0.055, delay: 0.1 });
      return;
    }
    this.notification();
  }

  // -------------------------- Movement & world SFX -------------------------

  footstep(surface: FootstepSurface = "outdoor") {
    switch (surface) {
      case "marble":
      case "tile":
        // crisp heel click + bright room tap
        this.noiseAt(0.045, surface === "marble" ? 2400 : 1700, 0.05, { type: "bandpass", q: 3 });
        this.toneAt({ freq: surface === "marble" ? 420 : 300, endFreq: 180, type: "triangle", duration: 0.04, gain: 0.035 });
        break;
      case "wood":
        this.noiseAt(0.055, 460, 0.07, { type: "lowpass" });
        this.toneAt({ freq: 150, endFreq: 92, type: "triangle", duration: 0.06, gain: 0.055 });
        break;
      case "carpet":
        this.noiseAt(0.07, 280, 0.035, { type: "lowpass" });
        break;
      case "wet":
        this.noiseAt(0.085, 950, 0.075, { type: "bandpass", q: 0.8, sweepTo: 1900 });
        this.noiseAt(0.06, 260, 0.05, { type: "lowpass" });
        break;
      case "concrete":
      case "outdoor":
        this.noiseAt(0.07, 340, 0.075, { type: "lowpass" });
        this.noiseAt(0.035, 1500, 0.025, { type: "bandpass" });
        break;
      case "indoor":
      default:
        this.noiseAt(0.05, 700, 0.05, { type: "bandpass", q: 1.4 });
        break;
    }
  }
  jump() {
    this.toneAt({ freq: 240, endFreq: 440, type: "sine", duration: 0.16, gain: 0.075 });
    this.noiseAt(0.12, 700, 0.03, { type: "bandpass", sweepTo: 1600 });
  }
  land() {
    this.noiseAt(0.1, 170, 0.1, { type: "lowpass" });
    this.toneAt({ freq: 90, endFreq: 55, type: "sine", duration: 0.1, gain: 0.07 });
  }
  doorOpen() {
    this.noiseAt(0.34, 260, 0.075, { type: "lowpass", sweepTo: 620 });
    this.toneAt({ freq: 140, endFreq: 96, type: "triangle", duration: 0.22, gain: 0.05 });
    this.toneAt({ freq: 1320, type: "sine", duration: 0.1, gain: 0.02, delay: 0.06 });
  }
  doorClose() {
    this.noiseAt(0.16, 170, 0.11, { type: "lowpass" });
    this.toneAt({ freq: 120, endFreq: 64, type: "triangle", duration: 0.16, gain: 0.07 });
    this.noiseAt(0.04, 1900, 0.03, { type: "bandpass", delay: 0.05 });
  }
  elevator() {
    // arrival chime + door slide
    this.toneAt({ freq: 987.77, type: "sine", duration: 0.55, gain: 0.1 });
    this.toneAt({ freq: 783.99, type: "sine", duration: 0.75, gain: 0.09, delay: 0.2 });
    this.noiseAt(0.6, 260, 0.04, { type: "lowpass", delay: 0.35, sweepTo: 520 });
  }
  elevatorMove() {
    this.noiseAt(0.9, 120, 0.05, { type: "lowpass", sweepTo: 180 });
    this.toneAt({ freq: 70, endFreq: 110, type: "sine", duration: 0.9, gain: 0.035 });
  }
  keyboard(keys = 6) {
    this.keyboardBurst(keys, 0.055, false);
  }
  mouseClick(gain = 0.05, ambient = false) {
    if (!this.ctx) return;
    const target = ambient ? this.ambienceBed ?? this.ambienceGain : this.sfxGain;
    this.toneAt({ freq: 1900, endFreq: 1200, type: "square", duration: 0.018, gain: gain * 0.5, target });
    this.noiseAt(0.02, 3600, gain, { type: "highpass", target });
  }
  paperRustle(gain = 0.05) {
    this.noiseAt(0.3, 2800, gain, { type: "highpass", sweepTo: 1600 });
    this.noiseAt(0.18, 1400, gain * 0.6, { type: "bandpass", delay: 0.12 });
  }
  printerSound(gain = 0.05) {
    if (!this.ctx) return;
    const target = this.ambienceBed ?? this.ambienceGain;
    this.noiseAt(0.9, 380, gain, { type: "bandpass", q: 2, target });
    for (let i = 0; i < 5; i++) this.toneAt({ freq: 240, endFreq: 180, type: "square", duration: 0.05, gain: gain * 0.3, delay: i * 0.16, target });
  }
  coffeeMachine(gain = 0.05) {
    const target = this.ambienceBed ?? this.ambienceGain;
    this.noiseAt(1.0, 1500, gain, { type: "bandpass", q: 1.2, sweepTo: 900, target });
    this.toneAt({ freq: 120, endFreq: 80, type: "sawtooth", duration: 0.9, gain: gain * 0.4, target });
  }
  waterPour() {
    this.noiseAt(0.55, 1300, 0.055, { type: "bandpass", sweepTo: 700 });
    for (let i = 0; i < 3; i++) this.toneAt({ freq: 420 + i * 120, endFreq: 700 + i * 90, type: "sine", duration: 0.09, gain: 0.025, delay: 0.1 + i * 0.13 });
  }
  phoneRing(gain = 0.03) {
    const target = this.ambienceBed ?? this.ambienceGain;
    for (let i = 0; i < 2; i++) {
      this.toneAt({ freq: 1040, type: "sine", duration: 0.18, gain, delay: i * 0.34, target });
      this.toneAt({ freq: 1300, type: "sine", duration: 0.18, gain, delay: i * 0.34 + 0.11, target });
    }
  }
  chairRoll(gain = 0.03) {
    this.noiseAt(0.34, 240, gain, { type: "lowpass", sweepTo: 380, target: this.ambienceBed ?? this.ambienceGain });
  }

  // -------------------------- Gameplay / rewards ---------------------------

  chime() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this.toneAt({ freq: f, type: "triangle", duration: 0.42, gain: 0.11, delay: i * 0.09 }));
  }
  objectiveComplete() {
    this.toneAt({ freq: 880, type: "triangle", duration: 0.14, gain: 0.09 });
    this.toneAt({ freq: 1174.66, type: "triangle", duration: 0.22, gain: 0.085, delay: 0.09 });
  }
  missionAccept() {
    // pen click + rising confirm motif
    this.noiseAt(0.03, 2600, 0.05, { type: "bandpass" });
    this.toneAt({ freq: 523.25, type: "sine", duration: 0.22, gain: 0.09, delay: 0.06 });
    this.toneAt({ freq: 783.99, type: "sine", duration: 0.3, gain: 0.085, delay: 0.17 });
  }
  missionComplete() {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) =>
      this.toneAt({ freq: f, type: "triangle", duration: 0.6, gain: 0.125, delay: i * 0.11, target: this.musicGain })
    );
    this.toneAt({ freq: 130.81, type: "sine", duration: 1.4, gain: 0.08, target: this.musicGain });
  }
  missionFailed() {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((f, i) => this.toneAt({ freq: f, type: "sawtooth", duration: 0.5, gain: 0.05, delay: i * 0.16, target: this.musicGain }));
    this.noiseAt(0.6, 140, 0.06, { type: "lowpass" });
  }
  achievement() {
    const notes = [659.25, 830.61, 987.77, 1318.51];
    notes.forEach((f, i) => {
      this.toneAt({ freq: f, type: "triangle", duration: 0.55, gain: 0.1, delay: i * 0.08, target: this.musicGain });
      this.toneAt({ freq: f * 2, type: "sine", duration: 0.35, gain: 0.035, delay: i * 0.08 + 0.02 });
    });
  }
  levelUp() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, i) => this.toneAt({ freq: f, type: "triangle", duration: 0.45, gain: 0.1, delay: i * 0.07, target: this.musicGain }));
    this.noiseAt(0.5, 5000, 0.025, { type: "highpass", sweepTo: 9000, delay: 0.1 });
  }
  promotion() {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((f, i) => {
      this.toneAt({ freq: f, type: "triangle", duration: 0.7, gain: 0.11, delay: i * 0.1, target: this.musicGain });
      this.toneAt({ freq: f / 2, type: "sine", duration: 0.7, gain: 0.05, delay: i * 0.1, target: this.musicGain });
    });
  }
  salary() {
    this.cash();
    this.toneAt({ freq: 1567.98, type: "triangle", duration: 0.3, gain: 0.06, delay: 0.16 });
  }
  cash() {
    // till drawer + coin ring
    this.noiseAt(0.16, 620, 0.06, { type: "bandpass", q: 2 });
    this.toneAt({ freq: 1318.5, type: "square", duration: 0.07, gain: 0.045, delay: 0.05 });
    this.toneAt({ freq: 1760, type: "square", duration: 0.18, gain: 0.045, delay: 0.12 });
    this.toneAt({ freq: 2637, type: "sine", duration: 0.22, gain: 0.035, delay: 0.16 });
  }
  cardSwipe() {
    this.noiseAt(0.22, 2200, 0.05, { type: "bandpass", sweepTo: 1400 });
    this.toneAt({ freq: 1174.66, type: "sine", duration: 0.14, gain: 0.06, delay: 0.22 });
    this.toneAt({ freq: 1567.98, type: "sine", duration: 0.2, gain: 0.06, delay: 0.32 });
  }
  correct() {
    this.toneAt({ freq: 587.33, type: "triangle", duration: 0.16, gain: 0.1 });
    this.toneAt({ freq: 880, type: "triangle", duration: 0.28, gain: 0.1, delay: 0.1 });
  }
  wrong() {
    this.toneAt({ freq: 220, endFreq: 164.81, type: "sawtooth", duration: 0.26, gain: 0.06 });
    this.toneAt({ freq: 164.81, endFreq: 123.47, type: "sawtooth", duration: 0.24, gain: 0.045, delay: 0.16 });
  }
  whoosh() {
    // scene transition: airy sweep with a low thump
    this.noiseAt(0.55, 900, 0.055, { type: "bandpass", sweepTo: 240, q: 0.9 });
    this.toneAt({ freq: 90, endFreq: 55, type: "sine", duration: 0.35, gain: 0.06 });
  }
  thunder() {
    this.noiseAt(1.6, 90, 0.14, { type: "lowpass", sweepTo: 45 });
    this.noiseAt(0.5, 700, 0.04, { type: "lowpass", delay: 0.04 });
  }

  voiceBlip(pitch = 1, timbre: "warm" | "crisp" | "deep" | "bright" | "dry" = "warm") {
    const base = 190 * pitch;
    const type: OscillatorType = timbre === "deep" ? "sawtooth" : timbre === "crisp" || timbre === "bright" ? "square" : "triangle";
    const jitter = 0.92 + Math.random() * 0.16;
    const g = timbre === "deep" ? 0.05 : timbre === "dry" ? 0.032 : 0.042;
    this.toneAt({
      freq: base * jitter,
      endFreq: base * jitter * 0.86,
      type,
      duration: timbre === "crisp" ? 0.04 : 0.06,
      gain: g,
      target: this.voiceGain,
    });
  }

  // ------------------------------ Music ------------------------------------

  setMusic(mood: MusicMood) {
    if (this.currentMood === mood) return;
    this.currentMood = mood;
    this.musicGeneration++;
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (!this.ctx || !mood) {
      this.stopPads();
      return;
    }
    const ctx = this.ctx;
    const profile = MUSIC_PROFILES[mood];
    this.musicStep = 0;
    this.musicChordIdx = 0;
    this.stopPads();

    const startPad = () => {
      const chord = profile.chords[this.musicChordIdx % profile.chords.length];
      const bright = mood === "triumph" || mood === "promotion" || mood === "success";
      const mix = bright ? 0.28 : 0.18;
      for (const semi of chord) {
        for (const detune of [-4, 5]) {
          const osc = ctx.createOscillator();
          osc.type = profile.padType;
          osc.frequency.value = profile.root * Math.pow(2, semi / 12) * (detune < 0 ? 0.5 : 0.5);
          osc.detune.setValueAtTime(detune + Math.random() * 3, ctx.currentTime);
          const lp = ctx.createBiquadFilter();
          lp.type = "lowpass";
          lp.frequency.value = bright ? 1500 : mood === "tense" || mood === "crisis" || mood === "politics" ? 620 : 980;
          const g = ctx.createGain();
          const start = ctx.currentTime;
          const dur = (profile.stepMs * 8) / 1000 + 0.6;
          g.gain.setValueAtTime(0.0001, start);
          g.gain.linearRampToValueAtTime(profile.padGain * mix, start + dur * 0.35);
          g.gain.linearRampToValueAtTime(0.0001, start + dur);
          osc.connect(lp).connect(g).connect(this.musicGain);
          osc.start(start);
          osc.stop(start + dur + 0.1);
          this.padNodes.push({ osc, gain: g, stopAt: start + dur });
        }
      }
    };

    startPad();

    const generation = this.musicGeneration;
    const pattern = profile.pattern;
    const scale = profile.scale;

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== "running" || this.currentMood !== mood || this.musicGeneration !== generation) return;
      const step = this.musicStep;
      const idx = pattern[step % pattern.length];
      const chord = profile.chords[this.musicChordIdx % profile.chords.length];
      const semi = scale[idx % scale.length];
      const freq = profile.root * Math.pow(2, semi / 12) * profile.octave;
      const t0 = ctx.currentTime;

      // melody note
      const osc = ctx.createOscillator();
      osc.type = profile.leadType;
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(profile.gain, t0 + 0.035);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + profile.noteLen);
      osc.connect(g).connect(this.musicGain);
      osc.start(t0);
      osc.stop(t0 + profile.noteLen + 0.05);

      // occasional harmony third for warmth
      if (step % 4 === 2 && mood !== "crisis" && mood !== "tense") {
        this.toneAt({
          freq: profile.root * Math.pow(2, (semi + 4) / 12) * profile.octave,
          type: "sine",
          duration: profile.noteLen * 0.9,
          gain: profile.gain * 0.5,
          delay: 0.02,
          target: this.musicGain,
        });
      }

      // bass pulse on the bar / half-bar
      if (step % 4 === 0) {
        const bassSemi = chord[0] % 12;
        this.toneAt({
          freq: profile.root * 0.5 * Math.pow(2, bassSemi / 12),
          type: profile.percussion === "triumph" ? "triangle" : "sine",
          duration: profile.noteLen * 2.0,
          gain: profile.bassGain,
          delay: 0,
          attack: 0.025,
          target: this.musicGain,
        });
      }

      // light percussion depending on mood
      if (profile.percussion === "tense" && step % 2 === 1) {
        this.noiseAt(0.055, 6200, 0.022, { type: "highpass", target: this.musicGain });
      } else if (profile.percussion === "soft" && step % 4 === 2) {
        this.noiseAt(0.09, 5200, 0.016, { type: "highpass", target: this.musicGain });
      } else if (profile.percussion === "triumph") {
        if (step % 2 === 0) this.noiseAt(0.06, 6800, 0.024, { type: "highpass", target: this.musicGain });
        if (step % 8 === 0) this.toneAt({ freq: 92, endFreq: 46, type: "sine", duration: 0.26, gain: 0.1, target: this.musicGain });
      }

      this.musicStep++;

      // advance chord every 8 steps and refresh the shimmering pad
      if (step > 0 && step % 8 === 0) {
        this.musicChordIdx++;
        // clean expired pads
        this.padNodes = this.padNodes.filter((p) => p.stopAt > ctx.currentTime);
        startPad();
      }
    }, profile.stepMs);
  }

  private stopPads() {
    if (!this.ctx) {
      this.padNodes = [];
      return;
    }
    const now = this.ctx.currentTime;
    for (const p of this.padNodes) {
      try {
        p.gain.gain.cancelScheduledValues(now);
        p.gain.gain.setTargetAtTime(0.0001, now, 0.25);
        p.osc.stop(now + 1.2);
      } catch {
        /* noop */
      }
    }
    this.padNodes = [];
  }

  stopMusic() {
    this.setMusic(null);
  }

  stopAll() {
    this.setAmbience(null);
    this.setMusic(null);
  }
}

export const audio = new AudioEngine();

export type { FootstepSurface };

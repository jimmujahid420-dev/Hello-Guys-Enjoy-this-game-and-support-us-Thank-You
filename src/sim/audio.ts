/**
 * Procedural Web Audio synthesizer for Dhaka Metro Rail Simulator.
 * Zero external audio assets required.
 */
export class MetroAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Traction motor inverter hum
  private motorOsc1: OscillatorNode | null = null;
  private motorOsc2: OscillatorNode | null = null;
  private motorGain: GainNode | null = null;

  // Pneumatic air-brake hiss loop
  private brakeGain: GainNode | null = null;
  private brakeFilter: BiquadFilterNode | null = null;

  // Metallic wheel/rail brake screech loop
  private screechOsc1: OscillatorNode | null = null;
  private screechOsc2: OscillatorNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;

  // Dual-tone pneumatic metro horn
  private hornGain: GainNode | null = null;
  private hornOsc1: OscillatorNode | null = null;
  private hornOsc2: OscillatorNode | null = null;

  // Rhythmic rail joint state ("jhok-jhok / clackety-clack")
  private clackTimer = 0;
  private wasBraking = false;
  private screechPhase = 0;
  private muted = false;
  private initialized = false;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.48;
      this.masterGain.connect(this.ctx.destination);

      // Shared white noise buffer for air-brake hiss, release puffs & rail clacks
      const bufferSize = Math.floor(this.ctx.sampleRate * 1.5);
      this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Continuous traction motor inverter hum
      this.motorGain = this.ctx.createGain();
      this.motorGain.gain.value = 0;
      const motorFilter = this.ctx.createBiquadFilter();
      motorFilter.type = 'lowpass';
      motorFilter.frequency.value = 720;
      this.motorGain.connect(motorFilter);
      motorFilter.connect(this.masterGain);

      this.motorOsc1 = this.ctx.createOscillator();
      this.motorOsc1.type = 'triangle';
      this.motorOsc1.frequency.value = 75;
      this.motorOsc1.connect(this.motorGain);
      this.motorOsc1.start();

      this.motorOsc2 = this.ctx.createOscillator();
      this.motorOsc2.type = 'sine';
      this.motorOsc2.frequency.value = 195;
      this.motorOsc2.connect(this.motorGain);
      this.motorOsc2.start();

      // Pneumatic air-brake hiss noise loop
      const noiseSrc = this.ctx.createBufferSource();
      noiseSrc.buffer = this.noiseBuffer;
      noiseSrc.loop = true;
      this.brakeFilter = this.ctx.createBiquadFilter();
      this.brakeFilter.type = 'bandpass';
      this.brakeFilter.frequency.value = 2600;
      this.brakeFilter.Q.value = 1.2;
      this.brakeGain = this.ctx.createGain();
      this.brakeGain.gain.value = 0;
      noiseSrc.connect(this.brakeFilter);
      this.brakeFilter.connect(this.brakeGain);
      this.brakeGain.connect(this.masterGain);
      noiseSrc.start();

      // Metallic wheel/disc brake screech loop (dual detuned high-frequency oscillators)
      this.screechFilter = this.ctx.createBiquadFilter();
      this.screechFilter.type = 'bandpass';
      this.screechFilter.frequency.value = 2250;
      this.screechFilter.Q.value = 7.5;
      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;
      this.screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.masterGain);

      this.screechOsc1 = this.ctx.createOscillator();
      this.screechOsc1.type = 'sawtooth';
      this.screechOsc1.frequency.value = 2120;
      this.screechOsc1.connect(this.screechFilter);
      this.screechOsc1.start();

      this.screechOsc2 = this.ctx.createOscillator();
      this.screechOsc2.type = 'triangle';
      this.screechOsc2.frequency.value = 2390;
      this.screechOsc2.connect(this.screechFilter);
      this.screechOsc2.start();

      // Dual-tone pneumatic metro horn
      this.hornGain = this.ctx.createGain();
      this.hornGain.gain.value = 0;
      const hornFilter = this.ctx.createBiquadFilter();
      hornFilter.type = 'lowpass';
      hornFilter.frequency.value = 1150;
      this.hornGain.connect(hornFilter);
      hornFilter.connect(this.masterGain);

      this.hornOsc1 = this.ctx.createOscillator();
      this.hornOsc1.type = 'sawtooth';
      this.hornOsc1.frequency.value = 311; // Eb4
      this.hornOsc1.connect(this.hornGain);
      this.hornOsc1.start();

      this.hornOsc2 = this.ctx.createOscillator();
      this.hornOsc2.type = 'sawtooth';
      this.hornOsc2.frequency.value = 370; // F#4
      this.hornOsc2.connect(this.hornGain);
      this.hornOsc2.start();

      this.initialized = true;
    } catch {
      // Audio unavailable
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.48, this.ctx.currentTime, 0.05);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateContinuous(
    dt: number,
    speedKmh: number,
    throttle: number,
    brake: number,
    hornActive: boolean,
    emergencyBrake = false,
  ): void {
    if (
      !this.initialized ||
      !this.ctx ||
      !this.motorGain ||
      !this.brakeGain ||
      !this.hornGain
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    const speedRatio = Math.min(1, speedKmh / 100);
    const activeBrake = emergencyBrake ? 1 : brake;

    // Traction motor whine tracks speed & load
    if (this.motorOsc1 && this.motorOsc2) {
      const f1 = 62 + speedRatio * 155;
      const f2 = 155 + speedRatio * 560 + (speedRatio > 0.02 ? throttle * 110 : 0);
      this.motorOsc1.frequency.setTargetAtTime(f1, now, 0.07);
      this.motorOsc2.frequency.setTargetAtTime(f2, now, 0.07);
      const targetMotorGain =
        speedKmh < 0.4 && throttle < 0.05
          ? 0.0
          : 0.04 + speedRatio * 0.145 + throttle * 0.09;
      this.motorGain.gain.setTargetAtTime(targetMotorGain, now, 0.08);
    }

    // Pneumatic air-brake hiss proportional to braking & speed
    const brakingNow = activeBrake > 0.16 && speedKmh > 1.2;
    const targetBrakeHiss = brakingNow
      ? Math.min(0.28, activeBrake * (emergencyBrake ? 0.28 : 0.2) * (0.45 + speedRatio * 0.55))
      : 0;
    this.brakeGain.gain.setTargetAtTime(targetBrakeHiss, now, 0.06);
    if (this.brakeFilter) {
      const hissFreq = 2100 + activeBrake * 1300 + (emergencyBrake ? 550 : 0);
      this.brakeFilter.frequency.setTargetAtTime(hissFreq, now, 0.08);
    }

    // Metallic wheel/rail brake screech (stronger on hard/emergency braking, fades smoothly to 0 km/h)
    if (this.screechGain && this.screechOsc1 && this.screechOsc2 && this.screechFilter) {
      const screechActive = activeBrake > 0.25 && speedKmh > 4.5;
      if (screechActive) {
        this.screechPhase += dt * (emergencyBrake ? 9.5 : 6.2);
        const wobble = Math.sin(this.screechPhase) * 95 + Math.cos(this.screechPhase * 2.3) * 45;
        const speedFade = Math.min(1, (speedKmh - 4.5) / 18) * (1 - speedRatio * 0.28);
        const intensity = (activeBrake - 0.22) * (emergencyBrake ? 0.075 : 0.042) * speedFade;
        this.screechOsc1.frequency.setTargetAtTime(1960 + wobble + speedRatio * 240, now, 0.05);
        this.screechOsc2.frequency.setTargetAtTime(2440 - wobble * 0.7 + speedRatio * 260, now, 0.05);
        this.screechFilter.frequency.setTargetAtTime(2150 + wobble * 0.5, now, 0.06);
        this.screechGain.gain.setTargetAtTime(Math.max(0, intensity), now, 0.07);
      } else {
        this.screechGain.gain.setTargetAtTime(0, now, 0.08);
      }
    }

    // Trigger one-shot pneumatic air release puff when releasing brakes or coming to a stop
    if (this.wasBraking && (!brakingNow || speedKmh <= 1.2) && !this.muted) {
      this.playAirRelease(emergencyBrake ? 0.22 : 0.14);
    }
    this.wasBraking = brakingNow;

    // Horn
    this.hornGain.gain.setTargetAtTime(hornActive ? 0.28 : 0, now, 0.035);

    // Rhythmic authentic rail-track running sound ("jhok-jhok / clackety-clack" double bogie beat)
    if (speedKmh > 4.5 && !this.muted) {
      // Scale joint interval inversely with speed for realistic acceleration feel
      const interval = Math.max(0.24, Math.min(1.65, 11.5 / Math.max(6.5, speedKmh)));
      this.clackTimer += dt;
      if (this.clackTimer >= interval) {
        this.clackTimer -= interval;
        const vol = 0.055 + speedRatio * 0.09;
        const pitchScale = 0.88 + speedRatio * 0.36;
        // Front axle then trailing bogie axle ~0.075s–0.14s later
        const bogieGap = Math.max(0.065, Math.min(0.145, interval * 0.27));
        this.playBogieClack(vol, pitchScale, 0);
        this.playBogieClack(vol * 0.84, pitchScale * 1.07, bogieGap);
      }
    } else {
      this.clackTimer = 0;
    }
  }

  private playBogieClack(volume: number, pitchScale: number, delaySec: number): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime + delaySec;

    // Woody/concrete viaduct thud ("jhok")
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(162 * pitchScale, t);
    osc.frequency.exponentialRampToValueAtTime(48 * pitchScale, t + 0.055);
    oscGain.gain.setValueAtTime(volume, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.07);

    // Crisp steel rail-joint transient ("clack")
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1150 * pitchScale, t);
      bp.Q.value = 2.6;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(volume * 0.55, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.036);
      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.masterGain);
      nSrc.start(t);
      nSrc.stop(t + 0.042);
    }
  }

  public playAirRelease(volume = 0.16): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) {
      return;
    }
    const now = this.ctx.currentTime;
    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(3200, now);
    hp.frequency.exponentialRampToValueAtTime(1400, now + 0.28);
    hp.Q.value = 0.9;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    nSrc.connect(hp);
    hp.connect(gain);
    gain.connect(this.masterGain);
    nSrc.start(now);
    nSrc.stop(now + 0.36);
  }

  public playDoorChime(opening: boolean): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = opening ? [587.33, 440] : [440, 587.33, 523.25];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.19;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.2, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playStationChime(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 659.25];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.21;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  public playEmergencyBrakeChime(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.playAirRelease(0.24);
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.14;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(880, t);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.12);
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}

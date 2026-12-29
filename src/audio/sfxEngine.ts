import type { CustomSynthSfxSpec, SfxId } from "../types/editor";

export const BUILTIN_SFX_URLS: Partial<Record<SfxId, string>> = {
  mp3_wow: "/assets/aistudio/wow-121578-1_eb2898e0.mp3",
  mp3_wasted: "/assets/aistudio/wasted_fb7d5fa3.mp3",
  mp3_suspence: "/assets/aistudio/suspence_c17e9215.mp3",
  mp3_stomp_logo: "/assets/aistudio/stomp-logo-147151_35fccea4.mp3",
  mp3_sneaky: "/assets/aistudio/sneaky_f0ae66f8.mp3",
  mp3_scream: "/assets/aistudio/scream-121575_96794cd4.mp3",
  mp3_sad_violin: "/assets/aistudio/sad-violin_2675c456.mp3",
  mp3_sad_piano: "/assets/aistudio/sad-piano_8fd3b8fe.mp3",
  mp3_run: "/assets/aistudio/run_9f9ad952.mp3",
  mp3_party_time: "/assets/aistudio/party-time_04bf95df.mp3",
  mp3_investigation: "/assets/aistudio/investigation_bfabd8e2.mp3",
  mp3_fun_play: "/assets/aistudio/fun-play_27ade6f7.mp3",
  mp3_fun_thinking: "/assets/aistudio/fun-thining_8196f28c.mp3",
  mp3_fail: "/assets/aistudio/fail_f050f2c8.mp3",
  mp3_crickets: "/assets/aistudio/crickets_d2b95003.mp3",
};

export function createNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

/**
 * Schedules a procedural SFX onto any live AudioContext or OfflineAudioContext
 * so real-time preview and offline MP4 export produce identical sound effects.
 */
export function scheduleSfxOnContext(
  ctx: BaseAudioContext,
  destination: AudioNode,
  noiseBuffer: AudioBuffer,
  id: SfxId,
  startTime: number,
  volume = 0.8,
  durationScale = 1,
  synthSpec?: CustomSynthSfxSpec
) {
  const out = destination;
  const now = Math.max(0, startTime);
  const gainScale = Math.max(0.05, Math.min(1.2, volume));
  const ds = Math.max(0.45, Math.min(2.2, durationScale || 1));

  switch (id) {
    case "whoosh": {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 1.8;
      filter.frequency.setValueAtTime(180, now);
      filter.frequency.exponentialRampToValueAtTime(2400, now + 0.19 * ds);
      filter.frequency.exponentialRampToValueAtTime(320, now + 0.44 * ds);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.55 * gainScale, now + 0.16 * ds);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.46 * ds);
      src.connect(filter).connect(g).connect(out);
      src.start(now);
      src.stop(now + 0.48 * ds);
      break;
    }

    case "boom": {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.65 * ds);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.95 * gainScale, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.88 * ds);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.9 * ds);

      const sub = ctx.createOscillator();
      sub.type = "triangle";
      sub.frequency.setValueAtTime(82, now);
      sub.frequency.exponentialRampToValueAtTime(28, now + 0.25 * ds);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.5 * gainScale, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.28 * ds);
      sub.connect(sg).connect(out);
      sub.start(now);
      sub.stop(now + 0.3 * ds);
      break;
    }

    case "bass_drop": {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(29, now + 1.15 * ds);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(1.0 * gainScale, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.32 * ds);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 1.35 * ds);

      // Harmonic punch layer
      const punch = ctx.createOscillator();
      punch.type = "sawtooth";
      punch.frequency.setValueAtTime(110, now);
      punch.frequency.exponentialRampToValueAtTime(36, now + 0.45 * ds);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(620, now);
      lp.frequency.exponentialRampToValueAtTime(95, now + 0.45 * ds);
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(0.32 * gainScale, now);
      pg.gain.exponentialRampToValueAtTime(0.001, now + 0.48 * ds);
      punch.connect(lp).connect(pg).connect(out);
      punch.start(now);
      punch.stop(now + 0.5 * ds);
      break;
    }

    case "cinematic_impact": {
      // Sub hit
      const sub = ctx.createOscillator();
      sub.type = "sine";
      sub.frequency.setValueAtTime(115, now);
      sub.frequency.exponentialRampToValueAtTime(30, now + 1.3 * ds);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.95 * gainScale, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 1.6 * ds);
      sub.connect(sg).connect(out);
      sub.start(now);
      sub.stop(now + 1.64 * ds);

      // Low-pass filtered trailer noise tail
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(2200, now);
      lp.frequency.exponentialRampToValueAtTime(180, now + 1.45 * ds);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.55 * gainScale, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 1.55 * ds);
      n.connect(lp).connect(ng).connect(out);
      n.start(now);
      n.stop(now + 1.6 * ds);

      // Metallic fifth ring
      [146.83, 220].forEach((freq) => {
        const o = ctx.createOscillator();
        o.type = "triangle";
        o.frequency.setValueAtTime(freq, now);
        o.frequency.exponentialRampToValueAtTime(freq * 0.94, now + 1.1 * ds);
        const og = ctx.createGain();
        og.gain.setValueAtTime(0.16 * gainScale, now);
        og.gain.exponentialRampToValueAtTime(0.001, now + 1.15 * ds);
        o.connect(og).connect(out);
        o.start(now);
        o.stop(now + 1.2 * ds);
      });
      break;
    }

    case "dramatic_hit": {
      const freqs = [98, 146.83, 196];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 0 ? "sawtooth" : "triangle";
        osc.frequency.setValueAtTime(f * 1.03, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + 0.95 * ds);
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(1600, now);
        lp.frequency.exponentialRampToValueAtTime(260, now + 0.95 * ds);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime((idx === 0 ? 0.36 : 0.24) * gainScale, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.05 * ds);
        osc.connect(lp).connect(g).connect(out);
        osc.start(now);
        osc.stop(now + 1.08 * ds);
      });
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(750, now);
      bp.Q.value = 0.8;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.45 * gainScale, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.35 * ds);
      n.connect(bp).connect(ng).connect(out);
      n.start(now);
      n.stop(now + 0.38 * ds);
      break;
    }

    case "riser": {
      const dur = 1.75 * ds;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 2.4;
      bp.frequency.setValueAtTime(220, now);
      bp.frequency.exponentialRampToValueAtTime(3600, now + dur);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.exponentialRampToValueAtTime(0.42 * gainScale, now + dur * 0.94);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.04);
      src.connect(bp).connect(ng).connect(out);
      src.start(now);
      src.stop(now + dur + 0.06);

      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(85, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + dur);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(300, now);
      lp.frequency.exponentialRampToValueAtTime(2800, now + dur);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.001, now);
      og.gain.exponentialRampToValueAtTime(0.24 * gainScale, now + dur * 0.93);
      og.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.04);
      osc.connect(lp).connect(og).connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.06);
      break;
    }

    case "pop": {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.065 * ds);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.18 * ds);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.55 * gainScale, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24 * ds);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.26 * ds);
      break;
    }

    case "badumtss": {
      const tom = (t: number, f1: number, f2: number) => {
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f1, t);
        osc.frequency.exponentialRampToValueAtTime(f2, t + 0.16 * ds);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.65 * gainScale, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.18 * ds);
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.2 * ds);
      };
      tom(now, 190, 95);
      tom(now + 0.18 * ds, 155, 72);

      const cym = ctx.createBufferSource();
      cym.buffer = noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 5200;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.001, now + 0.36 * ds);
      cg.gain.linearRampToValueAtTime(0.42 * gainScale, now + 0.38 * ds);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 1.1 * ds);
      cym.connect(hp).connect(cg).connect(out);
      cym.start(now + 0.36 * ds);
      cym.stop(now + 1.12 * ds);
      break;
    }

    case "funny_boing": {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.22 * ds);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.62 * ds);
      lfo.frequency.value = 18;
      lfoGain.gain.setValueAtTime(65, now);
      lfoGain.gain.exponentialRampToValueAtTime(8, now + 0.62 * ds);
      lfo.connect(lfoGain).connect(osc.frequency);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.55 * gainScale, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.64 * ds);
      osc.connect(g).connect(out);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.66 * ds);
      lfo.stop(now + 0.66 * ds);
      break;
    }

    case "record_scratch": {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 3.2;
      bp.frequency.setValueAtTime(2600, now);
      bp.frequency.exponentialRampToValueAtTime(420, now + 0.14 * ds);
      bp.frequency.exponentialRampToValueAtTime(1900, now + 0.28 * ds);
      bp.frequency.exponentialRampToValueAtTime(220, now + 0.52 * ds);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.65 * gainScale, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.54 * ds);
      src.connect(bp).connect(g).connect(out);
      src.start(now);
      src.stop(now + 0.56 * ds);
      break;
    }

    case "sad_trombone": {
      const notes = [
        { f: 293.66, t: 0, d: 0.32, slide: 280 },
        { f: 277.18, t: 0.34, d: 0.32, slide: 264 },
        { f: 261.63, t: 0.68, d: 0.32, slide: 248 },
        { f: 246.94, t: 1.02, d: 0.62, slide: 196 },
      ];
      notes.forEach((n) => {
        const start = now + n.t * ds;
        const dur = n.d * ds;
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(n.f, start);
        osc.frequency.exponentialRampToValueAtTime(n.slide, start + dur);
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 980;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.24 * gainScale, start + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, start + dur);
        osc.connect(lp).connect(g).connect(out);
        osc.start(start);
        osc.stop(start + dur + 0.02);
      });
      break;
    }

    case "levelup": {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const t = now + i * 0.085 * ds;
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.32 * gainScale, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.28 * ds);
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.3 * ds);
      });
      break;
    }

    case "glitch_sfx": {
      for (let i = 0; i < 6; i++) {
        const t = now + i * 0.055 * ds;
        const osc = ctx.createOscillator();
        osc.type = "square";
        const pseudo = ((Math.sin(i * 19.7 + 1.3) * 43758.5453) % 1 + 1) % 1;
        osc.frequency.setValueAtTime(220 + pseudo * 1400, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.22 * gainScale, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.045 * ds);
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.05 * ds);
      }
      break;
    }

    case "suspense": {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(62, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 1.25 * ds);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(240, now);
      lp.frequency.exponentialRampToValueAtTime(1600, now + 1.25 * ds);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28 * gainScale, now + 1.15 * ds);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.38 * ds);
      osc.connect(lp).connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 1.4 * ds);
      break;
    }

    case "shutter": {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 3400;
      bp.Q.value = 2.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.65 * gainScale, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      g.gain.setValueAtTime(0.42 * gainScale, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      src.connect(bp).connect(g).connect(out);
      src.start(now);
      src.stop(now + 0.2);
      break;
    }

    case "beep": {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(1000, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.32 * gainScale, now + 0.01);
      g.gain.setValueAtTime(0.32 * gainScale, now + 0.38 * ds);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.44 * ds);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.46 * ds);
      break;
    }

    case "applause": {
      for (let i = 0; i < 18; i++) {
        const pseudo = ((Math.sin(i * 12.9898 + 4.1414) * 43758.5453) % 1 + 1) % 1;
        const t = now + pseudo * 1.1 * ds;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 950 + pseudo * 1800;
        bp.Q.value = 1.4;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.18 * gainScale, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
        src.connect(bp).connect(g).connect(out);
        src.start(t);
        src.stop(t + 0.08);
      }
      break;
    }

    case "crowd_cheer": {
      const dur = 1.9 * ds;
      // Stadium ambient roar bed
      [420, 780, 1280].forEach((freq, idx) => {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.Q.value = idx === 0 ? 0.7 : 1.1;
        bp.frequency.setValueAtTime(freq * 0.85, now);
        bp.frequency.linearRampToValueAtTime(freq * 1.15, now + dur * 0.45);
        bp.frequency.linearRampToValueAtTime(freq * 0.9, now + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime((idx === 0 ? 0.28 : 0.16) * gainScale, now + 0.25 * ds);
        g.gain.setValueAtTime((idx === 0 ? 0.25 : 0.14) * gainScale, now + dur * 0.6);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        src.connect(bp).connect(g).connect(out);
        src.start(now);
        src.stop(now + dur + 0.04);
      });
      // Layered claps
      for (let i = 0; i < 14; i++) {
        const pseudo = ((Math.sin(i * 7.13 + 2.71) * 43758.5453) % 1 + 1) % 1;
        const t = now + pseudo * dur * 0.85;
        const clap = ctx.createBufferSource();
        clap.buffer = noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 1100 + pseudo * 1400;
        bp.Q.value = 1.6;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.14 * gainScale, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
        clap.connect(bp).connect(g).connect(out);
        clap.start(t);
        clap.stop(t + 0.08);
      }
      break;
    }

    case "typewriter": {
      for (let i = 0; i < 4; i++) {
        const t = now + i * 0.065 * ds;
        const osc = ctx.createOscillator();
        osc.type = "square";
        osc.frequency.setValueAtTime(920 - i * 40, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.2 * gainScale, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.03);
      }
      break;
    }

    case "rewind": {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.25 * ds);
      osc.frequency.exponentialRampToValueAtTime(1150, now + 0.5 * ds);
      const lp = ctx.createBiquadFilter();
      lp.type = "bandpass";
      lp.frequency.value = 1200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.25 * gainScale, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.54 * ds);
      osc.connect(lp).connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.56 * ds);
      break;
    }

    case "laugh_track": {
      // Rhythmic comedic laugh bursts ("ha-ha-ha-ha") via formant-filtered noise + pitch wobble
      const bursts = [0, 0.19, 0.37, 0.56, 0.74, 0.94];
      bursts.forEach((off, i) => {
        const t = now + off * ds;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.Q.value = 2.8;
        bp.frequency.setValueAtTime(680 + (i % 2) * 190, t);
        bp.frequency.exponentialRampToValueAtTime(420, t + 0.14 * ds);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime((0.36 - i * 0.03) * gainScale, t + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16 * ds);
        src.connect(bp).connect(g).connect(out);
        src.start(t);
        src.stop(t + 0.18 * ds);

        const o = ctx.createOscillator();
        o.type = "triangle";
        o.frequency.setValueAtTime(340 - i * 16, t);
        o.frequency.exponentialRampToValueAtTime(210 - i * 8, t + 0.12 * ds);
        const og = ctx.createGain();
        og.gain.setValueAtTime(0.001, t);
        og.gain.linearRampToValueAtTime(0.14 * gainScale, t + 0.02);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.14 * ds);
        o.connect(og).connect(out);
        o.start(t);
        o.stop(t + 0.16 * ds);
      });
      break;
    }

    case "gasp_shock": {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 1.9;
      bp.frequency.setValueAtTime(500, now);
      bp.frequency.exponentialRampToValueAtTime(2600, now + 0.24 * ds);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.45 * gainScale, now + 0.16 * ds);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34 * ds);
      src.connect(bp).connect(g).connect(out);
      src.start(now);
      src.stop(now + 0.36 * ds);

      const sting = ctx.createOscillator();
      sting.type = "sawtooth";
      sting.frequency.setValueAtTime(880, now + 0.08 * ds);
      sting.frequency.exponentialRampToValueAtTime(1320, now + 0.22 * ds);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 2200;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.001, now + 0.08 * ds);
      sg.gain.linearRampToValueAtTime(0.16 * gainScale, now + 0.12 * ds);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.42 * ds);
      sting.connect(lp).connect(sg).connect(out);
      sting.start(now + 0.08 * ds);
      sting.stop(now + 0.45 * ds);
      break;
    }

    case "mario_lose_retro": {
      // Original copyright-safe 8-bit chiptune descending fail motif (no copyrighted melody copied)
      const motif = [
        { f: 659.25, t: 0.0, d: 0.11 },
        { f: 622.25, t: 0.12, d: 0.11 },
        { f: 523.25, t: 0.26, d: 0.13 },
        { f: 440.0, t: 0.42, d: 0.13 },
        { f: 349.23, t: 0.58, d: 0.18 },
        { f: 261.63, t: 0.78, d: 0.36 },
      ];
      motif.forEach((n) => {
        const t = now + n.t * ds;
        const d = n.d * ds;
        const osc = ctx.createOscillator();
        osc.type = "square";
        osc.frequency.setValueAtTime(n.f, t);
        if (n.f < 300) {
          osc.frequency.exponentialRampToValueAtTime(130, t + d);
        }
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 2600;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.24 * gainScale, t + 0.012);
        g.gain.setValueAtTime(0.2 * gainScale, t + d * 0.7);
        g.gain.exponentialRampToValueAtTime(0.001, t + d);
        osc.connect(lp).connect(g).connect(out);
        osc.start(t);
        osc.stop(t + d + 0.02);
      });
      break;
    }

    case "whistle_ref": {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      osc.frequency.setValueAtTime(2650, now);
      osc.frequency.linearRampToValueAtTime(2820, now + 0.12 * ds);
      osc.frequency.linearRampToValueAtTime(2580, now + 0.55 * ds);
      lfo.frequency.value = 42;
      lfoGain.gain.value = 140;
      lfo.connect(lfoGain).connect(osc.frequency);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.32 * gainScale, now + 0.025);
      g.gain.setValueAtTime(0.28 * gainScale, now + 0.45 * ds);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.62 * ds);
      osc.connect(g).connect(out);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.65 * ds);
      lfo.stop(now + 0.65 * ds);
      break;
    }

    case "goal_horn": {
      [130.81, 196.0, 261.63].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(f * 0.98, now);
        osc.frequency.linearRampToValueAtTime(f, now + 0.08 * ds);
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(1400, now);
        lp.frequency.exponentialRampToValueAtTime(750, now + 1.55 * ds);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime((idx === 0 ? 0.34 : 0.2) * gainScale, now + 0.06 * ds);
        g.gain.setValueAtTime((idx === 0 ? 0.3 : 0.18) * gainScale, now + 1.15 * ds);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.6 * ds);
        osc.connect(lp).connect(g).connect(out);
        osc.start(now);
        osc.stop(now + 1.65 * ds);
      });
      break;
    }

    case "sad_fail_buzz": {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.linearRampToValueAtTime(125, now + 0.65 * ds);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 650;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.35 * gainScale, now + 0.02);
      g.gain.setValueAtTime(0.32 * gainScale, now + 0.55 * ds);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.72 * ds);
      osc.connect(lp).connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.75 * ds);
      break;
    }

    case "bonk_hit": {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(145, now + 0.18 * ds);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.85 * gainScale, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24 * ds);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.26 * ds);
      break;
    }

    case "punch_hit": {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1800, now);
      lp.frequency.exponentialRampToValueAtTime(190, now + 0.16 * ds);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.7 * gainScale, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.18 * ds);
      src.connect(lp).connect(ng).connect(out);
      src.start(now);
      src.stop(now + 0.2 * ds);

      const thud = ctx.createOscillator();
      thud.type = "triangle";
      thud.frequency.setValueAtTime(160, now);
      thud.frequency.exponentialRampToValueAtTime(42, now + 0.18 * ds);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.8 * gainScale, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.22 * ds);
      thud.connect(tg).connect(out);
      thud.start(now);
      thud.stop(now + 0.24 * ds);
      break;
    }

    case "vinyl_stop": {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.72 * ds);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(2200, now);
      lp.frequency.exponentialRampToValueAtTime(120, now + 0.72 * ds);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.32 * gainScale, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.76 * ds);
      osc.connect(lp).connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.78 * ds);
      break;
    }

    case "airhorn": {
      [0, 0.16, 0.34].forEach((off, i) => {
        const t = now + off * ds;
        const dur = (i === 2 ? 0.58 : 0.13) * ds;
        [370, 466.16, 554.37].forEach((f) => {
          const osc = ctx.createOscillator();
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(f, t);
          const lp = ctx.createBiquadFilter();
          lp.type = "lowpass";
          lp.frequency.value = 2800;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.16 * gainScale, t + 0.01);
          g.gain.exponentialRampToValueAtTime(0.001, t + dur);
          osc.connect(lp).connect(g).connect(out);
          osc.start(t);
          osc.stop(t + dur + 0.02);
        });
      });
      break;
    }

    case "camera_zoom": {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.25 * ds);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28 * gainScale, now + 0.08 * ds);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.32 * ds);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.34 * ds);
      break;
    }

    case "coin_pickup": {
      [987.77, 1318.51].forEach((f, i) => {
        const t = now + i * 0.07 * ds;
        const osc = ctx.createOscillator();
        osc.type = "square";
        osc.frequency.setValueAtTime(f, t);
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 3400;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.2 * gainScale, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, t + (i === 1 ? 0.32 : 0.09) * ds);
        osc.connect(lp).connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.35 * ds);
      });
      break;
    }

    case "victory_fanfare": {
      const notes = [
        { f: 523.25, t: 0, d: 0.14 },
        { f: 659.25, t: 0.15, d: 0.14 },
        { f: 783.99, t: 0.3, d: 0.14 },
        { f: 1046.5, t: 0.46, d: 0.65 },
      ];
      notes.forEach((n) => {
        const t = now + n.t * ds;
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(n.f, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.32 * gainScale, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + n.d * ds);
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + n.d * ds + 0.03);
      });
      break;
    }

    case "countdown_beep": {
      [0, 0.42, 0.84].forEach((off, i) => {
        const t = now + off * ds;
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(i === 2 ? 1320 : 880, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.34 * gainScale, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + (i === 2 ? 0.34 : 0.16) * ds);
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.38 * ds);
      });
      break;
    }

    case "heartbeat": {
      [0, 0.24, 0.9, 1.14].forEach((off, i) => {
        const t = now + off * ds;
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(i % 2 === 0 ? 78 : 62, t);
        osc.frequency.exponentialRampToValueAtTime(32, t + 0.16 * ds);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime((i % 2 === 0 ? 0.75 : 0.5) * gainScale, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.2 * ds);
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.22 * ds);
      });
      break;
    }

    case "censor_multi": {
      [0, 0.16, 0.32].forEach((off) => {
        const t = now + off * ds;
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(1000, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.28 * gainScale, t + 0.008);
        g.gain.setValueAtTime(0.26 * gainScale, t + 0.11 * ds);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.13 * ds);
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.15 * ds);
      });
      break;
    }

    case "evil_laugh_synth": {
      [0, 0.22, 0.44, 0.66, 0.9].forEach((off, i) => {
        const t = now + off * ds;
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        const base = 220 - i * 16;
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base * 0.72, t + 0.16 * ds);
        const lp = ctx.createBiquadFilter();
        lp.type = "bandpass";
        lp.Q.value = 3.2;
        lp.frequency.value = 600 - i * 45;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.32 * gainScale, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.18 * ds);
        osc.connect(lp).connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.2 * ds);
      });
      break;
    }

    case "whoosh_deep": {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.Q.value = 2.4;
      lp.frequency.setValueAtTime(90, now);
      lp.frequency.exponentialRampToValueAtTime(950, now + 0.28 * ds);
      lp.frequency.exponentialRampToValueAtTime(110, now + 0.78 * ds);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.75 * gainScale, now + 0.26 * ds);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.82 * ds);
      src.connect(lp).connect(g).connect(out);
      src.start(now);
      src.stop(now + 0.85 * ds);
      break;
    }

    case "natural_applause": {
      // Multi-layered human hand clap transients + warm room reflection bed
      const clapTimes = [0, 0.04, 0.075, 0.12, 0.155, 0.21, 0.25, 0.31, 0.36, 0.43, 0.49, 0.57, 0.64, 0.73, 0.82, 0.94, 1.08, 1.24];
      clapTimes.forEach((off, i) => {
        const t = now + off * ds;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 1150 + (i % 5) * 280;
        bp.Q.value = 1.6;
        const g = ctx.createGain();
        const peak = (0.16 + (i % 3) * 0.07) * (1 - off / 1.9) * gainScale;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.065 * ds);
        src.connect(bp).connect(g).connect(out);
        src.start(t, (i * 0.09) % 1.2, 0.08 * ds);
      });
      const bed = ctx.createBufferSource();
      bed.buffer = noiseBuffer;
      const bedBp = ctx.createBiquadFilter();
      bedBp.type = "bandpass";
      bedBp.frequency.value = 980;
      bedBp.Q.value = 0.65;
      const bedGain = ctx.createGain();
      bedGain.gain.setValueAtTime(0.001, now);
      bedGain.gain.linearRampToValueAtTime(0.18 * gainScale, now + 0.18 * ds);
      bedGain.gain.exponentialRampToValueAtTime(0.001, now + 1.55 * ds);
      bed.connect(bedBp).connect(bedGain).connect(out);
      bed.start(now);
      bed.stop(now + 1.6 * ds);
      break;
    }

    case "footsteps_gravel": {
      // Four organic weighted crunch footsteps
      [0, 0.36, 0.72, 1.08].forEach((off, i) => {
        const t = now + off * ds;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(750 + (i % 2) * 180, t);
        bp.frequency.exponentialRampToValueAtTime(1950, t + 0.09 * ds);
        bp.Q.value = 1.1;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime((i % 2 === 0 ? 0.36 : 0.28) * gainScale, t + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16 * ds);
        src.connect(bp).connect(g).connect(out);
        src.start(t, (i * 0.23) % 1.0, 0.18 * ds);
      });
      break;
    }

    case "door_knock": {
      // Three warm hollow wooden door knocks
      [0, 0.21, 0.42].forEach((off, i) => {
        const t = now + off * ds;
        const body = ctx.createOscillator();
        body.type = "triangle";
        body.frequency.setValueAtTime(185 - i * 8, t);
        body.frequency.exponentialRampToValueAtTime(92, t + 0.065 * ds);
        const bg = ctx.createGain();
        bg.gain.setValueAtTime(0.001, t);
        bg.gain.linearRampToValueAtTime(0.72 * gainScale, t + 0.004);
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.085 * ds);
        body.connect(bg).connect(out);
        body.start(t);
        body.stop(t + 0.095 * ds);

        const wood = ctx.createBufferSource();
        wood.buffer = noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 460;
        bp.Q.value = 2.8;
        const wg = ctx.createGain();
        wg.gain.setValueAtTime(0.001, t);
        wg.gain.linearRampToValueAtTime(0.32 * gainScale, t + 0.003);
        wg.gain.exponentialRampToValueAtTime(0.001, t + 0.048 * ds);
        wood.connect(bp).connect(wg).connect(out);
        wood.start(t, 0.1 * i, 0.06 * ds);
      });
      break;
    }

    case "page_flip": {
      // Crisp soft paper slide & flip
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = "bandpass";
      hp.Q.value = 1.9;
      hp.frequency.setValueAtTime(1200, now);
      hp.frequency.exponentialRampToValueAtTime(3400, now + 0.11 * ds);
      hp.frequency.exponentialRampToValueAtTime(1600, now + 0.28 * ds);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28 * gainScale, now + 0.035 * ds);
      g.gain.linearRampToValueAtTime(0.42 * gainScale, now + 0.11 * ds);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3 * ds);
      src.connect(hp).connect(g).connect(out);
      src.start(now, 0.2, 0.32 * ds);
      break;
    }

    case "camera_shutter_pro": {
      // Realistic mechanical dual-curtain DSLR shutter snap
      [
        { off: 0, freq: 2400, peak: 0.55, dur: 0.04 },
        { off: 0.065, freq: 1850, peak: 0.42, dur: 0.055 },
      ].forEach((part, idx) => {
        const t = now + part.off * ds;
        const click = ctx.createBufferSource();
        click.buffer = noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = part.freq;
        bp.Q.value = 1.8;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(part.peak * gainScale, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.001, t + part.dur * ds);
        click.connect(bp).connect(g).connect(out);
        click.start(t, idx * 0.17, part.dur * ds + 0.01);
      });
      break;
    }

    case "wind_gust": {
      // Soft atmospheric sweeping wind breeze
      const dur = 1.65 * ds;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = "bandpass";
      lp.Q.value = 1.5;
      lp.frequency.setValueAtTime(190, now);
      lp.frequency.exponentialRampToValueAtTime(640, now + dur * 0.45);
      lp.frequency.exponentialRampToValueAtTime(210, now + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.32 * gainScale, now + dur * 0.42);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(lp).connect(g).connect(out);
      src.start(now, 0.3, dur + 0.05);
      break;
    }

    case "animal_cat_meow": {
      const dur = 0.62 * ds;
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(790, now + dur * 0.28);
      osc.frequency.exponentialRampToValueAtTime(540, now + dur * 0.72);
      osc.frequency.exponentialRampToValueAtTime(360, now + dur);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 3.2;
      bp.frequency.setValueAtTime(920, now);
      bp.frequency.exponentialRampToValueAtTime(1650, now + dur * 0.35);
      bp.frequency.exponentialRampToValueAtTime(780, now + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.65 * gainScale, now + dur * 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(bp).connect(g).connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.04);
      break;
    }

    case "animal_dog_bark": {
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.26 * ds;
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(i === 0 ? 290 : 320, t);
        osc.frequency.exponentialRampToValueAtTime(115, t + 0.14 * ds);
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(620, t);
        bp.Q.value = 1.4;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.68 * gainScale, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.17 * ds);
        osc.connect(bp).connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.19 * ds);
        const n = ctx.createBufferSource();
        n.buffer = noiseBuffer;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.22 * gainScale, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.08 * ds);
        n.connect(bp).connect(ng).connect(out);
        n.start(t);
        n.stop(t + 0.1 * ds);
      }
      break;
    }

    case "animal_duck_quack": {
      for (let i = 0; i < 2; i++) {
        const t = now + i * 0.22 * ds;
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(520, t);
        osc.frequency.exponentialRampToValueAtTime(280, t + 0.13 * ds);
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.Q.value = 4.5;
        bp.frequency.setValueAtTime(1100, t);
        bp.frequency.exponentialRampToValueAtTime(680, t + 0.13 * ds);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.62 * gainScale, t + 0.018);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.15 * ds);
        osc.connect(bp).connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.17 * ds);
      }
      break;
    }

    case "animal_bird_chirp": {
      [0, 0.15, 0.34, 0.48].forEach((off, idx) => {
        const t = now + off * ds;
        const osc = ctx.createOscillator();
        osc.type = "sine";
        const base = idx % 2 === 0 ? 2250 : 2750;
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base + 1150, t + 0.055 * ds);
        osc.frequency.exponentialRampToValueAtTime(base - 350, t + 0.1 * ds);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.36 * gainScale, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.11 * ds);
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.13 * ds);
      });
      break;
    }

    case "car_horn": {
      [392, 493.88].forEach((freq) => {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, now);
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 1850;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.3 * gainScale, now + 0.02);
        g.gain.setValueAtTime(0.28 * gainScale, now + 0.18 * ds);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.24 * ds);
        g.gain.setValueAtTime(0.001, now + 0.28 * ds);
        g.gain.linearRampToValueAtTime(0.32 * gainScale, now + 0.3 * ds);
        g.gain.setValueAtTime(0.3 * gainScale, now + 0.62 * ds);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.72 * ds);
        osc.connect(lp).connect(g).connect(out);
        osc.start(now);
        osc.stop(now + 0.76 * ds);
      });
      break;
    }

    case "car_engine_rev": {
      const dur = 1.35 * ds;
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(68, now);
      osc.frequency.exponentialRampToValueAtTime(215, now + dur * 0.42);
      osc.frequency.exponentialRampToValueAtTime(105, now + dur * 0.72);
      osc.frequency.exponentialRampToValueAtTime(240, now + dur * 0.9);
      osc.frequency.exponentialRampToValueAtTime(74, now + dur);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(420, now);
      lp.frequency.exponentialRampToValueAtTime(1450, now + dur * 0.45);
      lp.frequency.exponentialRampToValueAtTime(480, now + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.45 * gainScale, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(lp).connect(g).connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.05);
      break;
    }

    case "car_tire_screech": {
      const dur = 0.9 * ds;
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 11;
      bp.frequency.setValueAtTime(2450, now);
      bp.frequency.exponentialRampToValueAtTime(1850, now + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.36 * gainScale, now + 0.04);
      g.gain.setValueAtTime(0.3 * gainScale, now + dur * 0.75);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      n.connect(bp).connect(g).connect(out);
      n.start(now);
      n.stop(now + dur + 0.04);
      break;
    }

    case "typing_mechanical": {
      const gaps = [0, 0.09, 0.17, 0.27, 0.34, 0.45, 0.56, 0.65, 0.73, 0.86];
      gaps.forEach((off, i) => {
        const t = now + off * ds;
        const n = ctx.createBufferSource();
        n.buffer = noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.Q.value = 2.8;
        bp.frequency.value = 2600 + (i % 3) * 520;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.42 * gainScale, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
        n.connect(bp).connect(g).connect(out);
        n.start(t, (i * 0.13) % 1.2, 0.04);
      });
      break;
    }

    case "typing_phone_tap": {
      [0, 0.11, 0.21, 0.32, 0.44, 0.55].forEach((off, i) => {
        const t = now + off * ds;
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(1150 + (i % 3) * 140, t);
        osc.frequency.exponentialRampToValueAtTime(420, t + 0.025);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.32 * gainScale, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.04);
      });
      break;
    }

    case "typing_fast_burst": {
      for (let i = 0; i < 16; i++) {
        const t = now + i * 0.048 * ds;
        const n = ctx.createBufferSource();
        n.buffer = noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 1800 + (i % 4) * 350;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.36 * gainScale, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.024);
        n.connect(hp).connect(g).connect(out);
        n.start(t, (i * 0.09) % 1.5, 0.03);
      }
      break;
    }

    case "gameover_classic": {
      const notes = [392, 349.23, 311.13, 261.63];
      notes.forEach((f, i) => {
        const t = now + i * 0.22 * ds;
        const osc = ctx.createOscillator();
        osc.type = "square";
        osc.frequency.setValueAtTime(f, t);
        if (i === notes.length - 1) {
          osc.frequency.exponentialRampToValueAtTime(f * 0.88, t + 0.45 * ds);
        }
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 1400;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.28 * gainScale, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + (i === notes.length - 1 ? 0.55 : 0.2) * ds);
        osc.connect(lp).connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.6 * ds);
      });
      break;
    }

    case "gameover_powerdown": {
      const dur = 1.05 * ds;
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + dur);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(2200, now);
      lp.frequency.exponentialRampToValueAtTime(140, now + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.35 * gainScale, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(lp).connect(g).connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.04);
      break;
    }

    case "gameover_buzzer": {
      [155, 162].forEach((freq) => {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.value = freq;
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 950;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.32 * gainScale, now + 0.015);
        g.gain.setValueAtTime(0.3 * gainScale, now + 0.58 * ds);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.68 * ds);
        osc.connect(lp).connect(g).connect(out);
        osc.start(now);
        osc.stop(now + 0.72 * ds);
      });
      break;
    }

    case "voice_mumble_talk": {
      const syllables = [260, 310, 240, 350, 290, 220, 340];
      syllables.forEach((f, i) => {
        const t = now + i * 0.1 * ds;
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * (i % 2 === 0 ? 1.18 : 0.86), t + 0.08 * ds);
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.Q.value = 2.6;
        bp.frequency.setValueAtTime(750 + (i % 3) * 280, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.45 * gainScale, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.09 * ds);
        osc.connect(bp).connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.1 * ds);
      });
      break;
    }

    case "voice_huh_question": {
      const dur = 0.34 * ds;
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(510, now + dur);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 3.2;
      bp.frequency.setValueAtTime(700, now);
      bp.frequency.exponentialRampToValueAtTime(1450, now + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.5 * gainScale, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(bp).connect(g).connect(out);
      osc.start(now);
      osc.stop(now + dur + 0.04);
      break;
    }

    case "voice_radio_chatter": {
      const dur = 0.85 * ds;
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 3.0;
      bp.frequency.setValueAtTime(1450, now);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 11;
      const lg = ctx.createGain();
      lg.gain.value = 480;
      lfo.connect(lg).connect(bp.frequency);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.32 * gainScale, now + 0.03);
      g.gain.setValueAtTime(0.28 * gainScale, now + dur * 0.85);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      n.connect(bp).connect(g).connect(out);
      lfo.start(now);
      n.start(now);
      lfo.stop(now + dur + 0.04);
      n.stop(now + dur + 0.04);
      break;
    }

    case "weather_rain_loop": {
      const dur = 1.9 * ds;
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer;
      n.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 1200;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 5400;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28 * gainScale, now + 0.2);
      g.gain.setValueAtTime(0.26 * gainScale, now + dur - 0.3);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      n.connect(hp).connect(lp).connect(g).connect(out);
      n.start(now);
      n.stop(now + dur + 0.05);
      break;
    }

    case "weather_thunder": {
      const dur = 1.85 * ds;
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1100, now);
      lp.frequency.exponentialRampToValueAtTime(110, now + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.9 * gainScale, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.38 * gainScale, now + 0.32 * ds);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      n.connect(lp).connect(g).connect(out);
      n.start(now);
      n.stop(now + dur + 0.05);
      break;
    }

    case "fx_firework_pop": {
      const wh = ctx.createOscillator();
      wh.type = "sine";
      wh.frequency.setValueAtTime(620, now);
      wh.frequency.exponentialRampToValueAtTime(1950, now + 0.38 * ds);
      const wg = ctx.createGain();
      wg.gain.setValueAtTime(0.001, now);
      wg.gain.linearRampToValueAtTime(0.22 * gainScale, now + 0.08);
      wg.gain.exponentialRampToValueAtTime(0.001, now + 0.4 * ds);
      wh.connect(wg).connect(out);
      wh.start(now);
      wh.stop(now + 0.42 * ds);

      const bt = now + 0.38 * ds;
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = "bandpass";
      lp.frequency.value = 1600;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.8 * gainScale, bt);
      ng.gain.exponentialRampToValueAtTime(0.001, bt + 0.65 * ds);
      n.connect(lp).connect(ng).connect(out);
      n.start(bt);
      n.stop(bt + 0.68 * ds);
      break;
    }

    case "sfx_cash_register": {
      [1318.5, 1975.5].forEach((f, i) => {
        const t = now + i * 0.09 * ds;
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.45 * gainScale, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.55 * ds);
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.58 * ds);
      });
      break;
    }

    case "synth": {
      if (synthSpec) {
        scheduleCustomSynthOnContext(ctx, out, noiseBuffer, synthSpec, now, gainScale);
      }
      break;
    }

    case "custom":
      // Custom SFX is played from its uploaded audio asset in StudioSfxEngine / audioMixer.
      break;
  }
}

export function scheduleCustomSynthOnContext(
  ctx: BaseAudioContext,
  destination: AudioNode,
  noiseBuffer: AudioBuffer,
  spec: CustomSynthSfxSpec,
  startTime: number,
  volume = 0.8
) {
  const repeats = Math.max(1, Math.min(4, Math.round(spec.repeatCount || 1)));
  const dur = Math.max(0.08, Math.min(4, spec.duration || 0.4));
  const stepGap = dur + 0.06;
  const gainScale = Math.max(0.05, Math.min(1.2, volume));

  for (let r = 0; r < repeats; r++) {
    const t = startTime + r * stepGap;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = Math.max(150, Math.min(12000, spec.filterFreq || 2400));
    lp.connect(destination);

    const osc = ctx.createOscillator();
    osc.type = spec.waveform || "triangle";
    osc.frequency.setValueAtTime(Math.max(30, spec.startFreq || 220), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, spec.endFreq || 110), t + dur);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.001, t);
    og.gain.linearRampToValueAtTime(0.55 * (1 - (spec.noiseMix || 0) * 0.6) * gainScale, t + 0.015);
    og.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(og).connect(lp);
    osc.start(t);
    osc.stop(t + dur + 0.02);

    if ((spec.noiseMix || 0) > 0.02) {
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, t);
      ng.gain.linearRampToValueAtTime(0.5 * (spec.noiseMix || 0) * gainScale, t + 0.012);
      ng.gain.exponentialRampToValueAtTime(0.001, t + dur);
      n.connect(ng).connect(lp);
      n.start(t);
      n.stop(t + dur + 0.02);
    }
  }
}

export async function renderSynthSfxToWavBlob(spec: CustomSynthSfxSpec): Promise<Blob> {
  const sampleRate = 44100;
  const repeats = Math.max(1, Math.min(4, Math.round(spec.repeatCount || 1)));
  const totalSec = Math.max(0.2, repeats * (Math.max(0.08, spec.duration) + 0.06) + 0.15);
  const offline = new OfflineAudioContext(1, Math.ceil(totalSec * sampleRate), sampleRate);
  const noise = createNoiseBuffer(offline);
  scheduleCustomSynthOnContext(offline, offline.destination, noise, spec, 0.02, 0.9);
  const rendered = await offline.startRendering();
  const ch = rendered.getChannelData(0);
  const buffer = new ArrayBuffer(44 + ch.length * 2);
  const view = new DataView(buffer);
  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + ch.length * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, ch.length * 2, true);
  for (let i = 0; i < ch.length; i++) {
    const s = Math.max(-1, Math.min(1, ch[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

class StudioSfxEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private voiceInputGain: GainNode | null = null;
  private voiceHpf: BiquadFilterNode | null = null;
  private voiceLpf: BiquadFilterNode | null = null;
  private voiceComp: DynamicsCompressorNode | null = null;
  private currentNoiseReduction = 0;
  private streamDest: MediaStreamAudioDestinationNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private customAudioCache = new Map<string, AudioBuffer>();

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);

      // Dedicated DSP noise cancelling chain for connected <video> sources
      this.voiceInputGain = this.ctx.createGain();
      this.voiceInputGain.gain.value = 1;
      this.voiceHpf = this.ctx.createBiquadFilter();
      this.voiceHpf.type = "highpass";
      this.voiceHpf.Q.value = 0.7;
      this.voiceLpf = this.ctx.createBiquadFilter();
      this.voiceLpf.type = "lowpass";
      this.voiceLpf.Q.value = 0.7;
      this.voiceComp = this.ctx.createDynamicsCompressor();
      this.voiceComp.knee.value = 12;
      this.voiceComp.attack.value = 0.006;
      this.voiceComp.release.value = 0.12;

      this.voiceInputGain.connect(this.voiceHpf);
      this.voiceHpf.connect(this.voiceLpf);
      this.voiceLpf.connect(this.voiceComp);
      this.voiceComp.connect(this.masterGain);
      this.applyNoiseReductionParams(this.currentNoiseReduction);
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private applyNoiseReductionParams(amount: number) {
    if (!this.ctx || !this.voiceHpf || !this.voiceLpf || !this.voiceComp) return;
    const nr = Math.max(0, Math.min(1, Number(amount) || 0));
    const now = this.ctx.currentTime;
    if (nr <= 0.01) {
      // Transparent bypass
      this.voiceHpf.frequency.setTargetAtTime(20, now, 0.04);
      this.voiceLpf.frequency.setTargetAtTime(20000, now, 0.04);
      this.voiceComp.threshold.setTargetAtTime(0, now, 0.04);
      this.voiceComp.ratio.setTargetAtTime(1, now, 0.04);
    } else {
      this.voiceHpf.frequency.setTargetAtTime(65 + nr * 155, now, 0.04); // 65..220 Hz rumble cut
      this.voiceLpf.frequency.setTargetAtTime(14000 - nr * 7800, now, 0.04); // 14k..6.2k Hz hiss cut
      this.voiceComp.threshold.setTargetAtTime(-20 - nr * 16, now, 0.04);
      this.voiceComp.ratio.setTargetAtTime(2 + nr * 4.5, now, 0.04);
    }
  }

  public setNoiseReduction(amount: number) {
    this.currentNoiseReduction = Math.max(0, Math.min(1, Number(amount) || 0));
    this.applyNoiseReductionParams(this.currentNoiseReduction);
  }

  public getExportStream(): MediaStream {
    const ctx = this.ensureContext();
    if (!this.streamDest) {
      this.streamDest = ctx.createMediaStreamDestination();
      this.masterGain?.connect(this.streamDest);
    }
    return this.streamDest.stream;
  }

  public setMasterVolume(volume: number) {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(
        Math.max(0, Math.min(1.2, volume)),
        this.ctx.currentTime
      );
    }
  }

  public connectVideoElement(videoEl: HTMLVideoElement): MediaElementAudioSourceNode | null {
    try {
      const ctx = this.ensureContext();
      const source = ctx.createMediaElementSource(videoEl);
      if (this.voiceInputGain) {
        source.connect(this.voiceInputGain);
      } else if (this.masterGain) {
        source.connect(this.masterGain);
      } else {
        source.connect(ctx.destination);
      }
      return source;
    } catch {
      return null;
    }
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    this.noiseBuffer = createNoiseBuffer(ctx);
    return this.noiseBuffer;
  }

  public play(
    id: SfxId,
    volume = 0.8,
    durationScale = 1,
    customUrl?: string,
    synthSpec?: CustomSynthSfxSpec
  ) {
    if (id === "custom" && customUrl) {
      void this.playCustomUrl(customUrl, volume);
      return;
    }
    const builtinUrl = BUILTIN_SFX_URLS[id];
    if (builtinUrl) {
      void this.playCustomUrl(builtinUrl, volume, durationScale);
      return;
    }
    const ctx = this.ensureContext();
    const out = this.masterGain || ctx.destination;
    scheduleSfxOnContext(
      ctx,
      out,
      this.getNoiseBuffer(ctx),
      id,
      ctx.currentTime,
      volume,
      durationScale,
      synthSpec
    );
  }

  public async playCustomUrl(url: string, volume = 0.8, durationScale = 1): Promise<void> {
    if (!url) return;
    try {
      const ctx = this.ensureContext();
      let buffer = this.customAudioCache.get(url);
      if (!buffer) {
        const res = await fetch(url);
        const arr = await res.arrayBuffer();
        buffer = await ctx.decodeAudioData(arr.slice(0));
        this.customAudioCache.set(url, buffer);
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      if (durationScale && durationScale !== 1) {
        src.playbackRate.value = Math.max(0.5, Math.min(2.0, 1 / durationScale));
      }
      const g = ctx.createGain();
      g.gain.value = Math.max(0.05, Math.min(1.4, volume));
      src.connect(g).connect(this.masterGain || ctx.destination);
      src.start();
    } catch {
      // Fallback HTMLAudio if decodeAudioData fails on a particular format
      try {
        const audio = new Audio(url);
        audio.volume = Math.max(0.05, Math.min(1, volume));
        void audio.play();
      } catch {
        // non-fatal
      }
    }
  }

  public clearCustomCache(url?: string) {
    if (url) {
      this.customAudioCache.delete(url);
    } else {
      this.customAudioCache.clear();
    }
  }
}

export const sfxEngine = new StudioSfxEngine();

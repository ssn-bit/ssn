/* =========================================================
 * 节令鼓韵 · audio.js
 * Web Audio 主时钟 + lookahead 调度 + 原创五声音阶合成
 * 所有声音都在浏览器内实时生成，不使用外部录音。
 * ========================================================= */
(function () {
  'use strict';

  const LOOKAHEAD_SEC = 0.16;
  const SCHEDULE_INTERVAL_MS = 24;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function degreeToMidi(rootMidi, scale, degree) {
    const octave = Math.floor(degree / scale.length);
    const step = ((degree % scale.length) + scale.length) % scale.length;
    return rootMidi + scale[step] + octave * 12;
  }

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.musicBus = null;
      this.sfxBus = null;
      this.compressor = null;
      this.delayIn = null;
      this.delay = null;
      this.delayFeedback = null;
      this.noiseBuffer = null;
      this.songBus = null;
      this._sources = new Set();
      this._songSources = new Set();
      this._unlockPromise = null;
      this.isReady = false;
      this.isPlaying = false;
      this.currentLevel = null;
      this.origin = 0;
      this.events = [];
      this.eventIndex = 0;
      this.scheduler = 0;
      this.calibrationMs = 0;
      this.volume = 0.82;
      this.muted = false;
      this._cal = null;
      this._calGain = null;
      this._lastLatency = 0;
      this.usedExternalAudio = false;
      this.audioLoadFailed = false;
    }

    async unlock() {
      if (!this.ctx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) throw new Error('此浏览器不支持 Web Audio API');
        this.ctx = new Ctx({ latencyHint: 'interactive' });
        this._buildGraph();
      }
      if (this._unlockPromise) return this._unlockPromise;
      this._unlockPromise = (async () => {
        try {
          if (this.ctx.state !== 'running') await this.ctx.resume();
        } finally {
          this._unlockPromise = null;
        }
        this.isReady = this.ctx.state === 'running';
        if (!this.isReady) {
          await new Promise((resolve) => setTimeout(resolve, 40));
          this.isReady = this.ctx.state === 'running';
        }
        return this.isReady;
      })();
      return this._unlockPromise;
    }

    _buildGraph() {
      const ctx = this.ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this._masterTarget();

      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -15;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.22;

      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 0.86;
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = 0.9;
      this.musicBus.connect(this.master);
      this.sfxBus.connect(this.master);
      this.master.connect(this.compressor);
      this.compressor.connect(ctx.destination);

      // 简易空间残响：短延迟 + 阻尼反馈，比卷积混响轻量。
      this.delayIn = ctx.createGain();
      this.delayIn.gain.value = 1;
      this.delay = ctx.createDelay(0.6);
      this.delay.delayTime.value = 0.19;
      this.delayFeedback = ctx.createGain();
      this.delayFeedback.gain.value = 0.21;
      const damp = ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.value = 2200;
      const wet = ctx.createGain();
      wet.gain.value = 0.13;
      this.delayIn.connect(this.delay);
      this.delay.connect(damp);
      damp.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delay);
      this.delay.connect(wet);
      wet.connect(this.master);

      const seconds = 2;
      const length = Math.floor(ctx.sampleRate * seconds);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.04 * white) / 1.04;
        data[i] = white * 0.72 + last * 2.2;
      }
      this.noiseBuffer = buffer;
    }

    _masterTarget() {
      return this.muted ? 0 : clamp(this.volume, 0, 1);
    }

    setVolume(value) {
      this.volume = clamp(Number(value) || 0, 0, 1);
      if (this.master) {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setTargetAtTime(this._masterTarget(), now, 0.03);
      }
    }

    setMuted(muted) {
      this.muted = !!muted;
      if (this.master) {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setTargetAtTime(this._masterTarget(), now, 0.025);
      }
    }

    setCalibration(ms) {
      this.calibrationMs = clamp(Number(ms) || 0, -150, 150);
    }

    getLatency() {
      if (!this.ctx) return 0;
      const raw = Number(this.ctx.outputLatency);
      const base = Number(this.ctx.baseLatency);
      this._lastLatency = clamp(Number.isFinite(raw) && raw > 0 ? raw : (Number.isFinite(base) ? base : 0), 0, 0.35);
      return this._lastLatency;
    }

    getLatencyMs() {
      this.getLatency();
      return Math.round(this._lastLatency * 1000);
    }

    getSongTime() {
      if (!this.ctx || !this.isPlaying) return 0;
      return Math.max(0, this.ctx.currentTime - this.getLatency() - this.origin);
    }

    getSongTimeForInput(eventTimestamp) {
      if (!this.ctx || !this.isPlaying) return 0;
      const eventAge = clamp((performance.now() - (Number(eventTimestamp) || performance.now())) / 1000, 0, 0.08);
      const audible = this.ctx.currentTime - this.getLatency() - eventAge;
      return Math.max(0, audible - this.origin - this.calibrationMs / 1000);
    }

    getRawInputContextTime(eventTimestamp) {
      if (!this.ctx) return 0;
      const eventAge = clamp((performance.now() - (Number(eventTimestamp) || performance.now())) / 1000, 0, 0.08);
      return this.ctx.currentTime - eventAge;
    }

    /* ---------- 主时钟与 lookahead 调度 ---------- */

    async startSong(level) {
      await this.unlock();
      this.stopSong();
      this.audioLoadFailed = false;
      this.usedExternalAudio = false;
      this.currentLevel = level;

      let externalBuffer = null;
      let externalError = null;
      if (level.audioUrl) {
        try {
          externalBuffer = await this._loadExternalAudio(level.audioUrl);
          this.usedExternalAudio = true;
        } catch (error) {
          externalError = error;
          this.audioLoadFailed = true;
          this.usedExternalAudio = false;
        }
      }

      this.songBus = this.ctx.createGain();
      this.songBus.gain.value = 0.0001;
      this.songBus.connect(this.musicBus);
      this.songBus.connect(this.delayIn);
      const now = this.ctx.currentTime;
      this.songBus.gain.setValueAtTime(0.0001, now);
      this.songBus.gain.exponentialRampToValueAtTime(1, now + 0.06);

      this.origin = this.ctx.currentTime + 0.42;
      this.events = this._buildEvents(level, !externalBuffer);
      this.eventIndex = 0;
      this.isPlaying = true;

      if (externalBuffer) {
        const source = this.ctx.createBufferSource();
        source.buffer = externalBuffer;
        source.connect(this.songBus);
        const startAt = this.origin + level.musicStart;
        try {
          source.start(Math.max(this.ctx.currentTime + 0.01, startAt));
          this._track(source, this.songBus, true);
        } catch (error) {
          this.usedExternalAudio = false;
          this.audioLoadFailed = true;
          this.events = this._buildEvents(level, true);
        }
      }

      this._schedule();
      this.scheduler = window.setInterval(() => this._schedule(), SCHEDULE_INTERVAL_MS);
      return { external: this.usedExternalAudio, error: externalError };
    }

    async _loadExternalAudio(url) {
      if (typeof fetch !== 'function') throw new Error('无法载入外部音频');
      const response = await fetch(url);
      if (!response.ok) throw new Error('音频载入失败: ' + response.status);
      const data = await response.arrayBuffer();
      return await new Promise((resolve, reject) => {
        const p = this.ctx.decodeAudioData(data, resolve, reject);
        if (p && typeof p.then === 'function') p.then(resolve, reject);
      });
    }

    _schedule() {
      if (!this.isPlaying || !this.ctx) return;
      const horizon = this.ctx.currentTime + LOOKAHEAD_SEC;
      while (this.eventIndex < this.events.length) {
        const event = this.events[this.eventIndex];
        const when = this.origin + event.time;
        if (when > horizon) break;
        this.eventIndex += 1;
        if (when < this.ctx.currentTime - 0.03) continue;
        try {
          this._playEvent(event);
        } catch (error) {
          // 单个音符失败不应终止整首曲子。
        }
      }
      if (this.currentLevel && this.ctx.currentTime - this.origin > this.currentLevel.duration + 4) {
        this.stopSong();
      }
    }

    _buildEvents(level, withSynthMusic) {
      const events = [];
      const spb = 60 / level.bpm;
      const countIn = level.countIn || 0;
      const push = (time, kind, data) => {
        events.push(Object.assign({ time: time, kind: kind }, data));
      };

      for (let beat = 0; beat < countIn; beat += 1) {
        push(beat * spb, 'count', { strong: beat === countIn - 1 });
      }

      // 长按关卡额外调度“预备—落手”的木鱼提示。
      // 使用同一套 lookahead 时钟，因此提示与谱面、画面严格同源。
      const holdNotes = (level.notes || []).filter((note) => note.duration > 0);
      for (const note of holdNotes) {
        const preTime = note.time - 0.58;
        if (preTime > 0.2) push(preTime, 'holdPrecue', {});
        if (note.time > 0.2) push(note.time, 'holdCue', {});
      }

      if (!withSynthMusic) {
        return events.sort((a, b) => a.time - b.time);
      }

      const music = level.music;
      const root = music.root;
      const scale = music.scale;
      const forms = music.form;
      const bars = level.bars;
      const offset = countIn * spb;

      // 低音：小节根音与五度，保持旋律有落点。
      for (let bar = 0; bar < bars; bar += 1) {
        const bassDeg = music.bass[bar % music.bass.length];
        const bassMidi = root - 12 + degreeToMidi(0, scale, bassDeg);
        push(offset + bar * 4 * spb, 'bass', {
          midi: bassMidi, velocity: bar % 4 === 0 ? 0.7 : 0.48
        });
        if (bar % 2 === 0) {
          push(offset + (bar * 4 + 2.5) * spb, 'bass', {
            midi: bassMidi + 7, velocity: 0.24
          });
        }
      }

      // 每两小节一个旋律乐句，A/B 交替构成完整的五声歌谣。
      for (let bar = 0; bar < bars; bar += 1) {
        const phrase = Math.floor(bar / 2);
        const letter = forms[phrase % forms.length];
        const pattern = letter === 'B' ? music.melodyB : music.melodyA;
        const half = (bar % 2) * 8;
        for (let step = 0; step < 8; step += 1) {
          const degree = pattern[half + step];
          if (degree === undefined || degree < 0) continue;
          const midi = degreeToMidi(root, scale, degree);
          const t = offset + (bar * 4 + step * 0.5) * spb;
          push(t, 'lead', {
            midi: midi,
            velocity: (step % 4 === 0 ? 0.8 : 0.6) * (letter === 'B' ? 1.02 : 1),
            duration: (music.lead === 'bell' ? 1.2 : 0.55) * spb
          });
        }
      }

      // 节奏声部：K 大鼓、k 小鼓、S 边击、H 木鱼、T 通鼓、W 水滴、B 铃、G 锣。
      const drumMap = {
        K: { kind: 'drum', velocity: 0.9, low: true },
        k: { kind: 'drum', velocity: 0.48, low: false },
        S: { kind: 'rim', velocity: 0.43 },
        H: { kind: 'wood', velocity: 0.38 },
        T: { kind: 'tom', velocity: 0.47 },
        W: { kind: 'water', velocity: 0.4 },
        B: { kind: 'bell', velocity: 0.28, midi: root + 12 },
        G: { kind: 'gong', velocity: 0.3 }
      };
      for (let bar = 0; bar < bars; bar += 1) {
        const pattern = music.drums;
        for (let step = 0; step < 8; step += 1) {
          const token = pattern[step % pattern.length];
          const info = drumMap[token];
          if (!info || token === '.') continue;
          const t = offset + (bar * 4 + step * 0.5) * spb;
          push(t, 'percussion', Object.assign({}, info, { token: token }));
        }
        if ((music.fills || []).indexOf(bar) !== -1) {
          for (let f = 0; f < 2; f += 1) {
            push(offset + (bar * 4 + 3.25 + f * 0.25) * spb, 'percussion', {
              kind: 'rim', velocity: 0.3 + f * 0.12, token: 'S'
            });
          }
        }
      }

      for (let i = 0; i < music.gongs.length; i += 1) {
        const beat = music.gongs[i];
        push(offset + beat * spb, 'gong', {
          velocity: i === 0 ? 0.5 : 0.4,
          midi: root - 12
        });
      }

      return events.sort((a, b) => a.time - b.time);
    }

    _playEvent(event) {
      const t = Math.max(this.ctx.currentTime + 0.004, this.origin + event.time);
      const songDest = this.songBus;
      if (event.kind === 'count') {
        const tick = this._playWoodblock(t, event.strong ? 0.72 : 0.42, {
          dest: songDest, song: true, pitch: event.strong ? 1 : 1.16
        });
        if (event.strong) this._playDrum(t, 0.26, { dest: songDest, song: true, soft: true });
        return tick;
      }
      if (event.kind === 'holdPrecue') {
        // 高音木鱼：提醒“花灯要到了”。
        return this._playWoodblock(t, 0.22, { dest: songDest, song: true, pitch: 1.42 });
      }
      if (event.kind === 'holdCue') {
        // 落手点：加一只明亮的小编钟，和画面“按！”同拍。
        this._playWoodblock(t, 0.3, { dest: songDest, song: true, pitch: 1.08 });
        return this._playBell(t, 86, 0.12, songDest, 0.55);
      }
      if (event.kind === 'lead') {
        return this._playLead(t, event.midi, event.velocity, event.duration, songDest);
      }
      if (event.kind === 'bass') {
        return this._playPluck(t, event.midi, 0.18 * event.velocity + 0.04, songDest, 0.5);
      }
      if (event.kind === 'gong') {
        return this._playGong(t, event.velocity, songDest, event.midi);
      }
      if (event.kind === 'percussion') {
        switch (event.kind === 'percussion' ? event.token : '') {
          case 'K': return this._playDrum(t, event.velocity, { dest: songDest, song: true, low: true });
          case 'k': return this._playDrum(t, event.velocity, { dest: songDest, song: true, low: false });
          case 'S': return this._playRim(t, event.velocity, songDest);
          case 'H': return this._playWoodblock(t, event.velocity, { dest: songDest, song: true });
          case 'T': return this._playTom(t, event.velocity, songDest);
          case 'W': return this._playWater(t, event.velocity, songDest);
          case 'B': return this._playBell(t, event.midi || 880, event.velocity, songDest, 0.8);
          case 'G': return this._playGong(t, event.velocity, songDest);
          default: return null;
        }
      }
      return null;
    }

    stopSong() {
      if (this.scheduler) {
        window.clearInterval(this.scheduler);
        this.scheduler = 0;
      }
      this.isPlaying = false;
      this.events = [];
      this.eventIndex = 0;
      if (this.ctx) {
        for (const source of Array.from(this._songSources)) {
          try { source.stop(); } catch (error) { /* 已结束 */ }
          try { source.disconnect(); } catch (error) { /* 忽略 */ }
          this._songSources.delete(source);
          this._sources.delete(source);
        }
        if (this.songBus) {
          const now = this.ctx.currentTime;
          const oldBus = this.songBus;
          try {
            oldBus.gain.cancelScheduledValues(now);
            oldBus.gain.setTargetAtTime(0.0001, now, 0.02);
            window.setTimeout(() => {
              try { oldBus.disconnect(); } catch (error) { /* 忽略 */ }
            }, 180);
          } catch (error) { /* 忽略 */ }
        }
      }
      this.songBus = null;
      this.currentLevel = null;
    }

    /* ---------- 歌曲内的合成器 ---------- */

    _connectOut(node, dest, pan) {
      if (!dest) dest = this.ctx.destination;
      const panner = typeof this.ctx.createStereoPanner === 'function'
        ? this.ctx.createStereoPanner() : null;
      if (panner) {
        panner.pan.value = clamp(pan || 0, -1, 1);
        node.connect(panner);
        panner.connect(dest);
      } else {
        node.connect(dest);
      }
    }

    _track(source, dest, isSong) {
      this._sources.add(source);
      if (isSong || dest === this.songBus) this._songSources.add(source);
      source.addEventListener('ended', () => {
        this._sources.delete(source);
        this._songSources.delete(source);
        try { source.disconnect(); } catch (error) { /* 忽略 */ }
      });
    }

    _gainCurve(gain, t, attack, hold, decay, peak) {
      const param = gain.gain;
      param.cancelScheduledValues(t);
      param.setValueAtTime(0.0001, t);
      param.linearRampToValueAtTime(Math.max(0.0002, peak), t + attack);
      if (hold > 0) param.setValueAtTime(Math.max(0.0002, peak * 0.8), t + attack + hold);
      param.exponentialRampToValueAtTime(0.0001, t + attack + hold + decay);
    }

    _playDrum(t, velocity, opts) {
      if (!this.ctx) return;
      const options = opts || {};
      const dest = options.dest || this.sfxBus;
      const isSong = !!options.song;
      const soft = !!options.soft;
      const vel = clamp(velocity, 0, 1);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const startFreq = soft ? 175 : (options.low ? 178 : 205);
      const endFreq = soft ? 84 : 51;
      osc.frequency.setValueAtTime(startFreq, t);
      osc.frequency.exponentialRampToValueAtTime(endFreq, t + (soft ? 0.12 : 0.2));
      this._gainCurve(gain, t, 0.004, 0.015, soft ? 0.2 : 0.43, 0.56 * vel);
      this._connectOut(gain, dest, options.pan || 0);
      osc.connect(gain);
      osc.start(t);
      osc.stop(t + (soft ? 0.32 : 0.7));
      this._track(osc, dest, isSong);

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nf = this.ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.value = soft ? 780 : 240;
      nf.Q.value = 0.85;
      const ng = this.ctx.createGain();
      this._gainCurve(ng, t, 0.002, 0.005, 0.08, 0.16 * vel);
      noise.connect(nf);
      nf.connect(ng);
      this._connectOut(ng, dest, options.pan || 0);
      noise.start(t, Math.random() * 0.3);
      noise.stop(t + 0.14);
      this._track(noise, dest, isSong);
    }

    _playRim(t, velocity, dest, pan) {
      if (!this.ctx) return;
      const d = dest || this.sfxBus;
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2100;
      bp.Q.value = 0.8;
      const ng = this.ctx.createGain();
      this._gainCurve(ng, t, 0.001, 0.002, 0.065, 0.2 * clamp(velocity, 0, 1));
      noise.connect(bp);
      bp.connect(ng);
      this._connectOut(ng, d, pan || 0.16);
      noise.start(t, Math.random() * 0.5);
      noise.stop(t + 0.1);
      this._track(noise, d, d === this.songBus);

      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(360, t);
      osc.frequency.exponentialRampToValueAtTime(245, t + 0.06);
      this._gainCurve(og, t, 0.002, 0.003, 0.06, 0.09 * clamp(velocity, 0, 1));
      osc.connect(og);
      this._connectOut(og, d, pan || 0.16);
      osc.start(t);
      osc.stop(t + 0.1);
      this._track(osc, d, d === this.songBus);
    }

    _playWoodblock(t, velocity, opts) {
      if (!this.ctx) return;
      const options = opts || {};
      const dest = options.dest || this.sfxBus;
      const pitch = options.pitch || 1;
      const vel = clamp(velocity, 0, 1);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760 * pitch, t);
      osc.frequency.exponentialRampToValueAtTime(610 * pitch, t + 0.035);
      this._gainCurve(gain, t, 0.001, 0.006, 0.075, 0.22 * vel);
      osc.connect(gain);
      this._connectOut(gain, dest, options.pan || 0.08);
      osc.start(t);
      osc.stop(t + 0.12);
      this._track(osc, dest, !!options.song);

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nf = this.ctx.createBiquadFilter();
      nf.type = 'highpass';
      nf.frequency.value = 1500;
      const ng = this.ctx.createGain();
      this._gainCurve(ng, t, 0.001, 0.002, 0.025, 0.08 * vel);
      noise.connect(nf);
      nf.connect(ng);
      this._connectOut(ng, dest, options.pan || 0.12);
      noise.start(t, Math.random() * 0.6);
      noise.stop(t + 0.05);
      this._track(noise, dest, !!options.song);
    }

    _playTom(t, velocity, dest, pan) {
      if (!this.ctx) return;
      const d = dest || this.sfxBus;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(230, t);
      osc.frequency.exponentialRampToValueAtTime(96, t + 0.16);
      this._gainCurve(gain, t, 0.003, 0.008, 0.2, 0.3 * clamp(velocity, 0, 1));
      osc.connect(gain);
      this._connectOut(gain, d, pan || -0.18);
      osc.start(t);
      osc.stop(t + 0.3);
      this._track(osc, d, d === this.songBus);
    }

    _playWater(t, velocity, dest, pan) {
      if (!this.ctx) return;
      const d = dest || this.sfxBus;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(460, t);
      osc.frequency.exponentialRampToValueAtTime(1050, t + 0.065);
      this._gainCurve(gain, t, 0.002, 0.002, 0.12, 0.10 * clamp(velocity, 0, 1));
      osc.connect(gain);
      this._connectOut(gain, d, pan || 0.4);
      osc.start(t);
      osc.stop(t + 0.18);
      this._track(osc, d, d === this.songBus);

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nf = this.ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.value = 2600;
      nf.Q.value = 1.5;
      const ng = this.ctx.createGain();
      this._gainCurve(ng, t, 0.002, 0.005, 0.1, 0.035 * clamp(velocity, 0, 1));
      noise.connect(nf);
      nf.connect(ng);
      this._connectOut(ng, d, pan || 0.4);
      noise.start(t, Math.random() * 0.4);
      noise.stop(t + 0.16);
      this._track(noise, d, d === this.songBus);
    }

    _playPluck(t, midi, velocity, dest, durationSeconds) {
      if (!this.ctx) return;
      const d = dest || this.sfxBus;
      const freq = midiToFreq(midi);
      const vel = clamp(velocity, 0, 1);
      const dur = clamp(durationSeconds || 0.8, 0.18, 1.5);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 0.7;
      filter.frequency.setValueAtTime(Math.min(5800, freq * 8), t);
      filter.frequency.exponentialRampToValueAtTime(Math.max(500, freq * 2.4), t + dur * 0.8);
      const gain = this.ctx.createGain();
      this._gainCurve(gain, t, 0.002, 0.02, dur, 0.18 * vel);
      filter.connect(gain);
      this._connectOut(gain, d, 0.08);

      [1, 2.002, 3.01].forEach((mult, i) => {
        const osc = this.ctx.createOscillator();
        const sub = this.ctx.createGain();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.value = freq * mult;
        sub.gain.value = i === 0 ? 0.75 : (i === 1 ? 0.18 : 0.07);
        osc.connect(sub);
        sub.connect(filter);
        osc.start(t);
        osc.stop(t + dur + 0.08);
        this._track(osc, d, d === this.songBus);
      });
    }

    _playFlute(t, midi, velocity, durationSeconds, dest) {
      if (!this.ctx) return;
      const d = dest || this.sfxBus;
      const freq = midiToFreq(midi);
      const vel = clamp(velocity, 0, 1);
      const dur = clamp(durationSeconds || 0.65, 0.2, 1.2);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1900;
      osc.type = 'sine';
      osc.frequency.value = freq;
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 4.8;
      lfoGain.gain.value = 2.3;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.detune);
      const p = gain.gain;
      p.cancelScheduledValues(t);
      p.setValueAtTime(0.0001, t);
      p.linearRampToValueAtTime(0.13 * vel, t + 0.055);
      p.setValueAtTime(0.12 * vel, t + Math.max(0.08, dur * 0.6));
      p.exponentialRampToValueAtTime(0.0001, t + dur + 0.2);
      osc.connect(filter);
      filter.connect(gain);
      this._connectOut(gain, d, 0.06);
      osc.start(t);
      lfo.start(t);
      osc.stop(t + dur + 0.24);
      lfo.stop(t + dur + 0.24);
      this._track(osc, d, d === this.songBus);
      this._track(lfo, d, d === this.songBus);

      const breath = this.ctx.createBufferSource();
      breath.buffer = this.noiseBuffer;
      const nf = this.ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.value = Math.min(4200, freq * 2.8);
      nf.Q.value = 0.9;
      const ng = this.ctx.createGain();
      this._gainCurve(ng, t, 0.02, 0.02, 0.18, 0.018 * vel);
      breath.connect(nf);
      nf.connect(ng);
      this._connectOut(ng, d, 0.04);
      breath.start(t, Math.random() * 0.3);
      breath.stop(t + 0.3);
      this._track(breath, d, d === this.songBus);
    }

    _playBell(t, midi, velocity, dest, customDuration) {
      if (!this.ctx) return;
      const d = dest || this.sfxBus;
      const freq = midiToFreq(midi);
      const vel = clamp(velocity, 0, 1);
      const dur = clamp(customDuration || 1.6, 0.3, 2.8);
      const ratios = [1, 2.01, 2.98, 4.19];
      const gains = [0.75, 0.25, 0.12, 0.06];
      const pan = 0.12;
      for (let i = 0; i < ratios.length; i += 1) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq * ratios[i];
        this._gainCurve(g, t, 0.003, 0.02, dur * (1 - i * 0.12), 0.075 * vel * gains[i]);
        osc.connect(g);
        this._connectOut(g, d, pan);
        osc.start(t);
        osc.stop(t + dur + 0.1);
        this._track(osc, d, d === this.songBus);
      }
      const strike = this.ctx.createBufferSource();
      strike.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = Math.min(7000, freq * 4);
      bp.Q.value = 2;
      const ng = this.ctx.createGain();
      this._gainCurve(ng, t, 0.001, 0.001, 0.04, 0.035 * vel);
      strike.connect(bp);
      bp.connect(ng);
      this._connectOut(ng, d, pan);
      strike.start(t, Math.random() * 0.4);
      strike.stop(t + 0.06);
      this._track(strike, d, d === this.songBus);
    }

    _playGong(t, velocity, dest, midi) {
      if (!this.ctx) return;
      const d = dest || this.sfxBus;
      const base = midiToFreq(midi || 41);
      const vel = clamp(velocity, 0, 1);
      const ratios = [1, 1.48, 2.04, 2.71, 3.88, 5.12];
      const levels = [0.2, 0.1, 0.075, 0.05, 0.035, 0.02];
      for (let i = 0; i < ratios.length; i += 1) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = base * ratios[i];
        osc.detune.value = (i % 2 === 0 ? 1 : -1) * 2.5;
        this._gainCurve(g, t, 0.006, 0.02, 2.2 + i * 0.26, levels[i] * vel);
        osc.connect(g);
        this._connectOut(g, d, (i % 2 === 0 ? -1 : 1) * 0.18);
        osc.start(t);
        osc.stop(t + 2.8 + i * 0.2);
        this._track(osc, d, d === this.songBus);
      }
      const wash = this.ctx.createBufferSource();
      wash.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, t);
      filter.frequency.exponentialRampToValueAtTime(220, t + 1.4);
      const wg = this.ctx.createGain();
      this._gainCurve(wg, t, 0.01, 0.05, 1.25, 0.035 * vel);
      wash.connect(filter);
      filter.connect(wg);
      this._connectOut(wg, d, 0);
      wash.start(t, Math.random() * 0.3);
      wash.stop(t + 1.5);
      this._track(wash, d, d === this.songBus);
    }

    _playLead(t, midi, velocity, duration, dest) {
      const lead = this.currentLevel && this.currentLevel.music ? this.currentLevel.music.lead : 'pluck';
      const gainScale = this.currentLevel && this.currentLevel.music ? (this.currentLevel.music.leadGain || 0.15) : 0.15;
      const vel = clamp(velocity, 0, 1) * (gainScale / 0.15);
      if (lead === 'flute') return this._playFlute(t, midi, vel, duration, dest);
      if (lead === 'bell') return this._playBell(t, midi, vel * 0.8, dest, Math.max(duration, 1.3));
      return this._playPluck(t, midi, vel, dest, duration || 0.6);
    }

    /* ---------- 输入反馈音效 ---------- */

    playHit(levelId, quality) {
      if (!this.ctx || !this.isReady) return;
      const t = this.ctx.currentTime + 0.003;
      const strong = quality === 'perfect';
      const dest = this.sfxBus;
      if (levelId === 2) {
        this._playWater(t, strong ? 0.95 : 0.65, dest, -0.15);
        this._playPluck(t, 81, strong ? 0.24 : 0.14, dest, 0.45);
        if (strong) this._playBell(t, 91, 0.12, dest, 0.8);
      } else if (levelId === 3) {
        this._playGong(t, strong ? 0.22 : 0.12, dest, 48);
        this._playWoodblock(t, 0.2, { dest: dest, pitch: 0.9 });
      } else if (levelId === 4) {
        this._playDrum(t, strong ? 0.72 : 0.45, { dest: dest, low: false });
        this._playWater(t, 0.18, dest, 0.35);
        this._playRim(t, 0.22, dest, -0.2);
      } else if (levelId === 5) {
        const bells = [60, 62, 64, 67];
        const offset = Math.floor(Math.random() * bells.length);
        this._playBell(t, bells[offset] + 12, strong ? 0.34 : 0.2, dest, 1.3);
        if (strong) this._playBell(t + 0.01, bells[(offset + 2) % bells.length] + 24, 0.12, dest, 0.9);
      } else {
        this._playDrum(t, strong ? 0.78 : 0.46, { dest: dest, low: true });
        if (strong) {
          this._playDrum(t + 0.012, 0.3, { dest: dest, low: false });
          this._playBell(t + 0.02, 86, 0.12, dest, 0.7);
        }
      }
    }

    playMiss(levelId) {
      if (!this.ctx || !this.isReady) return;
      const t = this.ctx.currentTime + 0.004;
      this._playWoodblock(t, 0.24, { dest: this.sfxBus, pitch: 0.68 });
      if (levelId === 2) this._playWater(t + 0.03, 0.08, this.sfxBus, 0.2);
      if (levelId === 5) this._playBell(t + 0.02, 43, 0.08, this.sfxBus, 0.45);
    }

    playFrog() {
      if (!this.ctx || !this.isReady) return;
      const t = this.ctx.currentTime + 0.002;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.12);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 620;
      this._gainCurve(gain, t, 0.003, 0.015, 0.12, 0.1);
      osc.connect(filter);
      filter.connect(gain);
      this._connectOut(gain, this.sfxBus, 0.3);
      osc.start(t);
      osc.stop(t + 0.2);
      this._track(osc, this.sfxBus, false);
    }

    playUIClick() {
      if (!this.ctx || !this.isReady) return;
      this._playWoodblock(this.ctx.currentTime + 0.002, 0.25, {
        dest: this.sfxBus, pitch: 1.3
      });
    }

    /* ---------- 输入校准 ---------- */

    async startCalibration(beats) {
      await this.unlock();
      this.stopCalibration();
      const count = clamp(Number(beats) || 8, 4, 12);
      const interval = 0.6;
      const start = this.ctx.currentTime + 0.75;
      this._calGain = this.ctx.createGain();
      this._calGain.gain.value = 0.9;
      this._calGain.connect(this.sfxBus);
      this._cal = {
        clicks: [],
        deltas: [],
        createdAt: performance.now(),
        interval: interval,
        count: count,
        gain: this._calGain
      };
      for (let i = 0; i < count; i += 1) {
        const when = start + i * interval;
        this._cal.clicks.push({ ctxTime: when, used: false, index: i });
        this._playWoodblock(when, i === 0 ? 0.62 : 0.44, {
          dest: this._calGain, pitch: i === 0 ? 1 : 1.08
        });
      }
      return {
        count: count,
        interval: interval,
        firstClickInMs: Math.round((start - this.ctx.currentTime) * 1000)
      };
    }

    tapCalibration(eventTimestamp) {
      if (!this._cal || !this._calGain || !this.ctx) return null;
      const tapTime = this.getRawInputContextTime(eventTimestamp);
      const latency = this.getLatency();
      let best = null;
      let bestDiff = Infinity;
      for (const click of this._cal.clicks) {
        if (click.used) continue;
        const diff = (tapTime - (click.ctxTime + latency)) * 1000;
        if (Math.abs(diff) < Math.abs(bestDiff) && Math.abs(diff) <= 330) {
          best = click;
          bestDiff = diff;
        }
      }
      if (!best) return null;
      best.used = true;
      this._cal.deltas.push(bestDiff);
      return {
        index: best.index,
        deltaMs: bestDiff,
        count: this._cal.deltas.length,
        total: this._cal.count,
        deltas: this._cal.deltas.slice()
      };
    }

    getCalibrationResult() {
      if (!this._cal) return { count: 0, median: null, average: null, deltas: [] };
      const deltas = this._cal.deltas.slice().sort((a, b) => a - b);
      const median = deltas.length
        ? (deltas.length % 2
          ? deltas[Math.floor(deltas.length / 2)]
          : (deltas[deltas.length / 2 - 1] + deltas[deltas.length / 2]) / 2)
        : null;
      const average = deltas.length
        ? deltas.reduce((sum, n) => sum + n, 0) / deltas.length : null;
      return {
        count: deltas.length,
        median: median === null ? null : Math.round(median),
        average: average === null ? null : Math.round(average),
        deltas: this._cal.deltas.slice()
      };
    }

    stopCalibration() {
      if (!this.ctx) return;
      if (this._calGain) {
        const gain = this._calGain;
        try {
          gain.gain.cancelScheduledValues(this.ctx.currentTime);
          gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.015);
          window.setTimeout(() => {
            try { gain.disconnect(); } catch (error) { /* 忽略 */ }
          }, 1200);
        } catch (error) { /* 忽略 */ }
      }
      this._cal = null;
      this._calGain = null;
    }

    getDebugState() {
      return {
        state: this.ctx ? this.ctx.state : 'none',
        latencyMs: this.getLatencyMs(),
        isPlaying: this.isPlaying,
        eventIndex: this.eventIndex,
        events: this.events.length,
        songTime: this.getSongTime()
      };
    }
  }

  window.JIELING = window.JIELING || {};
  window.JIELING.AudioEngine = AudioEngine;
})();

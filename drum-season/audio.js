// Classic script. All times, including the four pickup beats, share one audio clock.
const music = (() => {
  'use strict';
  let ctx = null, master, noise, muted = false, session, revision = 0, lastTime = 0;
  const voices = new Set();
  const scale = [0, 2, 4, 7, 9];
  // Tonic, bass movement and two answering phrases, expressed in pentatonic steps.
  const scores = [
    [293.665, [0, 3, 4, 0, 2, 1, 3, 0], [0, 1, 2, 3, 5, 4, 3, 2, 1, 3, 2, 1, 0, -2, -1, 0]],
    [329.628, [0, 4, 1, 3, 4, 2, 3, 0], [3, 5, 4, 3, 2, 3, 1, 2, 4, 6, 5, 3, 1, 2, 1, 0]],
    [261.626, [4, 2, 3, 0, 4, 1, 3, 4], [4, 2, 1, 2, 3, 5, 3, 2, 0, 1, 3, 2, 1, 0, -2, -1]],
    [246.942, [0, 1, 4, 2, 0, 4, 3, 0], [0, 3, 2, 5, 4, 3, 1, 0, -1, 1, 2, 4, 3, 2, 1, 0]],
    [349.228, [0, 3, 1, 4, 2, 4, 3, 0], [0, 2, 3, 5, 6, 5, 4, 3, 2, 4, 5, 7, 6, 3, 1, 0]]
  ];

  async function unlock() {
    if (!ctx || ctx.state === 'closed') {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) throw new Error('浏览器不支持 Web Audio，请更换浏览器。');
      const ac = new Audio({ latencyHint: 'interactive' });
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.82;
      master.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      ctx = ac;
      lastTime = 0;
    }
    if (ctx.state !== 'running') {
      let timer;
      try {
        await Promise.race([ctx.resume(), new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('请点击页面以启用声音。')), 2500);
        })]);
      } finally { clearTimeout(timer); }
    }
    if (ctx.state !== 'running') throw new Error('音频未启动，请再次点击。');
  }

  function now() {
    if (!ctx) return 0;
    const t = ctx.currentTime;
    if (ctx.state !== 'running') return lastTime;
    let estimate = t - (ctx.baseLatency || 0) - (ctx.outputLatency || 0);
    // Extrapolate the hardware timestamp between render quanta, not past the graph.
    const stamp = ctx.getOutputTimestamp?.();
    if (stamp && stamp.contextTime > 0) {
      const age = (performance.now() - stamp.performanceTime) / 1000;
      if (Number.isFinite(age) && Math.abs(age) < 0.25) estimate = stamp.contextTime + age;
    }
    lastTime = Math.max(lastTime, Math.min(t, estimate));
    return lastTime;
  }

  function mute(value) {
    muted = !!value;
    if (ctx && ctx.state !== 'closed') master.gain.setTargetAtTime(muted ? 0 : 0.82, ctx.currentTime, 0.005);
  }

  function stop() {
    revision++;
    if (session) clearInterval(session.timer);
    session = null;
    for (const source of voices) {
      try { source.stop(); } catch { /* already ended */ }
      source.disconnect();
    }
    voices.clear();
  }

  function play(source, output, t, length, volume, attack = 0.003, sustain = 0) {
    const env = ctx.createGain();
    const gain = env.gain;
    gain.setValueAtTime(0, t);
    gain.linearRampToValueAtTime(volume, t + attack);
    if (sustain) gain.linearRampToValueAtTime(volume * 0.66, t + sustain);
    gain.exponentialRampToValueAtTime(0.0001, t + length);
    output.connect(env);
    env.connect(master);
    source.onended = () => {
      voices.delete(source);
      source.disconnect();
      env.disconnect();
    };
    voices.add(source);
    source.start(t);
    source.stop(t + length + 0.006);
  }

  function tone(t, hz, length, volume, wave = 'sine', bend = 1, sustain = 0) {
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(hz * bend, t);
    if (bend !== 1) osc.frequency.exponentialRampToValueAtTime(hz, t + Math.min(0.065, length / 2));
    play(osc, osc, t, length, volume, sustain ? 0.028 : 0.003, sustain);
  }

  function brush(t, hz, length, volume) {
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    src.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.value = hz;
    filter.Q.value = 0.8;
    src.connect(filter);
    play(src, filter, t, length, volume);
  }

  function drum(t, hz, volume) {
    tone(t, hz, 0.42, volume, 'sine', 2.12);
    tone(t, hz * 1.58, 0.22, volume * 0.48, 'triangle', 1.36);
    brush(t, 1200, 0.083, volume * 0.7);
  }

  function hit(key, id) {
    if (!ctx || ctx.state !== 'running' || muted) return;
    const t = ctx.currentTime;
    if (id===5) {
      const f={L:349.23,U:392,D:440,R:523.25}[key];
      for(const [ratio,amp,len] of [[1,.19,1.3],[2.04,.085,.82],[2.71,.052,.39],[4.12,.03,.21]]) tone(t,f*ratio,len,amp);
      brush(t,3100,.037,.12);
    } else if(id===4){drum(t,key==='L'?104:135,.27);brush(t+.04,1700,.28,.2)}
    else if(id===2){tone(t,key==='L'?587:784,.28,.22,'sine',.62);brush(t,2300,.17,.13)}
    else if(id===3){tone(t,523.25,.48,.16);tone(t,1049,.32,.09);drum(t,92,.19)}
    else if (key === 'S') drum(t, 85, 0.34);
    else if (key === 'L' || key === 'R') {
      const f = key === 'L' ? 480 : 710;
      tone(t, f, 0.15, 0.21, 'triangle', 1.13);
      tone(t, f * 1.8, 0.08, 0.085);
      brush(t, 2600, 0.05, 0.16);
    } else if (key === 'U') {
      brush(t, 6100, 0.38, 0.18);
      tone(t, 1450, 0.27, 0.065);
    } else if (key === 'D') drum(t, 136, 0.28);
  }

  function arrange(level) {
    const { beat, duration, notes, id } = level;
    const [root, bass, phrase] = scores[id - 1];
    const pitch = n => root * 2 ** (Math.floor(n / 5) + scale[(n % 5 + 5) % 5] / 12);
    const events = [];
    function at(time, fn) { if (time < duration) events.push({ time, fn }); }
    for (let i = 0; i < 4; i++) {
      at(i * beat, t => {
        tone(t, i === 3 ? 1180 : 790, 0.16, 0.18, 'triangle');
        brush(t, 2200, 0.08, 0.12);
      });
    }
    for (let i = 0; (i + 4) * beat < duration; i++) {
      const time = (i + 4) * beat, bar = Math.floor(i / 4), pos = i % 4;
      const base = bass[bar % 8];
      at(time, t => {
        if (pos % 2 === 0) {
          drum(t, pos ? 89 : 68, pos ? 0.16 : 0.23);
          tone(t, pitch(base - 10), beat * 1.95, 0.135, 'triangle');
        } else {
          tone(t, 385, 0.16, 0.105, 'triangle', 1.1);
          brush(t, 2300, 0.16, 0.14);
        }
        if (pos === 0 && bar % 4 === 0) {
          brush(t, 5700, 0.75, 0.09);
          tone(t, pitch(base), beat * 3, 0.045, 'sine', 0.98, beat * 1.6);
        }
      });
      at(time + beat / 2, t => {
        brush(t, 6800, 0.09, 0.061);
        if (pos % 2 || id === 5) tone(t, pitch(base + (pos === 3 ? 3 : 0)), beat, 0.06, 'triangle');
      });
      if (pos === 3 && bar % 4 === 3) at(time + beat * 0.75, t => drum(t, 123, 0.115));
    }
    // One melodic attack per chord. Avoid notes leave a rest, never a hit cue.
    const melody = notes.filter(n => n && n.type !== 'avoid' && Number.isFinite(n.time) && n.time >= 0 && n.time < duration)
      .sort((a, b) => a.time - b.time).filter((n, i, a) => !i || n.time !== a[i - 1].time);
    melody.forEach((n, i) => {
      const degree = i === melody.length - 1 ? bass[7] : phrase[i % 16];
      const f = pitch(degree), hold = n.type === 'hold' && Number.isFinite(n.length) ? Math.max(0, n.length) : 0;
      at(n.time, t => {
        tone(t, f, beat * 1.45, 0.145, 'triangle', 1.016);
        tone(t, f * 2.003, beat * 0.8, id === 3 ? 0.034 : 0.058);
        tone(t, f * 3.01, 0.145, 0.036);
        if (hold > 0.05) {
          tone(t, f, hold + 0.18, 0.087, 'sine', 0.955, hold);
          tone(t, f * 2.007, hold + 0.22, 0.024, 'sine', 0.98, hold);
        }
      });
    });
    return events.sort((a, b) => a.time - b.time);
  }

  async function start(level) {
    stop();
    const token = revision;
    if (!level || !Number.isInteger(level.id) || !scores[level.id - 1] || !Array.isArray(level.notes) ||
        !(level.beat >= 0.1 && level.beat <= 10) || !(level.duration > 0 && level.duration <= 3600)) {
      throw new Error('无效的关卡谱面。');
    }
    await unlock();
    if (token !== revision) throw new DOMException('启动已取消', 'AbortError');
    if (level.audioUrl) {
      const res = await fetch(level.audioUrl);
      if (!res.ok) throw new Error('音轨无法读取');
      const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
      if (token !== revision) throw new DOMException('启动已取消', 'AbortError');
      const src = ctx.createBufferSource(), startAt = ctx.currentTime + .2;
      src.buffer = buffer;
      src.connect(master);
      voices.add(src);
      src.onended = () => { voices.delete(src); src.disconnect(); };
      src.start(startAt);
      return startAt;
    }
    const events = arrange(level);
    const origin = ctx.currentTime + 0.2;
    let cursor = 0;
    function tick() {
      if (token !== revision) return;
      const clock = ctx.currentTime;
      while (cursor < events.length && origin + events[cursor].time <= clock + 0.36) {
        const event = events[cursor++], t = origin + event.time;
        if (t >= clock - 0.025) event.fn(Math.max(t, clock));
      }
      if (cursor === events.length) clearInterval(session.timer);
    }
    session = { timer: setInterval(() => {
      try { tick(); } catch (error) { stop(); console.error('音频调度失败', error); }
    }, 50) };
    try { tick(); } catch (error) { stop(); throw error; }
    return origin;
  }

  return { get ctx() { return ctx; }, unlock, start, stop, hit, mute, now };
})();

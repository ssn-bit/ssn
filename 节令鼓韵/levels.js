/* =========================================================
 * 节令鼓韵 · levels.js
 * 关卡数据：BPM、拍号、音符时间表、视觉事件、判定类型
 * 音色与旋律均由 Web Audio 实时合成，不依赖外部录音。
 * beat 均以“音乐第 0 拍”为基准；实际秒数 = (countIn + beat) × 60 / BPM。
 * ========================================================= */
(function () {
  'use strict';

  const PENTATONIC = [0, 2, 4, 7, 9]; // 宫商角徵羽

  const WINDOWS = Object.freeze({ perfect: 50, good: 100 });
  // 第三关以长按与连续轻打为主，采用更宽容的起势窗口，降低松手衔接压力。
  const HOLD_WINDOWS = Object.freeze({ perfect: 85, good: 180 });

  const notesFromBeats = (beats) => beats.map((beat) => ({ beat: beat, kind: 'tap' }));
  const laneNotes = (rows) => rows.map((row) => ({
    beat: row[0], lane: row[1], kind: row[2] || 'lotus'
  }));

  /* 五关数据 -------------------------------------------------
   * judgeType: tap / lane / hold / alternate / direction
   * notes[].kind: 击鼓、莲花、长灯、划桨、编钟
   * music.form 每项覆盖两小节；melody 每项为 16 个八分音符。
   * 音频引擎会据此合成原创五声音阶旋律。
   */
  const LEVELS = [
    {
      id: 1,
      chapter: '立春',
      seal: '春',
      title: '击鼓迎春',
      subtitle: '一鼓惊春，百花开遍',
      bpm: 100,
      countIn: 4,
      bars: 16,
      tailBeats: 4,
      difficulty: 1,
      judgeType: 'tap',
      windows: WINDOWS,
      cover: 'assets/level1-spring.jpg',
      audioUrl: null,
      coverAlt: '手绘击鼓迎春插画',
      palette: {
        sky: '#F5E8CB', sky2: '#EBD6AD', primary: '#C8402F', secondary: '#24766B',
        ink: '#25221D', accent: '#D9A441', paper: '#F8F0DC', glow: '#F2B84B'
      },
      tutorial: {
        title: '听准鼓心，一击迎春',
        steps: [
          '先听四拍引子，随后春鼓会亮起节拍环。',
          '在鼓点到达鼓心的瞬间，按空格 / 点击 / 触摸。',
          '连续击准可累积连击，鼓面会震出花瓣。'
        ],
        tip: '不要追着声音抢拍，等花瓣落进鼓心再落槌。'
      },
      controlHint: '空格 / 任意点击',
      music: {
        root: 62,
        scale: PENTATONIC,
        lead: 'pluck',
        melodyA: [0, 2, 4, 2, 4, 3, 2, 1, 0, 2, 4, 5, 4, 3, 2, -1],
        melodyB: [5, 4, 2, 4, 3, 2, 1, 3, 2, 4, 5, 6, 5, 4, 2, -1],
        form: ['A', 'A', 'B', 'A', 'B', 'B', 'A', 'B'],
        bass: [0, 3, 4, 0],
        drums: ['K', '.', 'H', '.', 'S', '.', 'H', 'k'],
        fills: [8, 12, 15],
        gongs: [0, 16, 32, 48, 60],
        gongEvery: 0,
        leadGain: 0.16
      },
      /* 38 个鼓点：以八分为最小单位，逐渐加入切分 */
      notes: notesFromBeats([
        4, 6, 8, 10, 12, 14, 15,
        16, 18, 20, 22, 24, 26, 27,
        28, 30, 31, 32, 34, 36, 37,
        38, 40, 42, 44, 46, 47, 48,
        50, 52, 53, 54, 56, 58, 60, 61, 62, 63
      ]),
      frogs: [],
      visualEvents: [
        { beat: 0, type: 'curtain' },
        { beat: 4, type: 'petalBurst' },
        { beat: 16, type: 'petalRain' },
        { beat: 24, type: 'bird' },
        { beat: 32, type: 'gong' },
        { beat: 40, type: 'petalRain' },
        { beat: 48, type: 'lanternLight' },
        { beat: 56, type: 'petalRain' },
        { beat: 60, type: 'finale' }
      ]
    },
    {
      id: 2,
      chapter: '夏至',
      seal: '荷',
      title: '荷塘采莲',
      subtitle: '莲叶接天，蛙声一片',
      bpm: 112,
      countIn: 4,
      bars: 16,
      tailBeats: 4,
      difficulty: 2,
      audioUrl: null,
      judgeType: 'lane',
      windows: WINDOWS,
      cover: null,
      palette: {
        sky: '#E9DFC3', sky2: '#CFE5D0', primary: '#D9513F', secondary: '#2A7B6D',
        ink: '#182F2B', accent: '#EDC96B', paper: '#F7EFD9', glow: '#F1B84A',
        water: '#3C9183', waterDeep: '#195C55'
      },
      tutorial: {
        title: '左采莲，右采莲，青蛙不能点',
        steps: [
          '莲花落向左叶时按 ←（或点左叶），落向右叶时按 →。',
          '青蛙会突然蹲在荷叶上；它出现时不要按那一侧。',
          '连续采到莲花会溅起水花；误碰青蛙会断连击。'
        ],
        tip: '水面波纹散开的那一刻，就是莲花落到叶心的拍点。'
      },
      controlHint: '← / →，或点击左右荷叶',
      music: {
        root: 65,
        scale: PENTATONIC,
        lead: 'flute',
        melodyA: [0, -1, 2, -1, 4, -1, 2, -1, 4, -1, 3, 2, 1, -1, 2, -1],
        melodyB: [4, 2, 4, 5, 3, 2, 3, 4, 2, 1, 0, 2, 4, -1, 1, -1],
        form: ['A', 'A', 'B', 'A', 'B', 'A', 'B', 'B'],
        bass: [0, 3, 4, 1],
        drums: ['W', '.', 'H', '.', 'k', '.', 'H', '.'],
        fills: [8, 16, 24, 32, 40, 48, 56],
        gongs: [0, 32, 60],
        leadGain: 0.14
      },
      notes: laneNotes([
        [4, 'L'], [6, 'R'], [8, 'L'], [10, 'R'], [12, 'L'], [14, 'R'],
        [16, 'L'], [18, 'R'], [20, 'L'], [22, 'R'], [24, 'L'], [26, 'R'],
        [28, 'L'], [30, 'R'], [32, 'L'], [34, 'R'], [36, 'L'], [38, 'R'],
        [40, 'L'], [42, 'R'], [44, 'L'], [45, 'R'], [46, 'L'], [48, 'R'],
        [50, 'L'], [52, 'R'], [54, 'L'], [55, 'R'], [56, 'L'], [58, 'R'],
        [60, 'L'], [61, 'R'], [62, 'L'], [63, 'R']
      ]),
      /* 青蛙是“禁止音符”，不占莲花数量 */
      frogs: [
        { beat: 15.5, lane: 'L' }, { beat: 23.5, lane: 'R' },
        { beat: 31.5, lane: 'L' }, { beat: 43.5, lane: 'R' },
        { beat: 47.5, lane: 'L' }, { beat: 51.5, lane: 'R' },
        { beat: 59.5, lane: 'L' }
      ],
      visualEvents: [
        { beat: 0, type: 'ripple' },
        { beat: 4, type: 'dragonfly' },
        { beat: 15, type: 'frog' },
        { beat: 23, type: 'frog' },
        { beat: 32, type: 'lotusBloom' },
        { beat: 43, type: 'frog' },
        { beat: 47, type: 'frog' },
        { beat: 51, type: 'frog' },
        { beat: 56, type: 'ripple' },
        { beat: 60, type: 'finale' }
      ]
    },
    {
      id: 3,
      chapter: '上元',
      seal: '灯',
      title: '花灯巡游',
      subtitle: '一串花灯，穿过月门',
      bpm: 96,
      countIn: 4,
      bars: 16,
      tailBeats: 4,
      difficulty: 3,
      audioUrl: null,
      judgeType: 'hold',
      windows: HOLD_WINDOWS,
      holdGrace: 0.28,
      cover: null,
      palette: {
        sky: '#7B2B29', sky2: '#402323', primary: '#E6B153', secondary: '#1D5B52',
        ink: '#211A17', accent: '#F08B50', paper: '#F4E4C3', glow: '#FFD176'
      },
      tutorial: {
        title: '花灯巡游，按住引路',
        steps: [
          '引路灯会沿月门巡游；看顶部提示条变成红底“按！”时，再按住。',
          '按住空格 / 点击 / 触摸并保持，也可以用短间隔连续轻打。',
          '本关判定更宽容：Perfect ±85 ms、Good ±180 ms，松手还有 0.28 秒缓冲。'
        ],
        tip: '提示条由“准备按住”变成“按！按住”时立刻落手；整串花灯穿过节拍环才计分。'
      },
      controlHint: '看提示条 · 出现“按！”时按住 / 连续轻打',
      music: {
        root: 57,
        scale: PENTATONIC,
        lead: 'bell',
        melodyA: [0, -1, -1, 2, -1, 4, -1, 2, 0, -1, 2, -1, 4, -1, -1, -1],
        melodyB: [4, 3, 2, 1, 2, -1, 0, -1, 4, 5, 4, 2, 1, 0, -1, -1],
        form: ['A', 'B', 'A', 'B', 'A', 'B', 'B', 'A'],
        bass: [0, 2, 3, 1],
        drums: ['k', '.', '.', 'H', '.', '.', 'T', '.'],
        fills: [8, 16, 24, 32, 40, 48, 56],
        gongs: [0, 16, 32, 48, 60],
        leadGain: 0.13
      },
      /* 每个长按之间至少留 1 拍以上的换气；不再出现首尾紧贴的连续按压。 */
      notes: [
        { beat: 4, kind: 'hold', duration: 3 },
        { beat: 8, kind: 'hold', duration: 2 },
        { beat: 12, kind: 'hold', duration: 3 },
        { beat: 16, kind: 'hold', duration: 4 },
        { beat: 24, kind: 'hold', duration: 4 },
        { beat: 32, kind: 'hold', duration: 3 },
        { beat: 36, kind: 'hold', duration: 2 },
        { beat: 40, kind: 'hold', duration: 3 },
        { beat: 44, kind: 'hold', duration: 3 },
        { beat: 48, kind: 'hold', duration: 2 },
        { beat: 52, kind: 'hold', duration: 3 },
        { beat: 56, kind: 'hold', duration: 3 },
        { beat: 60, kind: 'hold', duration: 4 }
      ],
      frogs: [],
      visualEvents: [
        { beat: 0, type: 'lanternParade' },
        { beat: 4, type: 'lanternLight' },
        { beat: 16, type: 'cloud' },
        { beat: 24, type: 'lanternParade' },
        { beat: 32, type: 'lanternLight' },
        { beat: 40, type: 'cloud' },
        { beat: 48, type: 'lanternParade' },
        { beat: 56, type: 'lanternLight' },
        { beat: 60, type: 'finale' }
      ]
    },
    {
      id: 4,
      chapter: '端午',
      seal: '舟',
      title: '龙舟竞渡',
      subtitle: '鼓催双桨，浪遏飞舟',
      bpm: 126,
      countIn: 4,
      bars: 16,
      tailBeats: 4,
      difficulty: 4,
      audioUrl: null,
      judgeType: 'alternate',
      windows: WINDOWS,
      cover: null,
      palette: {
        sky: '#F3E3C1', sky2: '#E9CF9C', primary: '#C8402F', secondary: '#237B70',
        ink: '#1E2C2A', accent: '#E7B44B', paper: '#FBF1D9', glow: '#F6C453',
        water: '#2D8A7D', waterDeep: '#155C56'
      },
      tutorial: {
        title: '一左一右，桨落鼓响',
        steps: [
          '龙舟两侧的桨会轮流亮起；左桨亮按 ←，右桨亮按 →。',
          '按节奏交替划水，不要抢拍，也不要连按同一侧。',
          '快速段会出现八分音符，跟着鼓点加速即可。'
        ],
        tip: '每一桨都会激起水花；船头的鼓会越擂越急。'
      },
      controlHint: '← → 交替，或点击左右船桨',
      music: {
        root: 60,
        scale: PENTATONIC,
        lead: 'pluck',
        melodyA: [0, 2, 0, 3, 2, 4, 2, 3, 4, 5, 4, 2, 1, 2, 1, 0],
        melodyB: [3, 4, 5, 4, 2, 1, 2, 3, 4, 5, 6, 5, 4, 2, 0, -1],
        form: ['A', 'A', 'B', 'A', 'A', 'B', 'A', 'B'],
        bass: [0, 3, 4, 1],
        drums: ['K', '.', 'T', '.', 'S', '.', 'T', 'H'],
        fills: [4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60],
        gongs: [0, 16, 32, 48, 56, 60],
        leadGain: 0.155
      },
      notes: laneNotes([
        [4, 'L'], [6, 'R'], [8, 'L'], [10, 'R'], [12, 'L'], [14, 'R'], [15, 'L'],
        [16, 'R'], [18, 'L'], [20, 'R'], [22, 'L'], [24, 'R'], [24.5, 'L'],
        [25, 'R'], [25.5, 'L'], [26, 'R'], [28, 'L'], [30, 'R'], [32, 'L'],
        [34, 'R'], [36, 'L'], [37, 'R'], [38, 'L'], [39, 'R'], [40, 'L'],
        [42, 'R'], [44, 'L'], [46, 'R'], [48, 'L'], [48.5, 'R'], [49, 'L'],
        [49.5, 'R'], [50, 'L'], [52, 'R'], [54, 'L'], [56, 'R'], [58, 'L'],
        [60, 'R'], [62, 'L'], [63, 'R']
      ]),
      frogs: [],
      visualEvents: [
        { beat: 0, type: 'waves' },
        { beat: 4, type: 'splash' },
        { beat: 16, type: 'waveCrest' },
        { beat: 24, type: 'splash' },
        { beat: 32, type: 'waveCrest' },
        { beat: 40, type: 'splash' },
        { beat: 48, type: 'waveCrest' },
        { beat: 56, type: 'splash' },
        { beat: 60, type: 'finale' }
      ]
    },
    {
      id: 5,
      chapter: '秋分',
      seal: '钟',
      title: '编钟皮影',
      subtitle: '钟鸣影动，一梦千秋',
      bpm: 84,
      countIn: 4,
      bars: 18,
      tailBeats: 4,
      difficulty: 4,
      audioUrl: null,
      judgeType: 'lane',
      windows: WINDOWS,
      cover: null,
      palette: {
        sky: '#1E2825', sky2: '#101B19', primary: '#C8402F', secondary: '#2E8B79',
        ink: '#F0E3C6', accent: '#D7B461', paper: '#EEDDBB', glow: '#F4CE73',
        stage: '#222A24', bronze: '#96733A'
      },
      tutorial: {
        title: '左右双钟，皮影起舞',
        steps: [
          '场上只有左、右两面编钟：左钟按 ← / A，右钟按 → / D。',
          '也可以在左 / 右半屏点击或触摸；顶部提示条会提前亮出下一面钟。',
          '连续敲对左右顺序，皮影会在幕布上翻袖、抬步、旋身。'
        ],
        tip: '看清提示条里的 ← / →；红底“按！”出现时落手。'
      },
      controlHint: '← → / A D · 左钟与右钟',
      music: {
        root: 53,
        scale: PENTATONIC,
        lead: 'bell',
        melodyA: [0, -1, 2, -1, 4, -1, 3, -1, 2, -1, 0, -1, 4, -1, 2, -1],
        melodyB: [0, 2, 4, 5, 4, 2, 0, -1, 3, 5, 7, 5, 4, 2, 0, -1],
        form: ['A', 'A', 'B', 'A', 'B', 'B', 'A', 'B', 'B'],
        bass: [0, 3, 4, 2],
        drums: ['k', '.', 'T', '.', 'k', '.', 'B', '.'],
        fills: [8, 16, 24, 32, 40, 48, 56, 64],
        gongs: [0, 16, 32, 48, 60, 68],
        leadGain: 0.13
      },
      /* 只有左右两个输入；左右交替落钟，让皮影跟着转袖抬步。 */
      notes: [
        { beat: 4, lane: 'L' }, { beat: 6, lane: 'R' },
        { beat: 8, lane: 'L' }, { beat: 10, lane: 'R' },
        { beat: 12, lane: 'L' }, { beat: 14, lane: 'R' },
        { beat: 16, lane: 'L' },
        { beat: 20, lane: 'R' }, { beat: 22, lane: 'L' },
        { beat: 24, lane: 'R' },
        { beat: 28, lane: 'L' }, { beat: 28.5, lane: 'R' },
        { beat: 30, lane: 'L' }, { beat: 32, lane: 'R' },
        { beat: 36, lane: 'L' }, { beat: 38, lane: 'R' },
        { beat: 40, lane: 'L' },
        { beat: 44, lane: 'R' }, { beat: 46, lane: 'L' },
        { beat: 48, lane: 'R' },
        { beat: 52, lane: 'L' }, { beat: 53, lane: 'R' },
        { beat: 54, lane: 'L' },
        { beat: 58, lane: 'R' }, { beat: 60, lane: 'L' },
        { beat: 62, lane: 'R' },
        { beat: 66, lane: 'L' }, { beat: 68, lane: 'R' },
        { beat: 70, lane: 'L' }
      ],
      frogs: [],
      visualEvents: [
        { beat: 0, type: 'curtain' },
        { beat: 4, type: 'bell' },
        { beat: 12, type: 'puppet' },
        { beat: 24, type: 'bell' },
        { beat: 32, type: 'puppet' },
        { beat: 40, type: 'bell' },
        { beat: 48, type: 'puppet' },
        { beat: 60, type: 'bell' },
        { beat: 68, type: 'finale' }
      ]
    }
  ];

  /* 把 beat 数据展开为秒级时间表；返回深拷贝，避免重玩污染数据 */
  function prepareLevel(level) {
    const spb = 60 / level.bpm;
    const countIn = level.countIn || 0;
    const musicEnd = (countIn + level.bars * 4) * spb;
    const duration = (countIn + level.bars * 4 + (level.tailBeats || 0)) * spb;
    const notes = level.notes.map((note, index) => {
      const beat = note.beat;
      const holdBeats = note.duration || 0;
      return Object.assign({}, note, {
        id: level.id + '-' + index,
        index: index,
        time: (countIn + beat) * spb,
        endTime: (countIn + beat + holdBeats) * spb,
        holdSeconds: holdBeats * spb,
        state: 'pending',
        result: null,
        judged: false
      });
    });
    const frogs = (level.frogs || []).map((frog, index) => Object.assign({}, frog, {
      id: 'frog-' + level.id + '-' + index,
      time: (countIn + frog.beat) * spb,
      state: 'pending'
    }));
    const events = (level.visualEvents || []).map((event) => Object.assign({}, event, {
      time: (countIn + event.beat) * spb
    }));
    return Object.assign({}, level, {
      spb: spb,
      countIn: countIn,
      duration: duration,
      musicStart: countIn * spb,
      musicEnd: musicEnd,
      notes: notes,
      frogs: frogs,
      visualEvents: events
    });
  }

  function gradeFor(accuracy, missCount) {
    if (missCount === 0 && accuracy >= 99.5) return { grade: 'S', title: '天籁', tone: 'gold' };
    if (accuracy >= 94) return { grade: 'S', title: '天籁', tone: 'gold' };
    if (accuracy >= 86) return { grade: 'A', title: '余音绕梁', tone: 'red' };
    if (accuracy >= 74) return { grade: 'B', title: '有板有眼', tone: 'teal' };
    if (accuracy >= 60) return { grade: 'C', title: '渐入佳境', tone: 'ink' };
    return { grade: 'D', title: '再试一次', tone: 'ink' };
  }

  function formatDuration(seconds) {
    const s = Math.round(seconds);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  function isUnlocked(levelId, progress) {
    if (levelId <= 1) return true;
    return !!progress[levelId - 1];
  }

  window.JIELING_LEVELS = LEVELS;
  window.JIELING = window.JIELING || {};
  window.JIELING.Levels = LEVELS;
  window.JIELING.LevelTools = {
    prepareLevel: prepareLevel,
    gradeFor: gradeFor,
    formatDuration: formatDuration,
    isUnlocked: isUnlocked,
    PENTATONIC: PENTATONIC,
    WINDOWS: WINDOWS
  };
})();

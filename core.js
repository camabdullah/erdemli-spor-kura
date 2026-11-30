(function (root) {
  'use strict';
  const GROUP_COUNTS = [2, 4, 8];
  const normalize = value => value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLocaleUpperCase('tr-TR');
  const clone = value => JSON.parse(JSON.stringify(value));
  const fail = message => { throw new Error(message); };
  const label = index => String.fromCharCode(65 + index);
  function cleanName(value) {
    if (typeof value !== 'string' || !value.trim() || value.trim().length > 60 || /[\u0000-\u001f\u007f]/u.test(value)) fail('İsim 1–60 karakter olmalı ve tek satırda yazılmalı.');
    return value.normalize('NFKC').trim().replace(/\s+/gu, ' ');
  }
  function cleanTitle(value) {
    if (typeof value !== 'string' || !value.trim() || value.trim().length > 80 || /[\u0000-\u001f\u007f]/u.test(value)) fail('Turnuva adı 1–80 karakter olmalı.');
    return value.trim();
  }
  function parseParticipants(text) {
    if (typeof text !== 'string' || text.length > 10000) fail('Katılımcı listesi çok uzun.');
    const names = text.split(/\r?\n/u).filter(n => n.trim()).map(cleanName);
    if (new Set(names.map(normalize)).size !== names.length) fail('Listede tekrarlanan isim var. Aynı adlı oyunculara sınıf veya numara ekleyin.');
    return names;
  }
  function createState(groupCount = 4) {
    if (!GROUP_COUNTS.includes(groupCount)) fail('2, 4 veya 8 grup seçin.');
    return { version: 1, revision: 0, title: 'ERDEMLİ SPOR', groupCount, participants: [], placements: [], pending: null, screen: 'welcome', sound: false };
  }
  function validate(input) {
    if (!input || input.version !== 1 || !GROUP_COUNTS.includes(input.groupCount)) fail('Bu dosya desteklenen bir kura yedeği değil.');
    const state = createState(input.groupCount);
    state.title = cleanTitle(input.title);
    if (!Number.isSafeInteger(input.revision) || input.revision < 0) fail('Yedek sürümü geçersiz.');
    state.revision = input.revision;
    if (!Array.isArray(input.participants) || input.participants.length > input.groupCount * 4) fail('Katılımcı sayısı grup kapasitesini aşıyor.');
    state.participants = input.participants.map(cleanName);
    const roster = new Set(state.participants.map(normalize));
    if (roster.size !== state.participants.length) fail('Katılımcı isimleri tekrarlanıyor.');
    if (!Array.isArray(input.placements) || input.placements.length > input.groupCount * 4) fail('Grup kayıtları geçersiz.');
    const seen = new Set(), sizes = Array(input.groupCount).fill(0);
    state.placements = input.placements.map(entry => {
      if (!entry || !Number.isInteger(entry.group) || entry.group < 0 || entry.group >= input.groupCount) fail('Geçersiz grup kaydı.');
      const name = cleanName(entry.name), key = normalize(name);
      if (seen.has(key)) fail('Bir oyuncu birden fazla grupta.');
      if (roster.size && !roster.has(key)) fail('Gruplarda listede olmayan bir oyuncu var.');
      if (++sizes[entry.group] > 4) fail('Bir grupta dörtten fazla oyuncu var.');
      seen.add(key);
      return { name, group: entry.group };
    });
    if (input.pending !== null) {
      const name = cleanName(input.pending), key = normalize(name);
      if (seen.has(key) || (roster.size && !roster.has(key))) fail('Ekrana açılan isim geçersiz.');
      if (seen.size >= input.groupCount * 4) fail('Bütün gruplar dolu.');
      state.pending = name;
    }
    if (!['welcome', 'draw', 'groups'].includes(input.screen)) fail('Ekran durumu geçersiz.');
    state.screen = input.screen;
    state.sound = input.sound === true;
    return state;
  }
  function next(state) { const copy = clone(state); copy.revision++; return copy; }
  function configure(state, { title, groupCount, participants }) {
    if (!GROUP_COUNTS.includes(groupCount)) fail('2, 4 veya 8 grup seçin.');
    if ((state.placements.length || state.pending) && groupCount !== state.groupCount) fail('Grup sayısını değiştirmeden önce yeni kura başlatın.');
    const copy = next(state);
    copy.title = cleanTitle(title); copy.groupCount = groupCount;
    copy.participants = Array.isArray(participants) ? participants.map(cleanName) : parseParticipants(participants);
    return validate(copy);
  }
  function reveal(state, value) {
    if (state.pending) fail('Önce ekrandaki ismi yerleştirin veya iptal edin.');
    if (state.placements.length >= state.groupCount * 4) fail('Bütün gruplar dolu.');
    let name = cleanName(value);
    if (state.placements.some(p => normalize(p.name) === normalize(name))) fail('Bu oyuncu zaten bir gruba yerleştirildi.');
    if (state.participants.length) {
      const registered = state.participants.find(n => normalize(n) === normalize(name));
      if (!registered) fail('Bu isim katılımcı listesinde yok. Listeden seçin veya ayarları güncelleyin.');
      name = registered;
    }
    const copy = next(state); copy.pending = name; copy.screen = 'draw'; return copy;
  }
  function place(state, group) {
    if (!state.pending) fail('Önce fiziksel kurada çıkan ismi ekrana açın.');
    if (!Number.isInteger(group) || group < 0 || group >= state.groupCount) fail('Geçerli bir grup seçin.');
    if (state.placements.filter(p => p.group === group).length >= 4) fail('Bu grup dolu. Başka bir grup seçin.');
    const copy = next(state); copy.placements.push({ name: copy.pending, group }); copy.pending = null; copy.screen = 'draw'; return copy;
  }
  function cancel(state) { const copy = next(state); copy.pending = null; copy.screen = 'groups'; return copy; }
  function rename(state, originalName, value) {
    const exists = typeof originalName === 'string' && (state.placements.some(p => p.name === originalName) || state.pending === originalName);
    if (!exists) fail('Bu isim değişmiş veya kaldırılmış. Düzenleme penceresini yeniden açın.');
    const name = cleanName(value), oldKey = normalize(originalName), newKey = normalize(name);
    const others = [...state.participants, ...state.placements.map(p => p.name), ...(state.pending ? [state.pending] : [])].filter(n => normalize(n) !== oldKey);
    if (others.some(n => normalize(n) === newKey)) fail('Bu isim başka bir oyuncuda var. Sınıf veya numara ekleyerek ayırt edin.');
    const copy = next(state);
    copy.placements = copy.placements.map(p => p.name === originalName ? { ...p, name } : p);
    if (copy.pending === originalName) copy.pending = name;
    copy.participants = copy.participants.map(n => normalize(n) === oldKey ? name : n);
    return validate(copy);
  }
  function undo(state) {
    if (state.pending) fail('Geri almadan önce ekrandaki ismi iptal edin.');
    if (!state.placements.length) fail('Geri alınacak yerleştirme yok.');
    const copy = next(state); copy.pending = copy.placements.pop().name; copy.screen = 'draw'; return copy;
  }
  function changeScreen(state, screen) {
    if (!['welcome', 'draw', 'groups'].includes(screen)) fail('Geçersiz ekran.');
    const copy = next(state); copy.screen = screen; return copy;
  }
  function toggleSound(state) { const copy = next(state); copy.sound = !copy.sound; return copy; }
  function reset(state) { const copy = createState(state.groupCount); copy.title = state.title; copy.participants = state.participants.slice(); copy.sound = state.sound; copy.revision = state.revision + 1; return copy; }
  function groups(state) { return Array.from({ length: state.groupCount }, (_, group) => state.placements.filter(p => p.group === group).map(p => p.name)); }
  function remaining(state) { const placed = new Set(state.placements.map(p => normalize(p.name))); return state.participants.filter(n => !placed.has(normalize(n))); }
  function fixtures(state) {
    return groups(state).flatMap((names, group) => {
      const rounds = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];
      return rounds.flatMap((pairs, round) => pairs.filter(([a, b]) => names[a] && names[b]).map(([a, b]) => ({ group: label(group), round: round + 1, home: names[a], away: names[b] })));
    });
  }
  root.KuraCore = Object.freeze({ GROUP_COUNTS, normalize, label, parseParticipants, createState, validate, configure, reveal, place, cancel, rename, undo, changeScreen, toggleSound, reset, groups, remaining, fixtures });
})(globalThis);

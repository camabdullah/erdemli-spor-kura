import test from 'node:test';
import assert from 'node:assert/strict';
import '../core.js';
const C = globalThis.KuraCore;

test('Türkçe ve boşlukları gözeten tekrar kontrolü', () => {
  assert.throws(() => C.parseParticipants('İsmail Demir\nismail  demir'), /tekrarlanan/);
  assert.deepEqual(C.parseParticipants(' Ahmet Yılmaz \r\n\nMehmet Kaya'), ['Ahmet Yılmaz', 'Mehmet Kaya']);
});
test('roster seçimi doğru yazımı korur, liste dışı oyuncu açılmaz', () => {
  let s = C.configure(C.createState(), { title: 'Okul', groupCount: 4, participants: 'İsmail Demir\nAli Kaya' });
  assert.throws(() => C.reveal(s, 'Başka İsim'), /listesinde yok/);
  s = C.reveal(s, 'ismail demir');
  assert.equal(s.pending, 'İsmail Demir');
  assert.throws(() => C.reveal(s, 'Ali Kaya'), /Önce ekrandaki/);
  s = C.place(s, 0);
  assert.throws(() => C.reveal(s, 'ismail demir'), /zaten/);
});
test('dolu grup, grup sınırları ve başlangıçta yerleştirme engellenir', () => {
  let s = C.createState(2);
  assert.throws(() => C.place(s, 0), /Önce/);
  for (let i = 0; i < 4; i++) s = C.place(C.reveal(s, 'Oyuncu ' + i), 0);
  s = C.reveal(s, 'Beşinci');
  assert.throws(() => C.place(s, 0), /dolu/);
  assert.throws(() => C.place(s, 2), /Geçerli/);
  assert.equal(C.place(s, 1).placements.length, 5);
});
test('geri alma oyuncuyu yeniden açar, iptal yeniden çekilebilir yapar', () => {
  let s = C.place(C.reveal(C.createState(), 'Ahmet'), 1);
  const placed = structuredClone(s);
  s = C.undo(s);
  assert.equal(s.pending, 'Ahmet'); assert.equal(s.placements.length, 0);
  assert.deepEqual(placed.placements, [{ name: 'Ahmet', group: 1 }]);
  assert.throws(() => C.undo(s), /iptal/);
  s = C.place(s, 2); assert.equal(s.placements[0].group, 2);
  s = C.cancel(C.undo(s)); assert.equal(C.reveal(s, 'Ahmet').pending, 'Ahmet');
});
test('grup değişimi ve oyuncu listesi devam eden kurayı bozamaz', () => {
  const s = C.place(C.reveal(C.createState(), 'Ahmet'), 1);
  assert.throws(() => C.configure(s, { title: 'Okul', groupCount: 2, participants: '' }), /yeni kura/);
  assert.throws(() => C.configure(s, { title: 'Okul', groupCount: 4, participants: 'Ali' }), /listede olmayan/);
  assert.equal(C.configure(s, { title: 'Okul', groupCount: 4, participants: 'Ahmet\nAli' }).placements.length, 1);
});
test('yedek bozulan, tekrarlanan veya fazla yerleştirmeleri reddeder', () => {
  let s = C.place(C.reveal(C.createState(), 'Ahmet'), 0);
  assert.deepEqual(C.validate(JSON.parse(JSON.stringify(s))), s);
  assert.throws(() => C.validate({ ...s, placements: [...s.placements, ...s.placements] }), /birden fazla/);
  assert.throws(() => C.validate({ ...s, pending: 'Ahmet' }), /geçersiz/);
  assert.throws(() => C.validate({ ...s, placements: [{ name: 'Ahmet', group: 9 }] }), /Geçersiz/);
  assert.throws(() => C.validate({ ...s, revision: -1 }), /sürümü/);
  assert.throws(() => C.validate({ ...s, participants: Array(17).fill('İsim') }), /kapasitesini/);
  assert.throws(() => C.validate({ ...s, placements: Array.from({ length: 5 }, (_, i) => ({ name: 'O ' + i, group: 0 })) }), /dörtten fazla/);
});
test('8, 16, 32 kişilik kura tamamlanır; her grupta altı farklı maç oluşur', () => {
  for (const count of [2, 4, 8]) {
    let s = C.createState(count);
    for (let i = 0; i < count * 4; i++) s = C.place(C.reveal(s, 'Oyuncu ' + i), i % count);
    assert.throws(() => C.reveal(s, 'Ek oyuncu'), /dolu/);
    const matches = C.fixtures(s); assert.equal(matches.length, count * 6);
    for (let g = 0; g < count; g++) {
      const groupMatches = matches.filter(m => m.group === C.label(g));
      const unique = new Set(groupMatches.map(m => [m.home, m.away].sort().join('|')));
      assert.equal(unique.size, 6);
      for (const name of C.groups(s)[g]) assert.equal(groupMatches.filter(m => m.home === name || m.away === name).length, 3);
      for (const round of [1, 2, 3]) assert.equal(groupMatches.filter(m => m.round === round).length, 2);
    }
  }
});
test('sıfırlama yapılandırmayı korur ve kayıt sürümü artar', () => {
  let s = C.configure(C.createState(), { title: 'Turnuva', groupCount: 4, participants: 'Ahmet\nAli' });
  s = C.toggleSound(C.place(C.reveal(s, 'Ali'), 0));
  const reset = C.reset(s);
  assert.deepEqual(reset.participants, s.participants); assert.equal(reset.title, 'Turnuva'); assert.equal(reset.sound, true);
  assert.equal(reset.placements.length, 0); assert.equal(reset.screen, 'welcome'); assert.ok(reset.revision > s.revision);
  assert.equal(C.changeScreen(reset, 'groups').screen, 'groups');
});

test('yerleşmiş isim düzeltilirken grup, sıra ve katılımcı kaydı korunur', () => {
  let s = C.configure(C.createState(), { title: 'Turnuva', groupCount: 4, participants: 'Ahmt Yılmaz\nAli Kaya' });
  s = C.place(C.reveal(s, 'Ahmt Yılmaz'), 2);
  s = C.place(C.reveal(s, 'Ali Kaya'), 2);
  const before = structuredClone(s);
  const corrected = C.rename(s, 'Ahmt Yılmaz', 'Ahmet Yılmaz');
  assert.deepEqual(corrected.placements, [{ name: 'Ahmet Yılmaz', group: 2 }, { name: 'Ali Kaya', group: 2 }]);
  assert.deepEqual(corrected.participants, ['Ahmet Yılmaz', 'Ali Kaya']);
  assert.equal(corrected.screen, s.screen); assert.equal(corrected.revision, s.revision + 1);
  assert.equal(C.fixtures(corrected)[0].home, 'Ahmet Yılmaz');
  assert.deepEqual(C.validate(JSON.parse(JSON.stringify(corrected))), corrected);
  assert.deepEqual(s, before);
});
test('bekleyen isim ve yalnızca büyük küçük harf düzeltmesi desteklenir', () => {
  let s = C.reveal(C.createState(), 'ismail demr');
  s = C.rename(s, 'ismail demr', 'İsmail Demir');
  assert.equal(s.pending, 'İsmail Demir');
  s = C.place(s, 0); s = C.rename(s, 'İsmail Demir', 'İSMAİL DEMİR');
  assert.equal(C.undo(s).pending, 'İSMAİL DEMİR');
});
test('düzeltme başka bir katılımcı, yerleşen veya bekleyen isimle çakışamaz', () => {
  let s = C.configure(C.createState(), { title: 'Turnuva', groupCount: 4, participants: 'Ahmt\nİsmail\nAli' });
  s = C.place(C.reveal(s, 'Ahmt'), 0);
  assert.throws(() => C.rename(s, 'Ahmt', 'ismail'), /başka bir oyuncuda/);
  s = C.reveal(s, 'Ali');
  assert.throws(() => C.rename(s, 'Ahmt', 'ali'), /başka bir oyuncuda/);
  assert.throws(() => C.rename(s, 'Ali', 'Ahmt'), /başka bir oyuncuda/);
  s = C.place(s, 1);
  assert.throws(() => C.rename(s, 'Ahmt', 'ali'), /başka bir oyuncuda/);
});
test('boş isim ve aynı anda değişmiş kayıt reddedilir', () => {
  const s = C.place(C.reveal(C.createState(), 'Ahmt'), 0);
  assert.throws(() => C.rename(s, 'Ahmt', '   '), /1–60/);
  assert.throws(() => C.rename(s, 'Ahmt', 'a'.repeat(61)), /1–60/);
  assert.throws(() => C.rename(s, null, 'Ahmet'), /yeniden açın/);
  const corrected = C.rename(s, 'Ahmt', 'Ahmet');
  assert.throws(() => C.rename(corrected, 'Ahmt', 'Mehmet'), /yeniden açın/);
});

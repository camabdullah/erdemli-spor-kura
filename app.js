(function () {
  'use strict';
  const C = globalThis.KuraCore;
  const KEY = 'erdemli-spor-kura-v1';
  const isDisplay = new URLSearchParams(location.search).get('screen') === 'display';
  const $ = id => document.getElementById(id);
  const id = globalThis.crypto?.randomUUID?.() || String(Date.now()) + Math.random();
  let state = C.createState(), lastEnvelope = null, storageAvailable = true, channel = null;
  const soundPlayer = globalThis.CeremonySound.createPlayer();
  let displayLastSeen = 0, audioSnapshot = null, editOriginal = null;
  const cleanEnvelope = data => {
    if (!data || data.app !== KEY || typeof data.at !== 'number' || !Number.isFinite(data.at)) throw new Error('Geçersiz kayıt.');
    return { app: KEY, id: String(data.id || ''), at: data.at, state: C.validate(data.state) };
  };
  function readSaved() {
    try { const raw = localStorage.getItem(KEY); return raw ? cleanEnvelope(JSON.parse(raw)) : null; }
    catch { storageAvailable = false; return null; }
  }
  function storageNotice() {
    if (isDisplay) return;
    const node = $('storage-status');
    node.classList.toggle('warning', !storageAvailable);
    node.textContent = storageAvailable ? 'Bu tarayıcıya kaydedilir' : 'Kalıcı kayıt yok · yedek indirin';
  }
  function feedback(message, error = false) {
    if (isDisplay) return;
    $('feedback').textContent = message;
    $('feedback').classList.toggle('error', error);
  }
  function send(message) { try { channel?.postMessage({ ...message, source: id }); } catch { /* storage event is the fallback */ } }
  function accept(data) {
    try {
      const envelope = cleanEnvelope(data);
      if (lastEnvelope && (envelope.state.revision < lastEnvelope.state.revision || (envelope.state.revision === lastEnvelope.state.revision && envelope.at <= lastEnvelope.at))) return;
      state = envelope.state; lastEnvelope = envelope; render();
    } catch { /* Ignore unrelated or invalid browser messages. */ }
  }
  function publish(next) {
    state = C.validate(next);
    lastEnvelope = { app: KEY, id, at: Date.now(), state };
    try { localStorage.setItem(KEY, JSON.stringify(lastEnvelope)); storageAvailable = true; }
    catch { storageAvailable = false; }
    send({ type: 'state', envelope: lastEnvelope }); render(); storageNotice();
  }
  async function commit(transform, success) {
    const apply = () => {
      try {
        const saved = readSaved();
        if (saved && (!lastEnvelope || saved.state.revision > state.revision || (saved.state.revision === state.revision && saved.at > lastEnvelope.at))) { state = saved.state; lastEnvelope = saved; }
        publish(transform(state));
        if (success) feedback(typeof success === 'function' ? success(state) : success);
        return true;
      } catch (error) { feedback(error.message, true); return false; }
    };
    if (navigator.locks?.request) {
      try { return await navigator.locks.request(KEY + '-write', apply); }
      catch (error) { feedback('Kayıt kilidi açılamadı: ' + error.message, true); return false; }
    } else return apply();
  }
  function element(tag, className, text) {
    const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node;
  }
  function renderGroups(host, highlight = true, editable = false) {
    host.replaceChildren();
    const last = state.placements.at(-1);
    C.groups(state).forEach((names, index) => {
      const card = element('section', 'group-card'); card.setAttribute('aria-label', C.label(index) + ' grubu');
      const header = element('div', 'group-card-header');
      header.append(element('span', 'group-letter', C.label(index) + ' GRUBU'), element('span', 'group-size', names.length + ' / 4'));
      card.append(header);
      for (let slot = 0; slot < 4; slot++) {
        const name = names[slot], latest = highlight && !state.pending && last?.group === index && last.name === name;
        const row = element('div', 'player-row' + (!name ? ' empty' : '') + (latest ? ' latest' : ''));
        row.append(element('span', 'player-number', String(slot + 1)), element('span', 'player-name', name || '—'));
        if (editable && name) {
          const edit = element('button', 'edit-player', 'Düzenle');
          edit.setAttribute('aria-label', name + ' adını düzenle');
          edit.addEventListener('click', () => openNameEditor(name, `${C.label(index)} grubundaki ${slot + 1}. oyuncu. Grubu ve sırası korunacak.`));
          row.append(edit);
        }
        card.append(row);
      }
      host.append(card);
    });
  }
  function renderController() {
    renderGroups($('controller-groups'), true, true);
    const target = state.participants.length || state.groupCount * 4;
    $('progress').textContent = `${state.placements.length} / ${target} oyuncu yerleşti`;
    $('pending-box').hidden = !state.pending; $('pending-name').textContent = state.pending || '';
    $('reveal-button').disabled = Boolean(state.pending) || state.placements.length >= target;
    $('player-name').disabled = Boolean(state.pending) || state.placements.length >= target;
    $('undo').disabled = Boolean(state.pending) || !state.placements.length;
    $('group-picker').replaceChildren();
    C.groups(state).forEach((names, group) => {
      const button = element('button', 'pick-group', C.label(group));
      button.append(element('small', '', names.length + ' / 4'));
      button.disabled = !state.pending || names.length >= 4;
      button.setAttribute('aria-label', C.label(group) + ' grubuna yerleştir, ' + names.length + ' oyuncu');
      button.addEventListener('click', () => commit(s => C.place(s, group), s => `${s.placements.at(-1).name}, ${C.label(group)} grubuna yerleşti.`));
      $('group-picker').append(button);
    });
    const remaining = C.remaining(state);
    $('remaining-names').replaceChildren(...remaining.map(name => { const option = document.createElement('option'); option.value = name; return option; }));
    $('remaining-summary').textContent = state.participants.length ? (remaining.length ? remaining.join(' · ') : 'Bütün katılımcılar gruplarına yerleşti.') : 'İsimleri ayarlardan topluca ekleyebilir veya tek tek girebilirsiniz.';
    document.querySelectorAll('[data-screen]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.screen === state.screen)));
    $('sound').checked = state.sound;
    if (!$('setup-form').contains(document.activeElement)) {
      $('event-title').value = state.title; $('group-count').value = state.groupCount; $('participants').value = state.participants.join('\n');
    }
    document.title = state.title + ' · Kura Masası';
  }
  function animate(node, className) {
    node.classList.remove(className); void node.offsetWidth; node.classList.add(className);
  }
  function renderAudience() {
    const audience = $('audience');
    audience.classList.toggle('eight-groups', state.groupCount === 8); audience.classList.toggle('two-groups', state.groupCount === 2);
    document.querySelectorAll('[data-title]').forEach(node => { node.textContent = state.title.toLocaleUpperCase('tr-TR'); });
    $('welcome-scene').hidden = state.screen !== 'welcome'; $('draw-scene').hidden = state.screen !== 'draw'; $('all-groups-scene').hidden = state.screen !== 'groups';
    const last = state.placements.at(-1), complete = state.placements.length === (state.participants.length || state.groupCount * 4);
    const name = state.pending || last?.name || 'KURA HEYECANI';
    const caption = state.pending ? 'FİZİKSEL KURADA ÇEKİLEN İSİM' : last ? `SON YERLEŞEN OYUNCU · ${C.label(last.group)} GRUBU` : 'SIRADAKİ İSİM BEKLENİYOR';
    $('reveal-name').textContent = name.toLocaleUpperCase('tr-TR'); $('reveal-caption').textContent = caption;
    $('groups-title').textContent = complete ? 'GRUPLAR BELLİ OLDU.' : 'ZAFERE GİDEN YOL.';
    $('groups-eyebrow').textContent = complete ? 'KURA ÇEKİLİŞİ TAMAMLANDI' : 'GRUP AŞAMASI';
    $('audience-progress').textContent = state.screen === 'welcome' ? 'KURA TÖRENİ' : `${state.placements.length} / ${state.participants.length || state.groupCount * 4} OYUNCU`;
    renderGroups($('draw-groups')); renderGroups($('all-groups'), false);
    const newReveal = state.pending && audioSnapshot && !audioSnapshot.pending;
    const newPlacement = !state.pending && audioSnapshot && state.placements.length > audioSnapshot.count;
    if (state.screen === 'draw') {
      if (newReveal) animate($('reveal-name'), 'name-enter');
      else if (newPlacement) $('draw-groups').querySelectorAll('.latest').forEach(node => animate(node, 'row-enter'));
      if (state.sound && newReveal) soundPlayer.play('reveal');
      else if (state.sound && newPlacement) soundPlayer.play(complete ? 'finale' : 'place');
    }
    if (!state.sound || state.screen === 'welcome') soundPlayer.stop();
    audioSnapshot = { pending: state.pending, count: state.placements.length };
    $('enable-audio').hidden = !state.sound || soundPlayer.enabled;
    document.title = state.title + ' · Seyirci Ekranı';
  }
  function render() { isDisplay ? renderAudience() : renderController(); }
  function openNameEditor(name, context) {
    editOriginal = name;
    $('edit-player-name').value = name;
    $('edit-player-context').textContent = context;
    $('edit-player-error').hidden = true;
    $('edit-player-dialog').showModal();
    $('edit-player-name').focus(); $('edit-player-name').select();
  }
  function download(filename, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; document.body.append(anchor); anchor.click(); anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function exportBackup() { download('erdemli-kura-yedek.json', JSON.stringify({ app: KEY, exportedAt: new Date().toISOString(), state }, null, 2), 'application/json'); }
  function csvCell(value) { let text = String(value ?? ''); if (/^[=+@\-\t\r]/u.test(text.trimStart())) text = "'" + text; return '"' + text.replaceAll('"', '""') + '"'; }
  function exportCsv() {
    const rows = [[state.title], ['Kura durumu', state.placements.length + ' oyuncu yerleşti'], [], ['Grup', 'Sıra', 'Oyuncu']];
    C.groups(state).forEach((names, g) => names.forEach((name, n) => rows.push([C.label(g), n + 1, name])));
    rows.push([], ['TEK MAÇLIK GRUP FİKSTÜRÜ'], ['Grup', 'Tur', 'Oyuncu 1', 'Oyuncu 2']);
    C.fixtures(state).forEach(match => rows.push([match.group, match.round, match.home, match.away]));
    download('erdemli-gruplar-fikstur.csv', '\ufeff' + rows.map(row => row.map(csvCell).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
  }
  const saved = readSaved(); if (saved) { state = saved.state; lastEnvelope = saved; }
  try { channel = new BroadcastChannel(KEY); } catch { /* localStorage still synchronizes tabs. */ }
  if (channel) channel.onmessage = ({ data }) => {
    if (!data || data.source === id) return;
    if (data.type === 'state') accept(data.envelope);
    if (data.type === 'preview-sound' && isDisplay && state.sound) soundPlayer.play('reveal');
    if (data.type === 'display-ready' && !isDisplay) { displayLastSeen = Date.now(); send({ type: 'state', envelope: lastEnvelope || { app: KEY, id, at: Date.now(), state } }); }
  };
  window.addEventListener('storage', event => { if (event.key === KEY && event.newValue) { try { accept(JSON.parse(event.newValue)); } catch { /* invalid data */ } } });
  $('controller').hidden = isDisplay; $('audience').hidden = !isDisplay; document.body.classList.toggle('display-mode', isDisplay);
  render();
  if (isDisplay) {
    $('fullscreen').addEventListener('click', async () => { try { if (!document.fullscreenElement) await $('audience').requestFullscreen(); else await document.exitFullscreen(); } catch { $('fullscreen').textContent = 'Tam ekran için F11'; } });
    $('enable-audio').addEventListener('click', async () => {
      try { await soundPlayer.enable(); soundPlayer.play('place'); renderAudience(); }
      catch { $('enable-audio').textContent = 'Ses açılamadı · tekrar dene'; }
    });
    document.addEventListener('keydown', event => { if (event.key.toLowerCase() === 'f' && !event.ctrlKey && !event.altKey && !event.metaKey) $('fullscreen').click(); });
    send({ type: 'display-ready' });
    setInterval(() => { send({ type: 'display-ready' }); const current = readSaved(); if (current) accept(current); }, 2000);
    return;
  }
  storageNotice(); $('file-notice').hidden = location.protocol !== 'file:';
  $('setup').open = state.participants.length === 0 && state.placements.length === 0;
  $('open-display').addEventListener('click', () => {
    const url = new URL(location.href); url.search = '?screen=display'; url.hash = '';
    const popup = window.open(url.href, 'erdemli-kura-seyirci');
    if (!popup) feedback('Tarayıcı yeni pencereyi engelledi. Bu site için açılır pencerelere izin verin.', true);
    else { popup.focus(); feedback('Seyirci penceresini projeksiyona taşıyın. Tam ekran için F tuşuna basın.'); }
  });
  $('reveal-form').addEventListener('submit', event => { event.preventDefault(); const value = $('player-name').value; commit(s => C.reveal(s, value), () => { $('player-name').value = ''; return 'İsim ekranda. Fiziksel kurada belli olan grubu seçin.'; }); });
  $('cancel-reveal').addEventListener('click', () => commit(C.cancel, 'İsim iptal edildi. Oyuncu yeniden çekilebilir.'));
  $('edit-pending').addEventListener('click', () => { if (state.pending) openNameEditor(state.pending, 'Ekrana açılan isim düzeltilecek. Oyuncu henüz bir gruba yerleşmedi.'); });
  $('edit-player-cancel').addEventListener('click', () => $('edit-player-dialog').close());
  $('edit-player-form').addEventListener('submit', async event => {
    event.preventDefault();
    const original = editOriginal, name = $('edit-player-name').value;
    const saved = await commit(s => C.rename(s, original, name), 'İsim düzeltildi. Seyirci ekranı, katılımcı listesi ve çıktılar güncellendi.');
    if (saved) $('edit-player-dialog').close();
    else { $('edit-player-error').textContent = $('feedback').textContent; $('edit-player-error').hidden = false; }
  });
  $('undo').addEventListener('click', () => commit(C.undo, 'Son yerleştirme geri alındı. İsmi doğru gruba yerleştirin veya iptal edin.'));
  document.querySelectorAll('[data-screen]').forEach(button => button.addEventListener('click', () => commit(s => C.changeScreen(s, button.dataset.screen), 'Seyirci görünümü değişti.')));
  $('sound').addEventListener('change', event => { const wanted = event.target.checked; commit(s => s.sound === wanted ? s : C.toggleSound(s), wanted ? 'Ses açıldı. Seyirci ekranında sesi bir kez etkinleştirin.' : 'Efekt sesi kapalı.'); });
  $('setup-form').addEventListener('submit', event => {
    event.preventDefault(); const options = { title: $('event-title').value, groupCount: Number($('group-count').value), participants: $('participants').value };
    commit(s => C.configure(s, options), s => { const count = s.participants.length; return count ? `${count} katılımcı kaydedildi.${count < s.groupCount * 4 ? ' Liste grup kapasitesinden az; eksik gruplar oluşabilir.' : ''}` : 'Ayarlar kaydedildi. İsimleri tek tek girerek ilerleyebilirsiniz.'; });
  });
  $('test-sound').addEventListener('click', () => { send({ type: 'preview-sound' }); feedback(state.sound ? 'Deneme sesi gönderildi. Ses gelmezse seyirci ekranında Sesi etkinleştir düğmesine basın.' : 'Önce Tören sesleri seçeneğini açın.'); });
  $('export-backup').addEventListener('click', exportBackup); $('export-csv').addEventListener('click', exportCsv);
  $('import-backup').addEventListener('change', async event => {
    const file = event.target.files[0]; if (!file) return;
    try {
      if (file.size > 200000) throw new Error('Yedek dosyası çok büyük.');
      const raw = JSON.parse(await file.text()); if (raw.app !== KEY) throw new Error('Bu bir Erdemli Spor kura yedeği değil.');
      const restored = C.validate(raw.state);
      if (!confirm('Mevcut kura önce indirilecek, ardından seçtiğiniz yedek yüklenecek. Devam edilsin mi?')) return;
      exportBackup(); await commit(current => ({ ...restored, revision: current.revision + 1 }), 'Yedek yüklendi. Kaldığınız yerden devam edebilirsiniz.');
    } catch (error) { feedback('Yedek yüklenemedi: ' + error.message, true); }
    finally { event.target.value = ''; }
  });
  $('reset').addEventListener('click', () => {
    $('reset-dialog').showModal();
  });
  $('reset-cancel').addEventListener('click', () => $('reset-dialog').close());
  $('reset-confirm').addEventListener('click', () => {
    $('reset-dialog').close();
    commit(current => { state = current; exportBackup(); return C.reset(current); }, 'Kura sıfırlandı. Katılımcı listeniz korundu; seyirci ekranı açılışa döndü.');
  });
  setInterval(() => { const connected = Date.now() - displayLastSeen < 6500; $('display-status').classList.toggle('connected', connected); $('display-status').textContent = connected ? '● Seyirci ekranı bağlı' : 'Seyirci ekranı bekleniyor'; }, 1500);
})();

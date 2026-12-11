/* Station Rotation app. Everything is stored in this browser (localStorage); nothing is sent anywhere. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var KEY = { timer: 'sg.timer', lists: 'sg.lists', current: 'sg.current', away: 'sg.away', settings: 'sg.settings', last: 'sg.last', saved: 'sg.saved' };
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function save(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function norm(s) { return s.trim().toLowerCase().replace(/\s+/g, ' '); }

  var lists = load(KEY.lists, []);
  var currentId = load(KEY.current, lists[0] && lists[0].id);
  var awayAll = load(KEY.away, {});
  var settings = load(KEY.settings, { stations: 6, rounds: 0, stationNames: '' });
  var last = load(KEY.last, null);
  var editingId = null;

  function current() { return lists.filter(function (l) { return l.id === currentId; })[0] || null; }
  function awaySet() {
    var a = awayAll[currentId];
    if (!a || a.date !== today()) return {};
    var s = {}; a.names.forEach(function (n) { s[n] = 1; }); return s;
  }
  function present() { var l = current(), a = awaySet(); return l ? l.students.filter(function (n) { return !a[n]; }) : []; }

  // ---------- class lists ----------
  function parseNames(text) {
    var lines = text.replace(/\r/g, '').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    if (lines.length === 1 && lines[0].indexOf(',') >= 0) lines = lines[0].split(',');
    lines = lines.map(function (s) { return s.replace(/^"|"$/g, '').trim(); }).filter(Boolean);
    if (lines.length && /^(name|names|student|students|student name)$/i.test(lines[0])) lines.shift();
    return lines;
  }
  function renderLists() {
    var sel = $('listSelect'); sel.innerHTML = '';
    if (!lists.length) { sel.appendChild(el('option', null, 'No classes yet')); sel.disabled = true; }
    else {
      sel.disabled = false;
      lists.forEach(function (l) { var o = el('option', null, l.name + ' (' + l.students.length + ')'); o.value = l.id; if (l.id === currentId) o.selected = true; sel.appendChild(o); });
    }
    $('editList').disabled = $('deleteList').disabled = !lists.length;
    if (!lists.length) openEditor(null);
  }
  function openEditor(id) {
    editingId = id;
    var l = id && lists.filter(function (x) { return x.id === id; })[0];
    $('listName').value = l ? l.name : '';
    $('listNames').value = l ? l.students.join('\n') : '';
    $('editor').hidden = false;
    $('cancelEdit').hidden = !lists.length;
    countNames();
  }
  function countNames() { var n = parseNames($('listNames').value).length; $('nameCount').textContent = n ? n + ' students' : ''; }
  $('listNames').addEventListener('input', countNames);
  $('newList').onclick = function () { openEditor(null); $('listName').focus(); };
  $('editList').onclick = function () { if (currentId) openEditor(currentId); };
  $('cancelEdit').onclick = function () { $('editor').hidden = true; };
  $('deleteList').onclick = function () {
    var l = current(); if (!l || !confirm('Delete the class "' + l.name + '" from this device?')) return;
    lists = lists.filter(function (x) { return x.id !== l.id; }); delete awayAll[l.id];
    currentId = lists[0] && lists[0].id; save(KEY.lists, lists); save(KEY.current, currentId); save(KEY.away, awayAll);
    renderAll();
  };
  $('listFile').onchange = function (e) {
    var f = e.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      var rows = String(r.result).replace(/\r/g, '').split('\n').filter(function (s) { return s.trim(); });
      // CSV with several columns: use the first column, or join First,Last columns.
      var names = rows.map(function (row) {
        var cells = row.split(/,|\t/).map(function (c) { return c.replace(/^"|"$/g, '').trim(); });
        return cells.length >= 2 && cells[1] && /first/i.test(rows[0]) ? cells.join(' ') : cells[0];
      });
      $('listNames').value = names.join('\n');
      if (!$('listName').value) $('listName').value = f.name.replace(/\.[^.]+$/, '');
      countNames();
    };
    r.readAsText(f); e.target.value = '';
  };
  $('saveList').onclick = function () {
    var names = parseNames($('listNames').value);
    var name = $('listName').value.trim() || 'Class ' + (lists.length + 1);
    if (!names.length) { alert('Add at least one student.'); return; }
    if (editingId) { var l = lists.filter(function (x) { return x.id === editingId; })[0]; l.name = name; l.students = names; }
    else { editingId = 'c' + Date.now(); lists.push({ id: editingId, name: name, students: names, apart: '' }); }
    currentId = editingId; save(KEY.lists, lists); save(KEY.current, currentId);
    $('editor').hidden = true; renderAll();
  };
  $('listSelect').onchange = function () { currentId = this.value; save(KEY.current, currentId); renderAll(); };

  // ---------- attendance ----------
  function renderChips() {
    var box = $('chips'); box.innerHTML = '';
    var l = current(), a = awaySet();
    if (!l) { $('hereCount').textContent = ''; return; }
    l.students.forEach(function (n) {
      var b = el('button', 'chip' + (a[n] ? ' away' : ''), n);
      b.onclick = function () {
        var s = awaySet(); if (s[n]) delete s[n]; else s[n] = 1;
        awayAll[currentId] = { date: today(), names: Object.keys(s) }; save(KEY.away, awayAll); renderChips(); renderInfo(); renderTags();
      };
      box.appendChild(b);
    });
    var away = Object.keys(a).length;
    $('hereCount').textContent = '· ' + (l.students.length - away) + ' here' + (away ? ', ' + away + ' away' : '');
  }
  $('allHere').onclick = function () { delete awayAll[currentId]; save(KEY.away, awayAll); renderChips(); renderInfo(); renderTags(); };

  // ---------- setup ----------
  function S() { return Math.max(2, Math.min(12, parseInt($('stations').value, 10) || 6)); }
  function renderRounds() {
    var sel = $('rounds'), s = S(), want = settings.rounds && settings.rounds < s ? settings.rounds : 0;
    sel.innerHTML = '';
    var o = el('option', null, 'All ' + s + ' (every station once)'); o.value = 0; sel.appendChild(o);
    for (var r = s - 1; r >= 1; r--) { var x = el('option', null, r + ' (' + r + ' different stations each)'); x.value = r; if (r === want) x.selected = true; sel.appendChild(x); }
  }
  function renderInfo() {
    var n = present().length, s = S();
    if (!n) { $('groupInfo').textContent = ''; return; }
    var lo = Math.floor(n / s), hi = Math.ceil(n / s);
    $('groupInfo').textContent = n + ' students at ' + s + ' stations: groups of ' + (lo === hi ? lo : lo + ' to ' + hi) + '.' + (n < s ? ' Some stations will be empty each round.' : '');
    var l = current(); if (l && document.activeElement !== $('apart')) $('apart').value = l.apart || '';
    if (l && document.activeElement !== $('together')) $('together').value = l.together || '';
    checkApart(); checkTogether();
  }
  function stepStations(d) { $('stations').value = Math.max(2, Math.min(12, S() + d)); stationsChanged(); }
  function stationsChanged() { settings.stations = S(); save(KEY.settings, settings); renderRounds(); renderInfo(); }
  document.querySelectorAll('[data-step]').forEach(function (b) { b.onclick = function () { stepStations(+b.getAttribute('data-step')); }; });
  $('stations').onchange = stationsChanged;
  $('rounds').onchange = function () { settings.rounds = +this.value; save(KEY.settings, settings); };
  $('stationNames').oninput = function () { settings.stationNames = this.value; save(KEY.settings, settings); };

  function togetherGroups(names) {
    var idx = {}; names.forEach(function (n, i) { idx[norm(n)] = i; });
    var groups = [], unknown = [];
    ($('together').value || '').split('\n').forEach(function (line) {
      if (!line.trim()) return;
      var parts = line.split(/\s*(?:\+|&|,|\/|\band\b)\s*/i).map(norm).filter(Boolean);
      if (parts.length < 2) { unknown.push(line.trim()); return; }
      var ids = [];
      parts.forEach(function (p) { if (idx[p] === undefined) { if (unknown.indexOf(p) < 0) unknown.push(p); } else if (ids.indexOf(idx[p]) < 0) ids.push(idx[p]); });
      if (ids.length > 1) groups.push(ids);
    });
    return { groups: groups, unknown: unknown };
  }
  function checkTogether() {
    var names = present(), r = togetherGroups(names), ap = apartPairs(names), clash = [];
    r.groups.forEach(function (g) { ap.pairs.forEach(function (p) { if (g.indexOf(p[0]) >= 0 && g.indexOf(p[1]) >= 0) clash.push(names[p[0]] + ' + ' + names[p[1]]); }); });
    var msg = r.unknown.length ? 'Not matched (away or spelled differently): ' + r.unknown.join(', ') + '. ' : '';
    if (r.groups.length) msg += r.groups.length + (r.groups.length === 1 ? ' group' : ' groups') + ' will be kept together.';
    if (clash.length) msg += ' ⚠ Also on the keep-apart list: ' + clash.join(', ') + '.';
    $('togetherInfo').textContent = msg;
  }
  $('together').oninput = function () { var l = current(); if (l) { l.together = this.value; save(KEY.lists, lists); } checkTogether(); };
  function apartPairs(names) {
    var idx = {}; names.forEach(function (n, i) { idx[norm(n)] = i; });
    var pairs = [], unknown = [];
    ($('apart').value || '').split('\n').forEach(function (line) {
      if (!line.trim()) return;
      var parts = line.split(/\s*(?:\+|&|,|\/|\band\b)\s*/i).map(norm).filter(Boolean);
      if (parts.length < 2) { unknown.push(line.trim()); return; }
      var ids = parts.map(function (p) { return idx[p]; });
      parts.forEach(function (p, k) { if (ids[k] === undefined && unknown.indexOf(p) < 0) unknown.push(p); });
      for (var a = 0; a < ids.length; a++) for (var b = a + 1; b < ids.length; b++) if (ids[a] !== undefined && ids[b] !== undefined) pairs.push([ids[a], ids[b]]);
    });
    return { pairs: pairs, unknown: unknown };
  }
  function checkApart() {
    var r = apartPairs(present());
    $('apartInfo').textContent = r.unknown.length ? 'Not matched (away or spelled differently): ' + r.unknown.join(', ') : (r.pairs.length ? r.pairs.length + ' pair(s) will be kept apart.' : '');
  }
  $('apart').oninput = function () { var l = current(); if (l) { l.apart = this.value; save(KEY.lists, lists); } checkApart(); checkTogether(); };

  // ---------- balance (teacher only) ----------
  function renderTags() {
    var l = current(), box = $('tagList'); box.innerHTML = '';
    if (!l) return;
    l.tags = l.tags || {};
    $('balanceOn').checked = !!l.balance;
    box.classList.toggle('off', !l.balance);
    l.students.forEach(function (n) {
      var row = el('div', 'tagrow'); row.appendChild(el('span', null, n));
      var seg = el('span', 'seg');
      [['B', 1], ['G', 2], ['–', 0]].forEach(function (o) {
        var b = el('button', (l.tags[n] || 0) === o[1] ? 'on' : '', o[0]);
        b.type = 'button';
        b.onclick = function () { if (o[1]) l.tags[n] = o[1]; else delete l.tags[n]; save(KEY.lists, lists); renderTags(); };
        seg.appendChild(b);
      });
      row.appendChild(seg); box.appendChild(row);
    });
    var here = present(), b = 0, g = 0;
    here.forEach(function (n) { if (l.tags[n] === 1) b++; else if (l.tags[n] === 2) g++; });
    $('tagInfo').textContent = l.balance ? 'Here today: ' + b + ' B, ' + g + ' G, ' + (here.length - b - g) + ' not set.' : '';
  }
  $('balanceOn').onchange = function () { var l = current(); if (!l) return; l.balance = this.checked; save(KEY.lists, lists); renderTags(); };
  function tagsFor(names) {
    var l = current();
    if (!l || !l.balance || !l.tags) return null;
    var t = names.map(function (n) { return l.tags[n] || 0; });
    return t.some(function (x) { return x; }) ? t : null;
  }

  function stationLabels(s) {
    var given = settings.stationNames.split('\n').map(function (x) { return x.trim(); });
    var out = [];
    for (var i = 0; i < s; i++) out.push(given[i] ? (i + 1) + '. ' + given[i] : 'Station ' + (i + 1));
    return out;
  }

  // ---------- generate ----------
  function make() {
    var names = present(), s = S();
    if (!names.length) { alert('Add a class first, or mark someone as here.'); return; }
    var btns = [$('make'), $('reroll')];
    btns.forEach(function (b) { b.disabled = true; });
    $('make').textContent = 'Mixing groups…';
    setTimeout(function () {
      var ap = apartPairs(names), tg = togetherGroups(names);
      var res = Rotation.generate({ count: names.length, stations: s, rounds: +$('rounds').value || s, apart: ap.pairs, together: tg.groups, tags: tagsFor(names) });
      var l = current();
      last = { className: l ? l.name : '', date: today(), names: names, labels: stationLabels(s), assign: res.assign,
        stations: res.stations, rounds: res.rounds, stats: res.stats, apartCount: ap.pairs.length, togetherCount: tg.groups.length, balanced: res.balanced, screenRound: 0 };
      resetTimer();
      save(KEY.last, last); renderSaved();
      btns.forEach(function (b) { b.disabled = false; });
      $('make').textContent = 'Make rotation';
      renderResults(); setView('byRound');
      $('results').scrollIntoView({ behavior: 'smooth' });
    }, 30);
  }
  $('make').onclick = function () {
    if (last && last.savedId && !confirm('Make a new rotation? "' + last.savedName + '" stays in Saved rotations.')) return;
    make();
  };
  $('reroll').onclick = function () {
    if (last && last.locked) return;
    if (!last || confirm('Make a new mix? The current rotation will be replaced.')) make();
  };

  // ---------- saved rotations ----------
  var saved = load(KEY.saved, []);
  function persist() {
    save(KEY.last, last);
    if (last && last.savedId) {
      var e = saved.filter(function (x) { return x.id === last.savedId; })[0];
      if (e) { e.data = JSON.parse(JSON.stringify(last)); save(KEY.saved, saved); }
    }
  }
  function defaultName() {
    var d = new Date(), mon = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return ((last.className ? last.className + ' ' : '') + mon).trim();
  }
  $('saveRot').onclick = function () {
    if (!last) return;
    var name = prompt('Name this rotation (e.g. 8A Cells review):', last.savedName || defaultName());
    if (name == null) return; name = name.trim() || defaultName();
    var e = last.savedId && saved.filter(function (x) { return x.id === last.savedId; })[0];
    if (!e) { e = { id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }; saved.unshift(e); }
    last.savedId = e.id; last.savedName = name; last.locked = true;
    e.name = name; e.savedAt = new Date().toISOString();
    persist(); renderSaved(); renderSaveState();
  };
  $('lockRot').onclick = function () {
    if (!last) return;
    if (last.locked && !confirm('Unlock "' + last.savedName + '"? Re-roll will then make a new mix in its place.')) return;
    last.locked = !last.locked; persist(); renderSaveState();
  };
  function renderSaveState() {
    if (!last) return;
    var isSaved = !!last.savedId;
    $('savedAs').textContent = isSaved ? 'Saved as ' + last.savedName : '';
    $('saveRot').textContent = isSaved ? '💾 Rename' : '💾 Save';
    $('lockRot').hidden = !isSaved;
    $('lockRot').textContent = last.locked ? '🔒 Locked' : '🔓 Unlocked';
    $('lockRot').title = last.locked ? 'Tap to unlock so Re-roll can change it' : 'Tap to lock it again';
    $('reroll').disabled = !!last.locked;
    $('reroll').title = last.locked ? 'Unlock this saved rotation to re-roll it' : '';
  }
  function renderSaved() {
    var box = $('savedList'); box.innerHTML = '';
    if (!saved.length) { box.appendChild(el('p', 'hint', 'None yet. Make a rotation, then tap 💾 Save.')); return; }
    saved.forEach(function (e) {
      var row = el('div', 'savedrow' + (last && last.savedId === e.id ? ' on' : ''));
      var d = e.data, info = d.names.length + ' students, ' + d.stations + ' stations, round ' + ((d.screenRound || 0) + 1) + ' of ' + d.rounds;
      var txt = el('div', 'grow'); txt.appendChild(el('b', null, e.name)); txt.appendChild(el('div', 'hint', info));
      row.appendChild(txt);
      var open = el('button', 'btn ghost', last && last.savedId === e.id ? 'Open now' : 'Open');
      open.onclick = function () { openSaved(e.id); };
      var del = el('button', 'btn ghost danger', 'Delete');
      del.onclick = function () {
        if (!confirm('Delete "' + e.name + '"?')) return;
        saved = saved.filter(function (x) { return x.id !== e.id; }); save(KEY.saved, saved);
        if (last && last.savedId === e.id) { delete last.savedId; delete last.savedName; last.locked = false; save(KEY.last, last); renderSaveState(); }
        renderSaved();
      };
      row.appendChild(open); row.appendChild(del); box.appendChild(row);
    });
  }
  function showRotation(data) {
    last = data; resetTimer(); save(KEY.last, last);
    renderResults(); setView('byRound'); renderSaved();
    markCurrent(false);
    $('results').scrollIntoView({ behavior: 'smooth' });
  }
  function openSaved(id) {
    var e = saved.filter(function (x) { return x.id === id; })[0]; if (!e) return;
    if (last && !last.savedId && !confirm('Open "' + e.name + '"? The rotation on screen isn\'t saved and will be replaced.')) return;
    var data = JSON.parse(JSON.stringify(e.data)); data.savedId = e.id; data.savedName = e.name; data.locked = true;
    showRotation(data);
  }
  // Read a CSV made by this site's ⬇ CSV button.
  function parseCsv(text) {
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  function rotationFromCsv(text) {
    var rows = parseCsv(text.replace(/^\uFEFF/, ''));
    if (!rows.length || rows[0][0].trim() !== 'Student' || !/^Round 1$/.test((rows[0][1] || '').trim())) return null;
    var R = rows[0].length - 1, names = [], cells = [];
    for (var i = 1; i < rows.length; i++) {
      var r = rows[i]; if (!r.length || !r[0].trim()) break;
      if (r.length < R + 1) return null;
      names.push(r[0].trim()); cells.push(r.slice(1, R + 1).map(function (x) { return x.trim(); }));
    }
    if (!names.length) return null;
    var labels = [];
    cells.forEach(function (c) { c.forEach(function (l) { if (l && l !== NOT_HERE && labels.indexOf(l) < 0) labels.push(l); }); });
    function num(l) { var m = /^(\d+)\./.exec(l) || /^Station (\d+)$/.exec(l); return m ? +m[1] : 1e9; }
    labels.sort(function (a, b) { return num(a) - num(b) || a.localeCompare(b); });
    var assign = cells.map(function (c) { return c.map(function (l) { return labels.indexOf(l); }); });
    var ps = pairStats(assign, R, true);
    return { className: '', date: today(), names: names, labels: labels, assign: assign, stations: labels.length, rounds: R,
      stats: { maxTogether: ps.max, histogram: ps.hist, apartBroken: 0, loneGroups: 0, togetherBroken: 0 }, apartCount: 0, togetherCount: ps.always, balanced: false, screenRound: 0 };
  }
  var NOT_HERE = 'Not here';
  // How often each pair meets (students marked -1 that round aren't there).
  function pairStats(assign, R, skipAlways) {
    var tog = {}, max = 0, hist = {}, always = 0;
    for (var r = 0; r < R; r++) for (var a = 0; a < assign.length; a++) {
      if (assign[a][r] < 0) continue;
      for (var b = a + 1; b < assign.length; b++) if (assign[a][r] === assign[b][r]) { var k = a + ',' + b; tog[k] = (tog[k] || 0) + 1; }
    }
    Object.keys(tog).forEach(function (k) { var c = tog[k]; if (skipAlways && R > 2 && c === R) { always++; return; } hist[c] = (hist[c] || 0) + 1; if (c > max) max = c; });
    return { max: max, hist: hist, always: always };
  }
  $('loadCsv').onchange = function () {
    var f = this.files[0]; this.value = ''; if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      var data = rotationFromCsv(String(rd.result));
      if (!data) { alert('That file doesn\'t look like a CSV from this site. Use the ⬇ CSV button here to make one.'); return; }
      var guess = f.name.replace(/\.csv$/i, '').replace(/^rotation_?/, '').replace(/_/g, ' ').trim();
      var m = /^(.*?)\s*(\d{4}-\d{1,2}-\d{1,2})$/.exec(guess);
      if (m) { data.className = m[1]; data.date = m[2]; }
      var name = prompt('Name for this rotation:', guess || 'Loaded rotation');
      if (name == null) return;
      var e = { id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: name.trim() || 'Loaded rotation', savedAt: new Date().toISOString() };
      data.savedId = e.id; data.savedName = e.name; data.locked = true;
      e.data = JSON.parse(JSON.stringify(data)); saved.unshift(e); save(KEY.saved, saved);
      showRotation(data);
    };
    rd.readAsText(f);
  };

  // ---------- results ----------
  function groupsFor(r) {
    var g = []; for (var s = 0; s < last.stations; s++) g.push([]);
    last.names.forEach(function (n, i) { var st = last.assign[i][r]; if (st >= 0) g[st].push(n); });
    g.forEach(function (x) { x.sort(function (a, b) { return a.localeCompare(b); }); });
    return g;
  }
  function stationCard(label, members, s) {
    var c = el('div', 'station' + (members.length ? '' : ' empty'));
    c.style.background = 'var(--c' + (s % 12) + ')';
    c.appendChild(el('div', 'name', label));
    var ul = el('ul');
    if (!members.length) ul.appendChild(el('li', null, '(nobody this round)'));
    members.forEach(function (m) { ul.appendChild(el('li', null, m)); });
    c.appendChild(ul); return c;
  }
  function renderResults() {
    if (!last) { $('results').hidden = true; $('detailsBox').hidden = true; return; }
    $('results').hidden = false;
    var st = last.stats, n = last.names.length;
    var lo = Math.floor(n / last.stations), hi = Math.ceil(n / last.stations);
    var msg = (last.className ? last.className + ', ' : '') + last.date + ': ' + n + ' students, ' + last.stations + ' stations, ' + last.rounds + ' rounds, groups of ' + (lo === hi ? lo : lo + '–' + hi) + '. ';
    var lead = last.togetherCount ? 'Apart from keep-together groups, no' : 'No';
    if (st.maxTogether <= 1) msg += lead + ' two students are grouped together more than once.';
    else {
      var twice = st.histogram[st.maxTogether] || 0;
      msg += lead + ' two students are grouped together more than ' + (st.maxTogether === 2 ? 'twice' : st.maxTogether + ' times') + ' (' + twice + (twice === 1 ? ' pair meets ' : ' pairs meet ') + (st.maxTogether === 2 ? 'twice' : st.maxTogether + ' times') + ').';
    }
    if (last.balanced) msg += st.loneGroups ? ' Balanced in all but ' + st.loneGroups + ' group' + (st.loneGroups > 1 ? 's' : '') + (Math.floor(n / last.stations) <= 3 ? ' (groups of 3 are hard to balance).' : '.') : ' Every group is balanced.';
    if (last.apartCount) msg += st.apartBroken ? ' ⚠ ' + st.apartBroken + ' keep-apart pair(s) couldn\'t be separated.' : ' All keep-apart pairs are separated.';
    if (last.late && last.late.length) msg += ' Joined late: ' + last.late.join(', ') + '.';
    var gone = last.names.filter(function (n, i) { return last.assign[i][last.rounds - 1] < 0 && (last.late || []).indexOf(n) < 0; });
    if (gone.length) msg += ' Left early: ' + gone.join(', ') + '.';
    renderSaveState();
    $('detailsBox').hidden = false;
    if (last.togetherCount) msg += st.togetherBroken ? ' ⚠ ' + st.togetherBroken + ' keep-together pair(s) were split in some rounds.' : ' Keep-together groups stay together every round.';
    $('summary').textContent = msg;
    $('detailsLabel').textContent = 'ⓘ Mix details (only you see this)' + (st.apartBroken || st.togetherBroken ? ' ⚠' : '');
    $('printTitle').textContent = (last.className ? last.className + ', ' : '') + last.date;
    renderLate();

    var br = $('byRound'); br.innerHTML = '';
    for (var r = 0; r < last.rounds; r++) {
      var box = el('div', 'round'); box.appendChild(el('h3', null, 'Round ' + (r + 1)));
      var grid = el('div', 'grid'); var g = groupsFor(r);
      g.forEach(function (m, s) { grid.appendChild(stationCard(last.labels[s], m, s)); });
      box.appendChild(grid); br.appendChild(box);
    }
    markCurrent(false);

    var bs = $('byStudent'); bs.innerHTML = '';
    bs.appendChild(el('p', 'hint no-print', 'Each student\'s station for every round.'));
    var wrap = el('div', 'tablewrap'), t = el('table'), head = el('tr');
    head.appendChild(el('th', null, 'Student'));
    for (var r2 = 0; r2 < last.rounds; r2++) head.appendChild(el('th', null, 'Round ' + (r2 + 1)));
    t.appendChild(head);
    last.names.map(function (n, i) { return [n, i]; }).sort(function (a, b) { return a[0].localeCompare(b[0]); }).forEach(function (p) {
      var tr = el('tr'); tr.appendChild(el('td', null, p[0]));
      last.assign[p[1]].forEach(function (s) {
        if (s < 0) { tr.appendChild(el('td', 'st gone', '—')); return; }
        var td = el('td', 'st', last.labels[s]); td.style.background = 'var(--c' + (s % 12) + ')'; td.style.printColorAdjust = 'exact'; tr.appendChild(td);
      });
      t.appendChild(tr);
    });
    wrap.appendChild(t); bs.appendChild(wrap);
    renderPresent();
  }

  // ---------- present mode ----------
  function presentOpen() { return !$('present').hidden; }
  function renderPresent() {
    if (!last || !presentOpen()) return;
    var r = Math.max(0, Math.min(last.rounds - 1, last.screenRound || 0));
    $('pTitle').textContent = (last.className ? last.className + ' · ' : '') + 'Round ' + (r + 1) + ' of ' + last.rounds;
    var grid = $('pGrid'); grid.innerHTML = '';
    groupsFor(r).forEach(function (m, s) { grid.appendChild(stationCard(last.labels[s], m, s)); });
    fitPresent();
  }
  // Pick the grid shape and the biggest text size that fits every name on screen.
  function fitPresent() {
    var grid = $('pGrid'), S = last.stations, W = grid.clientWidth, H = grid.clientHeight;
    if (!W || !H) return;
    var bestC = 1, bestScore = 0;
    for (var c = 1; c <= S; c++) {
      var rows = Math.ceil(S / c), score = Math.min(W / c / 1.4, H / rows);
      if (score > bestScore) { bestScore = score; bestC = c; }
    }
    var rowsN = Math.ceil(S / bestC);
    grid.style.gridTemplateColumns = 'repeat(' + bestC + ', 1fr)';
    grid.style.gridTemplateRows = 'repeat(' + rowsN + ', 1fr)';
    var cards = grid.querySelectorAll('.station');
    function fits() { for (var i = 0; i < cards.length; i++) { var c = cards[i]; if (c.scrollHeight > c.clientHeight + 1 || c.scrollWidth > c.clientWidth + 1) return false; } return true; }
    var lo = 10, hi = 140;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; grid.style.fontSize = mid + 'px'; if (fits()) lo = mid; else hi = mid; }
    grid.style.fontSize = lo + 'px';
  }
  function openPresent() {
    if (!last) return;
    $('presentBarSlot').appendChild($('timerBar'));
    $('present').hidden = false;
    document.body.style.overflow = 'hidden';
    var el2 = $('present');
    try { if (el2.requestFullscreen && !document.fullscreenElement) el2.requestFullscreen().catch(function () {}); } catch (e) {}
    setBtn('tPresent', '✕', 'Exit');
    renderPresent(); updateTimer();
  }
  function closePresent() {
    if (!presentOpen()) return;
    $('results').insertBefore($('timerBar'), $('results').firstChild);
    $('present').hidden = true;
    document.body.style.overflow = '';
    setBtn('tPresent', '📺', 'Present');
    if (document.fullscreenElement) { try { document.exitFullscreen(); } catch (e) {} }
    markCurrent(true);
  }
  $('tPresent').onclick = function () { if (presentOpen()) closePresent(); else openPresent(); };
  $('pExit').onclick = closePresent;
  window.addEventListener('resize', function () { if (presentOpen()) fitPresent(); });
  document.addEventListener('fullscreenchange', function () { if (presentOpen()) setTimeout(fitPresent, 50); });

  function moveRound(d) {
    var r = Math.max(0, Math.min(last.rounds - 1, (last.screenRound || 0) + d));
    if (r === (last.screenRound || 0)) return false;
    last.screenRound = r; persist(); renderSaved(); renderLate(); renderPresent(); markCurrent(!presentOpen());
    return true;
  }
  function markCurrent(scroll) {
    var r = last ? last.screenRound || 0 : 0;
    document.querySelectorAll('#byRound .round').forEach(function (box, i) {
      box.classList.toggle('current', i === r);
      if (scroll && i === r && view === 'byRound' && box.scrollIntoView) {
        // Keep the round's heading just below the sticky timer bar.
        document.documentElement.style.setProperty('--barH', ($('timerBar').offsetHeight + 12) + 'px');
        box.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
    updateTimer();
  }
  document.addEventListener('keydown', function (e) {
    if (!last || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if (presentOpen() && e.key === 'Escape' && !document.fullscreenElement) { closePresent(); return; }
    if (!presentOpen() && view === 'byStudent') return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); nextRound(1); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); nextRound(-1); }
  });

  var view = 'byRound';
  function setView(v) {
    view = v;
    ['byRound', 'byStudent'].forEach(function (id) { $(id).hidden = id !== v; });
    document.querySelectorAll('.tab').forEach(function (t) { t.classList.toggle('on', t.getAttribute('data-view') === v); });
  }
  document.querySelectorAll('.tab').forEach(function (t) { t.onclick = function () { setView(t.getAttribute('data-view')); }; });
  $('print').onclick = function () { window.print(); };

  // ---------- late arrival / left early ----------
  function rotationClass() { var l = current(); return l && last && l.name === last.className ? l : null; }
  function renderLate() {
    if (!last) return;
    var r0 = last.screenRound || 0, l = rotationClass();
    var sel = $('lateWho'); sel.innerHTML = '';
    sel.appendChild(el('option', null, l ? 'Pick a student…' : 'Type a name →')).value = '';
    if (l) l.students.forEach(function (n) { if (last.names.indexOf(n) < 0) sel.appendChild(el('option', null, n)).value = n; });
    var lw = $('leftWho'); lw.innerHTML = '';
    lw.appendChild(el('option', null, 'Who left?')).value = '';
    last.names.map(function (n, i) { return [n, i]; }).sort(function (a, b) { return a[0].localeCompare(b[0]); }).forEach(function (p) {
      if (last.assign[p[1]][r0] >= 0) lw.appendChild(el('option', null, p[0])).value = String(p[1]);
    });
    $('lateAdd').textContent = 'Add from round ' + (r0 + 1);
    $('leftBtn').textContent = 'Gone from round ' + (r0 + 1);
  }
  // Pick a different station for each round from r0 on: smallest groups first, then
  // keep-apart, balance and people they've already met. Nobody else moves.
  function placeLate(x, r0) {
    var R = last.rounds, S = last.stations, rounds = [];
    for (var r = r0; r < R; r++) rounds.push(r);
    var names = last.names, l = rotationClass();
    var ap = apartPairs(names).pairs, tg = togetherGroups(names).groups;
    var apartOf = {}; ap.forEach(function (p) { if (p[0] === x) apartOf[p[1]] = 1; if (p[1] === x) apartOf[p[0]] = 1; });
    var partner = null; tg.forEach(function (g) { if (g.indexOf(x) >= 0) g.forEach(function (y) { if (y !== x && partner == null) partner = y; }); });
    var tags = l && l.balance && l.tags ? names.map(function (n) { return l.tags[n] || 0; }) : null;
    var members = rounds.map(function (r) {
      var g = []; for (var st = 0; st < S; st++) g.push([]);
      names.forEach(function (n, i) { if (i !== x && last.assign[i][r] >= 0) g[last.assign[i][r]].push(i); });
      return g;
    });
    function lone(g) { if (!tags) return 0; var a = 0, b = 0; g.forEach(function (i) { if (tags[i] === 1) a++; else if (tags[i] === 2) b++; }); return (a === 1) + (b === 1); }
    function cost(pick) {
      var c = 0, met = {};
      pick.forEach(function (st, k) {
        var g = members[k], sizes = g.map(function (m) { return m.length; }), min = Math.min.apply(null, sizes);
        c += (g[st].length - min) * 100;
        g[st].forEach(function (i) { if (apartOf[i]) c += 1000; met[i] = (met[i] || 0) + 1; });
        if (tags) c += (lone(g[st].concat([x])) - lone(g[st])) * 120;
      });
      Object.keys(met).forEach(function (i) { var m = met[i]; c += m * m * m; });
      return c;
    }
    if (partner != null && rounds.every(function (r) { return last.assign[partner][r] >= 0; }))
      return rounds.map(function (r) { return last.assign[partner][r]; });
    var all = []; for (var q = 0; q < S; q++) all.push(q);
    var best = null, bestC = Infinity;
    for (var t = 0; t < 60; t++) {
      var pick = all.slice().sort(function () { return Math.random() - 0.5; }).slice(0, rounds.length), c0 = cost(pick), better = true;
      while (better) {
        better = false;
        for (var i = 0; i < pick.length; i++) for (var j = 0; j < S; j++) {
          var k = pick.indexOf(j), old = pick[i];
          if (k === i) continue;
          if (k >= 0) { pick[k] = old; } pick[i] = j;
          var c1 = cost(pick);
          if (c1 < c0) { c0 = c1; better = true; }
          else { pick[i] = old; if (k >= 0) pick[k] = j; }
        }
      }
      if (c0 < bestC) { bestC = c0; best = pick.slice(); }
    }
    return best;
  }
  function refreshStats() {
    var ps = pairStats(last.assign, last.rounds, false);
    last.stats.maxTogether = ps.max; last.stats.histogram = ps.hist;
  }
  $('lateAdd').onclick = function () {
    if (!last) return;
    var name = ($('lateName').value || '').trim() || $('lateWho').value;
    if (!name) { alert('Pick or type the student who arrived.'); return; }
    if (last.names.some(function (n) { return norm(n) === norm(name); })) { alert(name + ' is already in this rotation.'); return; }
    var r0 = last.screenRound || 0;
    last.names.push(name);
    var x = last.names.length - 1, row = []; for (var r = 0; r < last.rounds; r++) row.push(-1);
    last.assign.push(row);
    var pick = placeLate(x, r0);
    pick.forEach(function (st, k) { row[r0 + k] = st; });
    last.late = (last.late || []).concat([name]);
    // Mark them here today, if they're on the class list.
    var l = rotationClass();
    if (l && l.students.indexOf(name) >= 0) { var a = awaySet(); if (a[name]) { delete a[name]; awayAll[currentId] = { date: today(), names: Object.keys(a) }; save(KEY.away, awayAll); renderChips(); renderInfo(); } }
    refreshStats(); persist(); renderResults(); markCurrent(false); renderSaved();
    $('lateName').value = '';
    $('lateInfo').textContent = name + ' joins round ' + (r0 + 1) + ' at ' + last.labels[pick[0]] + '.';
  };
  $('leftBtn').onclick = function () {
    if (!last || $('leftWho').value === '') return;
    var x = +$('leftWho').value, r0 = last.screenRound || 0, name = last.names[x];
    if (!confirm('Take ' + name + ' out of round ' + (r0 + 1) + ' onward?')) return;
    for (var r = r0; r < last.rounds; r++) last.assign[x][r] = -1;
    refreshStats(); persist(); renderResults(); markCurrent(false); renderSaved();
    $('lateInfo').textContent = name + ' is out from round ' + (r0 + 1) + '. Nobody else moved.';
  };

  // ---------- export ----------
  function csvCell(s) { s = String(s); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function download(name, text, type) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function fileBase() { return ('rotation ' + (last.className || '') + ' ' + last.date).trim().replace(/[^\w\- ]+/g, '').replace(/\s+/g, '_'); }
  $('exportCsv').onclick = function () {
    var rows = [['Student'].concat(last.assign[0].map(function (_, r) { return 'Round ' + (r + 1); }))];
    last.names.map(function (n, i) { return [n, i]; }).sort(function (a, b) { return a[0].localeCompare(b[0]); }).forEach(function (p) {
      rows.push([p[0]].concat(last.assign[p[1]].map(function (s) { return s < 0 ? NOT_HERE : last.labels[s]; })));
    });
    rows.push([]);
    for (var r = 0; r < last.rounds; r++) {
      rows.push(['Round ' + (r + 1)]);
      groupsFor(r).forEach(function (m, s) { rows.push([last.labels[s]].concat(m)); });
    }
    download(fileBase() + '.csv', rows.map(function (r) { return r.map(csvCell).join(','); }).join('\n'), 'text/csv');
  };
  function asText() {
    var out = [];
    for (var r = 0; r < last.rounds; r++) {
      out.push('Round ' + (r + 1));
      groupsFor(r).forEach(function (m, s) { out.push('  ' + last.labels[s] + ': ' + (m.join(', ') || '(nobody)')); });
      out.push('');
    }
    return out.join('\n');
  }
  $('copyText').onclick = function () {
    var t = asText(), b = this;
    function done() { b.textContent = 'Copied ✓'; setTimeout(function () { b.textContent = '📋 Copy text'; }, 1500); }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, function () { fallback(t); done(); });
    else { fallback(t); done(); }
  };
  function fallback(t) { var ta = el('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) {} ta.remove(); }


  // ---------- round timer ----------
  var timer = load(KEY.timer, { minutes: 8, sound: true, endsAt: 0, left: 0 });
  if (timer.auto === undefined) timer.auto = true;
  var autoWait = null;
  if (!timer.left && !timer.endsAt) timer.left = timer.minutes * 60000;
  var chimed = false, audio = null;
  function remaining() { return timer.endsAt ? Math.max(0, timer.endsAt - Date.now()) : timer.left; }
  function fmt(ms) { var t = Math.ceil(ms / 1000), m = Math.floor(t / 60), sec = t % 60; return m + ':' + (sec < 10 ? '0' : '') + sec; }
  function saveTimer() { save(KEY.timer, timer); }
  function updateTimer() {
    if (!last) return;
    var ms = remaining(), bar = $('timerBar'), running = !!timer.endsAt;
    $('tRound').textContent = 'Round ' + ((last.screenRound || 0) + 1) + '/' + last.rounds;
    bar.classList.remove('size-s', 'size-m', 'size-l', 'size-xl'); bar.classList.add('size-' + (timer.size || 'm'));
    $('tTime').textContent = fmt(ms);
    var done = running && ms === 0;
    setBtn('tStart', running && !done ? '❚❚' : '▶', done ? 'Restart' : running ? 'Pause' : (ms < timer.minutes * 60000 && ms > 0 ? 'Resume' : 'Start'));
    bar.classList.toggle('running', running && !done);
    bar.classList.toggle('low', running && ms > 0 && ms <= 30000);
    bar.classList.toggle('done', done);
    var lastRound = (last.screenRound || 0) >= last.rounds - 1;
    setBtn('tNext', lastRound ? '' : '▶', done ? (lastRound ? 'Time! All done' : 'Time! Next') : 'Next');
    $('tNext').disabled = lastRound;
    $('tPrev').disabled = (last.screenRound || 0) === 0;
    $('tSound').setAttribute('aria-pressed', timer.sound ? 'true' : 'false');
    $('tAuto').setAttribute('aria-pressed', timer.auto ? 'true' : 'false');
    if (done && !chimed) {
      chimed = true; if (timer.sound) chime();
      if (timer.auto && !lastRound) {
        setBtn('tNext', '▶', 'Moving on…');
        // Short pause so everyone hears the chime, then show the next round.
        autoWait = setTimeout(function () { autoWait = null; if (timer.auto && timer.endsAt && remaining() === 0) nextRound(1); }, 3000);
      }
    }
    if (done && autoWait && timer.auto) setBtn('tNext', '▶', 'Moving on…');
  }
  function setBtn(id, ico, lbl) {
    var b = $(id), i = b.querySelector('.ico'), l = b.querySelector('.lbl');
    if (i) i.textContent = ico; if (l) l.textContent = lbl;
    b.title = lbl || b.title;
  }
  var SIZES = ['s', 'm', 'l', 'xl'];
  $('tSize').onclick = function () {
    timer.size = SIZES[(SIZES.indexOf(timer.size || 'm') + 1) % SIZES.length]; saveTimer(); updateTimer();
    if (presentOpen()) fitPresent();
  };
  function chime() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.45, 0.9].forEach(function (at) {
        [880, 1320].forEach(function (f) {
          var o = audio.createOscillator(), g = audio.createGain(), t0 = audio.currentTime + at;
          o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(audio.destination);
          g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.4);
          o.start(t0); o.stop(t0 + 0.42);
        });
      });
    } catch (e) {}
  }
  function unlockAudio() {
    // Browsers only allow sound after a tap, so prepare it on Start.
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) {}
  }
  function startTimer() { if (remaining() === 0) timer.left = timer.minutes * 60000; timer.endsAt = Date.now() + timer.left; chimed = false; saveTimer(); }
  function pauseTimer() { timer.left = remaining(); timer.endsAt = 0; saveTimer(); }
  function resetTimer() { timer.endsAt = 0; timer.left = timer.minutes * 60000; chimed = false; saveTimer(); updateTimer(); }
  $('tStart').onclick = function () { if (timer.endsAt && remaining() > 0) pauseTimer(); else { if (timer.sound) unlockAudio(); startTimer(); } updateTimer(); };
  $('tReset').onclick = resetTimer;
  function changeMinutes(d) {
    var running = !!timer.endsAt && remaining() > 0;
    if (running) { timer.endsAt = Math.max(Date.now() + 1000, timer.endsAt + d * 60000); }
    else {
      var full = remaining() === timer.minutes * 60000 || remaining() === 0;
      timer.minutes = Math.max(1, Math.min(60, timer.minutes + d));
      timer.left = full ? timer.minutes * 60000 : Math.max(1000, timer.left + d * 60000);
      timer.endsAt = 0; chimed = false;
    }
    saveTimer(); updateTimer();
  }
  $('tMinus').onclick = function () { changeMinutes(-1); };
  $('tPlus').onclick = function () { changeMinutes(1); };
  $('tAuto').onclick = function () { timer.auto = !timer.auto; if (!timer.auto && autoWait) { clearTimeout(autoWait); autoWait = null; } saveTimer(); updateTimer(); };
  $('tSound').onclick = function () { timer.sound = !timer.sound; if (timer.sound) unlockAudio(); saveTimer(); updateTimer(); };
  function nextRound(d) {
    if (autoWait) { clearTimeout(autoWait); autoWait = null; }
    var wasRunning = !!timer.endsAt;
    if (!moveRound(d)) return;
    timer.left = timer.minutes * 60000; timer.endsAt = 0; chimed = false;
    if (wasRunning && d > 0) startTimer();
    saveTimer(); updateTimer();
  }
  $('tNext').onclick = function () { nextRound(1); };
  $('tPrev').onclick = function () { nextRound(-1); };
  setInterval(function () { if (timer.endsAt) updateTimer(); }, 250);

  function renderAll() { renderSaved(); renderLists(); renderChips(); renderRounds(); renderInfo(); renderTags(); renderResults(); }
  $('stations').value = settings.stations || 6;
  $('stationNames').value = settings.stationNames || '';
  renderAll();
  if (last) { setView('byRound'); }
})();

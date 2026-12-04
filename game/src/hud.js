// HUD driver: every DOM element from index.html, updated from game state each
// frame, plus the narrative furniture the v2 script needs — subtitle bar with
// per-speaker colours, clickable/keyboard choice list, comm portrait, the
// tuning-scope canvas, the fragment journal and the upgrade picker.

import { SPEAKERS } from './story.js';
import { chixiaoPortrait } from './textures.js';

const $ = (id) => document.getElementById(id);

export function createHud(handlers = {}) {
  const els = {
    hud: $('hud'), title: $('title'), titleNote: $('titleNote'),
    objAct: $('objAct'), objTitle: $('objTitle'), objSub: $('objSub'), objProgress: $('objProgress'),
    barHull: $('barHull'), barShield: $('barShield'), barFuel: $('barFuel'),
    numHull: $('numHull'), numShield: $('numShield'), numFuel: $('numFuel'),
    cargoData: $('cargoData'), cargoArtifact: $('cargoArtifact'), cargoAlloy: $('cargoAlloy'), cargoCrystal: $('cargoCrystal'),
    fragCount: $('fragCount'), coords: $('coords'), backend: $('backendBadge'),
    radar: $('radar').getContext('2d'),
    wCannonStat: $('wCannonStat'), wMissileStat: $('wMissileStat'), lockLine: $('lockLine'),
    podSpeed: $('podSpeed'), podClock: $('podClock'), podSurvey: $('podSurvey'),
    bossbar: $('bossbar'), bossHp: $('bossHp'), bossSub: $('bossSub'), bossName: $('bossName'),
    card: $('card'), cardKind: $('cardKind'), cardTitle: $('cardTitle'), cardBody: $('cardBody'),
    hint: $('hint'), course: $('courseLine'), log: $('log'),
    navmarker: $('navmarker'), nmText: $('nmText'), nmArrow: $('nmArrow'),
    comm: $('comm'), commFace: $('commFace').getContext('2d'), commName: $('commName'),
    subtitle: $('subtitle'), subSpeaker: $('subSpeaker'), subText: $('subText'),
    choices: $('choices'),
    tuner: $('tuner'), tunerCanvas: $('tunerCanvas').getContext('2d'), tunerAlign: $('tunerAlign'), tunerProg: $('tunerProg'),
    journal: $('journal'), journalList: $('journalList'), journalCount: $('journalCount'),
    upgrade: $('upgrade'), upgradeCards: $('upgradeCards'), upgradeHead: $('upgradeHead'),
    complete: $('complete'), gradeLetter: $('gradeLetter'), completeTitle: $('completeTitle'), completeLines: $('completeLines'),
    dmg: $('dmgflash'), veil: $('fadeveil'),
  };
  // paint the comm portrait once
  {
    const img = new Image();
    img.onload = () => els.commFace.drawImage(img, 0, 0);
    img.src = chixiaoPortrait().image.toDataURL();
  }

  let cardTimer = 0;
  const api = {
    els,
    setTitleNote(t) { els.titleNote.textContent = t; },
    setBackend(name) { els.backend.textContent = `Renderer: ${name}`; },
    begin() { els.title.style.display = 'none'; els.hud.classList.remove('hidden'); },
    setObjective(act, title, sub, progress = '') {
      els.objAct.textContent = act; els.objTitle.textContent = title;
      els.objSub.textContent = sub; els.objProgress.textContent = progress;
    },
    setProgress(t) { els.objProgress.textContent = t; },
    log(title, body, cls = '') {
      const div = document.createElement('div');
      div.className = `log-item ${cls}`;
      div.innerHTML = `<b></b><span></span>`;
      div.querySelector('b').textContent = title;
      div.querySelector('span').textContent = body;
      els.log.prepend(div);
      while (els.log.children.length > 5) els.log.lastChild.remove();
      setTimeout(() => { div.style.opacity = '0.55'; }, 9000);
    },
    card(kind, title, body, dur = 3.6) {
      els.cardKind.textContent = kind;
      els.cardTitle.textContent = title;
      els.cardBody.textContent = body;
      els.card.classList.remove('hidden');
      cardTimer = dur;
    },
    hint(t) { els.hint.textContent = t || ''; },
    course(t) { els.course.textContent = t || ''; },
    navMarker(m) {
      if (!m || !m.visible) { els.navmarker.classList.add('hidden'); return; }
      els.navmarker.classList.remove('hidden');
      els.navmarker.style.left = `${m.x}px`;
      els.navmarker.style.top = `${m.y}px`;
      els.nmText.textContent = m.text || '';
      els.nmArrow.style.transform = `rotate(${m.angle || 0}deg)`;
      els.nmArrow.style.opacity = m.offscreen ? '1' : '0';
    },
    dmgFlash() {
      els.dmg.style.opacity = '1';
      setTimeout(() => { els.dmg.style.opacity = '0'; }, 130);
    },
    fade(mid, done) {
      els.veil.style.opacity = '1';
      setTimeout(() => {
        if (mid) mid();
        els.veil.style.opacity = '0';
        setTimeout(() => { if (done) done(); }, 650);
      }, 650);
    },
    // ---- dialogue primitives -------------------------------------------------
    showLine(spkKey, text) {
      const spk = SPEAKERS[spkKey] || SPEAKERS.system;
      els.subSpeaker.textContent = spk.name;
      els.subSpeaker.className = `spk ${spk.cls}`;
      els.subText.textContent = text;
      els.subtitle.classList.remove('hidden');
      if (spkKey === 'chixiao') {
        els.comm.classList.remove('hidden');
        els.commName.textContent = 'Silas “Redjaw” Crane';
      } else if (spkKey === 'shen') {
        els.comm.classList.remove('hidden');
        els.commName.textContent = 'Edmund Shaw · Survey Bureau';
      } else {
        els.comm.classList.add('hidden');
      }
    },
    hideLine() { els.subtitle.classList.add('hidden'); els.comm.classList.add('hidden'); },
    showChoices(options, cb) {
      els.choices.innerHTML = '';
      els.choices.classList.remove('hidden');
      api.choiceCb = cb;
      api.choiceOptions = options;
      options.forEach((opt, i) => {
        const b = document.createElement('button');
        b.className = 'choice';
        b.innerHTML = `<span class="ckey">${i + 1}</span><span class="ctext"></span><span class="ctag"></span>`;
        b.querySelector('.ctext').textContent = opt.text;
        b.querySelector('.ctag').textContent = opt.tag || '';
        b.addEventListener('click', () => api.pickChoice(i));
        els.choices.appendChild(b);
      });
    },
    pickChoice(i) {
      if (!api.choiceCb) return;
      const cb = api.choiceCb;
      api.choiceCb = null;
      els.choices.classList.add('hidden');
      cb(i);
    },
    hideChoices() { els.choices.classList.add('hidden'); api.choiceCb = null; },
    // ---- tuner ---------------------------------------------------------------
    showTuner(tuner, t) {
      els.tuner.classList.remove('hidden');
      const g = els.tunerCanvas, W = 520, H = 86;
      g.clearRect(0, 0, W, H);
      g.fillStyle = 'rgba(10,16,36,0.9)'; g.fillRect(0, 0, W, H);
      const draw = (fn, color, width) => {
        g.strokeStyle = color; g.lineWidth = width; g.beginPath();
        for (let x = 0; x < W; x += 4) {
          const y = H / 2 + fn(x) * 26;
          x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
        }
        g.stroke();
      };
      draw((x) => tuner.waveY(x, t).goal, 'rgba(183,140,255,0.45)', 2);
      draw((x) => tuner.waveY(x, t).mine, tuner.align > 0.75 ? '#5ee8a0' : '#37c8ff', 2.6);
      els.tunerAlign.textContent = `${Math.round(tuner.align * 100)}%`;
      els.tunerProg.textContent = `${Math.floor(tuner.progress * 100)}%`;
    },
    hideTuner() { els.tuner.classList.add('hidden'); },
    // ---- journal & upgrades ----------------------------------------------------
    renderJournal(allFragments, collected) {
      els.journalCount.textContent = `${collected.size} / ${allFragments.length}`;
      els.journalList.innerHTML = '';
      for (const f of allFragments) {
        const div = document.createElement('div');
        if (collected.has(f.id)) {
          div.className = 'journal-item';
          div.innerHTML = `<div class="j-title"></div><div class="j-body"></div>`;
          div.querySelector('.j-title').textContent = f.title;
          div.querySelector('.j-body').textContent = f.body;
        } else {
          div.className = 'journal-item locked';
          const where = f.id.includes('planet') ? 'Planetary deep survey' : f.id.includes('derelict') ? 'Derelict salvage' : f.id.includes('wreck') ? 'The Farwatch wreck' : f.id.includes('crystal') || f.id.includes('beast') ? 'Vesper crystal fields' : f.id.includes('gate') ? 'The gate' : 'Deep space';
          div.innerHTML = `<div class="j-title">Unrecovered fragment</div><div class="j-body">Signal signature: ${where} \u2014 recovered by a deep survey or story event in that area.</div>`;
        }
        els.journalList.appendChild(div);
      }
    },
    toggleJournal(force) {
      const show = force !== undefined ? force : els.journal.classList.contains('hidden');
      els.journal.classList.toggle('hidden', !show);
      return show;
    },
    showUpgrade(setIdx, cards, alloy, cb) {
      els.upgradeHead.textContent = `Intermission Refit \u2014 choose one (alloy ${alloy})`;
      els.upgradeCards.innerHTML = '';
      els.upgrade.classList.remove('hidden');
      api.upgradeCb = cb;
      api.upgradeCards = cards;
      cards.forEach((c, i) => {
        const div = document.createElement('div');
        div.className = 'upgrade-card';
        div.innerHTML = `<div class="u-name"></div><div class="u-desc"></div><div class="u-cost"></div>`;
        div.querySelector('.u-name').textContent = `${i + 1} · ${c.name}`;
        div.querySelector('.u-desc').textContent = c.desc;
        div.querySelector('.u-cost').textContent = alloy >= c.cost ? `Alloy ${c.cost}` : `Not enough alloy (needs ${c.cost})`;
        div.style.opacity = alloy >= c.cost ? '1' : '0.5';
        div.addEventListener('click', () => api.pickUpgrade(i));
        els.upgradeCards.appendChild(div);
      });
    },
    pickUpgrade(i) {
      if (!api.upgradeCb) return;
      const cb = api.upgradeCb;
      api.upgradeCb = null;
      els.upgrade.classList.add('hidden');
      cb(i);
    },
    skipUpgrade() {
      if (!api.upgradeCb) return;
      const cb = api.upgradeCb;
      api.upgradeCb = null;
      els.upgrade.classList.add('hidden');
      cb(-1);
    },
    showComplete(grade, title, lines) {
      els.gradeLetter.textContent = grade;
      els.completeTitle.textContent = title;
      els.completeLines.innerHTML = lines.join('<br>');
      els.complete.classList.remove('hidden');
    },
    hideComplete() { els.complete.classList.add('hidden'); },
    // ---- per-frame render ------------------------------------------------------
    render(s) {
      // s: {ship, cargo, clock, surveyText, fragText, lock, boss, radar:{...}}
      const sh = s.ship;
      els.barHull.style.width = `${Math.max(0, sh.hull)}%`;
      els.barShield.style.width = `${Math.max(0, sh.shield)}%`;
      els.barFuel.style.width = `${Math.max(0, sh.fuel)}%`;
      els.numHull.textContent = Math.ceil(sh.hull);
      els.numShield.textContent = Math.ceil(sh.shield);
      els.numFuel.textContent = Math.ceil(sh.fuel);
      els.cargoData.textContent = s.cargo.data;
      els.cargoArtifact.textContent = s.cargo.artifacts;
      els.cargoAlloy.textContent = s.cargo.alloy;
      els.cargoCrystal.textContent = s.cargo.crystals;
      els.fragCount.textContent = s.fragText;
      els.coords.textContent = `X ${Math.round(sh.pos.x)} · Y ${Math.round(sh.pos.y)} · Z ${Math.round(sh.pos.z)}`;
      els.podSpeed.textContent = Math.round(sh.speed * 3.6);
      els.podClock.textContent = s.clock;
      els.podSurvey.textContent = s.surveyText;
      els.wCannonStat.textContent = sh.overheated ? 'OVERHEAT!' : sh.heat > 0.05 ? `Heat ${Math.round(sh.heat * 100)}%` : 'Ready';
      els.wCannonStat.style.color = sh.overheated ? '#ff7a5c' : '';
      els.wMissileStat.textContent = `× ${sh.missiles}`;
      els.lockLine.textContent = s.lockText || 'No lock';
      if (s.boss) {
        els.bossbar.classList.remove('hidden');
        els.bossHp.style.width = `${Math.max(0, (s.boss.hp / s.boss.maxHp) * 100)}%`;
        els.bossSub.textContent = s.bossSub || '';
      } else {
        els.bossbar.classList.add('hidden');
      }
      if (cardTimer > 0) {
        cardTimer -= s.dt;
        if (cardTimer <= 0) els.card.classList.add('hidden');
      }
      // radar
      const g = els.radar, W = 148, C = W / 2, RANGE = 3000;
      g.clearRect(0, 0, W, W);
      g.strokeStyle = 'rgba(80,140,255,0.4)';
      g.beginPath(); g.arc(C, C, C - 3, 0, 7); g.stroke();
      g.beginPath(); g.arc(C, C, (C - 3) / 2, 0, 7); g.stroke();
      const yaw = Math.atan2(s.forward.x, s.forward.z);
      const plot = (p, color, r = 3) => {
        const dx = p.x - sh.pos.x, dz = p.z - sh.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > RANGE) return;
        const ang = Math.atan2(dx, dz) - yaw;
        const rr = (dist / RANGE) * (C - 6);
        g.fillStyle = color;
        g.beginPath();
        g.arc(C + Math.sin(ang) * rr, C - Math.cos(ang) * rr, r, 0, 7);
        g.fill();
      };
      for (const p of s.radarPoints || []) plot(p.pos, p.color, p.r);
      g.fillStyle = '#fff';
      g.beginPath(); g.moveTo(C, C - 6); g.lineTo(C - 4, C + 5); g.lineTo(C + 4, C + 5); g.closePath(); g.fill();
    },
  };
  $('btnStart').addEventListener('click', () => { if (handlers.onStart) handlers.onStart(); });
  $('btnRoam').addEventListener('click', () => { api.hideComplete(); if (handlers.onRoam) handlers.onRoam(); });
  $('btnRestart').addEventListener('click', () => { if (handlers.onRestart) handlers.onRestart(); });
  return api;
}

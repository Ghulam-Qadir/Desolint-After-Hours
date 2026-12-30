// Game UI: menus, HUD, radar minimap, compass strip, tracker, toasts, banners, results and floor-plan markers.
import * as THREE from 'three';
import { DIFFICULTIES, KEYCARD_DEFS, fmtTime, loadBest } from 'office/game.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function createUI(ctx) {
  const { world, camera, plan, walk } = ctx;
  let G = null;
  let selectedMode = 'escape', selectedDiff = 'normal';
  let howToOpen = false, howToFrom = 'menu';
  let domThrottle = 0, menuCineYaw = 0;
  const v3 = new THREE.Vector3();

  // ---- build DOM skeleton ----
  const uiRoot = el('div', '', '');
  uiRoot.id = 'gameui';
  document.body.appendChild(uiRoot);

  // HUD
  const hud = el('div', '', '');
  hud.id = 'hud'; hud.hidden = true; uiRoot.appendChild(hud);

  const objPanel = el('div', 'glass panel', ''); objPanel.id = 'obj-panel'; hud.appendChild(objPanel);

  const topCenter = el('div', '', ''); topCenter.id = 'top-center'; hud.appendChild(topCenter);
  const compassCanvas = el('canvas'); compassCanvas.id = 'compass-canvas'; compassCanvas.width = 560; compassCanvas.height = 44; topCenter.appendChild(compassCanvas);
  const alertPill = el('div', 'pill', 'CALM'); alertPill.id = 'alert-pill'; topCenter.appendChild(alertPill);
  const trackerPill = el('div', 'tracker-pill'); trackerPill.id = 'tracker-pill'; trackerPill.hidden = true; topCenter.appendChild(trackerPill);

  const toastsBox = el('div', '', ''); toastsBox.id = 'toasts'; hud.appendChild(toastsBox);
  const banner = el('div', '', ''); banner.id = 'banner'; banner.hidden = true; hud.appendChild(banner);

  const statPanel = el('div', 'glass panel', ''); statPanel.id = 'stat-panel'; hud.appendChild(statPanel);

  const statusPanel = el('div', 'glass panel', ''); statusPanel.id = 'status-panel'; hud.appendChild(statusPanel);

  const mapWrap = el('div', '', ''); mapWrap.id = 'map-wrap'; hud.appendChild(mapWrap);
  const miniCanvas = el('canvas'); miniCanvas.id = 'minimap'; miniCanvas.width = 230; miniCanvas.height = 230; mapWrap.appendChild(miniCanvas);
  const mapHint = el('div', 'map-hint', '<b>V</b> View &nbsp; <b>M</b> Map &nbsp; <b>Q</b> Tracker &nbsp; <b>Esc</b> Menu'); mapWrap.appendChild(mapHint);

  const promptBox = el('div', '', ''); promptBox.id = 'ctx-prompt'; hud.appendChild(promptBox);
  const powerWrap = el('div', '', ''); powerWrap.id = 'power-wrap'; powerWrap.hidden = true;
  const powerBar = el('div', '', ''); powerBar.id = 'power-bar'; powerWrap.appendChild(powerBar); promptBox.appendChild(powerWrap);

  const lockHint = el('div', 'lock-hint', 'Click on the screen to use the mouse'); lockHint.id = 'lock-hint'; lockHint.hidden = true; hud.appendChild(lockHint);

  // screen fx (outside HUD so they render on pause/results too, controlled by phase)
  const vignette = el('div'); vignette.id = 'fx-vignette'; uiRoot.appendChild(vignette);
  const flash = el('div'); flash.id = 'fx-flash'; uiRoot.appendChild(flash);

  // floating 3D labels layer
  const markersLayer = el('div'); markersLayer.id = 'float-markers'; uiRoot.appendChild(markersLayer);

  // floor plan markers
  const planLayer = el('div'); planLayer.id = 'plan-markers'; uiRoot.appendChild(planLayer);
  const planBar = el('div', 'glass', '');
  planBar.id = 'plan-bar'; planBar.innerHTML = `<b>FLOOR PLAN (paused)</b> <span>Drag to pan · scroll to zoom · double-click a room to teleport (Free Roam only)</span><button id="plan-close" class="btn small primary">Back to office (M)</button>`;
  uiRoot.appendChild(planBar);
  $('plan-close').onclick = () => ctx.callbacks.onTogglePlan();

  // Main menu
  const menu = el('div', 'overlay'); menu.id = 'menu'; menu.hidden = true; uiRoot.appendChild(menu);
  menu.innerHTML = `
    <div class="menu-card">
      <div class="brand"><span class="brand-top">DESOL INT.</span><h1>AFTER HOURS</h1><p class="tagline">The building is locked and security is on patrol. Find the 3 keycards, stay out of sight — and get out.</p></div>
      <div class="modes" id="menu-modes">
        <button class="mode-card selected" data-mode="escape">
          <span class="mode-ico">🔑</span><b>ESCAPE</b><small>Steal 3 keycards across three offices, outsmart patrolling guards and escape from the Shared Landing before lockdown.</small>
        </button>
        <button class="mode-card" data-mode="chaos">
          <span class="mode-ico">🔥</span><b>CHAOS</b><small>3 minutes of pure office mayhem. Bonk guards, dunk mugs in bins for bonus time, stack huge combos.</small>
        </button>
        <button class="mode-card" data-mode="freeroam">
          <span class="mode-ico">🚶</span><b>FREE ROAM</b><small>Just the office, you and gravity. No guards, no timer — explore, push chairs, open every door.</small>
        </button>
      </div>
      <div id="diff-wrap">
        <div class="sec-label">DIFFICULTY</div>
        <div class="diffs" id="menu-diffs">
          <button class="diff-btn" data-diff="easy"><b>Intern</b><small>Easy</small></button>
          <button class="diff-btn selected" data-diff="normal"><b>Employee</b><small>Normal</small></button>
          <button class="diff-btn" data-diff="hard"><b>Nightmare</b><small>Hard</small></button>
        </div>
        <div class="diff-desc" id="diff-desc"></div>
      </div>
      <div class="menu-best" id="menu-best"></div>
      <div class="menu-actions">
        <button id="btn-start" class="btn primary big">Enter the Office</button>
        <button id="btn-view" class="btn"></button>
        <button id="btn-howto" class="btn">How to Play</button>
        <button id="btn-sound" class="btn">Sound: On</button>
      </div>
      <div class="quick-keys">
        <span><b>WASD</b> Move</span><span><b>Shift</b> Sprint</span><span><b>C</b> Sneak</span><span><b>E</b> Use / Pick up</span>
        <span><b>Click / F</b> Throw</span><span><b>G</b> Put down</span><span><b>Q</b> Tracker</span><span><b>V</b> Third person / Top view</span><span><b>Wheel</b> Zoom</span><span><b>M</b> Floor plan</span><span><b>Esc</b> Pause</span>
      </div>
    </div>`;

  // Pause menu
  const pauseMenu = el('div', 'overlay'); pauseMenu.id = 'pausemenu'; pauseMenu.hidden = true; uiRoot.appendChild(pauseMenu);
  pauseMenu.innerHTML = `
    <div class="dialog small-dialog">
      <div class="brand-top">GAME PAUSED</div>
      <h2 id="pause-title">Take a breather</h2>
      <p id="pause-sub" class="muted-text"></p>
      <div class="stack">
        <button id="p-resume" class="btn primary big">Resume</button>
        <button id="p-restart" class="btn">Restart Run</button>
        <button id="p-view" class="btn"></button>
        <button id="p-howto" class="btn">How to Play</button>
        <button id="p-sound" class="btn">Sound: On</button>
        <button id="p-quit" class="btn ghost">Quit to Main Menu</button>
      </div>
    </div>`;

  // How to play modal
  const howto = el('div', 'overlay modal-top'); howto.id = 'howto'; howto.hidden = true; uiRoot.appendChild(howto);
  howto.innerHTML = `
    <div class="dialog howto-dialog">
      <div class="brand-top">FIELD MANUAL</div>
      <h2>How to Survive After Hours</h2>
      <div class="howto-grid">
        <section>
          <h3>🎯 Goal — Escape Mode</h3>
          <ul>
            <li>Collect the <b>3 glowing keycards</b> (walk close to auto-grab — no key press needed): <b style="color:#f5b82e">Director Room</b> (Office 1A), <b style="color:#38bdf8">Meeting Room</b> (Office 1B) and <b style="color:#c084fc">Game Room</b> (Office 2).</li>
            <li>With all 3 cards, the <b style="color:#4ade80">Extraction Pad</b> on the Shared Landing turns green. Step inside it before the timer ends to win!</li>
            <li>You have limited <b>hearts</b> (difficulty dependent). Getting caught costs 1 heart, respawns you on the landing and resets guards to patrol. Lose all hearts = <b>Busted!</b></li>
            <li>On <b>Normal</b>, picking up the 2nd keycard triggers a security escalation — an extra roving supervisor enters the building.</li>
          </ul>
          <h3>👁 Guards &amp; Stealth</h3>
          <ul>
            <li><b>Yellow floor cones</b> show where guards are looking. Walls and solid closed doors block their sight (glass doors don't!).</li>
            <li><b style="color:#facc15">?</b> Suspicious: they heard or glimpsed something and come to investigate. <b style="color:#ef4444">!</b> Chasing: run! Your sprint (4.4 m/s) is faster than theirs (~3.1 m/s), but stamina is limited.</li>
            <li><b>Close doors behind you</b> — they block vision and slow guards down (though guards can open unlocked doors).</li>
            <li><b>Sneak (C or hold Ctrl)</b>: you crouch, much harder to spot and almost silent. Sprinting makes noise guards hear through nearby doorways.</li>
          </ul>
        </section>
        <section>
          <h3>🧱 Throw, Distract &amp; Bonk</h3>
          <ul>
            <li><b>E</b> opens/closes doors and picks up items (also <b>Left Click</b> on an item). Hold <b>Left Click</b> or <b>F</b> to charge a throw, release to throw. <b>G</b> puts an item down gently.</li>
            <li>Hit a guard with a <b>thrown mug, bottle, book, football or box</b> to <b>stun</b> them for 2.5–5.5s (dizzy stars)! Heavy objects work best.</li>
            <li><b>Paper balls</b> don't knock out guards — they make them turn toward where the throw came from. Great for a quick peek or prank.</li>
            <li><b>Stealth distraction:</b> throw a bottle or mug against a far wall. Nearby guards hear the crash and walk to investigate <i>that spot</i> — sneak past while their back is turned!</li>
          </ul>
          <h3>🔥 Chaos Mode &amp; Controls</h3>
          <ul>
            <li><b>Chaos:</b> earn points and <b>+4s time</b> for bin throws, <b>+2s</b> and points for guard bonks. Chain hits within 8 seconds to raise your multiplier up to <b>x8</b>. Getting caught costs <b>8 seconds</b> and your combo. Supply drops spawn fresh ammo!</li>
            <li><b>Q</b> fires your keycard tracker (shows direction + distance for a few seconds). Once you have 3 keycards, the tracker to the exit stays on permanently.</li>
            <li><b>V</b> switches between <b>third person</b> (mouse turns the camera) and <b>top view</b> (WASD moves up/down/left/right on the screen, the mouse turns your character). The <b>mouse wheel</b> zooms.</li>
            <li><b>M</b> opens the blueprint floor plan and <b>pauses time</b> — use it to plan your route. <b>Esc</b> pauses the game.</li>
          </ul>
        </section>
      </div>
      <div class="center"><button id="ht-close" class="btn primary big">Got it</button></div>
    </div>`;

  // Results screen
  const results = el('div', 'overlay'); results.id = 'results'; results.hidden = true; uiRoot.appendChild(results);

  // Touch action buttons (visible only on touch devices when walking)
  const touchBar = el('div'); touchBar.id = 'touch-actions'; touchBar.hidden = true; uiRoot.appendChild(touchBar);
  touchBar.innerHTML = `<button data-t="use" class="tbtn">USE</button><button data-t="throw" class="tbtn primary">THROW</button><button data-t="crouch" class="tbtn">SNEAK</button><button data-t="ping" class="tbtn">PING</button><button data-t="view" class="tbtn">VIEW</button>`;
  touchBar.querySelector('[data-t="use"]').onclick = () => ctx.callbacks.onUse();
  const thBtn = touchBar.querySelector('[data-t="throw"]');
  thBtn.addEventListener('touchstart', e => { e.preventDefault(); ctx.callbacks.onThrowStart(); }, { passive: false });
  thBtn.addEventListener('touchend', e => { e.preventDefault(); ctx.callbacks.onThrowEnd(); }, { passive: false });
  touchBar.querySelector('[data-t="crouch"]').onclick = () => { G?.toggleCrouch(); thBtn.blur(); };
  touchBar.querySelector('[data-t="view"]').onclick = () => ctx.callbacks.onToggleView();
  touchBar.querySelector('[data-t="ping"]').onclick = () => G?.usePing();

  // ---- static minimap prerender ----
  const allR = world.rooms.flatMap(r => r.world);
  const bx1 = Math.min(...allR.map(r => r.x1)) - 1.0, bx2 = Math.max(...allR.map(r => r.x2)) + 1.0;
  const bz1 = Math.min(...allR.map(r => r.z1)) - 1.0, bz2 = Math.max(...allR.map(r => r.z2)) + 1.0;
  const MS = 22;
  const staticMap = document.createElement('canvas');
  staticMap.width = Math.ceil((bx2 - bx1) * MS); staticMap.height = Math.ceil((bz2 - bz1) * MS);
  const flatColor = { A: '#263246', B: '#23344a', C: '#1f3b3e', L: '#34314e' };
  {
    const g = staticMap.getContext('2d');
    g.fillStyle = 'rgba(8,13,22,1)'; g.fillRect(0, 0, staticMap.width, staticMap.height);
    for (const r of world.rooms) {
      g.fillStyle = flatColor[r.flat] || '#263246';
      for (const q of r.world) g.fillRect((q.x1 - bx1) * MS, (q.z1 - bz1) * MS, (q.x2 - q.x1) * MS, (q.z2 - q.z1) * MS);
    }
    // furniture footprint faint blocks (desks, tables) so map looks like a blueprint
    g.fillStyle = 'rgba(148,163,184,0.16)';
    for (const c of world.colliders) {
      if (world.walls.includes(c)) continue;
      if (c.x2 - c.x1 > 0.3 && c.z2 - c.z1 > 0.25) g.fillRect((c.x1 - bx1) * MS, (c.z1 - bz1) * MS, (c.x2 - c.x1) * MS, (c.z2 - c.z1) * MS);
    }
    g.fillStyle = '#7c8aa0';
    for (const w of world.walls) g.fillRect((w.x1 - bx1) * MS - 1, (w.z1 - bz1) * MS - 1, Math.max(2, (w.x2 - w.x1) * MS), Math.max(2, (w.z2 - w.z1) * MS));
    g.font = '700 10px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(226,232,240,0.55)';
    for (const r of world.rooms) {
      if (r.id === 'stairs' || r.id.includes('wc')) continue;
      const q = r.world[0], cx = ((q.x1 + q.x2) / 2 - bx1) * MS, cz = ((q.z1 + q.z2) / 2 - bz1) * MS;
      g.fillText(r.name.replace('Office ', ''), cx, cz + 3);
    }
  }

  // ---- menu events ----
  function refreshMenuSelection() {
    menu.querySelectorAll('.mode-card').forEach(b => b.classList.toggle('selected', b.dataset.mode === selectedMode));
    menu.querySelectorAll('.diff-btn').forEach(b => b.classList.toggle('selected', b.dataset.diff === selectedDiff));
    $('diff-wrap').style.display = selectedMode === 'escape' ? '' : 'none';
    $('diff-desc').textContent = DIFFICULTIES[selectedDiff].desc;
    const bk = selectedMode === 'chaos' ? 'chaos' : `escape_${selectedDiff}`;
    const best = loadBest(bk);
    $('menu-best').innerHTML = selectedMode === 'freeroam'
      ? 'No score, no stress — teleport anywhere from the <b>Go to a room</b> list in the top bar.'
      : `🏆 Best score for ${selectedMode === 'chaos' ? '<b>Chaos</b>' : `Escape · <b>${esc(DIFFICULTIES[selectedDiff].name)}</b>`}: <b>${best.toLocaleString()}</b>`;
    $('btn-start').textContent = selectedMode === 'escape' ? 'Start Escape' : selectedMode === 'chaos' ? 'Start Chaos (3:00)' : 'Start Exploring';
  }
  menu.querySelectorAll('.mode-card').forEach(b => b.onclick = () => { selectedMode = b.dataset.mode; ctx.sfx.ui(); refreshMenuSelection(); });
  menu.querySelectorAll('.diff-btn').forEach(b => b.onclick = () => { selectedDiff = b.dataset.diff; ctx.sfx.ui(); refreshMenuSelection(); });
  $('btn-start').onclick = () => startSelected();
  $('btn-howto').onclick = () => openHowTo('menu');
  $('ht-close').onclick = () => closeHowTo();
  for (const id of ['btn-view', 'p-view']) $(id).onclick = () => { ctx.sfx.ui(); ctx.callbacks.onToggleView(); };
  ctx.onViewChanged = name => { for (const id of ['btn-view', 'p-view']) $(id).textContent = 'Camera: ' + name; };
  $('btn-sound').onclick = () => toggleSound();
  $('p-sound').onclick = () => toggleSound();

  function toggleSound() {
    const m = ctx.sound.mute(); ctx.sfx.setMute(m);
    ctx.sfx.ui();
    updateSoundButtons(m);
  }
  function updateSoundButtons(m) { $('btn-sound').textContent = m ? 'Sound: Off' : 'Sound: On'; $('p-sound').textContent = m ? 'Sound: Off' : 'Sound: On'; }
  ctx.onMuteExternal = m => updateSoundButtons(m);

  function startSelected() {
    ctx.sfx.start(); ctx.sfx.ui();
    howto.hidden = true; howToOpen = false;
    ctx.callbacks.onStart(selectedMode, selectedDiff);
  }

  $('p-resume').onclick = () => { ctx.sfx.ui(); G.resume(); };
  $('p-restart').onclick = () => { ctx.sfx.ui(); ctx.callbacks.onRestart(); };
  $('p-howto').onclick = () => openHowTo('pause');
  $('p-quit').onclick = () => { ctx.sfx.ui(); G.quitToMenu(); };

  function openHowTo(from) {
    howToFrom = from; howToOpen = true; howto.hidden = false;
    if (from === 'menu') menu.hidden = true;
    else pauseMenu.hidden = true;
    ctx.sfx.ui();
  }
  function closeHowTo() {
    howToOpen = false; howto.hidden = true;
    if (howToFrom === 'menu') menu.hidden = false; else if (G?.phase === 'paused') pauseMenu.hidden = false;
    ctx.sfx.ui();
  }

  function createFloatMarker() {
    const d = el('div', 'float-marker'); d.hidden = true; markersLayer.appendChild(d); return d;
  }
  const floatKC = [createFloatMarker(), createFloatMarker(), createFloatMarker()];
  const floatExit = createFloatMarker();
  const planKCEls = KEYCARD_DEFS.map(k => { const d = el('div', 'plan-dot kc'); d.textContent = k.num; d.style.background = k.color; planLayer.appendChild(d); return d; });
  const planExitEl = el('div', 'plan-dot exit', 'EXIT'); planLayer.appendChild(planExitEl);
  const planPlayerEl = el('div', 'plan-dot you', 'YOU'); planLayer.appendChild(planPlayerEl);
  const planGuardEls = [];
  function guardPlanEl(i) { while (planGuardEls.length <= i) { const d = el('div', 'plan-dot guard'); planLayer.appendChild(d); planGuardEls.push(d); } return planGuardEls[i]; }

  const toasts = [];
  let bannerUntil = 0;

  const ui = {
    isHowToOpen: () => howToOpen,
    closeHowTo: () => { if (howToOpen) closeHowTo(); },
    selected: () => ({ mode: selectedMode, diff: selectedDiff }),
    bindGame(g) { G = g; },
    toast(text, type = 'info', dur = 3) {
      const node = el('div', `toast ${type}`, esc(text));
      toastsBox.appendChild(node);
      const item = { node, until: performance.now() / 1000 + dur };
      toasts.push(item);
      while (toasts.length > 3) { const old = toasts.shift(); old.node.remove(); }
      requestAnimationFrame(() => node.classList.add('show'));
    },
    banner(text, type = 'danger', dur = 3) {
      banner.textContent = text;
      banner.className = `banner ${type}`;
      banner.hidden = false; banner.classList.add('show');
      bannerUntil = performance.now() / 1000 + dur;
    },
    onGameStarted() {
      menu.hidden = true; pauseMenu.hidden = true; results.hidden = true; howto.hidden = true; howToOpen = false;
      hud.hidden = false;
      toasts.forEach(t => t.node.remove()); toasts.length = 0;
      document.getElementById('bar').classList.toggle('show-in-game', G?.mode === 'freeroam');
      $('where').style.display = 'none';
      buildObjectives();
    },
    onPauseChanged(g) {
      if (g.phase === 'paused') {
        pauseMenu.hidden = false;
        $('pause-sub').textContent = g.mode === 'escape'
          ? `Keycards ${g.keycardsCollected}/3 · ${g.hearts} ${g.hearts === 1 ? 'heart' : 'hearts'} left · ${fmtTime(g.timeLeft)} on the clock`
          : g.mode === 'chaos' ? `Score ${g.score.toLocaleString()} · ${fmtTime(g.timeLeft)} left · Combo x${g.combo}` : 'Free Roam';
      } else pauseMenu.hidden = true;
    },
    onMenuShown() {
      hud.hidden = true; pauseMenu.hidden = true; results.hidden = true; howto.hidden = true; howToOpen = false;
      menu.hidden = false;
      document.getElementById('bar').classList.remove('show-in-game');
      refreshMenuSelection();
    },
    showResults(g) {
      hud.hidden = true; pauseMenu.hidden = true; howto.hidden = true; howToOpen = false;
      const r = g.result;
      if (r.mode === 'freeroam') return;
      const s = r.stats;
      const badgeCls = r.won ? 'win' : (r.reason === 'chaosTime' ? 'neutral' : 'lose');
      results.innerHTML = `
        <div class="dialog results-dialog ${badgeCls}">
          <div class="brand-top">${r.mode === 'chaos' ? 'CHAOS MODE' : `ESCAPE · ${esc(DIFFICULTIES[r.diff].name).toUpperCase()}`}</div>
          <h2 class="res-title">${esc(r.title)}</h2>
          <p class="res-sub">${esc(r.subtitle)}</p>
          <div class="score-big">${r.score.toLocaleString()}</div>
          ${r.newBest ? '<div class="new-best">★ NEW HIGH SCORE! ★</div>' : `<div class="muted-text">Best score: <b>${r.best.toLocaleString()}</b></div>`}
          ${r.won && r.reason === 'escaped' ? `<div class="bonus-line">Includes time + hearts bonus: <b>+${r.timeBonus.toLocaleString()}</b></div>` : ''}
          <div class="stats-grid">
            ${r.mode === 'escape' ? `<div><b>${s.keycards}/3</b><span>Keycards</span></div><div><b>${s.heartsLeft ?? g.hearts}</b><span>Hearts left</span></div>` : `<div><b>x${s.bestCombo}</b><span>Best combo</span></div><div><b>${fmtTime(r.timeLeft)}</b><span>Time left</span></div>`}
            <div><b>${s.bonks}</b><span>Guard bonks</span></div>
            <div><b>${s.bins}</b><span>Bin shots</span></div>
            <div><b>${s.pranks}</b><span>Paper pranks</span></div>
            <div><b>${s.spotted}</b><span>Times spotted</span></div>
            <div><b>${s.throws}</b><span>Things thrown</span></div>
          </div>
          <div class="row-actions">
            <button id="r-again" class="btn primary big">${r.mode === 'chaos' ? 'Play Again' : 'Try Again'}</button>
            <button id="r-menu" class="btn big">Main Menu</button>
          </div>
        </div>`;
      results.hidden = false;
      $('r-again').onclick = () => { ctx.sfx.ui(); ctx.callbacks.onRestart(); };
      $('r-menu').onclick = () => { ctx.sfx.ui(); G.quitToMenu(); };
    },

    update(dt, T, vs) {
      const now = performance.now() / 1000;
      // expire toasts & banner
      for (let i = toasts.length - 1; i >= 0; i--) if (now > toasts[i].until) { toasts[i].node.remove(); toasts.splice(i, 1); }
      if (!banner.hidden && now > bannerUntil) { banner.classList.remove('show'); setTimeout(() => { if (now >= bannerUntil) banner.hidden = true; }, 180); }

      // screen FX
      if (G && G.phase !== 'menu') {
        const chaseGlow = G.alertLevel === 2 ? 0.22 + Math.sin(T * 6) * 0.08 : 0;
        vignette.style.opacity = String(Math.min(1, Math.max(G.damageFlash * 0.9, chaseGlow)));
        flash.style.opacity = String(G.damageFlash > 0.35 ? G.damageFlash * 0.35 : G.pickupFlash * 0.22);
        flash.style.background = G.damageFlash > 0.35 ? '#ef4444' : '#38bdf8';
      } else { vignette.style.opacity = '0'; flash.style.opacity = '0'; }

      // floor plan overlays
      const inPlan = vs.mode === 'plan';
      planLayer.style.display = inPlan ? 'block' : 'none';
      planBar.style.display = inPlan ? 'flex' : 'none';
      if (inPlan) {
        drawPlanMarkers(vs.showGuardsOnPlan);
        for (const m of [...floatKC, floatExit]) m.hidden = true;
        hud.style.opacity = '0';
      } else hud.style.opacity = '1';

      if (!G || hud.hidden) return;
      const P = camera.position;
      const inGameWalk = G.phase === 'playing' && vs.mode === 'walk' && !howToOpen;
      hud.classList.toggle('hide-chrome', vs.mode !== 'walk' || howToOpen || G.phase === 'paused');

      // key prompts (bottom center)
      domThrottle -= dt;
      if (domThrottle <= 0) {
        domThrottle = 0.08;
        if (G.phase === 'playing') {
          const bits = [];
          if (G.mode !== 'freeroam' || true) {
            if (vs.nearText) bits.push(`<b>E</b> ${esc(vs.nearText)}`);
            if (vs.heldName) bits.push(`<b>Hold Click / F</b> Throw &nbsp; <b>G</b> Put down`);
          }
          const keyPart = vs.heldName ? '<span class="held-tag">Carrying: ' + esc(vs.heldName) + '</span>' : '';
          const html = (keyPart ? `<div class="keypart">${keyPart}</div>` : '') + (bits.length ? `<div>${bits.join(' &nbsp;·&nbsp; ')}</div>` : '');
          if (promptBox.dataset.h !== html) { promptBox.innerHTML = html; promptBox.appendChild(powerWrap); promptBox.dataset.h = html; }
          promptBox.style.display = bits.length || keyPart ? 'block' : 'none';
          powerWrap.hidden = vs.chargeFrac === null;
          if (vs.chargeFrac !== null) powerBar.style.width = `${Math.round(vs.chargeFrac * 100)}%`;
        }
        lockHint.hidden = !(G.phase === 'playing' && vs.mode === 'walk' && !document.pointerLockElement && !ctx.touch);

        // status panel
        const stamPct = Math.round(G.stamina);
        const noiseMode = G.crouching ? ['SNEAKING', '#38bdf8', 'Almost silent · low profile'] : G.sprinting ? ['SPRINTING!', '#fb923c', 'Loud — guards can hear you'] : ['WALKING', '#cbd5e1', 'Normal speed'];
        const alertTxt = G.grace > 0 || G.invuln > 0
          ? `<span class="safe-tag">🛡 INVISIBLE (${Math.ceil(G.grace > 0 ? G.grace : G.invuln)}s)</span>`
          : G.alertLevel === 2 ? `<span class="danger-tag">● ${G.chaseCount} GUARD${G.chaseCount > 1 ? 'S' : ''} CHASING YOU!</span>`
          : G.alertLevel === 1 ? `<span class="warn-tag">● Guards suspicious nearby</span>` : `<span class="calm-tag">● Undetected</span>`;
        statusPanel.innerHTML = `
          ${G.mode !== 'freeroam' ? `<div class="bar-row"><span>STAMINA</span><div class="meter"><div class="meter-fill ${G.exhausted ? 'exhausted' : ''}" style="width:${stamPct}%"></div></div><b>${stamPct}%</b></div>` : ''}
          <div class="noise-row"><span class="tag" style="color:${noiseMode[1]}">${noiseMode[0]}</span><span class="muted-mini">${G.mode === 'freeroam' ? '' : noiseMode[2]}</span></div>
          ${G.mode !== 'freeroam' ? `<div class="alert-row">${alertTxt}</div>` : `<div class="muted-mini">Free Roam · explore &amp; throw freely</div>`}`;

        // alert pill + tracker
        if (G.mode !== 'freeroam') {
          alertPill.textContent = G.grace > 0 || G.invuln > 0 ? 'SAFE WINDOW — MOVE!' : G.alertLevel === 2 ? '⚠ HUNTED — BREAK LINE OF SIGHT!' : G.alertLevel === 1 ? '? SUSPICIOUS ACTIVITY' : '● UNDETECTED';
          alertPill.dataset.level = String(G.grace > 0 || G.invuln > 0 ? 0 : G.alertLevel);
          alertPill.style.display = '';
        } else { alertPill.style.display = 'none'; }

        const showTracker = G.mode !== 'freeroam' && (G.pingT > 0 || G.exitUnlocked);
        trackerPill.hidden = !showTracker;
        if (showTracker) {
          const t = G.trackerTarget();
          if (t) {
            const dx = t.x - P.x, dz = t.z - P.z, dist = Math.round(Math.hypot(dx, dz));
            const rel = relBearing(dx, dz);
            const arrow = `<span class="trk-arrow" style="transform:rotate(${Math.round(rel * 180 / Math.PI)}deg);color:${t.color}">➤</span>`;
            const label = G.pingT > 0 || G.exitUnlocked ? t.short : '';
            const cd = G.pingCooldown > 0 && G.pingT <= 0 ? '' : '';
            trackerPill.innerHTML = `${arrow}<span>${label}</span><b>${dist}m</b>`;
            trackerPill.style.borderColor = t.color;
          }
        } else if (G.pingCooldown > 0 && G.mode !== 'freeroam' && G.phase === 'playing') {
          // tiny cooldown hint only right under compass when on cooldown & player not near target
          trackerPill.hidden = false;
          trackerPill.innerHTML = `<span class="muted-mini">Tracker ready in ${Math.ceil(G.pingCooldown)}s (Q)</span>`;
          trackerPill.style.borderColor = 'rgba(148,163,184,0.3)';
        }

        // score / stat panel
        if (G.mode === 'escape') {
          const heartsStr = '♥'.repeat(G.hearts) + '<span class="empty-heart">' + '♥'.repeat(Math.max(0, G.maxHearts - G.hearts)) + '</span>';
          const tCls = G.timeLeft < 30 ? 'urgent' : G.timeLeft < 60 ? 'warn' : '';
          statPanel.innerHTML = `<div class="timer ${tCls}">${fmtTime(G.timeLeft)}</div><div class="hearts">${heartsStr}</div><div class="sub-stat">Score <b>${G.score.toLocaleString()}</b> · Best ${G.best.toLocaleString()}</div>`;
        } else if (G.mode === 'chaos') {
          const tCls = G.timeLeft < 15 ? 'urgent' : '';
          statPanel.innerHTML = `<div class="timer ${tCls}">${fmtTime(G.timeLeft)}</div><div class="chaos-score">${G.score.toLocaleString()}</div><div class="combo-row"><span class="combo-badge" style="transform:scale(${1 + (G.combo - 1) * 0.06})">x${G.combo}</span><div class="meter combo-meter"><div class="meter-fill" style="width:${Math.round(G.comboT / 8.5 * 100)}%"></div></div></div><div class="sub-stat">Best ${G.best.toLocaleString()}</div>`;
        } else {
          const r = world.roomAt(P.x, P.z);
          statPanel.innerHTML = `<div class="roam-title">${esc(r ? r.name : 'Office')}</div><div class="sub-stat">Free Roam · ${esc(ctx.flatsName ? ctx.flatsName(r) : '')}</div>`;
        }

        // touch buttons visibility
        touchBar.hidden = !(ctx.touch && G.phase === 'playing' && vs.mode === 'walk');
      }

      if (vs.mode === 'walk' && (G.phase === 'playing' || G.phase === 'paused')) {
        drawMinimap(T);
        drawCompass();
        updateFloatMarkers(vs.mode);
      } else {
        floatKC.forEach(m => m.hidden = true); floatExit.hidden = true;
      }
      if (G.phase === 'paused' || howToOpen) { floatKC.forEach(m => m.hidden = true); floatExit.hidden = true; }
    },
  };

  function buildObjectives() {
    if (!G) return;
    if (G.mode === 'escape') {
      const rows = KEYCARD_DEFS.map((d, i) => `
        <div class="kc-row" id="kc-row-${i}">
          <span class="kc-num" style="background:${d.color}">${d.num}</span>
          <div><b>${esc(d.short)}</b><small>${esc(d.hint)}</small></div>
          <span class="kc-check" id="kc-check-${i}"></span>
        </div>`).join('');
      objPanel.innerHTML = `
        <div class="mode-badge escape">ESCAPE · ${esc(G.diff.name)}</div>
        <div class="obj-title">Find the 3 keycards</div>
        ${rows}
        <div class="exit-line" id="exit-line">Extraction Pad: <b>Locked</b> (Shared Landing)</div>`;
    } else if (G.mode === 'chaos') {
      objPanel.innerHTML = `
        <div class="mode-badge chaos">CHAOS MODE · SCORE ATTACK</div>
        <div class="obj-title">Cause maximum mayhem!</div>
        <ul class="chaos-tips">
          <li><b>Bonk guards</b> with mugs, books, footballs or boxes: <b>+2s time</b> + big points</li>
          <li><b>Throw into bins</b>: distance points + <b>+4s time</b></li>
          <li>Chain hits to build up to <b>x8 combo</b>!</li>
          <li>Throw far away noises to lure guards, then strike or slip past</li>
          <li>Getting caught costs <b>8s</b> and your combo — don't get grabbed!</li>
          <li>Extra items drop from the ceiling every ~24s</li>
        </ul>`;
    } else {
      objPanel.innerHTML = `
        <div class="mode-badge free">FREE ROAM</div>
        <div class="obj-title">Explore at your own pace</div>
        <ul class="chaos-tips">
          <li>Use the <b>Go to a room</b> dropdown (top-left) to jump to any spot</li>
          <li><b>E</b> doors/pick up · <b>Click/F</b> throw · <b>G</b> put down</li>
          <li><b>M</b> floor plan · <b>Q</b> where am I? · <b>Esc</b> menu</li>
          <li>Things go in bins. Chairs roll. Physics is real.</li>
        </ul>`;
    }
  }

  const screenYaw = () => walk.top ? 0 : walk.yaw; // the direction that is "up" on the screen
  function relBearing(dx, dz) {
    const fx = -Math.sin(screenYaw()), fz = -Math.cos(screenYaw());
    const heading = Math.atan2(fx, -fz);
    const tb = Math.atan2(dx, -dz);
    return angDiff(heading, tb);
  }

  function drawCompass() {
    const g = compassCanvas.getContext('2d'), W = compassCanvas.width, H = compassCanvas.height, cx = W / 2;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(10,14,22,0.72)';
    g.beginPath(); g.roundRect(0, 4, W, 34, 10); g.fill();
    const P = camera.position, fx = -Math.sin(screenYaw()), fz = -Math.cos(screenYaw());
    const heading = Math.atan2(fx, -fz), span = 1.25;

    g.textAlign = 'center'; g.textBaseline = 'middle';
    const cards = [[0, 'N'], [Math.PI / 4, 'NE'], [Math.PI / 2, 'E'], [3 * Math.PI / 4, 'SE'], [Math.PI, 'S'], [-3 * Math.PI / 4, 'SW'], [-Math.PI / 2, 'W'], [-Math.PI / 4, 'NW']];
    for (const [a, txt] of cards) {
      const r = angDiff(heading, a);
      if (Math.abs(r) > span) continue;
      const x = cx + (r / span) * (W / 2 - 18);
      g.fillStyle = txt === 'N' ? '#f87171' : '#cbd5e1';
      g.font = txt.length === 1 ? '800 15px system-ui' : '700 11px system-ui';
      g.fillText(txt, x, 21);
    }
    // degree ticks
    for (let deg = 0; deg < 360; deg += 15) {
      const a = deg * Math.PI / 180, r = angDiff(heading, a);
      if (Math.abs(r) > span) continue;
      const x = cx + (r / span) * (W / 2 - 18);
      g.fillStyle = 'rgba(148,163,184,0.4)'; g.fillRect(x - 0.5, 32, 1, 4);
    }

    if (G && G.mode === 'escape' && G.phase !== 'menu') {
      // markers for keycards & exit (clamped near edges)
      const markers = [];
      KEYCARD_DEFS.forEach((d, i) => { if (!G.keycardGot[i]) { const k = ctx.keycards[i]; markers.push({ x: k.x, z: k.z, color: d.color, txt: String(d.num), pri: 1 }); } });
      markers.push({ x: G.EXIT_POS.x, z: G.EXIT_POS.z, color: G.exitUnlocked ? '#22c55e' : '#64748b', txt: G.exitUnlocked ? 'EXIT' : 'L', pri: G.exitUnlocked ? 2 : 0 });
      for (const m of markers) {
        const dx = m.x - P.x, dz = m.z - P.z, r = angDiff(heading, Math.atan2(dx, -dz));
        const dist = Math.round(Math.hypot(dx, dz));
        const clamped = Math.max(-span, Math.min(span, r));
        const x = cx + (clamped / span) * (W / 2 - 22);
        const y = r < -span || r > span ? 30 : 11;
        g.fillStyle = m.color;
        g.beginPath(); g.roundRect(x - (m.txt === 'EXIT' ? 18 : 9), 5, m.txt === 'EXIT' ? 36 : 18, 15, 4); g.fill();
        g.fillStyle = '#0b1120'; g.font = m.txt === 'EXIT' ? '900 10px system-ui' : '900 11px system-ui';
        g.fillText(m.txt, x, 13);
        g.fillStyle = '#94a3b8'; g.font = '600 9px system-ui';
        g.fillText(`${dist}m`, x, 39);
      }
    }
  }

  function drawMinimap(T) {
    const g = miniCanvas.getContext('2d'), W = miniCanvas.width, H = miniCanvas.height, cx = W / 2, cy = H / 2;
    const P = camera.position, z = 7.4; // pixels per meter on radar
    g.clearRect(0, 0, W, H);
    g.save();
    g.beginPath(); g.roundRect(2, 2, W - 4, H - 4, 16); g.clip();
    g.fillStyle = '#0b111c'; g.fillRect(0, 0, W, H);

    const sw = W / z * MS, sh = H / z * MS;
    const sx = (P.x - bx1 - (W / z) / 2) * MS, sy = (P.z - bz1 - (H / z) / 2) * MS;
    g.drawImage(staticMap, sx, sy, sw, sh, 0, 0, W, H);

    // door indicators on map (open green, closed orange/red)
    for (const d of world.doors) {
      const x = (d.center[0] - P.x) * z + cx, y = (d.center[1] - P.z) * z + cy;
      if (x < -10 || x > W + 10 || y < -10 || y > H + 10) continue;
      g.strokeStyle = d.locked ? '#ef4444' : d.now > 0.5 ? '#4ade80' : '#f59e0b';
      g.lineWidth = 3; g.beginPath();
      if (d.collider.x2 - d.collider.x1 > d.collider.z2 - d.collider.z1) { g.moveTo(x - 5, y); g.lineTo(x + 5, y); }
      else { g.moveTo(x, y - 5); g.lineTo(x, y + 5); }
      g.stroke();
    }

    // subtle radar rings
    g.strokeStyle = 'rgba(148,163,184,0.12)'; g.lineWidth = 1;
    for (const r of [45, 85]) { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke(); }
    // ping pulse ring
    if (G.pingT > 5.2 && G.pingT <= 6.5) {
      const pr = Math.max(0.5, (6.5 - G.pingT) / 1.3 * 140), alpha = Math.max(0, Math.min(1, (G.pingT - 5.2) / 1.3));
      g.strokeStyle = `rgba(56,189,248,${alpha})`; g.lineWidth = 2.5;
      g.beginPath(); g.arc(cx, cy, pr, 0, Math.PI * 2); g.stroke();
    }

    // player view cone on minimap
    const fx = -Math.sin(walk.yaw), fz = -Math.cos(walk.yaw);
    g.fillStyle = 'rgba(56,189,248,0.1)';
    g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, 42, Math.atan2(fz, fx) - 0.5, Math.atan2(fz, fx) + 0.5); g.closePath(); g.fill();

    // guards (within radar range, or anywhere during floor-plan-like radar pulse? keep 16m radar + direction edge dots for chasing)
    let gi = 0;
    for (const gd of G.guardsList || []) {
      if (!gd.active) continue;
      const dx = gd.x - P.x, dz = gd.z - P.z, d = Math.hypot(dx, dz);
      const maxR = gd.state === 'chase' ? 26 : 15.5; // chasing guards show up on wider radar!
      if (d > maxR) continue;
      const mx = dx * z, my = dz * z, mr = Math.hypot(mx, my), lim = W / 2 - 12;
      const px = cx + (mr > lim ? mx / mr * lim : mx), py = cy + (mr > lim ? my / mr * lim : my);
      const col = gd.state === 'chase' ? '#ef4444' : gd.state === 'suspect' ? '#facc15' : gd.state === 'stun' ? '#38bdf8' : '#fb923c';
      // heading wedge (world forward (sin yaw, cos yaw) -> screen (x, y) same axes!)
      g.fillStyle = col + '33';
      g.beginPath(); g.moveTo(px, py);
      g.arc(px, py, 12, Math.atan2(Math.cos(gd.yaw), Math.sin(gd.yaw)) - 0.7, Math.atan2(Math.cos(gd.yaw), Math.sin(gd.yaw)) + 0.7); g.closePath(); g.fill();
      g.fillStyle = col; g.strokeStyle = '#0b111c'; g.lineWidth = 2;
      g.beginPath(); g.arc(px, py, 5, 0, Math.PI * 2); g.fill(); g.stroke();
      if (gd.state === 'stun') {
        g.fillStyle = '#0b111c'; g.font = '900 9px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('z', px, py + 0.5);
      }
    }

    // keycard markers (clamped to map edge when far so you always know direction!)
    if (G.mode === 'escape') {
      const lim = W / 2 - 14;
      KEYCARD_DEFS.forEach((d, i) => {
        if (G.keycardGot[i]) return;
        const k = ctx.keycards[i], dx = k.x - P.x, dz = k.z - P.z, mx = dx * z, my = dz * z, mr = Math.hypot(mx, my);
        const px = cx + (mr > lim ? mx / mr * lim : mx), py = cy + (mr > lim ? my / mr * lim : my);
        g.fillStyle = d.color; g.strokeStyle = '#0b111c'; g.lineWidth = 2;
        g.save(); g.translate(px, py); g.rotate(Math.PI / 4);
        g.fillRect(-6, -6, 12, 12); g.strokeRect(-6, -6, 12, 12); g.restore();
        g.fillStyle = '#0b111c'; g.font = '900 10px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(d.num), px, py + 0.5);
      });
      // exit pad
      {
        const dx = G.EXIT_POS.x - P.x, dz = G.EXIT_POS.z - P.z, mx = dx * z, my = dz * z, mr = Math.hypot(mx, my), limE = W / 2 - 16;
        const px = cx + (mr > limE ? mx / mr * limE : mx), py = cy + (mr > limE ? my / mr * limE : my);
        g.strokeStyle = G.exitUnlocked ? '#22c55e' : '#64748b'; g.lineWidth = 2.5;
        g.beginPath(); g.arc(px, py, 8 + (G.exitUnlocked ? Math.sin(T * 6) * 2 : 0), 0, Math.PI * 2); g.stroke();
        g.fillStyle = G.exitUnlocked ? '#22c55e' : '#64748b'; g.font = '900 8px system-ui'; g.textAlign = 'center'; g.fillText('EX', px, py + 3);
      }
    }

    // player arrow
    g.fillStyle = '#ffffff'; g.strokeStyle = '#0284c7'; g.lineWidth = 2.5;
    const ang = Math.atan2(fz, fx);
    g.save(); g.translate(cx, cy); g.rotate(ang);
    g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -6); g.lineTo(-3, 0); g.lineTo(-6, 6); g.closePath(); g.fill(); g.stroke();
    g.restore();
    g.restore();

    // north badge + frame
    g.fillStyle = 'rgba(15,23,42,0.85)'; g.beginPath(); g.arc(22, 22, 12, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f87171'; g.font = '900 13px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', 22, 22.5);
    g.strokeStyle = 'rgba(148,163,184,0.3)'; g.lineWidth = 2; g.beginPath(); g.roundRect(1, 1, W - 2, H - 2, 16); g.stroke();
  }

  function projectToScreen(x, y, z) {
    v3.set(x, y, z).project(ctx.view.eye);
    if (v3.z > 1 || v3.z < -1) return null;
    return { x: (v3.x + 1) / 2 * innerWidth, y: (1 - v3.y) / 2 * innerHeight };
  }

  function updateFloatMarkers() {
    const P = camera.position;
    if (G.mode === 'escape' && (G.phase === 'playing' || G.phase === 'paused')) {
      KEYCARD_DEFS.forEach((d, i) => {
        const m = floatKC[i];
        if (G.keycardGot[i]) { m.hidden = true; return; }
        const k = ctx.keycards[i], no = world.roomNo(k.x, k.z);
        const dist = Math.hypot(k.x - P.x, k.z - P.z);
        const visibleRoom = ctx.vis.seen[no] === 1 || dist < 4.5;
        if (!visibleRoom || dist > 28) { m.hidden = true; return; }
        const s = projectToScreen(k.x, k.y + 0.65, k.z);
        if (!s || s.x < 0 || s.x > innerWidth || s.y < 0 || s.y > innerHeight) { m.hidden = true; return; }
        m.hidden = false;
        m.style.transform = `translate(${s.x.toFixed(0)}px,${s.y.toFixed(0)}px) translate(-50%,-100%)`;
        m.style.background = d.color;
        m.innerHTML = `${d.num}<small>${Math.round(dist)}m</small>`;
      });
      // exit marker
      const m = floatExit, ed = Math.hypot(G.EXIT_POS.x - P.x, G.EXIT_POS.z - P.z);
      const landingSeen = ctx.vis.seen[ctx.exitRoomNo] === 1 || ed < 7;
      if ((G.exitUnlocked || landingSeen) && ed > 2.2) {
        const s = projectToScreen(G.EXIT_POS.x, 2.6, G.EXIT_POS.z);
        if (s) {
          m.hidden = false;
          m.className = 'float-marker exit-marker';
          m.style.background = G.exitUnlocked ? '#22c55e' : '#475569';
          m.style.transform = `translate(${s.x.toFixed(0)}px,${s.y.toFixed(0)}px) translate(-50%,-100%)`;
          m.innerHTML = `${G.exitUnlocked ? 'EXIT OPEN' : 'EXTRACTION (LOCKED)'}<small>${Math.round(ed)}m</small>`;
        } else m.hidden = true;
      } else m.hidden = true;
    } else { floatKC.forEach(m => m.hidden = true); floatExit.hidden = true; }
  }

  function drawPlanMarkers(showGuards) {
    const W = innerWidth, H = innerHeight, P = camera.position;
    const place = (e, x, z, show = true) => {
      if (!show) { e.style.display = 'none'; return; }
      v3.set(x, 0.6, z).project(plan.camera);
      e.style.display = '';
      e.style.transform = `translate(${((v3.x + 1) / 2 * W).toFixed(0)}px,${((1 - v3.y) / 2 * H).toFixed(0)}px) translate(-50%,-50%)`;
    };
    KEYCARD_DEFS.forEach((d, i) => place(planKCEls[i], ctx.keycards[i].x, ctx.keycards[i].z, G.mode === 'escape' && !G.keycardGot[i]));
    planExitEl.textContent = G.exitUnlocked ? 'EXIT OPEN' : 'EXIT PAD';
    planExitEl.classList.toggle('open', !!G.exitUnlocked);
    place(planExitEl, G.EXIT_POS.x, G.EXIT_POS.z, G.mode === 'escape');
    place(planPlayerEl, P.x, P.z, true);
    (G.guardsList || []).forEach((g, i) => {
      const e = guardPlanEl(i);
      place(e, g.x, g.z, g.active && G.mode !== 'freeroam');
      e.textContent = g.state === 'stun' ? '★' : 'G';
      e.style.background = g.state === 'chase' ? '#ef4444' : g.state === 'suspect' ? '#eab308' : g.state === 'stun' ? '#38bdf8' : '#f97316';
    });
  }

  // periodic objective checklist refresh (checks + exit status text)
  setInterval(() => {
    if (!G || G.phase === 'menu' || G.mode !== 'escape' || hud.hidden) return;
    for (let i = 0; i < 3; i++) {
      const row = $(`kc-row-${i}`), ck = $(`kc-check-${i}`);
      if (row) row.classList.toggle('done', !!G.keycardGot[i]);
      if (ck) ck.textContent = G.keycardGot[i] ? '✓' : '';
    }
    const elx = $('exit-line');
    if (elx) {
      elx.classList.toggle('open', !!G.exitUnlocked);
      elx.innerHTML = G.exitUnlocked ? 'Extraction Pad: <b>OPEN — Shared Landing!</b>' : `Extraction Pad: <b>Locked</b> (${G.keycardsCollected}/3 keycards)`;
    }
    const title = objPanel.querySelector('.obj-title');
    if (title) title.textContent = G.exitUnlocked ? 'RUN TO THE EXTRACTION PAD!' : 'Find the 3 keycards';
  }, 250);

  refreshMenuSelection();
  return ui;
}

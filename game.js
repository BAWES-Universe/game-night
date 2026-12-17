/* ---------------- state ---------------- */
const app = document.getElementById('app');
const CIRC = 2 * Math.PI * 45;
const S = {
  screen: 'home',
  players: [{name:'الأصفر', score:0}, {name:'شهد', score:0}],
  turn: 0,
  phase: 'spin',
  card: null,
  ownDare: '',
  spin: {angle: 0, busy: false, landed: -1},
  drawn: {truth: 0, dare: 0},
  wk: {describer:0, seconds:60, left:60, phase:'ready', score:0, totals:[0,0], rounds:0, guessed:[], word:null}
};
const bags = {truth:[], dare:[]};
let wordDeck = [];
let timerId = null, tickSecond = 0, ac = null, joinMsg = '';
const SESSION = {code:''};
function seedRng(str){
  let h = 2166136261 >>> 0;
  for(let i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return function(){
    h = (h + 0x6D2B79F5) >>> 0;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffleWith(a, rnd){
  for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
function makeCode(){
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let c = '';
  for(let i = 0; i < 4; i++) c += abc[Math.floor(Math.random() * abc.length)];
  return c;
}
function joinUrl(){
  try{
    const u = new URL(location.href);
    u.search = '';
    u.hash = '';
    u.searchParams.set('s', SESSION.code);
    if(S.players[0].name) u.searchParams.set('a', S.players[0].name);
    if(S.players[1].name) u.searchParams.set('b', S.players[1].name);
    u.searchParams.set('t', String(S.turn));
    u.searchParams.set('sy', String(S.players[0].score));
    u.searchParams.set('sb', String(S.players[1].score));
    u.searchParams.set('dt', String(S.drawn.truth));
    u.searchParams.set('dd', String(S.drawn.dare));
    return u.href;
  }catch(e){ return ''; }
}

/* ---------------- helpers ---------------- */
function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function nameOf(i){ const n=(S.players[i].name||'').trim(); return n || ('لاعب ' + (i+1)); }
function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); }
function drawIdx(kind){
  const src = kind === 'truth' ? TRUTHS : DARES;
  if(!bags[kind].length){
    const cyc = Math.floor(S.drawn[kind] / src.length);
    const skip = S.drawn[kind] % src.length;
    let idx = src.map(function(_, i){ return i; });
    idx = SESSION.code ? shuffleWith(idx, seedRng(SESSION.code + kind + cyc)) : shuffle(idx);
    if(skip) idx = idx.slice(0, src.length - skip);
    bags[kind] = idx;
  }
  S.drawn[kind]++;
  return bags[kind].pop();
}
function pic(kind, idx){
  const e = (kind === 'truth' ? TRUTH_EMO : DARE_EMO)[idx] || '✨';
  const dots = kind === 'truth'
    ? '<circle cx="34" cy="26" r="26" fill="rgba(255,255,255,.16)"/><circle cx="262" cy="96" r="40" fill="rgba(255,255,255,.12)"/><circle cx="98" cy="104" r="16" fill="rgba(255,255,255,.14)"/><circle cx="214" cy="20" r="10" fill="rgba(255,255,255,.2)"/>'
    : '<circle cx="40" cy="92" r="34" fill="rgba(255,255,255,.14)"/><circle cx="256" cy="22" r="28" fill="rgba(255,255,255,.16)"/><circle cx="150" cy="112" r="18" fill="rgba(255,255,255,.12)"/><circle cx="110" cy="18" r="9" fill="rgba(255,255,255,.2)"/>';
  return '<div class="pic ' + (kind === 'truth' ? 't' : 'd') + '">' +
    '<svg class="picBg" viewBox="0 0 300 132" preserveAspectRatio="none">' + dots + '</svg>' +
    '<span class="picEmo">' + e + '</span>' +
  '</div>';
}
function nextWord(){
  if(!wordDeck.length) wordDeck = SESSION.code ? shuffleWith(WORDS.slice(), seedRng(SESSION.code + 'wk')) : shuffle(WORDS.slice());
  S.wk.word = wordDeck.pop();
}
function beep(freq, dur, type, vol){
  try{
    if(!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    if(ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.value = freq;
    g.gain.value = vol || 0.06;
    o.connect(g); g.connect(ac.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    o.stop(ac.currentTime + dur + 0.03);
  }catch(e){}
}
function vib(p){ try{ if(navigator.vibrate) navigator.vibrate(p); }catch(e){} }
function confetti(){
  const box = document.createElement('div');
  box.id = 'confetti';
  document.body.appendChild(box);
  const emo = ['🎉','✨','🎊','💛','🩵','⭐','🥳'];
  for(let i=0;i<46;i++){
    const s = document.createElement('span');
    s.className = 'conf';
    s.textContent = emo[Math.floor(Math.random()*emo.length)];
    s.style.left = (Math.random()*100) + 'vw';
    s.style.animationDuration = (1.6 + Math.random()*1.7) + 's';
    s.style.animationDelay = (Math.random()*0.5) + 's';
    s.style.fontSize = (0.9 + Math.random()*1.2) + 'rem';
    box.appendChild(s);
  }
  setTimeout(function(){ box.remove(); }, 4000);
}

/* ---------------- timer ---------------- */
function stopTimer(){ if(timerId){ clearInterval(timerId); timerId = null; } }
function paintTimer(){
  const ring = document.getElementById('ring');
  const num = document.getElementById('tnum');
  if(!ring || !num) return;
  const frac = S.wk.seconds ? Math.max(0, S.wk.left / S.wk.seconds) : 0;
  ring.style.strokeDashoffset = String(CIRC * (1 - frac));
  num.textContent = String(Math.ceil(S.wk.left));
  ring.style.stroke = S.wk.left <= 5 ? '#ff6b81' : '#ffcf6b';
}
function startRound(){
  stopTimer();
  const w = S.wk;
  w.phase = 'play'; w.score = 0; w.guessed = []; w.left = w.seconds;
  nextWord();
  render();
  paintTimer();
  const endAt = Date.now() + w.seconds * 1000;
  tickSecond = w.seconds;
  beep(520, 0.1);
  timerId = setInterval(function(){
    const left = Math.max(0, (endAt - Date.now()) / 1000);
    w.left = left;
    paintTimer();
    const sec = Math.ceil(left);
    if(sec !== tickSecond){
      tickSecond = sec;
      if(sec <= 5 && sec > 0) beep(880, 0.07, 'square', 0.05);
    }
    if(left <= 0){ stopTimer(); finishRound(); }
  }, 80);
}
function finishRound(){
  const w = S.wk;
  stopTimer();
  w.totals[w.describer] += w.score;
  w.rounds++;
  beep(880, 0.2, 'sine', 0.07);
  vib([40,60,40]);
  w.phase = w.rounds >= 2 ? 'final' : 'summary';
  render();
  confetti();
}

/* ---------------- spin the bottle (three.js) ---------------- */
let bottleCanvas = null, T3 = null;

function getBottleCanvas(){
  if(!bottleCanvas){ bottleCanvas = document.createElement('canvas'); bottleCanvas.className = 'bottleCanv'; }
  return bottleCanvas;
}

function ensureBottle(){
  if(T3) return T3;
  if(!window.THREE) return null;
  const cv = getBottleCanvas();
  let renderer = null;
  try{ renderer = new THREE.WebGLRenderer({canvas: cv, antialias: true, alpha: true}); }catch(e){ return null; }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
  camera.position.set(0, 3.9, 2.3);
  camera.lookAt(0, 0.25, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 0.8));
  const key = new THREE.DirectionalLight(0xfff0c8, 1.15); key.position.set(2.6, 5.5, 2.8); scene.add(key);
  const rim = new THREE.DirectionalLight(0x6fc8ff, 0.8); rim.position.set(-3, 2.5, -2.2); scene.add(rim);
  const glow = new THREE.PointLight(0xffd35c, 0.6, 8); glow.position.set(0, 1.6, 0); scene.add(glow);

  const table = new THREE.Mesh(new THREE.CircleGeometry(2.5, 64), new THREE.MeshBasicMaterial({color: 0x1d1438}));
  table.rotation.x = -Math.PI / 2; table.position.y = -0.002; scene.add(table);
  const rimRing = new THREE.Mesh(new THREE.RingGeometry(2.33, 2.5, 64), new THREE.MeshBasicMaterial({color: 0x4a3785}));
  rimRing.rotation.x = -Math.PI / 2; scene.add(rimRing);

  const group = new THREE.Group();
  group.position.y = 0.44;
  scene.add(group);

  const prof = [[0,0],[0.36,0],[0.42,0.08],[0.42,1.30],[0.40,1.42],[0.26,1.60],[0.15,1.78],[0.14,2.22],[0.14,2.42],[0.175,2.46],[0.175,2.58],[0,2.58]];
  const pts = prof.map(function(p){ return new THREE.Vector2(p[0], p[1]); });
  const geo = new THREE.LatheGeometry(pts, 44);
  geo.translate(0, -1.29, 0);
  geo.rotateX(Math.PI / 2);
  const bottle = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({color: 0xffc247, roughness: 0.18, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.12}));
  group.add(bottle);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.432, 0.432, 0.46, 44, 1, true), new THREE.MeshStandardMaterial({color: 0x2b1b52, roughness: 0.5, side: THREE.DoubleSide}));
  band.rotation.x = Math.PI / 2; band.position.z = -0.55;
  group.add(band);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.36, 26), new THREE.MeshStandardMaterial({color: 0xff4d6d, roughness: 0.35}));
  tip.rotation.x = Math.PI / 2; tip.position.z = 1.46;
  group.add(tip);

  T3 = {renderer: renderer, scene: scene, camera: camera, group: group, w: 0, h: 0};
  return T3;
}

function drawBottle(){
  if(!T3) return;
  const stage = document.getElementById('spinStage');
  if(!stage) return;
  const w = stage.clientWidth, h = stage.clientHeight;
  if(!w || !h) return;
  if(T3.w !== w || T3.h !== h){
    T3.w = w; T3.h = h;
    T3.renderer.setSize(w, h, false);
    T3.camera.aspect = w / h;
    T3.camera.updateProjectionMatrix();
  }
  T3.group.rotation.y = S.spin.angle;
  T3.renderer.render(T3.scene, T3.camera);
}

function markLanding(i){
  const labs = document.querySelectorAll('.spinLab');
  for(let k = 0; k < labs.length; k++){
    if(labs[k].dataset.lab === String(i)) labs[k].classList.add('on');
    else labs[k].classList.remove('on');
  }
}

function spinNow(){
  if(S.spin.busy) return;
  if(!ensureBottle()){
    S.turn = Math.random() < 0.5 ? 0 : 1;
    S.phase = 'ask'; render(); return;
  }
  drawBottle();
  S.spin.busy = true;
  markLanding(-1);
  const btn = document.querySelector('.screen [data-act="spin"].btn');
  if(btn) btn.disabled = true;
  const target = Math.random() < 0.5 ? 0 : 1;
  const dir = target === 1 ? Math.PI / 2 : -Math.PI / 2;
  const jitter = (Math.random() - 0.5) * 0.85;
  const full = Math.PI * 2;
  const start = S.spin.angle;
  let diff = ((dir + jitter - start) % full + full) % full;
  if(diff < 0.6) diff += full;
  const turns = 4 + Math.floor(Math.random() * 3);
  const finalAngle = start + turns * full + diff;
  const dur = 3300 + Math.random() * 700;
  const t0 = performance.now();
  let lastSide = Math.sin(start) > 0 ? 1 : 0, lastBeepAt = 0;
  function frame(now){
    const t = Math.min(1, (now - t0) / dur);
    const e = 1 - Math.pow(1 - t, 3.4);
    S.spin.angle = start + (finalAngle - start) * e;
    drawBottle();
    const side = Math.sin(S.spin.angle) > 0 ? 1 : 0;
    if(t < 0.95 && side !== lastSide && now - lastBeepAt > 110){
      lastSide = side; lastBeepAt = now;
      beep(280 + Math.random() * 90, 0.03, 'square', 0.025);
    }
    if(t < 1){ requestAnimationFrame(frame); return; }
    S.spin.angle = finalAngle % full;
    S.spin.busy = false;
    S.spin.landed = target;
    S.turn = target;
    drawBottle();
    markLanding(target);
    beep(720, 0.14, 'triangle', 0.07);
    vib([25, 40, 60]);
    setTimeout(function(){
      if(S.screen === 'tod' && S.phase === 'spin' && S.spin.landed === target){
        S.phase = 'ask';
        render();
      }
    }, 1050);
  }
  requestAnimationFrame(frame);
}

/* ---------------- render ---------------- */
function render(){
  if(S.screen === 'home') renderHome();
  else if(S.screen === 'tod') renderTod();
  else if(S.screen === 'join') renderJoin();
  else renderWk();
}

function renderHome(){
  app.innerHTML =
  '<div class="screen">' +
    '<header class="hero">' +
      '<div class="kicker">العبوا وجه لوجه</div>' +
      '<h1>ليلة <span>الألعاب</span></h1>' +
      '<p class="sub">لعبتان، شاشة وحدة، وما أحد ينجى منها.</p>' +
    '</header>' +
    '<div class="names">' +
      '<label class="nameField y"><span>الأصفر · أنت</span><input data-name="0" value="' + esc(S.players[0].name) + '" placeholder="الأصفر" maxlength="14" autocomplete="off"></label>' +
      '<label class="nameField b"><span>الأزرق · شهد</span><input data-name="1" value="' + esc(S.players[1].name) + '" placeholder="شهد" maxlength="14" autocomplete="off"></label>' +
    '</div>' +
    '<p class="hint" style="text-align:right;font-size:.8rem;margin:0">الجلسة <b style="color:#ffcf6b;letter-spacing:.2em">' + esc(SESSION.code) + '</b>' + (joinMsg ? ' · ' + esc(joinMsg) : '') + '</p>' +
    '<div class="choices">' +
      '<button class="choice truth" data-act="tod">' +
        '<div class="cIcon">🫣</div>' +
        '<div class="cTitle">صراحة أو تحدي</div>' +
        '<div class="cSub">لفّ الزجاجة · ' + TRUTHS.length + ' صراحة · ' + DARES.length + ' تحدي</div>' +
      '</button>' +
      '<button class="choice wk" data-act="wk">' +
        '<div class="cIcon">🎭</div>' +
        '<div class="cTitle">ولا كلمة</div>' +
        '<div class="cSub">اشرح الكلمة بدون الكلمات الممنوعة · جولات بتوقيت</div>' +
      '</button>' +
    '</div>' +
    '<button class="btn ghost" data-act="join">▦ جلسة الليلة · QR للانضمام</button>' +
    '<footer class="foot">اضغط على لعبة للبدء.</footer>' +
  '</div>';
}

function renderTod(){
  const cur = S.turn;
  const hot = cur, asker = 1 - hot;
  const pills = S.players.map(function(p,i){
    return '<span class="pill ' + (i === 0 ? 'y' : 'b') + ' ' + (i === cur ? 'active' : '') + '">' + esc(nameOf(i)) + ' <em>' + p.score + '</em></span>';
  }).join('');
  const who = '<span class="n' + (hot === 0 ? 'y' : 'b') + '">' + esc(nameOf(hot)) + '</span>';
  let body = '';
  if(S.phase === 'spin'){
    body =
      '<div class="turn"><small>لفّ الزجاجة</small>من عليه الدور؟</div>' +
      '<div class="spinStage" id="spinStage" data-act="spin">' +
        '<span class="spinLab y" data-lab="0">' + esc(nameOf(0)) + '</span>' +
        '<span class="spinLab b" data-lab="1">' + esc(nameOf(1)) + '</span>' +
      '</div>' +
      '<p class="hint">لفّها. اللي تشير له الزجاجة هو اللي يجاوب — والثاني يسأله.</p>' +
      '<button class="btn main" data-act="spin">لفّ 🍾</button>';
  } else if(S.phase === 'ask'){
    body =
      '<div class="turn"><small>' + esc(nameOf(asker)) + ' يسأل</small>' + who + '</div>' +
      '<p class="hint">الزجاجة وقفت عند ' + esc(nameOf(hot)) + '. ' + esc(nameOf(asker)) + ' يختار وش يسأل.</p>' +
      '<div class="pickRow">' +
        '<button class="btn bigBtn truthBtn" data-act="truth">صراحة 🫣</button>' +
        '<button class="btn bigBtn dareBtn" data-act="dare">تحدي 😈</button>' +
      '</div>';
  } else if(S.phase === 'darepick'){
    body =
      '<div class="turn"><small>' + esc(nameOf(asker)) + ' يسأل</small>' + who + '</div>' +
      '<p class="hint">تحدي لـ ' + esc(nameOf(hot)) + '. من اللي يقول وش هو؟</p>' +
      '<div class="pickRow">' +
        '<button class="btn bigBtn dareBtn" data-act="dareown">تحديك أنت 💬</button>' +
        '<p class="hint" style="margin:-6px 0 0">' + esc(nameOf(asker)) + ' يخترعه ويقوله بصوت عالي.</p>' +
        '<button class="btn bigBtn main" data-act="daresys">تحدي النظام 🎲</button>' +
        '<p class="hint" style="margin:-6px 0 0">النظام يقترح واحد من البطاقات.</p>' +
        '<button class="btn ghost" data-act="askback">→ رجوع لصراحة أو تحدي</button>' +
      '</div>';
  } else if(S.phase === 'dareown'){
    body =
      '<div class="turn"><small>' + esc(nameOf(asker)) + ' يسأل</small>' + who + '</div>' +
      '<div class="card">' +
        '<span class="badge d">تحديك أنت</span>' +
        '<p class="prompt">وش تحدي ' + esc(nameOf(asker)) + ' لـ ' + esc(nameOf(hot)) + '؟</p>' +
        '<input id="ownDare" class="ownInput" placeholder="اكتبه هنا، أو خلّه فاضي وقوله بصوتك" maxlength="180" value="' + esc(S.ownDare || '') + '">' +
        '<p class="ownNote">اكتبه عشان يقراه ' + esc(nameOf(hot)) + ' بعد — أو خلّه فاضي وقوله بصوت عالي.</p>' +
      '</div>' +
      '<div class="row">' +
        '<button class="btn ghost" data-act="dareback">رجوع</button>' +
        '<button class="btn good" data-act="darelock">اعتماد التحدي ✓</button>' +
      '</div>';
  } else {
    const c = S.card;
    body =
      '<div class="turn"><small>' + esc(nameOf(asker)) + ' يسأل</small>' + who + '</div>' +
      '<div class="card">' +
        '<span class="badge ' + (c.type === 'truth' ? 't' : 'd') + '">' + (c.type === 'truth' ? 'صراحة' : 'تحدي') + '</span>' +
        (c.idx != null ? pic(c.type, c.idx) : '') +
        '<p class="prompt">' + esc(c.text) + '</p>' +
        '<div class="pts">+' + c.pts + ' نقطة لـ ' + esc(nameOf(hot)) + ' إذا سوّاها</div>' +
      '</div>' +
      '<div class="row">' +
        '<button class="btn ghost" data-act="skip">انسحبت 🐔</button>' +
        '<button class="btn good" data-act="done">تم ✓</button>' +
      '</div>';
  }
  app.innerHTML =
  '<div class="screen">' +
    '<div class="topbar">' +
      '<button class="iconbtn" data-act="home">→</button>' +
      '<div class="scores">' + pills + '</div>' +
      '<span style="display:flex;gap:6px;flex:0 0 auto">' + (S.phase === 'spin' ? '' : '<button class="iconbtn" data-act="respin" title="لف مرة ثانية">🍾</button>') + '<button class="iconbtn" data-act="join" title="جلسة الليلة">▦</button></span>' +
    '</div>' +
    body +
  '</div>';
  if(S.phase === 'spin'){
    const stage = document.getElementById('spinStage');
    if(stage && ensureBottle()){
      const cv = getBottleCanvas();
      if(cv.parentNode !== stage) stage.insertBefore(cv, stage.firstChild);
      drawBottle();
    }
  }
}

function renderWk(){
  const w = S.wk;
  const d = w.describer;
  const other = 1 - d;
  const pills = S.players.map(function(p,i){
    return '<span class="pill ' + (i === 0 ? 'y' : 'b') + ' ' + (i === d ? 'active' : '') + '">' + esc(nameOf(i)) + ' <em>' + w.totals[i] + '</em></span>';
  }).join('');
  let body = '';

  if(w.phase === 'ready'){
    body =
      '<div class="turn"><small>الشارح</small>' + esc(nameOf(d)) + '</div>' +
      '<div class="card center">' +
        '<p class="prompt">راح تشوف كلمة سرية. اشرحها لـ <b>' + esc(nameOf(other)) + '</b> بدون ما تقول الكلمة نفسها ولا الكلمات الممنوعة. ميّل الجوال عشان أنت بس اللي تشوفها.</p>' +
        '<div class="chips">' +
          [45,60,90].map(function(s){
            return '<button class="chip ' + (w.seconds === s ? 'on' : '') + '" data-act="sec" data-arg="' + s + '">' + s + 'ث</button>';
          }).join('') +
        '</div>' +
      '</div>' +
      '<button class="btn main" data-act="start">ابدأ المؤقت</button>';
  }

  else if(w.phase === 'play'){
    body =
      '<div class="timerWrap">' +
        '<svg viewBox="0 0 100 100" class="ring">' +
          '<circle cx="50" cy="50" r="45" class="rbg"/>' +
          '<circle cx="50" cy="50" r="45" class="rfg" id="ring" transform="rotate(-90 50 50)"/>' +
        '</svg>' +
        '<div class="tnum" id="tnum">' + Math.ceil(w.left) + '</div>' +
      '</div>' +
      '<div class="wkTop">' + esc(nameOf(d)) + ' يشرح · <b>' + w.score + '</b> عرفها</div>' +
      '<div class="card center">' +
        '<div class="wkWord" dir="rtl">' + esc(w.word.w) + '<span class="wkEn">' + esc(w.word.en) + '</span></div>' +
        '<div class="forb">' + w.word.no.map(function(x){ return '<span class="forbChip" dir="rtl">' + esc(x) + '</span>'; }).join('') + '</div>' +
        '<div class="forbNote">لا تقول هذي</div>' +
      '</div>' +
      '<div class="row">' +
        '<button class="btn ghost" data-act="pass">تخطي</button>' +
        '<button class="btn good" data-act="got">عرفها ✓</button>' +
      '</div>';
  }

  else if(w.phase === 'summary'){
    body =
      '<div class="turn"><small>انتهى الوقت</small>' + esc(nameOf(d)) + ' حصل على ' + w.score + '</div>' +
      '<div class="card center">' +
        (w.guessed.length
          ? '<div class="gotList">' + w.guessed.map(function(g){ return '<span class="forbChip ok" dir="rtl">' + esc(g) + '</span>'; }).join('') + '</div>'
          : '<p class="prompt">ولا وحدة. ولا وحدة من جد. 😅</p>') +
      '</div>' +
      '<button class="btn main" data-act="swap">تبديل — ' + esc(nameOf(other)) + ' يشرح</button>';
  }

  else {
    const a = w.totals[0], b = w.totals[1];
    const tie = a === b;
    const winner = tie ? -1 : (a > b ? 0 : 1);
    body =
      '<div class="turn"><small>النتيجة النهائية</small>' + (tie ? 'تعادل 🤝' : esc(nameOf(winner)) + ' فاز 🏆') + '</div>' +
      '<div class="card center">' +
        '<div class="finalRows">' +
          '<div class="finalRow ' + (winner === 0 ? 'win' : '') + '"><span>' + esc(nameOf(0)) + '</span><b>' + a + '</b></div>' +
          '<div class="finalRow ' + (winner === 1 ? 'win' : '') + '"><span>' + esc(nameOf(1)) + '</span><b>' + b + '</b></div>' +
        '</div>' +
      '</div>' +
      '<button class="btn main" data-act="again">العبوا مرة ثانية</button>' +
      '<button class="btn ghost" data-act="home">رجوع للقائمة</button>';
  }

  app.innerHTML =
  '<div class="screen">' +
    '<div class="topbar">' +
      '<button class="iconbtn" data-act="home">→</button>' +
      '<div class="scores">' + pills + '</div>' +
      '<button class="iconbtn" data-act="join" title="جلسة الليلة">▦</button>' +
    '</div>' +
    body +
  '</div>';
}

function qrSvg(text){
  if(!window.qrcode) return '';
  try{
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount(), pad = 2;
    let d = '';
    for(let r = 0; r < n; r++) for(let c = 0; c < n; c++) if(qr.isDark(r, c)) d += 'M' + (c + pad) + ' ' + (r + pad) + 'h1v1h-1z';
    return '<svg viewBox="0 0 ' + (n + pad * 2) + ' ' + (n + pad * 2) + '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="#120c26"/></svg>';
  }catch(e){ return ''; }
}

function renderJoin(){
  const url = joinUrl();
  const qr = url ? qrSvg(url) : '';
  app.innerHTML =
  '<div class="screen">' +
    '<div class="topbar">' +
      '<button class="iconbtn" data-act="joinback">→</button>' +
      '<div class="turn" style="font-size:1.15rem">جلسة الليلة</div>' +
      '<span style="width:44px"></span>' +
    '</div>' +
    '<div class="qrbox">' + (qr || '<p class="hint" style="padding:20px">ما قدر يرسم الكود — استخدموا الكود اللي تحت.</p>') + '</div>' +
    '<div class="qrcode">' + esc(SESSION.code) + '</div>' +
    '<p class="hint">الجوال الثاني يمسح الكود — وتفتح عنده نفس الليلة: نفس الأسماء، ونفس الدور، ونفس النقاط، ونفس ترتيب البطاقات من وين وصلتوا.</p>' +
    '<p class="hint" style="font-size:.78rem">الكود يصوّر حالة اللعبة لحظة ظهوره. إذا تغيّرت اللعبة، ارجع لهذي الشاشة مرّة ثانية عشان يتحدّث الـ QR.</p>' +
    '<div class="row">' +
      '<button class="btn ghost" data-act="joincopy">انسخ الرابط</button>' +
      '<button class="btn ghost" data-act="joinnew">جلسة جديدة 🔄</button>' +
    '</div>' +
    '<div class="card">' +
      '<p class="prompt" style="font-size:1rem">عندكم كود من جوال ثاني؟</p>' +
      '<input id="joinCode" class="ownInput" placeholder="K R 7 M" maxlength="4" dir="ltr" autocomplete="off" style="text-transform:uppercase;letter-spacing:.3em;text-align:center">' +
      '<p class="ownNote">الكود لحاله يفتح ترتيب البطاقات. النقاط والدور يجون من الـ QR.</p>' +
    '</div>' +
    '<button class="btn main" data-act="joinenter">انضم للجلسة</button>' +
    (joinMsg ? '<p class="hint">' + esc(joinMsg) + '</p>' : '') +
  '</div>';
}

/* ---------------- actions ---------------- */
function nextTurn(){ S.phase = 'spin'; S.card = null; S.spin.landed = -1; render(); }

function handle(act, arg){
  if(act === 'home'){ stopTimer(); S.screen = 'home'; render(); return; }
  if(act === 'join'){ joinMsg = ''; S.screen = 'join'; render(); return; }
  if(act === 'joinback'){ joinMsg = ''; S.screen = 'home'; render(); return; }
  if(act === 'joinnew'){ SESSION.code = makeCode(); bags.truth = []; bags.dare = []; S.drawn = {truth:0, dare:0}; joinMsg = 'جلسة جديدة — الكود الجديد فوق.'; render(); return; }
  if(act === 'joincopy'){
    const u = joinUrl();
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(u).then(function(){ joinMsg = 'انتسخ الرابط ✓'; render(); }, function(){ joinMsg = 'ما قدر ينسخ — الكود فوق، اكتبوه يدوي.'; render(); });
    } else { joinMsg = 'ما قدر ينسخ — الكود فوق، اكتبوه يدوي.'; render(); }
    return;
  }
  if(act === 'joinenter'){
    const el = document.getElementById('joinCode');
    const c = ((el && el.value) || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    if(c.length === 4){ SESSION.code = c; bags.truth = []; bags.dare = []; S.drawn = {truth:0, dare:0}; joinMsg = 'انضممت للجلسة ' + c + '.'; beep(700, 0.1); }
    else joinMsg = 'الكود أربع حروف.';
    render(); return;
  }

  if(act === 'tod'){
    S.screen = 'tod'; S.phase = 'spin'; S.card = null; S.spin.landed = -1;
    render(); return;
  }
  if(act === 'wk'){
    stopTimer(); S.screen = 'wk';
    S.wk.phase = 'ready'; S.wk.totals = [0,0]; S.wk.rounds = 0; S.wk.describer = 0;
    render(); return;
  }

  if(act === 'spin'){ spinNow(); return; }
  if(act === 'respin'){ if(S.spin.busy) return; S.phase = 'spin'; S.card = null; S.spin.landed = -1; render(); return; }
  if(act === 'truth'){ const i = drawIdx('truth'); S.card = {type:'truth', idx:i, text: TRUTHS[i], pts:1}; S.phase = 'card'; beep(520,0.08); render(); return; }
  if(act === 'dare'){ S.phase = 'darepick'; beep(600,0.08,'triangle'); render(); return; }
  if(act === 'askback'){ S.phase = 'ask'; render(); return; }
  if(act === 'daresys'){ const i = drawIdx('dare'); S.card = {type:'dare', idx:i, text: DARES[i], pts:2}; S.phase = 'card'; beep(600,0.1,'triangle'); render(); return; }
  if(act === 'dareown'){ S.ownDare = ''; S.phase = 'dareown'; beep(560,0.08); render(); return; }
  if(act === 'dareback'){ S.phase = 'darepick'; render(); return; }
  if(act === 'darelock'){
    const ownTxt = (S.ownDare || '').trim();
    S.card = {type:'dare', pts:2, own:true, text: ownTxt ? ownTxt : ('تحديك أنت — ' + nameOf(1 - S.turn) + ' يقوله بصوت عالي، وعلى ' + nameOf(S.turn) + ' يسويه.')};
    S.phase = 'card'; beep(600,0.1,'triangle'); render(); return;
  }
  if(act === 'done'){ if(S.phase === 'card' && S.card){ S.players[S.turn].score += S.card.pts; beep(780,0.12); vib(30); } nextTurn(); return; }
  if(act === 'skip'){ beep(190,0.15,'sawtooth',0.05); nextTurn(); return; }

  if(act === 'sec'){ S.wk.seconds = parseInt(arg,10); render(); return; }
  if(act === 'start'){ startRound(); return; }
  if(act === 'got'){
    S.wk.score++; S.wk.guessed.push(S.wk.word.w);
    beep(700,0.09); vib(18);
    nextWord(); render(); paintTimer(); return;
  }
  if(act === 'pass'){ beep(230,0.1,'triangle',0.04); nextWord(); render(); paintTimer(); return; }
  if(act === 'swap'){ S.wk.describer = 1 - S.wk.describer; S.wk.phase = 'ready'; render(); return; }
  if(act === 'again'){ S.wk.totals = [0,0]; S.wk.rounds = 0; S.wk.describer = 0; S.wk.phase = 'ready'; render(); return; }
}

app.addEventListener('click', function(e){
  const el = e.target.closest('[data-act]');
  if(!el) return;
  handle(el.dataset.act, el.dataset.arg || '');
});
app.addEventListener('input', function(e){
  if(e.target.id === 'ownDare'){ S.ownDare = e.target.value; return; }
  const el = e.target.closest('[data-name]');
  if(!el) return;
  S.players[parseInt(el.dataset.name,10)].name = el.value.slice(0,14);
});
window.addEventListener('resize', function(){ drawBottle(); });

/* ---------------- session boot ---------------- */
try{
  const p = new URLSearchParams(location.search);
  const s = (p.get('s') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  SESSION.code = s.length === 4 ? s : makeCode();
  const a = p.get('a'), b = p.get('b');
  if(a) S.players[0].name = a.slice(0, 14);
  if(b) S.players[1].name = b.slice(0, 14);
  const num = function(k, max){ const v = parseInt(p.get(k), 10); return isFinite(v) && v >= 0 ? Math.min(v, max) : null; };
  const tt = num('t', 1), sy = num('sy', 999), sb = num('sb', 999), dt = num('dt', 9999), dd = num('dd', 9999);
  if(tt !== null) S.turn = tt;
  if(sy !== null) S.players[0].score = sy;
  if(sb !== null) S.players[1].score = sb;
  if(dt !== null) S.drawn.truth = dt;
  if(dd !== null) S.drawn.dare = dd;
  if(s.length === 4 && (a || b)) joinMsg = 'انضممت لجلسة ' + s + ' — نفس الدور والنقاط.';
}catch(e){ SESSION.code = makeCode(); }

render();

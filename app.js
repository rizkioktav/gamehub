(()=>{'use strict';const $=s=>document.querySelector(s),area=$('#gameArea'),actions=$('#gameActions'),status=$('#status');const games=[['2048','🔢','2048 Neon','Gabungkan angka, capai tile tertinggi dengan slide paling sedikit.','SOLO'],['ttt','⭕','Tic Tac Toe','Duel X dan O bersama teman di jaringan LAN.','MULTIPLAYER'],['connect','🔴','Connect Four','Jatuhkan keping, susun empat sejajar.','MULTIPLAYER'],['snake','🐍','Snake Senzia','Makan buah, tumbuh panjang, hindari dinding.','SOLO'],['flappy','🐤','Flappy Bird','Terbang melewati pipa, kumpulkan poin.','SOLO'],['memory','🃏','Memory Match','Temukan delapan pasangan secepat mungkin.','SOLO']];let me=null,token=null,current=null,cleanup=()=>{},room=null,roomTimer=null;const html=(tag,cl,text)=>{let e=document.createElement(tag);if(cl)e.className=cl;if(text!==undefined)e.textContent=text;return e};function button(text,fn,cl=''){let b=html('button',cl,text);b.type='button';b.addEventListener('click',fn);return b}function message(text){status.textContent=text}async function api(action,payload=null,query={}){let q=new URLSearchParams({action,...query});let opts=payload===null?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)};let r=await fetch('api.php?'+q,opts),d=await r.json();if(!r.ok)throw Error(d.error||'Server error');return d}function authData(extra={}){return{name:me,token,...extra}}function stop(){cleanup();cleanup=()=>{};if(roomTimer)clearInterval(roomTimer);roomTimer=null;room=null;area.innerHTML='';actions.innerHTML='';message('')}function page(id){for(let name of ['home','play','ranking'])$('#'+name).hidden=name!==id}function home(){stop();current=null;page('home')}function openGame(id){if(!me)return $('#auth').hidden=false;stop();current=id;let g=games.find(g=>g[0]===id);$('#gameTitle').textContent=g[1]+' '+g[2];$('#gameInfo').textContent=g[3];page('play');if(['ttt','connect'].includes(id))multiplayer(id);else if(id==='2048')game2048();else if(id==='snake')snake();else if(id==='flappy')flappy();else memory()}
for(let g of games){let card=html('article','card');card.append(html('div','tag',g[4]),html('div','icon',g[1]),html('h3','',g[2]),html('p','',g[3]),button('Main sekarang →',()=>openGame(g[0]),'primary'));$('#cards').append(card);$('#rankGame').append(new Option(g[2],g[0]))}$('#homeBtn').onclick=home;$('#backBtn').onclick=home;$('#rankBtn').onclick=()=>showRank(current||'2048');$('#gameRank').onclick=()=>showRank(current);$('#rankGame').onchange=loadRank;$('#refreshRank').onclick=loadRank;$('#theme').value=localStorage.getItem('arcadeTheme')||'cyberpunk';document.body.dataset.theme=$('#theme').value;$('#theme').onchange=()=>{document.body.dataset.theme=$('#theme').value;localStorage.setItem('arcadeTheme',$('#theme').value)};
async function showRank(game){stop();current=game;$('#rankGame').value=game;page('ranking');await loadRank()}async function loadRank(){let g=$('#rankGame').value;$('#rankRows').textContent='Memuat...';$('#rankHint').textContent=({'2048':'Angka tertinggi, lalu slide paling sedikit.','snake':'Buah terbanyak.','flappy':'Pipa terlewati terbanyak.','memory':'Waktu tercepat (detik), lalu percobaan paling sedikit.','ttt':'Jumlah kemenangan.','connect':'Jumlah kemenangan.'})[g];try{let d=await api('leaderboard',null,{game:g});$('#rankRows').innerHTML='';if(!d.rows.length)$('#rankRows').textContent='Belum ada skor.';d.rows.forEach((r,i)=>{let row=html('div','rankRow'+(r.name===me?' me':''));let label=html('span','',(i+1)+'. '+r.name);let value=html('strong','',r.value+(g==='2048'?' • '+r.moves+' slide':g==='memory'?' dtk • '+r.moves+' coba':['ttt','connect'].includes(g)?' menang':' poin'));row.append(label,value);$('#rankRows').append(row)})}catch(e){$('#rankRows').textContent=e.message}}
async function account(create){let name=$('#username').value.trim();$('#authError').textContent='';try{let sessions=JSON.parse(localStorage.getItem('arcadeSessions')||'{}');let d;if(create){d=await api('register',{name});sessions[name]=d.token;localStorage.setItem('arcadeSessions',JSON.stringify(sessions));token=d.token}else{if(!sessions[name])throw Error('Token tidak ada di browser ini. Buat akun baru.');token=sessions[name];d=await api('login',{name,token})}me=name;localStorage.setItem('arcadeActive',name);$('#userLabel').textContent='👾 '+name;$('#auth').hidden=true;home()}catch(e){$('#authError').textContent=e.message}}$('#register').onclick=()=>account(true);$('#login').onclick=()=>account(false);$('#username').onkeydown=e=>{if(e.key==='Enter')account(false)};$('#switchUser').onclick=()=>{home();me=null;token=null;$('#auth').hidden=false;$('#username').value=''};(async()=>{let name=localStorage.getItem('arcadeActive');if(name){try{let sessions=JSON.parse(localStorage.getItem('arcadeSessions')||'{}');if(sessions[name]){await api('login',{name,token:sessions[name]});me=name;token=sessions[name];$('#userLabel').textContent='👾 '+name;$('#auth').hidden=true}}catch(e){console.warn(e)}}})();
async function submitScore(game,value,moves=0){try{await api('score',authData({game,value,moves}));message('🏆 Rekor tersimpan di leaderboard!')}catch(e){message('⚠ Gagal menyimpan: '+e.message)}}
function multiplayer(game){message('Buat room atau gabung menggunakan kode room teman.');const input=html('input');input.placeholder='Kode room, mis. A1B2C3';input.maxLength=6;input.style.cssText='padding:12px;border-radius:10px;background:#101832;color:white;border:1px solid #fff6;text-transform:uppercase;max-width:180px';actions.append(button('＋ Buat Room',async()=>{try{let d=await api('createRoom',authData({game}));setRoom(d.room)}catch(e){message(e.message)}}),input,button('Gabung',async()=>{try{let d=await api('joinRoom',authData({id:input.value.toUpperCase()}));if(d.room.game!==game)throw Error('Room untuk game lain');setRoom(d.room)}catch(e){message(e.message)}}));let list=html('div');area.append(list);async function rooms(){if(room)return;try{let d=await api('rooms');list.innerHTML='';list.append(html('p','hint','Room yang menunggu pemain:'));d.rooms.filter(r=>r.game===game).forEach(r=>list.append(button(r.id+' • '+r.host,async()=>{try{setRoom((await api('joinRoom',authData({id:r.id}))).room)}catch(e){message(e.message)}})))}catch(e){list.textContent=e.message}}rooms();let listTimer=setInterval(rooms,3500);cleanup=()=>clearInterval(listTimer);
 function setRoom(r){room=r;clearInterval(listTimer);actions.innerHTML='';actions.append(button('Keluar Room',async()=>{try{await api('leave',authData({id:room.id}))}catch(e){}openGame(game)}));renderRoom();roomTimer=setInterval(async()=>{if(!room)return;try{let d=await api('room',null,{id:room.id});if(room&&d.room.version>room.version){room=d.room;renderRoom()}}catch(e){message(e.message)}},600)}
 let boardEl = null;
 let hintEl = null;
 let cellEls = [];
 async function sendMove(i) {
  if (!room) return;
  try {
   room = (await api('move', authData({ id: room.id, index: game === 'ttt' ? i : i % 7 }))).room;
   renderRoom();
  } catch (e) {
   message(e.message);
  }
 }
 function renderRoom() {
  if (!room) return;
  const r = room;
  const names = r.players.join(' vs ');
  if (r.status === 'waiting') message('Room ' + r.id + ' • Menunggu teman bergabung. Bagikan kode ini!');
  else if (r.status === 'finished') message(r.winner === 'draw' ? '🤝 Seri!' : '🏆 Pemenang: ' + r.winner);
  else message('Room ' + r.id + ' • ' + names + ' • Giliran ' + r.players[r.turn]);
  if (!boardEl || !boardEl.isConnected) {
   area.innerHTML = '';
   hintEl = html('p', 'hint');
   boardEl = html('div', 'board ' + (game === 'ttt' ? 'ttt' : 'connect'));
   cellEls = r.board.map((_, i) => {
    const b = button('', () => sendMove(i));
    boardEl.append(b);
    return b;
   });
   area.append(hintEl, boardEl);
  }
  hintEl.textContent = 'Kode: ' + r.id + ' • ' + names;
  const mine = r.players.indexOf(me);
  r.board.forEach((v, i) => {
   const b = cellEls[i];
   const label = game === 'ttt' ? v || '·' : '●';
   if (b.textContent !== label) b.textContent = label;
   b.classList.toggle('x', v === 'X');
   b.classList.toggle('o', v === 'O');
   if (game === 'connect') b.style.setProperty('--drop', String(Math.floor(i / 7) + 1));
   b.disabled = r.status !== 'playing' || r.turn !== mine || (game === 'ttt' && v !== '') || (game === 'connect' && r.board[i % 7] !== '');
  });
 }
}
function game2048() {
  const SLIDE_MS = 130;
  const saveKey = 'arcade2048:' + me;
  let moves = 0;
  let top = 2;
  let over = false;
  let saved = null;
  let start = null;
  let settleFn = null;
  let settleTimer = 0;
  try {
    const s = JSON.parse(localStorage.getItem(saveKey) || 'null');
    if (s && Array.isArray(s.board) && s.board.length === 16 && s.board.every(v => Number.isInteger(v) && v >= 0)) {
      saved = s.board;
      moves = s.moves || 0;
      top = s.top || 2;
      over = !!s.over;
    }
  } catch (e) {}

  const grid = Array(16).fill(null);
  const info = html('p', '');
  const frame = html('div', 'board2048');
  const cells = html('div', 'cells2048');
  const layer = html('div', 'tiles2048');
  for (let i = 0; i < 16; i++) cells.append(html('div', 'cell2048'));
  frame.append(cells, layer);
  area.append(info, frame);

  const values = () => grid.map(t => (t ? t.v : 0));

  function save() {
    try {
      localStorage.setItem(saveKey, JSON.stringify({ board: values(), moves, top, over }));
    } catch (e) {}
  }

  function paint(t) {
    t.face.textContent = t.v;
    t.face.style.setProperty('--h', String((200 + Math.log2(t.v) * 37) % 360));
    t.face.dataset.len = String(String(t.v).length);
  }

  function place(t, i) {
    t.i = i;
    t.el.style.setProperty('--r', String(Math.floor(i / 4)));
    t.el.style.setProperty('--c', String(i % 4));
  }

  function restart(el, name) {
    el.classList.remove(name);
    void el.offsetWidth;
    el.classList.add(name);
  }

  function make(v, i, delay) {
    const face = html('div', 'tv filled');
    const el = html('div', 'tile');
    el.append(face);
    const t = { v, i, el, face };
    paint(t);
    place(t, i);
    if (delay !== undefined) {
      face.style.setProperty('--sd', delay + 'ms');
      face.classList.add('spawn');
    }
    face.addEventListener('animationend', () => face.classList.remove('spawn', 'pop'));
    layer.append(el);
    grid[i] = t;
    return t;
  }

  function spawn(delay) {
    const empty = [];
    grid.forEach((t, i) => {
      if (!t) empty.push(i);
    });
    if (empty.length) make(Math.random() < 0.9 ? 2 : 4, empty[Math.floor(Math.random() * empty.length)], delay);
  }

  function refresh() {
    info.textContent = `Slide: ${moves} • Angka tertinggi: ${top}`;
    message(over ? 'Game selesai!' : 'Gabungkan angka yang sama. Gunakan panah / WASD / swipe.');
  }

  function settle() {
    clearTimeout(settleTimer);
    settleTimer = 0;
    const fn = settleFn;
    settleFn = null;
    if (fn) fn();
  }

  function lineIds(dir, line) {
    const ids = [];
    for (let k = 0; k < 4; k++) {
      let x = line;
      let y = line;
      if (dir === 'left') x = k;
      else if (dir === 'right') x = 3 - k;
      else if (dir === 'up') y = k;
      else y = 3 - k;
      ids.push(y * 4 + x);
    }
    return ids;
  }

  function canMove() {
    const b = values();
    return b.includes(0) || b.some((v, i) => (i % 4 < 3 && b[i + 1] === v) || (i < 12 && b[i + 4] === v));
  }

  function slide(dir) {
    if (over || current !== '2048') return;
    settle();
    const absorbed = [];
    const merged = [];
    let moved = false;
    for (let line = 0; line < 4; line++) {
      const ids = lineIds(dir, line);
      const items = ids.map(i => grid[i]).filter(Boolean);
      const out = [];
      for (let j = 0; j < items.length; j++) {
        if (items[j + 1] && items[j].v === items[j + 1].v) {
          out.push([items[j], items[j + 1]]);
          j++;
        } else {
          out.push([items[j], null]);
        }
      }
      ids.forEach(i => {
        grid[i] = null;
      });
      out.forEach(([t, m], k) => {
        const idx = ids[k];
        if (t.i !== idx) moved = true;
        grid[idx] = t;
        place(t, idx);
        if (m) {
          moved = true;
          place(m, idx);
          t.v *= 2;
          absorbed.push(m);
          merged.push(t);
        }
      });
    }
    if (!moved) return;
    moves++;
    top = Math.max(...values());
    spawn(SLIDE_MS * 0.75);
    save();
    refresh();
    if (merged.length) {
      settleFn = () => {
        absorbed.forEach(m => m.el.remove());
        merged.forEach(t => {
          paint(t);
          restart(t.face, 'pop');
        });
        document.dispatchEvent(
          new CustomEvent('amt:merge', { detail: { merges: merged.map(t => ({ el: t.face, value: t.v })) } })
        );
      };
      settleTimer = setTimeout(settle, SLIDE_MS);
    }
    if (!canMove()) {
      over = true;
      save();
      refresh();
    }
    submitScore('2048', top, moves);
  }

  function key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const d = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' }[k];
    if (d && current === '2048') {
      e.preventDefault();
      slide(d);
    }
  }

  document.addEventListener('keydown', key);
  area.onpointerdown = e => {
    start = [e.clientX, e.clientY];
  };
  area.onpointerup = e => {
    if (!start) return;
    const dx = e.clientX - start[0];
    const dy = e.clientY - start[1];
    start = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 25) slide(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  };
  area.onpointercancel = () => {
    start = null;
  };

  actions.append(
    button('↻ Game baru', () => {
      localStorage.removeItem(saveKey);
      openGame('2048');
    })
  );
  for (const [t, d] of [['←', 'left'], ['↑', 'up'], ['↓', 'down'], ['→', 'right']]) actions.append(button(t, () => slide(d)));

  cleanup = () => {
    clearTimeout(settleTimer);
    document.removeEventListener('keydown', key);
    area.onpointerdown = null;
    area.onpointerup = null;
    area.onpointercancel = null;
  };

  if (saved && saved.some(Boolean)) {
    saved.forEach((v, i) => {
      if (v) make(v, i);
    });
  } else {
    spawn(0);
    spawn(60);
    save();
  }
  refresh();
}
function snake() {
  const STEP = 125;
  const canvas = html('canvas', 'canvas');
  canvas.width = 400;
  canvas.height = 400;
  area.append(canvas);
  const ctx = canvas.getContext('2d');
  let body = [[10, 10], [9, 10]];
  let prev = body;
  let dir = [1, 0];
  let queue = [];
  let food = [15, 15];
  let points = 0;
  let ended = false;
  let raf = 0;
  let last = 0;
  let acc = 0;

  function place() {
    const free = [];
    for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) if (!body.some(p => p[0] === x && p[1] === y)) free.push([x, y]);
    if (free.length) food = free[Math.floor(Math.random() * free.length)];
  }

  function box(x, y, s, r) {
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(x, y, s, s, r);
      ctx.fill();
    } else {
      ctx.fillRect(x, y, s, s);
    }
  }

  function draw(t) {
    ctx.fillStyle = '#09152c';
    ctx.fillRect(0, 0, 400, 400);
    const pulse = 1 + Math.sin(performance.now() / 170) * 0.09;
    ctx.fillStyle = '#ff728e';
    ctx.beginPath();
    ctx.arc(food[0] * 20 + 10, food[1] * 20 + 10, 8 * pulse, 0, Math.PI * 2);
    ctx.fill();
    for (let i = body.length - 1; i >= 0; i--) {
      const a = prev[i] || prev[prev.length - 1];
      const b = body[i];
      const x = (a[0] + (b[0] - a[0]) * t) * 20;
      const y = (a[1] + (b[1] - a[1]) * t) * 20;
      ctx.fillStyle = i ? '#4fdfaa' : '#b4ffcf';
      box(x + 2, y + 2, 16, 5);
    }
  }

  function end() {
    ended = true;
    message('Game Over! Buah: ' + points);
    submitScore('snake', points);
  }

  function step() {
    if (queue.length) dir = queue.shift();
    const head = [body[0][0] + dir[0], body[0][1] + dir[1]];
    const eat = head[0] === food[0] && head[1] === food[1];
    const hit =
      head[0] < 0 ||
      head[0] >= 20 ||
      head[1] < 0 ||
      head[1] >= 20 ||
      body.slice(0, eat ? undefined : -1).some(p => p[0] === head[0] && p[1] === head[1]);
    if (hit) {
      end();
      return;
    }
    prev = body;
    body = [head, ...(eat ? body : body.slice(0, -1))];
    if (eat) {
      points++;
      place();
    }
    const text = '🐍 Buah: ' + points;
    if (status.textContent !== text) message(text);
  }

  function frame(now) {
    if (current !== 'snake') return;
    if (!last) last = now;
    let dt = now - last;
    last = now;
    if (dt > 250) dt = 0;
    acc += dt;
    while (acc >= STEP && !ended) {
      acc -= STEP;
      step();
    }
    draw(ended ? 1 : acc / STEP);
    if (!ended) raf = requestAnimationFrame(frame);
  }

  function steer(d) {
    const ref = queue.length ? queue[queue.length - 1] : dir;
    if (d[0] === -ref[0] && d[1] === -ref[1]) return;
    if (d[0] === ref[0] && d[1] === ref[1]) return;
    if (queue.length < 2) queue.push(d);
  }

  function key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] }[k];
    if (d && current === 'snake') {
      e.preventDefault();
      steer(d);
    }
  }

  document.addEventListener('keydown', key);
  for (const [text, d] of [['↑', [0, -1]], ['←', [-1, 0]], ['↓', [0, 1]], ['→', [1, 0]]]) actions.append(button(text, () => steer(d)));
  actions.append(button('↻ Ulang', () => openGame('snake')));
  cleanup = () => {
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown', key);
  };
  draw(1);
  message('Gunakan tombol panah / WASD. Makan buah!');
  raf = requestAnimationFrame(frame);
}
function flappy() {
  const STEP = 1000 / 60;
  const c = html('canvas', 'canvas flappyCanvas');
  c.width = 400;
  c.height = 450;
  area.append(c);
  const ctx = c.getContext('2d');
  let y = 200;
  let py = 200;
  let vy = 0;
  let frames = 0;
  let pipes = [];
  let points = 0;
  let ended = false;
  let started = false;
  let raf = 0;
  let last = 0;
  let acc = 0;
  let scroll = 0;
  let pscroll = 0;

  function flap() {
    if (ended) return;
    started = true;
    vy = -5.7;
  }

  function key(e) {
    if ([' ', 'ArrowUp', 'w'].includes(e.key) && current === 'flappy') {
      e.preventDefault();
      flap();
    }
  }

  function update() {
    frames++;
    py = y;
    pscroll = scroll;
    scroll += 0.6;
    vy += 0.3;
    y += vy;
    if (frames % 105 === 0) pipes.push({ x: 410, px: 410, gap: 90 + Math.random() * 220, scored: false });
    for (const p of pipes) {
      p.px = p.x;
      p.x -= 2.1;
      if (!p.scored && p.x + 62 < 100) {
        p.scored = true;
        points++;
      }
      if (100 + 15 > p.x && 100 - 15 < p.x + 62 && (y - 15 < p.gap - 77 || y + 15 > p.gap + 77)) ended = true;
    }
    pipes = pipes.filter(p => p.x > -70);
    if (y < 15 || y > 435) ended = true;
    if (ended) {
      message('Game Over! Pipa dilewati: ' + points);
      submitScore('flappy', points);
    }
  }

  function render(alpha) {
    ctx.fillStyle = '#102d4c';
    ctx.fillRect(0, 0, 400, 450);
    ctx.fillStyle = '#ffffff16';
    const sx = pscroll + (scroll - pscroll) * alpha;
    for (let i = 0; i < 18; i++) {
      const x = (((i * 79 - sx) % 400) + 400) % 400;
      ctx.fillRect(x, (i * 43) % 420, 2, 2);
    }
    ctx.fillStyle = '#28c6a0';
    for (const p of pipes) {
      const x = p.px + (p.x - p.px) * alpha;
      ctx.fillRect(x, 0, 62, p.gap - 77);
      ctx.fillRect(x, p.gap + 77, 62, 450);
    }
    const by = started ? py + (y - py) * alpha : 200 + Math.sin(performance.now() / 260) * 6;
    const tilt = started ? Math.max(-0.5, Math.min(1.2, vy * 0.085)) : 0;
    ctx.save();
    ctx.translate(100, by);
    ctx.rotate(tilt);
    ctx.fillStyle = '#ffdc5a';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#18263d';
    ctx.fillRect(5, -6, 4, 4);
    ctx.restore();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 23px sans-serif';
    ctx.fillText('' + points, 190, 35);
    if (!started) {
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText('Klik / Spasi untuk mulai', 98, 220);
    }
  }

  function loop(now) {
    if (current !== 'flappy') return;
    if (!last) last = now;
    let dt = now - last;
    last = now;
    if (dt > 250) dt = 0;
    if (started && !ended) {
      acc += dt;
      while (acc >= STEP && !ended) {
        acc -= STEP;
        update();
      }
    }
    render(ended ? 1 : acc / STEP);
    if (!ended) raf = requestAnimationFrame(loop);
  }

  document.addEventListener('keydown', key);
  c.addEventListener('pointerdown', flap);
  actions.append(button('🐤 Flap / Lompat', flap), button('↻ Ulang', () => openGame('flappy')));
  raf = requestAnimationFrame(loop);
  cleanup = () => {
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown', key);
  };
  message('Klik kanvas, spasi, atau tombol Flap untuk terbang.');
}
function memory() {
  const symbols = ['🌸', '⭐', '🍀', '🍎', '🦊', '🎲', '💎', '🌙'];
  const cards = [...symbols, ...symbols].sort(() => Math.random() - 0.5);
  const matched = new Set();
  const started = Date.now();
  let opened = [];
  let attempts = 0;
  let busy = false;
  let finished = false;
  let flipBack = 0;
  const grid = html('div', 'memory');
  area.append(grid);

  const faces = cards.map((v, i) => {
    const b = button('', () => flip(i), 'mcard');
    const inner = html('span', 'mflip');
    const back = html('span', 'mface mback', v);
    inner.append(html('span', 'mface mfront', '?'), back);
    b.append(inner);
    grid.append(b);
    return { b, back };
  });

  function sync() {
    faces.forEach(({ b }, i) => {
      const show = matched.has(i) || opened.includes(i);
      b.classList.toggle('open', show);
      b.classList.toggle('matched', matched.has(i));
      b.setAttribute('aria-label', show ? cards[i] : 'Kartu tertutup');
      b.setAttribute('aria-disabled', String(show || busy || finished));
    });
    message('Pasangan: ' + matched.size / 2 + '/8 • Percobaan: ' + attempts + ' • Waktu: ' + Math.floor((Date.now() - started) / 1000) + ' dtk');
  }

  function flip(i) {
    if (opened.includes(i) || matched.has(i) || busy || finished) return;
    opened.push(i);
    if (opened.length === 2) {
      attempts++;
      const [a, b] = opened;
      if (cards[a] === cards[b]) {
        matched.add(a);
        matched.add(b);
        opened = [];
        faces[a].back.classList.add('glow');
        faces[b].back.classList.add('glow');
        if (matched.size === 16) {
          finished = true;
          sync();
          const sec = Math.max(1, Math.ceil((Date.now() - started) / 1000));
          message('Selesai dalam ' + sec + ' detik, ' + attempts + ' percobaan!');
          submitScore('memory', sec, attempts);
          return;
        }
      } else {
        busy = true;
        flipBack = setTimeout(() => {
          opened = [];
          busy = false;
          if (current === 'memory') sync();
        }, 900);
      }
    }
    sync();
  }

  actions.append(button('↻ Acak ulang', () => openGame('memory')));
  cleanup = () => clearTimeout(flipBack);
  sync();
}
})();

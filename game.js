const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// [type, what the player is told]
const R = {
 Washerwoman:['T','Night 1: learn that one of two players is a particular Townsfolk.'],
 Librarian:['T','Night 1: learn that one of two players is a particular Outsider.'],
 Investigator:['T','Night 1: learn that one of two players is a particular Minion.'],
 Chef:['T','Night 1: learn how many neighbouring pairs of evil players there are.'],
 Empath:['T','Each night: learn how many of your two living neighbours are evil.'],
 'Fortune Teller':['T','Each night: pick 2 players and learn if either is the Demon. One good player always reads as Demon to you.'],
 Undertaker:['T','Each night: learn the role of whoever was executed that day.'],
 Monk:['T','Each night except the first: protect another player from the Demon.'],
 Ravenkeeper:['T','If you die at night, learn the role of the player you picked that night.'],
 Virgin:['T','The first time you are nominated, if a Townsfolk nominated you, they are executed.'],
 Slayer:['T','Once per game, by day: shoot a player. If they are the Demon, they die.'],
 Soldier:['T','The Demon cannot kill you.'],
 Mayor:['T','If 3 live and nobody is executed, good wins. A night attack on you may hit someone else.'],
 Butler:['O','Each night pick a master. Your yes vote only counts if they vote yes.'],
 Drunk:['O',''],
 Recluse:['O','You may appear evil, or even as the Demon.'],
 Saint:['O','If you are executed, your team loses.'],
 Poisoner:['M','Each night: poison a player. Their ability fails until the next night.'],
 Spy:['M','Each night: see every role. You may appear good to others.'],
 'Scarlet Woman':['M','If the Demon dies while 5 or more live, you become the Demon.'],
 Baron:['M','Two extra Outsiders are in play.'],
 Imp:['D','Each night except the first: kill a player. Kill yourself and a Minion becomes the Imp.']
};
const of = t => Object.keys(R).filter(r => R[r][0] === t);
const COUNTS = {5:[3,0,1],6:[3,1,1],7:[5,0,1],8:[5,1,1],9:[5,2,1],10:[7,0,2],11:[7,1,2],12:[7,2,2],13:[9,0,3],14:[9,1,3],15:[9,2,3]};

let G;
const reset = (players = [], hostId) => G = { hostId, players, phase:'lobby', day:0, news:[], votes:{}, acts:{}, sleep:{} };
reset();
const P = id => G.players.find(p => p.id === id);
const alive = () => G.players.filter(p => p.alive);
const poisoned = p => p.id === G.poison && G.players.some(q => q.role === 'Poisoner' && q.alive);
const sober = p => p.alive && !poisoned(p) && p.role !== 'Drunk';
const has = role => G.players.find(p => p.role === role && sober(p));
const tell = (p, m) => p.log.push(`${G.phase === 'night' ? 'Night' : 'Day'} ${G.day}: ${m}`);
const say = m => G.news.push(m);
const isEvil = p => 'MD'.includes(R[p.role][0]);
const seemsEvil = p => p.role === 'Spy' && sober(p) ? Math.random() < .5 : p.role === 'Recluse' && sober(p) ? Math.random() < .5 : isEvil(p);

// A seat is an angle around the table; clockwise order starts at the top
const TURN = 2 * Math.PI, fromTop = a => (a + Math.PI / 2 + 2 * TURN) % TURN;
function arrange() {
  if (G.shape === 'rect') return arrangeRect();
  G.players.sort((p, q) => fromTop(p.a) - fromTop(q.a));
  G.players.forEach((p, i) => p.a = i / G.players.length * TURN - Math.PI / 2);
}
// Each of the four edges spaces its own sitters evenly
function arrangeRect() {
  const w = .34, h = .605;
  const mids = [-Math.PI / 2, 0, Math.PI / 2, Math.PI]; // top, right, bottom, left
  const point = [f => [w * (2 * f - 1), -h], f => [w, h * (2 * f - 1)], f => [w * (1 - 2 * f), h], f => [-w, h * (1 - 2 * f)]];
  const side = a => w / Math.abs(Math.cos(a)) < h / Math.abs(Math.sin(a)) ? (Math.cos(a) > 0 ? 1 : 3) : (Math.sin(a) < 0 ? 0 : 2);
  const sides = mids.map((mid, s) => {
    const rel = p => Math.atan2(Math.sin(p.a - mid), Math.cos(p.a - mid));
    return G.players.filter(p => side(p.a) === s).sort((p, q) => rel(p) - rel(q));
  });
  sides.forEach((list, s) => list.forEach((p, j) => { const [x, y] = point[s]((j + .5) / list.length); p.a = Math.atan2(y, x); }));
  G.players = sides.flat();
}
function freeAngle() { // middle of the biggest gap
  const at = G.players.map(p => fromTop(p.a)).sort((x, y) => x - y);
  let best = 0, mid = 0;
  at.forEach((v, i) => { const gap = (at[i + 1] ?? at[0] + TURN) - v; if (gap > best) { best = gap; mid = v + gap / 2; } });
  return mid - Math.PI / 2;
}
function tellEvil() {
  const names = t => G.players.filter(q => R[q.role][0] === t).map(q => q.name).join(', ');
  G.players.filter(isEvil).forEach(p => tell(p, `Demon: ${names('D')}. Minions: ${names('M')}.` + (p.role === 'Imp' ? ` Safe bluffs: ${G.bluffs.join(', ')}.` : '')));
}
function start() {
  const n = G.players.length; if (!COUNTS[n]) return;
  let [t, o, m] = COUNTS[n];
  const minions = shuffle(of('M')).slice(0, m);
  if (minions.includes('Baron')) { t -= 2; o += 2; }
  const town = shuffle(of('T'));
  const roles = shuffle([...town.splice(0, t), ...shuffle(of('O')).slice(0, o), ...minions, 'Imp']);
  G.players.forEach((p, i) => Object.assign(p, { role:roles[i], shown:roles[i], alive:true, ghost:true, log:[], used:false, shot:false, master:null }));
  G.players.filter(p => p.role === 'Drunk').forEach(p => p.shown = town.pop());
  G.bluffs = town.slice(0, 3);
  G.herring = pick(G.players.filter(p => !isEvil(p))).id;
  G.day = 0; G.news = ['The game begins.']; G.executed = null;
  night();
  if (G.players.length >= 7 || G.evilAlways) tellEvil();
}
let lastEvent = 0;
function announce(icon, text) {
  lastEvent = Math.max(Date.now(), lastEvent + 1);
  (G.events ||= []).push({ n:lastEvent, icon, text });
  G.events = G.events.slice(-6);
}
function night() {
  announce('🌙', 'Night falls');
  G.phase = 'night'; G.lastVote = null; G.day++; G.acts = {}; G.poison = null; G.block = null; G.nom = null;
}

function die(p) {
  if (!p.alive) return;
  const many = alive().length >= 5; p.alive = false;
  if (p.role !== 'Imp') return;
  const sw = G.players.find(q => q.role === 'Scarlet Woman' && sober(q));
  if (sw && many) become(sw);
}
function become(p) { p.role = p.shown = 'Imp'; tell(p, 'You are now the Imp.'); }
function checkWin() {
  let w = null;
  if (!alive().some(p => p.role === 'Imp')) w = 'Good wins: the Demon is dead.';
  else if (alive().length <= 2) w = 'Evil wins: only two players live.';
  if (w) end(w);
  return !!w;
}
function end(w) { G.phase = 'over'; G.winner = w; }

// Show two players, one of whom is of the given type
function pair(me, type, ok) {
  const others = G.players.filter(p => p !== me);
  let targets = others.filter(p => R[p.role][0] === type), a, role;
  const fake = type === 'M' ? 'Recluse' : 'Spy';
  const liar = others.find(p => p.role === fake && sober(p));
  if (ok && liar && Math.random() < .3) { a = liar; role = pick(of(type).filter(r => !G.players.some(p => p.role === r))); }
  if (ok) {
    if (!a && !targets.length) return type === 'O' ? 'There are no Outsiders in play.' : 'No other player has that kind of role.';
    if (!a) { a = pick(targets); role = a.role; }
  } else { a = pick(others); role = pick(of(type)); }
  const b = pick(others.filter(p => p !== a));
  return `Either ${shuffle([a.name, b.name]).join(' or ')} is the ${role}.`;
}

function resolveNight() {
  const act = p => (G.acts[p.id] || []).map(P);
  const living = r => G.players.find(p => p.alive && p.shown === r && p.role === r);
  const pois = living('Poisoner'); if (pois) G.poison = act(pois)[0]?.id;
  const monk = has('Monk'), safe = G.day > 1 && monk ? act(monk)[0] : null;
  const dead = [];
  const imp = alive().find(p => p.role === 'Imp');
  if (G.day > 1 && imp && !poisoned(imp)) {
    let v = act(imp)[0];
    if (v && v.role === 'Mayor' && sober(v) && Math.random() < .5) v = pick(alive().filter(p => p !== v && p !== imp));
    if (v && v.alive && v !== safe && !(v.role === 'Soldier' && sober(v))) {
      v.alive = false; dead.push(v);
      if (v === imp) {
        const mins = alive().filter(p => R[p.role][0] === 'M');
        if (mins.length) become(mins.find(p => p.role === 'Scarlet Woman') || pick(mins));
      }
    }
  }
  const n = G.players.length;
  G.players.forEach((p, i) => {
    const r = p.shown, rk = r === 'Ravenkeeper' && dead.includes(p);
    if (!p.alive && !rk) return;
    const ok = p.role !== 'Drunk' && !poisoned(p);
    const [x, y] = act(p);
    const first = G.day === 1;
    if (first && r === 'Washerwoman') tell(p, pair(p, 'T', ok));
    if (first && r === 'Librarian') tell(p, pair(p, 'O', ok));
    if (first && r === 'Investigator') tell(p, pair(p, 'M', ok));
    if (first && r === 'Chef') {
      const e = G.players.map(seemsEvil);
      tell(p, `Evil neighbouring pairs: ${ok ? e.filter((v, j) => v && e[(j + 1) % n]).length : rnd(3)}.`);
    }
    if (r === 'Empath') {
      const side = d => { for (let k = 1; k < n; k++) { const q = G.players[(i + d * k + n * k) % n]; if (q.alive) return q; } };
      tell(p, `Evil living neighbours: ${ok ? new Set([side(1), side(-1)].filter(seemsEvil)).size : rnd(3)}.`);
    }
    if (r === 'Fortune Teller' && x && y) {
      const yes = [x, y].some(q => q.role === 'Imp' || q.id === G.herring || (q.role === 'Recluse' && Math.random() < .5));
      tell(p, `${x.name} and ${y.name}: ${(ok ? yes : rnd(2)) ? 'YES, a Demon' : 'no Demon'}.`);
    }
    if (r === 'Undertaker' && G.executed) tell(p, `The executed player was the ${ok ? P(G.executed).role : pick(Object.keys(R))}.`);
    if (rk && x) tell(p, `${x.name} is the ${ok ? x.role : pick(Object.keys(R))}.`);
    if (r === 'Butler') { p.master = x?.id; if (x) tell(p, `Your master is ${x.name}.`); }
    if (r === 'Spy' && ok) tell(p, 'Grimoire: ' + G.players.map(q => `${q.name}=${q.role}${q.role === 'Drunk' ? ' (thinks ' + q.shown + ')' : ''}${poisoned(q) ? ' (poisoned)' : ''}${q.alive ? '' : ' (dead)'}`).join(', '));
  });
  G.phase = 'day'; G.executed = null; G.hadExecution = false; G.nominators = []; G.nominated = []; G.sleep = {};
  say(`Day ${G.day}: ${dead.length ? dead.map(p => p.name).join(', ') + ' died in the night.' : 'nobody died.'}`);
  announce('☀️', G.news[G.news.length - 1]);
  checkWin();
}

function execute(p) {
  if (!p) return false;
  G.hadExecution = true; say(`${p.name} is executed.`);
  if (p.alive) G.executed = p.id;
  if (p.role === 'Saint' && sober(p)) { p.alive = false; end('Evil wins: the Saint was executed.'); return true; }
  die(p); return checkWin();
}
function dusk() {
  if (execute(G.block && P(G.block.id))) return;
  if (!G.hadExecution && alive().length === 3 && has('Mayor')) return end('Good wins: the Mayor held the town.');
  night();
}
// Clockwise from the nominee's neighbour, ending with the nominee
const turn = () => G.nom.order.find(id => !(id in G.votes));
function closeVote() {
  G.lastVote = G.votes;
  const { from, to } = G.nom;
  const yes = G.players.filter(p => G.votes[p.id]).filter(p => !(p.role === 'Butler' && sober(p) && p.master && !G.votes[p.master]));
  yes.filter(p => !p.alive).forEach(p => p.ghost = false);
  const c = yes.length, need = Math.ceil(alive().length / 2), best = G.block?.count || 0;
  say(`Vote on ${P(to).name}: ${c} yes (${yes.map(p => p.name).join(', ') || 'none'}).`);
  if (c >= need && c > best) G.block = { id:to, count:c };
  else if (G.block && c === best) G.block = { id:null, count:c };
  G.nom = null;
}

function handle(q) {
  let me = P(q.id);
  if (q.a === 'join' && !me && G.phase === 'lobby' && G.players.length < 15) {
    const name = String(q.name || '').trim().slice(0, 16);
    if (name && !G.players.some(p => p.name === name)) {
      G.players.push(me = { id:q.id, name, a:freeAngle() });
      G.hostId ||= me.id;
      arrange();
    }
  }
  if (!me) return;
  G.hostId ||= G.players[0].id;
  const host = G.hostId === me.id, t = P(q.target);
  if (q.a === 'seat' && G.phase === 'lobby' && t && (host || t === me) && Number.isFinite(q.angle)) { t.a = q.angle; arrange(); }
  if (host && q.a === 'evil' && G.phase === 'lobby') G.evilAlways = !G.evilAlways;
  if (host && q.a === 'shape') { G.shape = q.shape === 'rect' ? 'rect' : 'round'; arrange(); }
  if (host && q.a === 'kick' && G.phase === 'lobby' && t && t !== me) { G.players.splice(G.players.indexOf(t), 1); arrange(); }
  if (q.a === 'leave' && G.phase === 'lobby' && !host) { G.players.splice(G.players.indexOf(me), 1); arrange(); }
  if (host && q.a === 'start' && G.phase === 'lobby') start();
  if (host && q.a === 'reset') { const { shape, evilAlways } = G; reset(G.players.map(({ id, name, a }) => ({ id, name, a })), G.hostId); Object.assign(G, { shape, evilAlways }); }
  if (G.phase === 'night') {
    if (q.a === 'act' && Array.isArray(q.picks) && !(['Monk', 'Butler'].includes(me.shown) && q.picks.includes(me.id))) G.acts[me.id] = q.picks.slice(0, 2).filter(P);
    if (G.players.every(p => G.acts[p.id]) || (host && q.a === 'force')) resolveNight();
  } else if (G.phase === 'day') {
    if (q.a === 'nominate' && t && !G.nom && me.alive && !G.nominators.includes(me.id) && !G.nominated.includes(t.id)) {
      G.nominators.push(me.id); G.nominated.push(t.id); G.sleep = {};
      say(`${me.name} nominates ${t.name}.`); announce('🔪', `${me.name} nominates ${t.name}`);
      if (t.role === 'Virgin' && !t.used) {
        const works = sober(t); t.used = true;
        if (works && (R[me.role][0] === 'T' || (me.role === 'Spy' && sober(me) && Math.random() < .5))) { if (!execute(me)) night(); return; }
      }
      const i = G.players.indexOf(t) + 1;
      const order = [...G.players.slice(i), ...G.players.slice(0, i)].filter(p => p.alive || p.ghost).map(p => p.id);
      G.nom = { from:me.id, to:t.id, order }; G.votes = {}; G.lastVote = null;
    }
    if (q.a === 'vote' && G.nom && turn() === me.id) G.votes[me.id] = !!q.yes;
    if (q.a === 'skip' && host && G.nom) G.votes[turn()] = false;
    if (G.nom && !turn()) closeVote();
    if (q.a === 'slay' && t && me.alive && !me.shot) {
      me.shot = true; say(`${me.name} claims Slayer and shoots ${t.name}.`); announce('crossbow', `${me.name} shoots at ${t.name}`);
      if (me.role === 'Slayer' && sober(me) && (t.role === 'Imp' || (t.role === 'Recluse' && sober(t) && Math.random() < .3)) && t.alive) { say(`${t.name} dies!`); die(t); checkWin(); }
      else say('Nothing happens.');
    }
    if (q.a === 'sleep' && !G.nom && me.alive) G.sleep[me.id] = true;
    if (G.phase === 'day' && !G.nom && (alive().filter(p => G.sleep[p.id]).length > alive().length / 2 || (host && q.a === 'force'))) dusk();
  }
}

function view(id) {
  const me = P(id), over = G.phase === 'over';
  if (!me) return { phase:G.phase, joined:false };
  return {
    joined:true, phase:G.phase, day:G.day, host:G.hostId === id, news:G.news.slice(-12), winner:G.winner,
    me:{ id, name:me.name, role:me.shown, text:me.shown && R[me.shown][1], team:me.shown && (isEvil(me) ? 'Evil' : 'Good'),
      log:me.log || [], alive:me.alive, ghost:me.ghost, used:me.shot },
    events:G.events || [], shape:G.shape || 'round', evilAlways:!!G.evilAlways, votes:G.nom ? G.votes : G.lastVote, turn:G.nom && turn(),
    players:G.players.map(p => ({ a:p.a, id:p.id, name:p.name, alive:p.alive, ghost:p.ghost, role:over ? p.role : undefined })),
    acted:!!G.acts[id], waiting:G.players.length - Object.keys(G.acts).length,
    nom:G.nom, voted:id in G.votes, block:G.block, slept:!!G.sleep[id]
  };
}


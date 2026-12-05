'use strict';

const WIDTH = 860;
const HEIGHT = 620;
const SPEED = 5.8;
const TANK = 100;
const FUEL_PER_UNIT = 0.12;
const REVEAL_SECONDS = 0.86;
const BEACON_APPEARS_AT = 0.88;
const PULSE_SECONDS = 0.62;
const LAUNCH = { x: 150, y: 485 };
const BEACON = { x: 663, y: 245, range: 48, name: 'Beacon' };
const SITES = [
  { id: '01', x: 322, y: 322, range: 71, name: 'Ringed giant', finding: 'Identical three-pulse signal at each orbital alignment.' },
  { id: '02', x: 435, y: 487, range: 72, name: 'Fractured ice moon', finding: 'A straight antenna is buried in a branching fracture.' },
  { id: '03', x: 113, y: 126, range: 80, name: 'Derelict relay', finding: 'Its buffer still holds an outgoing transmission.' },
];

const chart = document.querySelector('#chart');
const ctx = chart.getContext('2d');
const log = document.querySelector('#findings');
const inspect = document.querySelector('#inspect');
const keys = new Set();
const readings = [];
const ship = { ...LAUNCH, angle: -0.75, moving: false };
const fuelMeter = document.querySelector('.fuel');
const fuelAmount = document.querySelector('#fuel-amount');
const statusLine = document.querySelector('#status');
const contact = document.querySelector('#contact');
const reply = document.querySelector('#reply');
const conclusion = document.querySelector('#conclusion');
const amber = '#ffd48c';
const ivory = '#f1f1df';
let pointer = null;
let time = 0;
let previousFrame = null;
let fuel = TANK;
let relayUsed = false;
let triangulation = null;
let contactTime = null;
let statusUntil = 0;

function segment(x, y, toX, toY, color, width = 1) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(toX, toY);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function ellipse(x, y, rx, ry, color, width = 1, rotation = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function label(value, x, y, size, color, align = 'left', weight = 500) {
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.font = `${weight} ${size}px "DejaVu Sans Mono", monospace`;
  ctx.fillText(value, x, y);
}

function glow(x, y, radius, color) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function makeSky() {
  const sky = document.createElement('canvas');
  sky.width = WIDTH * 2;
  sky.height = HEIGHT * 2;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const g = sky.getContext('2d');
  g.scale(2, 2);
  g.fillStyle = '#081324';
  g.fillRect(0, 0, WIDTH, HEIGHT);
  for (const [x, y, r, shade] of [[190, 270, 375, '#162944'], [540, 545, 280, '#1a3155'], [663, 245, 140, '#040c19']]) {
    const cloud = g.createRadialGradient(x, y, 0, x, y, r);
    cloud.addColorStop(0, shade);
    cloud.addColorStop(1, 'transparent');
    g.fillStyle = cloud;
    g.fillRect(0, 0, WIDTH, HEIGHT);
  }
  let seed = 81291;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 320; i++) {
    const x = random() * WIDTH;
    const y = random() * HEIGHT;
    const brightness = random();
    if (Math.hypot(x - BEACON.x, y - BEACON.y) < 82) continue;
    g.fillStyle = `rgba(157,190,227,${0.1 + brightness * 0.4})`;
    g.fillRect(x, y, brightness > 0.93 ? 2.4 : 1.15, brightness > 0.93 ? 2.4 : 1.15);
  }
  g.strokeStyle = '#6d96c21b';
  g.lineWidth = 0.7;
  for (let x = 38; x < WIDTH; x += 64) {
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, HEIGHT); g.stroke();
  }
  for (let y = 26; y < HEIGHT; y += 64) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(WIDTH, y); g.stroke();
  }
  g.strokeStyle = '#94b7d73e';
  g.strokeRect(12, 12, WIDTH - 24, HEIGHT - 24);
  ctx.restore();
  return sky;
}

const sky = makeSky();

function orbitPulse(site, reading) {
  if (!reading) return;
  const cycle = (time - reading.time) % 6;
  const alignment = cycle < 1.5 ? Math.floor(cycle / 0.25) : -1;
  const angle = -0.55 + cycle / 6 * Math.PI * 2;
  const orbitX = site.x + Math.cos(angle) * 105;
  const orbitY = site.y + Math.sin(angle) * 105;
  ellipse(orbitX, orbitY, 4, 4, '#b9def8', 2);
  for (let i = 0; i < 3; i++) {
    const angle = -0.55 + i * 0.12;
    const x = site.x + Math.cos(angle) * 105;
    const y = site.y + Math.sin(angle) * 105;
    ctx.fillStyle = alignment === i * 2 ? '#e8f5ff' : '#7aa6cc';
    ctx.beginPath();
    ctx.arc(x, y, alignment === i * 2 ? 4.5 : 2.6, 0, Math.PI * 2);
    ctx.fill();
    if (alignment === i * 2) glow(x, y, 24, '#b6eaffaa');
  }
}

function drawGiant(site, reading) {
  const { x, y } = site;
  glow(x, y, 118, '#668eac3c');
  ellipse(x, y, 105, 105, '#a0c1de27');
  ellipse(x, y, 99, 26, '#7392b3', 2.2, -0.39);
  ellipse(x, y, 95, 18, '#b0c4d9', 1.5, -0.39);
  const body = ctx.createLinearGradient(x - 48, y - 40, x + 36, y + 51);
  body.addColorStop(0, '#b2cad8');
  body.addColorStop(0.33, '#6988a6');
  body.addColorStop(0.78, '#304f72');
  body.addColorStop(1, '#142c49');
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 49, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.clip();
  for (let i = 0; i < 12; i++) {
    const offset = i * 8 - 46;
    ctx.beginPath();
    ctx.moveTo(x - 55, y + offset + 5);
    ctx.quadraticCurveTo(x, y + offset + 23, x + 55, y + offset - 7);
    ctx.strokeStyle = i % 3 === 0 ? '#dce7ee41' : '#172f5662';
    ctx.lineWidth = i % 3 === 0 ? 4 : 2.5;
    ctx.stroke();
  }
  ctx.restore();
  ellipse(x, y, 49, 49, '#c2d9ed95', 1.3);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.39);
  for (const [ry, color, width] of [[26, '#9bb4cd', 4], [20, '#dbe7ef', 1.5], [16, '#6987a7', 2]]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, 98, ry, 0, 0, Math.PI);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.restore();
  orbitPulse(site, reading);
}

const rim = [[-31,-23],[-13,-35],[8,-36],[28,-26],[38,-7],[33,18],[15,33],[-7,37],[-28,24],[-38,4]];
const cracks = [[[-29,-22],[-17,-10],[-19,6],[-5,19],[3,34]],[[-17,-10],[-7,-18],[1,-17],[12,-27]], [[-19,6],[-28,15]], [[-5,19],[13,12],[19,-3],[34,-8]],[[13,12],[22,21],[31,20]],[[19,-3],[10,-10]]];

function path(points, color, width) {
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function drawMoon(site, reading) {
  const { x, y } = site;
  glow(x, y, 91, '#8dcfff32');
  ctx.save();
  ctx.translate(x, y);
  const frost = ctx.createLinearGradient(-28, -30, 38, 27);
  frost.addColorStop(0, '#b5d6e6');
  frost.addColorStop(.45, '#517b9f');
  frost.addColorStop(1, '#1c3a62');
  ctx.beginPath();
  rim.forEach(([cx, cy], i) => i ? ctx.lineTo(cx, cy) : ctx.moveTo(cx, cy));
  ctx.closePath();
  ctx.fillStyle = frost;
  ctx.fill();
  ctx.strokeStyle = '#a4c4e6';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  path([rim[9], rim[0], rim[1], rim[2], rim[3]], '#e5f7ff', 4);
  path([rim[4], rim[5], rim[6]], '#b6e2fb', 2.2);
  path([rim[7], rim[8]], '#cfe9ff', 2.6);
  for (const crack of cracks) path(crack, reading ? '#d1f4ff' : '#b8d8f4a0', reading ? 2 : 1.1);
  if (reading) {
    glow(4, 1, 47, '#a9e4ff6d');
    path([[-12,11],[5,11],[5,-14],[20,-14]], '#0b2646', 6);
    path([[-12,11],[5,11],[5,-14],[20,-14]], '#e9f9ff', 2.5);
    path([[5,-9],[15,-9]], '#e9f9ff', 2.4);
  }
  ctx.restore();
}

function findReading(site) {
  return readings.find(reading => reading.site === site);
}

function drawRelay(site, reading) {
  const { x, y } = site;
  glow(x, y, 96, '#5787b243');
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.2);
  const spine = [[-49, 0], [-32, -17], [-11, 0], [10, -17], [32, 0], [49, 0]];
  path(spine, '#98bad9', 4);
  path([[-49, 0], [-29, 17], [-11, 0], [10, 17], [32, 0]], '#8ba9c7', 3.5);
  path([[-32, -17], [-29, 17], [10, 17], [10, -17], [-32, -17]], '#4e7198', 3);
  path([[17, -12], [31, -24], [40, -24]], '#91b7dd', 3);
  path([[17, 12], [31, 24], [40, 24]], '#91b7dd', 3);
  const active = reading ? Math.floor((time - reading.time) / 0.29) : -1;
  for (let i = 1; i < 5; i++) {
    const [nx, ny] = spine[i];
    if (active === i - 1) glow(nx, ny, 20, '#8ee8ffb8');
    ctx.fillStyle = active === i - 1 ? '#dbf8ff' : reading ? '#7baacc' : '#233954';
    ctx.fillRect(nx - 3.5, ny - 3.5, 7, 7);
  }
  ctx.restore();
}

function drawSite(site) {
  const reading = findReading(site);
  const inRange = distance(ship, site) <= site.range;
  if (inRange) ellipse(site.x, site.y, site.range, site.range, '#adcbef70', 1.6);
  if (site.id === '01') drawGiant(site, reading);
  else if (site.id === '02') drawMoon(site, reading);
  else drawRelay(site, reading);
  const y = site.y + (site.id === '01' ? -112 : site.id === '02' ? 70 : 62);
  ctx.fillStyle = '#0a1526e8';
  const text = `${site.id}  ${site.name.toUpperCase()}`;
  ctx.font = '700 20px "DejaVu Sans Mono", monospace';
  const width = ctx.measureText(text).width + 24;
  ctx.fillRect(site.x - width / 2, y - 21, width, 29);
  label(text, site.x, y, 20, reading ? '#e6f2ff' : '#b9cee4', 'center', 700);
  if (inRange && !reading) label('E  SCAN', site.x, y + 29, 18, '#deefff', 'center', 700);
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function bearing(site) {
  const degrees = Math.round((Math.atan2(BEACON.x - site.x, site.y - BEACON.y) * 180 / Math.PI + 360) % 360);
  return String(degrees).padStart(3, '0') + '°';
}

function drawBearings(reveal) {
  for (const [index, reading] of (triangulation?.sources ?? readings).entries()) {
    const { site } = reading;
    const dx = BEACON.x - site.x;
    const dy = BEACON.y - site.y;
    const len = Math.hypot(dx, dy);
    const edge = Math.min(dx > 0 ? (WIDTH - 12 - site.x) / dx : (12 - site.x) / dx,
      dy > 0 ? (HEIGHT - 12 - site.y) / dy : (12 - site.y) / dy);
    const aim = index === 0 ? 1 + (edge - 1) * (1 - reveal) : 1;
    const travel = Math.min(1, (time - reading.time) / 0.78);
    const start = (site.id === '01' ? 49 : site.id === '02' ? 38 : 43) / len;
    const end = travel === 1 ? aim : start + (aim - start) * travel;
    const [x, y, ex, ey] = [site.x + dx * start, site.y + dy * start, site.x + dx * end, site.y + dy * end];
    segment(x, y, ex, ey, '#f2b55726', 12);
    segment(x, y, ex, ey, '#f5c776', 3);
    segment(x, y, ex, ey, '#ffe7b3', 1);
  }
}

function drawBeacon(reveal) {
  if (reveal < BEACON_APPEARS_AT) return;
  const { x, y } = BEACON;
  const pulse = (time - triangulation.time - REVEAL_SECONDS * BEACON_APPEARS_AT) / PULSE_SECONDS;
  glow(x, y, 63, '#f8bd6047');
  if (pulse < 1) {
    const radius = 31 + pulse * 23;
    ellipse(x, y, radius, radius, `rgba(248,192,110,${.34 * (1 - pulse)})`, 2);
  }
  ellipse(x, y, 23, 23, '#ffda9aa4', 1.6);
  ctx.beginPath();
  ctx.moveTo(x, y - 14); ctx.lineTo(x + 14, y);
  ctx.lineTo(x, y + 14); ctx.lineTo(x - 14, y);
  ctx.closePath();
  ctx.fillStyle = amber;
  ctx.fill();
  ellipse(x, y, 4, 4, '#121825', 2);
  ctx.fillStyle = '#0a1423';
  ctx.fillRect(x - 111, y - 81, 222, 51);
  segment(x - 110, y - 32, x + 110, y - 32, '#b6905c', 1.5);
  label('NEW BEACON', x, y - 57, 25, amber, 'center', 700);
  label('2 SIGNALS MATCHED', x, y - 38, 16, '#e6cc9f', 'center', 700);
  if (distance(ship, BEACON) <= BEACON.range && contactTime === null) {
    label('E  TRANSMIT', x, y + 62, 18, '#dcecff', 'center', 700);
  }
}

function drawShip() {
  const { x, y, angle } = ship;
  glow(x, y, 44, '#91bde54d');
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (ship.moving) {
    ctx.fillStyle = '#75b9f6';
    ctx.beginPath();
    ctx.moveTo(-13, -6); ctx.lineTo(-33 - 4 * Math.sin(time * 23), 0); ctx.lineTo(-13, 6);
    ctx.closePath(); ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(0, -8); ctx.lineTo(-8, -10); ctx.lineTo(-13, -10);
  ctx.lineTo(-10, 0); ctx.lineTo(-13, 10); ctx.lineTo(-8, 10); ctx.lineTo(0, 8);
  ctx.closePath();
  ctx.fillStyle = ivory;
  ctx.fill();
  ctx.strokeStyle = '#6886a1';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(11, 0); ctx.lineTo(3, -4); ctx.lineTo(-5, -3.5);
  ctx.lineTo(-6, 0); ctx.lineTo(-5, 3.5); ctx.lineTo(3, 4);
  ctx.closePath();
  ctx.fillStyle = '#0a182a';
  ctx.fill();
  ctx.restore();
  label('MERIDIAN', x, y - 24, 14, '#eaf5ff', 'center', 700);
}

function draw() {
  ctx.setTransform(chart.width / WIDTH, 0, 0, chart.height / HEIGHT, 0, 0);
  ctx.drawImage(sky, 0, 0, WIDTH, HEIGHT);
  ellipse(LAUNCH.x, LAUNCH.y, 20, 20, '#7398c168', 1.6);
  ellipse(LAUNCH.x, LAUNCH.y, 10, 10, '#7398c18c', 1.1);
  label('LAUNCH', LAUNCH.x, LAUNCH.y + 45, 15, '#95b1cf', 'center');
  const reveal = triangulation ? Math.min(1, (time - triangulation.time) / REVEAL_SECONDS) : 0;
  drawBearings(reveal);
  for (const site of SITES) drawSite(site);
  drawBeacon(reveal);
  drawShip();
}

function resize() {
  const rect = chart.getBoundingClientRect();
  chart.width = Math.round(rect.width * devicePixelRatio);
  chart.height = Math.round(rect.height * devicePixelRatio);
  draw();
}

function movementCost(units) {
  return units * FUEL_PER_UNIT;
}

function updateFuel() {
  const amount = Math.ceil(fuel);
  fuelAmount.textContent = amount;
  fuelMeter.setAttribute('aria-valuenow', amount);
  fuelMeter.style.setProperty('--fuel', fuel / TANK);
}

function notify(text, seconds = 5) {
  statusLine.textContent = text;
  statusLine.hidden = false;
  statusUntil = time + seconds;
}

function updateInspection() {
  const targets = triangulation ? [...SITES, BEACON] : SITES;
  const site = pointer && targets.find(candidate => distance(pointer, candidate) <= candidate.range);
  inspect.hidden = !site;
  if (site) {
    const dx = Math.abs(ship.x - site.x), dy = Math.abs(ship.y - site.y);
    const center = Math.hypot(dx, dy);
    const approach = center > site.range ? (center - site.range) / center : 0;
    const units = (Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy)) * approach;
    inspect.textContent = `${site.name} · ${Math.ceil(center)} u · ≈${Math.ceil(movementCost(units))} fuel`;
  }
  chart.style.cursor = site ? 'crosshair' : '';
}

function interact() {
  if (contactTime !== null) return;
  if (triangulation && distance(ship, BEACON) <= BEACON.range) {
    contactTime = time;
    contact.hidden = false;
    keys.clear();
    return;
  }
  const site = SITES.filter(candidate => !findReading(candidate) && distance(ship, candidate) <= candidate.range)
    .sort((a, b) => distance(ship, a) - distance(ship, b))[0];
  if (!site) return;
  readings.push({ site, time });
  if (readings.length === 2) triangulation = { sources: readings.slice(), time };
  const row = document.createElement('li');
  const header = document.createElement('div');
  const id = document.createElement('span');
  const heading = document.createElement('span');
  const name = document.createElement('strong');
  const finding = document.createElement('p');
  header.className = 'finding-header';
  id.className = 'site-number';
  id.textContent = site.id;
  heading.textContent = `BEARING ${bearing(site)}`;
  name.textContent = site.name;
  finding.textContent = site.finding;
  header.append(id, heading);
  row.append(header, name, finding);
  if (site.id === '03' && !relayUsed) {
    const gained = Math.ceil(TANK - fuel);
    relayUsed = true;
    fuel = TANK;
    updateFuel();
    const refill = document.createElement('p');
    refill.textContent = `Fuel +${gained} · tank full`;
    row.append(refill);
    notify(`RELAY TRANSFER  +${gained} FUEL`);
  }
  log.append(row);
  updateInspection();
}

function moveShip(x, y, step) {
  const length = Math.hypot(x, y);
  ship.moving = length > 0 && contactTime === null;
  if (!ship.moving) return;
  const nextX = Math.max(26, Math.min(WIDTH - 26, ship.x + x / length * SPEED * step));
  const nextY = Math.max(26, Math.min(HEIGHT - 26, ship.y + y / length * SPEED * step));
  fuel -= movementCost(Math.hypot(nextX - ship.x, nextY - ship.y));
  if (fuel <= 0) {
    Object.assign(ship, LAUNCH, { angle: -0.75, moving: false });
    fuel = TANK;
    keys.clear();
    notify('EMERGENCY RETURN · TANK FULL · LOG SAVED');
  } else {
    ship.x = nextX;
    ship.y = nextY;
    ship.angle = Math.atan2(y, x);
  }
  updateFuel();
  if (pointer) updateInspection();
}

function frame(now) {
  const step = previousFrame === null ? 0 : Math.min(0.05, (now - previousFrame) / 1000);
  previousFrame = now;
  time += step;
  const x = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
  const y = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'));
  moveShip(x, y, step);
  if (time >= statusUntil) statusLine.hidden = true;
  if (contactTime !== null) {
    reply.hidden = time - contactTime < 1.65;
    conclusion.hidden = time - contactTime < 3.05;
  }
  draw();
  requestAnimationFrame(frame);
}

const movement = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']);
window.addEventListener('keydown', event => {
  if (movement.has(event.code)) { event.preventDefault(); keys.add(event.code); }
  if (event.code === 'KeyE' && !event.repeat) interact();
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', () => keys.clear());
chart.addEventListener('pointermove', event => {
  const rect = chart.getBoundingClientRect();
  pointer = { x: (event.clientX - rect.left) / rect.width * WIDTH, y: (event.clientY - rect.top) / rect.height * HEIGHT };
  updateInspection();
});
chart.addEventListener('pointerleave', () => { pointer = null; updateInspection(); });
document.querySelector('#reset').addEventListener('click', () => {
  Object.assign(ship, LAUNCH, { angle: -0.75, moving: false });
  readings.length = 0;
  triangulation = null;
  relayUsed = false;
  contactTime = null;
  fuel = TANK;
  statusUntil = 0;
  contact.hidden = reply.hidden = conclusion.hidden = true;
  statusLine.hidden = true;
  keys.clear();
  log.querySelectorAll('li:not(.launch-record)').forEach(row => row.remove());
  updateFuel();
  updateInspection();
});
new ResizeObserver(resize).observe(chart);
resize();
requestAnimationFrame(frame);

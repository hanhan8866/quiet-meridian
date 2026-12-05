"use strict";

(() => {
  const TANK = 100;
  const FUEL_PER_UNIT = 0.12;
  const SPEED = 5.8;
  const TAU = 2 * Math.PI;
  const AMBER = "#e5c58a";
  const LAUNCH = { x: 150, y: 485, title: "Launch", radius: 18 };
  const BEACON = { x: 663, y: 245, title: "New beacon", range: 48 };
  const SITES = [
    {
      id: 1, number: "01", title: "Ringed giant", x: 322, y: 322, range: 71, bearing: "077°",
      finding: "Identical three-pulse signal at each orbital alignment.",
      mark: { x: 322, y: 204 }, radius: 50,
    },
    {
      id: 2, number: "02", title: "Fractured ice moon", x: 435, y: 487, range: 72, bearing: "043°",
      finding: "A straight antenna is buried in a branching fracture.",
      mark: { x: 435, y: 552 }, radius: 39,
    },
    {
      id: 3, number: "03", title: "Derelict relay", x: 113, y: 126, range: 80, bearing: "102°",
      finding: "A buffered call survived on emergency power.",
      mark: { x: 113, y: 184 }, radius: 48,
    },
  ];
  const CALL = "MERIDIAN calling. Do you copy?";
  const chart = document.querySelector("#chart");
  const context = chart.getContext("2d");
  const width = chart.width;
  const height = chart.height;
  const fuelMeter = document.querySelector("#fuel-meter");
  const fuelValue = document.querySelector("#fuel-value");
  const fuelBars = Array.from(document.querySelector("#fuel-bars").children);
  const findings = document.querySelector("#findings");
  const status = document.querySelector("#status");
  const action = document.querySelector("#action");
  const inspection = document.querySelector("#inspection");
  const contact = document.querySelector("#contact");
  const outgoing = contact.querySelector('[data-stage="outgoing"]');
  const reply = contact.querySelector('[data-stage="reply"]');
  const ending = contact.querySelector('[data-stage="ending"]');
  const resetButton = document.querySelector("#reset");

  const movementKeys = {
    a: "left", arrowleft: "left", d: "right", arrowright: "right",
    w: "up", arrowup: "up", s: "down", arrowdown: "down",
  };
  const pressed = new Set();
  const timers = new Set();
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const fuelForDistance = units => units * FUEL_PER_UNIT;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  let survey;
  let pointer = null;
  let previousTime = null;
  let clock = 0;
  let redraw = true;
  let shownFuel;
  let shownAction;
  let shownInspection;
  let paintWasAnimated = false;

  function newSurvey() {
    return {
      ship: { x: LAUNCH.x, y: LAUNCH.y, angle: -Math.PI / 4 },
      fuel: TANK,
      scans: [],
      bearings: [],
      revealTime: null,
      relayTime: null,
      bufferedCall: null,
      transmitting: false,
    };
  }

  function clearInput() {
    pressed.clear();
  }

  function reset() {
    for (const timer of timers) window.clearTimeout(timer);
    timers.clear();
    clearInput();
    survey = newSurvey();
    findings.replaceChildren();
    contact.hidden = outgoing.hidden = reply.hidden = ending.hidden = true;
    chart.dataset.beacon = "hidden";
    status.textContent = "READY · SCAN ANY TWO SITES";
    updateReadouts();
    redraw = true;
  }

  function nearbySite() {
    let nearest;
    let nearestDistance = Infinity;
    for (const site of SITES) {
      const separation = distance(survey.ship, site);
      if (separation <= site.range && separation < nearestDistance) {
        nearest = site;
        nearestDistance = separation;
      }
    }
    return nearest;
  }

  function nearBeacon() {
    return survey.revealTime !== null && distance(survey.ship, BEACON) <= BEACON.range;
  }

  function appendFinding(site) {
    const card = document.createElement("li");
    card.className = "finding";
    card.dataset.site = site.id;
    const header = document.createElement("header");
    const number = document.createElement("span");
    number.className = "number";
    number.textContent = site.number;
    const bearing = document.createElement("span");
    bearing.className = "bearing";
    bearing.textContent = "BEARING " + site.bearing;
    header.append(number, bearing);
    const name = document.createElement("h3");
    name.textContent = site.title;
    const note = document.createElement("p");
    note.textContent = site.id === 3 ? site.finding + " “" + survey.bufferedCall + "”" : site.finding;
    card.append(header, name, note);
    findings.append(card);
  }

  function scan(site) {
    if (survey.scans.includes(site)) {
      status.textContent = "SITE ALREADY LOGGED";
      return;
    }
    survey.scans.push(site);
    if (survey.bearings.length < 2) survey.bearings.push(site);
    if (survey.bearings.length === 2 && survey.revealTime === null) {
      survey.revealTime = clock;
      chart.dataset.beacon = "revealed";
    }

    if (site.id === 3) {
      const transferred = Math.round(TANK - survey.fuel);
      survey.fuel = TANK;
      survey.bufferedCall = CALL;
      survey.relayTime = clock;
      status.textContent = "RELAY TRANSFER +" + transferred + " FUEL";
    } else {
      status.textContent = survey.scans.length === 2 ? "CROSSING LOCATED" : "FINDING LOGGED";
    }
    appendFinding(site);
    updateReadouts();
    redraw = true;
  }

  function showAfter(delay, element) {
    const timer = window.setTimeout(() => {
      timers.delete(timer);
      element.hidden = false;
    }, delay);
    timers.add(timer);
  }

  function transmit() {
    survey.transmitting = true;
    clearInput();
    contact.hidden = outgoing.hidden = false;
    status.textContent = "CONTACT LOG OPEN";
    showAfter(1650, reply);
    showAfter(3050, ending);
    updateReadouts();
    redraw = true;
  }

  function interact() {
    if (survey.transmitting) return;
    if (nearBeacon()) {
      transmit();
      return;
    }
    const site = nearbySite();
    if (site) scan(site);
    else status.textContent = "APPROACH A SITE TO SCAN";
  }

  function move(seconds) {
    if (survey.transmitting) return false;
    const active = direction => Array.from(pressed).some(key => movementKeys[key] === direction);
    const xAxis = Number(active("right")) - Number(active("left"));
    const yAxis = Number(active("down")) - Number(active("up"));
    const magnitude = Math.hypot(xAxis, yAxis);
    if (!magnitude || !seconds) return false;

    const stride = SPEED * seconds / magnitude;
    const next = {
      x: clamp(survey.ship.x + xAxis * stride, 12, width - 12),
      y: clamp(survey.ship.y + yAxis * stride, 12, height - 12),
    };
    const travelled = distance(survey.ship, next);
    if (!travelled) return false;
    const cost = fuelForDistance(travelled);
    if (cost >= survey.fuel) {
      survey.ship = { x: LAUNCH.x, y: LAUNCH.y, angle: -Math.PI / 4 };
      survey.fuel = TANK;
      clearInput();
      status.textContent = "EMERGENCY RETURN · TANK FULL · LOG SAVED";
    } else {
      survey.fuel -= cost;
      survey.ship = { ...next, angle: Math.atan2(yAxis, xAxis) };
    }
    return true;
  }

  // Keyboard travel uses cardinal and normalized diagonal legs.
  function keyboardDistance(a, b) {
    const dx = Math.abs(a.x - b.x);
    const dy = Math.abs(a.y - b.y);
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
  }

  function approachDistance(ship, target) {
    if (!target.range) return keyboardDistance(ship, target);
    if (distance(ship, target) <= target.range) return 0;
    let shortest = Infinity;
    for (let sample = 0; sample < 180; sample++) {
      const angle = sample * TAU / 180;
      const edge = {
        x: target.x + Math.cos(angle) * target.range,
        y: target.y + Math.sin(angle) * target.range,
      };
      shortest = Math.min(shortest, keyboardDistance(ship, edge));
    }
    return shortest;
  }

  function updateInspection() {
    if (!pointer || survey.transmitting) {
      inspection.hidden = true;
      return;
    }
    const targets = survey.revealTime === null ? SITES : [...SITES, BEACON];
    const target = targets.find(site => distance(pointer, site) <= (site.radius ?? 29)) ??
      (distance(pointer, LAUNCH) <= 25 ? LAUNCH : { ...pointer, title: "Chart point" });
    const fuel = fuelForDistance(approachDistance(survey.ship, target));
    const description = Math.round(distance(survey.ship, target)) + " units away · ~" + fuel.toFixed(1) +
      (target.range ? " fuel to range" : " fuel to point");
    const signature = target.title + description;
    if (signature !== shownInspection) {
      const title = document.createElement("strong");
      title.textContent = target.title;
      inspection.replaceChildren(title, description);
      shownInspection = signature;
    }
    inspection.hidden = false;
    const bounds = chart.getBoundingClientRect();
    const left = clamp(pointer.x / width * bounds.width + 14, 7, bounds.width - inspection.offsetWidth - 7);
    const top = clamp(pointer.y / height * bounds.height + 14, 7, bounds.height - inspection.offsetHeight - 7);
    inspection.style.transform = "translate(" + left + "px," + top + "px)";
  }

  function updateReadouts() {
    fuelMeter.value = survey.fuel;
    const rounded = Math.ceil(survey.fuel - 1e-9);
    if (rounded !== shownFuel) {
      fuelValue.value = rounded;
      shownFuel = rounded;
    }
    fuelBars.forEach((bar, index) => {
      bar.style.setProperty("--fill", clamp(survey.fuel * 10 - index * 100, 0, 100) + "%");
    });
    const site = nearbySite();
    let nextAction = "";
    if (!survey.transmitting) {
      if (nearBeacon()) nextAction = "[E] TRANSMIT CALL SIGN";
      else if (site && !survey.scans.includes(site)) nextAction = "[E] SCAN " + site.number + " · " + site.title.toUpperCase();
    }
    if (shownAction !== nextAction) {
      action.textContent = nextAction;
      action.hidden = !nextAction;
      shownAction = nextAction;
    }
    updateInspection();
  }

  function ellipse(ctx, x, y, rx, ry, color, thickness = 1, tilt = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, tilt, 0, TAU);
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.stroke();
  }

  function line(ctx, points, color, thickness = 1) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.stroke();
  }

  function polygon(ctx, points, fill, edge, thickness = 1) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (edge) {
      ctx.strokeStyle = edge;
      ctx.lineWidth = thickness;
      ctx.stroke();
    }
  }

  function glow(ctx, x, y, radius, color) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, color);
    light.addColorStop(1, "transparent");
    ctx.fillStyle = light;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function makeSky() {
    const layer = document.createElement("canvas");
    layer.width = width;
    layer.height = height;
    const ctx = layer.getContext("2d");
    const sky = ctx.createLinearGradient(0, 0, width, height);
    sky.addColorStop(0, "#0b1829");
    sky.addColorStop(0.55, "#080f1c");
    sky.addColorStop(1, "#0a1727");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    glow(ctx, 185, 274, 200, "#22426562");
    glow(ctx, 490, 547, 172, "#294d7968");
    glow(ctx, 701, 77, 187, "#182e4f55");

    for (let n = 0; n <= width; n += 32) {
      line(ctx, [[n + 0.5, 10], [n + 0.5, height - 10]], n % 128 ? "#9fbad810" : "#aac4e526");
    }
    for (let n = 25; n < height; n += 32) {
      line(ctx, [[10, n + 0.5], [width - 10, n + 0.5]], (n - 25) % 128 ? "#9fbad810" : "#aac4e526");
    }
    let seed = 19261;
    function random() {
      seed = (1664525 * seed + 1013904223) >>> 0;
      return seed / 2 ** 32;
    }
    for (let i = 0; i < 265; i++) {
      const x = 13 + random() * (width - 26);
      const y = 13 + random() * (height - 26);
      const rare = random() > 0.91;
      ctx.fillStyle = rare ? "#b9d4e587" : "#98b6d750";
      const size = rare ? 0.8 + random() : 0.35 + random() * 0.55;
      ctx.fillRect(x, y, size, size);
    }
    ctx.strokeStyle = "#7792ae3b";
    ctx.strokeRect(10.5, 10.5, width - 21, height - 21);
    ctx.strokeStyle = "#7792ae22";
    ctx.strokeRect(15.5, 15.5, width - 31, height - 31);
    return layer;
  }

  function drawGiant(ctx) {
    const { x, y } = SITES[0];
    ctx.save();
    ctx.translate(x, y);
    glow(ctx, 0, 0, 118, "#34597551");
    ellipse(ctx, 0, 0, 103, 32, "#587a9c49", 1, -0.41);
    ellipse(ctx, 0, 0, 99, 23, "#9ab6cebf", 1.7, -0.41);
    ellipse(ctx, 0, 0, 94, 18, "#a6c3db70", 0.9, -0.41);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 50, 0, TAU);
    ctx.clip();
    const surface = ctx.createLinearGradient(-28, -48, 27, 53);
    surface.addColorStop(0, "#94b2c1");
    surface.addColorStop(0.45, "#56768d");
    surface.addColorStop(1, "#202f49");
    ctx.fillStyle = surface;
    ctx.fillRect(-51, -51, 102, 102);
    for (let i = 0; i < 17; i++) {
      const yBand = -50 + i * 6.05;
      ctx.beginPath();
      ctx.moveTo(-54, yBand - 4);
      ctx.bezierCurveTo(-14, yBand + 12, 18, yBand + 7, 54, yBand - 9);
      ctx.strokeStyle = ["#d3e2e638", "#28466156", "#8eaec147", "#1f365247"][i % 4];
      ctx.lineWidth = [2.5, 4, 3, 1.4][i % 4];
      ctx.stroke();
    }
    ctx.restore();
    ellipse(ctx, 0, 0, 50, 50, "#c0d3de69", 1);
    ctx.rotate(-0.41);
    for (const [rx, ry, color, thickness] of [[99, 23, "#c5d9e9df", 2.2], [94, 18, "#92aec8d0", 1.4], [103, 28, "#93aec97e", 1]]) {
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI);
      ctx.strokeStyle = color;
      ctx.lineWidth = thickness;
      ctx.stroke();
    }
    ctx.restore();
    for (const [dx, dy, size] of [[89, -55, 2.2], [96, -43, 2.3], [101, -32, 3.6]]) {
      ctx.fillStyle = "#b0ccdf9c";
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, size, 0, TAU);
      ctx.fill();
    }
  }

  function drawMoon(ctx) {
    const { x, y } = SITES[1];
    ctx.save();
    ctx.translate(x, y);
    glow(ctx, 0, 0, 96, "#355f8d58");
    const rim = [[-29,-27],[-9,-39],[15,-35],[32,-20],[39,-2],[32,23],[11,36],[-12,38],[-32,22],[-40,2]];
    const ice = ctx.createLinearGradient(-39,-38,34,31);
    ice.addColorStop(0, "#a6c6d3");
    ice.addColorStop(.48, "#4b708a");
    ice.addColorStop(1, "#213b57");
    polygon(ctx, rim, ice, "#c7e0e8", 1.8);
    polygon(ctx, [[-29,-27],[-9,-39],[15,-35],[8,-25],[-15,-21],[-23,6],[-32,22],[-40,2]], "#bed8df49");
    polygon(ctx, [[8,-25],[15,-35],[32,-20],[39,-2],[18,8],[4,-5]], "#2d4e6578");
    polygon(ctx, [[-32,22],[-23,6],[-8,14],[9,31],[11,36],[-12,38]], "#88acc447");
    polygon(ctx, [[-15,-21],[8,-25],[4,-5],[-8,14],[-23,6]], "#b3cbd522");
    line(ctx, [[-12,38],[-8,14],[4,-5],[8,-25],[15,-35]], "#b1d1e086", 1);
    line(ctx, [[-29,-27],[-15,-21],[-23,6],[-8,14],[18,8],[39,-2]], "#c3dce082", 1);
    line(ctx, [[18,8],[16,21],[32,23]], "#b2d2e29c");
    if (survey.scans.includes(SITES[1])) {
      line(ctx, [[-15,14],[5,10],[8,-15],[22,-15]], "#112638", 5);
      line(ctx, [[-15,14],[5,10],[8,-15],[22,-15]], "#d2edf2", 1.4);
      line(ctx, [[6,1],[16,3],[16,16],[30,18]], "#c0e0efaf", 1.4);
    }
    ctx.restore();
  }

  function drawRelay(ctx) {
    const { x, y } = SITES[2];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.15);
    glow(ctx, 0, 0, 72, "#2a537056");
    const hull = [[-48,7],[-33,-11],[-2,-17],[18,-12],[34,2],[10,19],[-30,23]];
    polygon(ctx, hull, "#162e43", "#82a1b9", 2.8);
    line(ctx, [[-48,7],[-30,23],[-33,-11],[-7,17],[-2,-17],[17,13],[18,-12],[34,2]], "#93b1c7", 2.7);
    line(ctx, [[12,-14],[25,-29],[37,-30]], "#8baec6", 2.3);
    line(ctx, [[21,10],[38,26],[48,25]], "#8baec6", 2.3);
    line(ctx, [[31,-1],[43,-5],[52,-4]], "#8baec6", 2.3);
    if (survey.relayTime !== null) {
      const time = clock - survey.relayTime;
      for (let i = 0; i < 3; i++) {
        if (time < i * 165) continue;
        const lightX = -27 + i * 19;
        glow(ctx, lightX, 7, 12, "#a2cce88c");
        ctx.fillStyle = "#d9edf5";
        ctx.fillRect(lightX - 2, 5, 4, 4);
      }
    }
    ctx.restore();
  }

  function chartLabel(ctx, x, y, words, color = "#d9e7f2", padding = 7) {
    ctx.font = "700 18px Consolas, monospace";
    ctx.textAlign = "center";
    const labelWidth = ctx.measureText(words).width;
    ctx.fillStyle = "#091420db";
    ctx.fillRect(x - labelWidth / 2 - padding, y - 16, labelWidth + padding * 2, 25);
    ctx.fillStyle = color;
    ctx.fillText(words, x, y + 1);
  }

  function bearingEnd(site) {
    if (survey.revealTime !== null) return BEACON;
    const dx = BEACON.x - site.x;
    const dy = BEACON.y - site.y;
    const xLimit = dx > 0 ? width - 11 : 11;
    const yLimit = dy > 0 ? height - 11 : 11;
    const factor = Math.min(dx ? (xLimit - site.x) / dx : Infinity, dy ? (yLimit - site.y) / dy : Infinity);
    return { x: site.x + dx * factor, y: site.y + dy * factor };
  }

  function drawBearings(ctx) {
    ctx.save();
    ctx.shadowColor = "#e7bb73a6";
    ctx.shadowBlur = 9;
    for (const site of survey.bearings) {
      const end = bearingEnd(site);
      const segment = [[site.x, site.y], [end.x, end.y]];
      line(ctx, segment, "#8d714d73", 4.5);
      line(ctx, segment, AMBER, 2);
    }
    ctx.restore();
  }

  function drawBeacon(ctx) {
    if (survey.revealTime === null) return;
    const { x, y } = BEACON;
    const progress = (clock - survey.revealTime) / 800;
    glow(ctx, x, y, 64, "#b3824950");
    if (progress < 1) {
      ellipse(ctx, x, y, 21 + progress * 42, 21 + progress * 42, "rgba(229,197,138," + (1 - progress) * 0.78 + ")", 1.5);
    }
    ellipse(ctx, x, y, 22, 22, "#e5c58a94");
    polygon(ctx, [[x,y-13],[x+13,y],[x,y+13],[x-13,y]], AMBER, "#f0d9a8", 1.5);
    ellipse(ctx, x, y, 4, 4, "#21314a", 2);
    chartLabel(ctx, x, y - 59, "NEW BEACON", AMBER);
    ctx.fillStyle = "#d9c59c";
    ctx.textAlign = "center";
    ctx.font = "600 15px Consolas, monospace";
    ctx.fillText("2 SIGNALS MATCHED", x, y - 37);
    line(ctx, [[x - 110,y - 31],[x + 110,y - 31]], "#e5c58a85");
  }

  function drawShip(ctx) {
    const { x, y, angle } = survey.ship;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.shadowColor = "#c4d6d9b0";
    ctx.shadowBlur = 10;
    polygon(ctx, [[16,0],[-11,-9],[-7,0],[-11,9]], "#eff1e6", "#fbfbec");
    ctx.shadowBlur = 0;
    polygon(ctx, [[7,0],[-6,-4.1],[-4,0],[-6,4.1]], "#0a182a");
    ctx.restore();
    ctx.fillStyle = "#e0e9ed";
    ctx.font = "700 13px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("MERIDIAN", x, y - 24);
  }

  const sky = makeSky();

  function paint() {
    const ctx = context;
    ctx.drawImage(sky, 0, 0);
    const site = nearbySite();
    if (site && !survey.transmitting) ellipse(ctx, site.x, site.y, site.range, site.range, "#829bb772");
    if (nearBeacon() && !survey.transmitting) ellipse(ctx, BEACON.x, BEACON.y, BEACON.range, BEACON.range, "#e5c58a60");
    ellipse(ctx, LAUNCH.x, LAUNCH.y, 20, 20, "#8fa9c47a");
    ellipse(ctx, LAUNCH.x, LAUNCH.y, 11, 11, "#7094b067");
    ctx.fillStyle = "#9db1c5";
    ctx.font = "500 13px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("LAUNCH", LAUNCH.x, LAUNCH.y + 45);
    drawBearings(ctx);
    drawGiant(ctx);
    drawMoon(ctx);
    drawRelay(ctx);
    for (const object of SITES) {
      chartLabel(ctx, object.mark.x, object.mark.y, object.number + "  " + object.title.toUpperCase());
    }
    drawBeacon(ctx);
    drawShip(ctx);
  }

  function frame(timestamp) {
    const seconds = previousTime === null ? 0 : clamp((timestamp - previousTime) / 1000, 0, 0.05);
    previousTime = timestamp;
    clock = timestamp;
    if (move(seconds)) {
      redraw = true;
      updateReadouts();
    }
    const activeEffect = (survey.revealTime !== null && clock - survey.revealTime < 800) ||
      (survey.relayTime !== null && clock - survey.relayTime < 330);
    if (redraw || activeEffect || paintWasAnimated) {
      paint();
      redraw = false;
    }
    paintWasAnimated = activeEffect;
    requestAnimationFrame(frame);
  }

  window.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();
    if (Object.hasOwn(movementKeys, key)) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      if (!event.repeat) pressed.add(key);
    } else if (key === "e" && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey) {
      interact();
    }
  });
  window.addEventListener("keyup", event => pressed.delete(event.key.toLowerCase()));
  window.addEventListener("blur", clearInput);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearInput();
  });
  chart.addEventListener("pointermove", event => {
    const bounds = chart.getBoundingClientRect();
    pointer = {
      x: (event.clientX - bounds.left) * width / bounds.width,
      y: (event.clientY - bounds.top) * height / bounds.height,
    };
    updateInspection();
  });
  chart.addEventListener("pointerleave", () => {
    pointer = null;
    updateInspection();
  });
  resetButton.addEventListener("click", reset);
  reset();
  paint();
  requestAnimationFrame(frame);
})();


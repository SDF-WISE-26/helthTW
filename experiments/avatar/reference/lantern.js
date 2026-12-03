// Shared drawing code for the chosen lantern (A1 + rivets). Draft for the look; the real one gets built in Rive.
let uid = 0;
const glowLevel = { rest: 0.3, listen: 0.38, think: 0.3, talk: 0.6, o: 0.48, concern: 0.16 };

const LANTERN = {
  F: "#3a2f4f",
  F2: "#2a2140",
  rivetC: "#9a89c0",
  glassA: "#fff5cf",
  glassB: "#ffbb52",
  shade: "#e0741f",
  glowC: "#ffd27a",
  face: { cx: 100, cy: 114, ink: "#5a2e10", brows: true, cheek: "#ff8a5c" },
};

function face(f, state, hero) {
  const ink = f.ink,
    gap = f.gap ?? 22,
    my = 14;
  const listen = state === "listen",
    concern = state === "concern",
    think = state === "think";
  const eyeScale = concern ? 0.88 : listen ? 1.06 : 1;
  const look = think ? [2.5, -3] : [0, 0];
  let eyes = "";
  for (const side of [-1, 1]) {
    const x = side * gap + look[0],
      y = -8 + look[1];
    eyes += `<g><ellipse cx="${x}" cy="${y}" rx="6.6" ry="${8.6 * eyeScale}" fill="${ink}"/>
      <circle cx="${x + 2.3}" cy="${y - 3.2}" r="2.3" fill="#fff"/><circle cx="${x - 2}" cy="${y + 3.4}" r="1" fill="#fff" opacity=".8"/></g>`;
  }
  let brows = "";
  for (const side of [-1, 1]) {
    const x = side * gap,
      inner = x - side * 7,
      outer = x + side * 7;
    let yi = -25,
      yo = -25;
    if (listen) {
      yi -= 3;
      yo -= 3;
    }
    if (concern) {
      yi -= 4;
      yo += 2;
    }
    if (think && side === 1) {
      yi -= 4;
      yo -= 5;
    }
    brows += `<path d="M${outer},${yo} Q${x},${Math.min(yi, yo) - 2.5} ${inner},${yi}" stroke="${ink}" stroke-width="3.6" stroke-linecap="round" fill="none"/>`;
  }
  const cheekO = concern ? 0.12 : 0.42;
  const cheeks = `<ellipse cx="${-gap - 12}" cy="8" rx="8.5" ry="5" fill="${f.cheek}" opacity="${cheekO}"/><ellipse cx="${gap + 12}" cy="8" rx="8.5" ry="5" fill="${f.cheek}" opacity="${cheekO}"/>`;
  const stroke = `stroke="${ink}" stroke-width="3.6" stroke-linecap="round" fill="none"`;
  const mouths = {
    rest: `<path d="M-9,0 Q0,6.5 9,0" ${stroke}/>`,
    listen: `<path d="M-6,0.5 Q0,4.5 6,0.5" ${stroke}/>`,
    think: `<path d="M-5,2 Q1,1 6,-1" ${stroke}/>`,
    concern: `<path d="M-8,3.5 Q0,-1 8,3.5" ${stroke}/>`,
    talk: `<path d="M-11,-2 Q0,-4.5 11,-2 Q9,14 0,14.5 Q-9,14 -11,-2Z" fill="${ink}"/><path d="M-5.5,10.5 Q0,6.5 5.5,10.5 Q3,13.6 0,13.8 Q-3,13.6 -5.5,10.5Z" fill="#f28c9c"/>`,
    o: `<ellipse cx="0" cy="4" rx="6" ry="7.5" fill="${ink}"/>`,
  };
  const mouth = hero
    ? ["rest", "talk", "o"].map((m) => `<g class="m m-${m}">${mouths[m]}</g>`).join("")
    : mouths[state];
  return `<g transform="translate(${f.cx},${f.cy})">${cheeks}<g class="eyes">${eyes}</g>${brows}<g transform="translate(0,${my})">${mouth}</g></g>`;
}

function lanternBody(id, st, L = LANTERN) {
  const gx = 56,
    gy = 64,
    gw = 88,
    gh = 92,
    rx = 30,
    cx = 100,
    capW = 72,
    baseW = 80;
  // soft light that fades out, so it reads as light on both light and dark backgrounds
  const glow = `<circle class="glow ${st === "think" ? "think-pulse" : ""}" cx="100" cy="${gy + gh / 2}" r="86" fill="url(#h${id})" opacity="${Math.min(1, (glowLevel[st] ?? 0.3) * 2.2)}"/>`;
  return `<defs><radialGradient id="h${id}"><stop offset=".35" stop-color="${L.glowC}" stop-opacity=".9"/><stop offset="1" stop-color="${L.glowC}" stop-opacity="0"/></radialGradient>
    <radialGradient id="g${id}" cx="50%" cy="55%" r="62%"><stop offset="0" stop-color="${L.glassA}"/><stop offset="1" stop-color="${L.glassB}"/></radialGradient>
      <clipPath id="c${id}"><rect x="${gx}" y="${gy}" width="${gw}" height="${gh}" rx="${rx}"/></clipPath></defs>
    ${glow}
    <path d="M82,50 Q100,24 118,50" stroke="${L.F}" stroke-width="7" fill="none" stroke-linecap="round"/>
    <circle cx="100" cy="47" r="6" fill="${L.F}"/>
    <rect x="${gx}" y="${gy}" width="${gw}" height="${gh}" rx="${rx}" fill="url(#g${id})"/>
    <g clip-path="url(#c${id})"><rect x="${gx + gw * 0.74}" y="${gy}" width="${gw}" height="${gh}" fill="${L.shade}" opacity=".22"/>
      <rect x="${gx}" y="${gy + gh - 12}" width="${gw}" height="12" fill="${L.shade}" opacity=".18"/></g>
    <rect x="${gx}" y="${gy}" width="${gw}" height="${gh}" rx="${rx}" fill="none" stroke="${L.F}" stroke-width="7"/>
    <path d="M${cx - capW / 2},${gy + 3} Q${cx - capW / 2},${gy - 13} ${cx - capW / 2 + 14},${gy - 15} H${cx + capW / 2 - 14} Q${cx + capW / 2},${gy - 13} ${cx + capW / 2},${gy + 3}Z" fill="${L.F}"/>
    <rect x="${cx - baseW / 2}" y="${gy + gh - 6}" width="${baseW}" height="22" rx="11" fill="${L.F}"/>
    <rect x="${cx - baseW / 2}" y="${gy + gh + 6}" width="${baseW}" height="10" rx="5" fill="${L.F2}"/>
    ${[72, 86, 114, 128].map((x) => `<circle cx="${x}" cy="${gy + gh + 4}" r="2.6" fill="${L.rivetC}"/>`).join("")}
    <ellipse cx="${gx + 17}" cy="${gy + 22}" rx="6" ry="12" fill="#fff" opacity=".65"/><circle cx="${gx + 17}" cy="${gy + 42}" r="3" fill="#fff" opacity=".55"/>`;
}

function lanternSvg(state, { hero = false, size, L = LANTERN } = {}) {
  const id = ++uid;
  const tilt = state === "listen" ? "rotate(-5 100 176)" : "";
  const attrs = hero
    ? 'class="hero" data-m="rest"'
    : size
      ? `width="${size}" height="${size}"`
      : "";
  return `<svg viewBox="0 0 200 200" ${attrs} role="img" aria-label="Laterne ${state}">
    <ellipse cx="100" cy="179" rx="50" ry="7" fill="#000" opacity=".08"/>
    <g class="${hero ? "breathe" : ""}"><g transform="${tilt}">${lanternBody(id, state, L)}${face(L.face, state, hero)}</g></g></svg>`;
}

// hover/auto talking on a hero, silent
function makeTalk(hero, trigger) {
  const seq = ["talk", "rest", "o", "talk", "talk", "rest", "talk", "o", "rest", "rest"];
  let t,
    k = 0;
  trigger.addEventListener("mouseenter", () => {
    t = setInterval(() => {
      hero.dataset.m = seq[k++ % seq.length];
    }, 140);
  });
  trigger.addEventListener("mouseleave", () => {
    clearInterval(t);
    hero.dataset.m = "rest";
  });
}

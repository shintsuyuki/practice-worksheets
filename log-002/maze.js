const puzzles = {
  4: [
    ["013013", "321121", "000113", "123231", "031001", "03330G"],
    ["011102", "222103", "230323", "321212", "020122", "12333G"],
    ["011123", "023020", "033301", "111032", "222322", "31201G"],
  ],
  5: [
    ["0012343", "1012400", "2411212", "3214304", "4400003", "0312231", "123340G"],
    ["0340344", "1241204", "1212210", "4130223", "2440433", "1140031", "132112G"],
    ["0403333", "1231310", "1042032", "2010433", "3423243", "1004030", "421234G"],
  ],
  6: [
    ["03450120", "12055431", "35145501", "40510352", "45220143", "43322024", "31204525", "5544013G"],
    ["03450153", "12412223", "42254321", "53301404", "05522100", "15543450", "41120441", "4544020G"],
    ["04454345", "12301210", "32102523", "11202144", "23444235", "21312310", "22545424", "2101303G"],
  ],
};

const themes = {
  animals: [["rabbit", "うさぎ"], ["dog", "いぬ"], ["lion", "ライオン"], ["cat", "ねこ"], ["panda", "パンダ"], ["bear", "くま"]],
  fruit: [["🍎", "りんご"], ["🍌", "バナナ"], ["🍇", "ぶどう"], ["🍊", "みかん"], ["🍓", "いちご"], ["🍐", "なし"]],
  symbols: [["○", "まる"], ["△", "さんかく"], ["□", "しかく"], ["☆", "ほし"], ["◇", "ひしがた"], ["＋", "プラス"]],
};

const byId = id => document.getElementById(id);
const board = byId("board");
const level = byId("level");
const theme = byId("theme");
const rule = byId("rule");
const message = byId("message");
const svgNS = "http://www.w3.org/2000/svg";

let puzzleIndex = 0;
let size, period, grid, cells, tokens, trail, path;
let pointer = null;

function renderPath() {
  const cleared = path.at(-1) === grid.length - 1;
  const next = path.length % period;
  tokens.forEach((token, index) => {
    if (!cleared && index === next) token.setAttribute("aria-current", "step");
    else token.removeAttribute("aria-current");
  });
  cells.forEach((cell, index) => cell.classList.toggle("on-path", path.includes(index)));
  trail.setAttribute("points", path.map(index => {
    return `${index % size + 0.5},${Math.floor(index / size) + 0.5}`;
  }).join(" "));
}

function addIcon(element, icon, illustrated) {
  if (!illustrated) {
    element.textContent = icon;
    return;
  }
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "animal-icon");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(svgNS, "use");
  use.setAttribute("href", `animals.svg#${icon}`);
  use.setAttribute("width", "100");
  use.setAttribute("height", "100");
  svg.append(use);
  element.append(svg);
}

function loadPuzzle() {
  period = Number(level.value);
  const rows = puzzles[period][puzzleIndex];
  size = rows.length;
  grid = [...rows.join("")];
  const icons = themes[theme.value];
  cells = grid.map((symbol, index) => {
    const cell = document.createElement("button");
    const [icon, name] = symbol === "G" ? ["🏠", "おうち"] : icons[Number(symbol)];
    cell.type = "button";
    cell.className = "cell";
    addIcon(cell, icon, theme.value === "animals" && symbol !== "G");
    cell.setAttribute("aria-label", index === 0 ? `スタート、${name}` : name);
    cell.classList.toggle("start", index === 0);
    cell.classList.toggle("goal", symbol === "G");
    cell.addEventListener("click", event => {
      if (event.detail === 0) extend(index);
    });
    return cell;
  });
  const overlay = document.createElementNS(svgNS, "svg");
  overlay.setAttribute("class", "trail");
  overlay.setAttribute("viewBox", `0 0 ${size} ${size}`);
  overlay.setAttribute("aria-hidden", "true");
  trail = document.createElementNS(svgNS, "polyline");
  overlay.append(trail);
  board.style.setProperty("--size", size);
  board.replaceChildren(...cells, overlay);
  tokens = icons.slice(0, period).map(([icon, name]) => {
    const token = document.createElement("span");
    token.className = "token";
    addIcon(token, icon, theme.value === "animals");
    token.setAttribute("aria-label", name);
    return token;
  });
  rule.replaceChildren(...tokens);
  reset();
}

function reset() {
  pointer = null;
  path = [0];
  message.textContent = "";
  renderPath();
}

function extend(index) {
  const last = path.at(-1);
  if (last === grid.length - 1 || index === last || index < 0) return;
  if (index === path.at(-2)) {
    path.pop();
    renderPath();
    return;
  }
  const distance = Math.abs(index % size - last % size)
    + Math.abs(Math.floor(index / size) - Math.floor(last / size));
  if (distance !== 1 || path.includes(index)) return;
  const symbol = grid[index];
  if (symbol !== "G" && Number(symbol) !== path.length % period) return;
  path.push(index);
  renderPath();
  if (symbol === "G") {
    message.textContent = "🎉 おうちに ついた！";
    const sound = byId("sound");
    sound.currentTime = 0;
    sound.play().catch(() => {});
  }
}

function position(event) {
  const bounds = board.getBoundingClientRect();
  return {
    x: (event.clientX - bounds.left - board.clientLeft) * size / board.clientWidth,
    y: (event.clientY - bounds.top - board.clientTop) * size / board.clientHeight,
  };
}

function cellAt({ x, y }) {
  if (x < 0 || y < 0 || x >= size || y >= size) return -1;
  return Math.floor(y) * size + Math.floor(x);
}

board.addEventListener("pointerdown", event => {
  if (pointer || event.button !== 0) return;
  const point = position(event);
  if (cellAt(point) !== path.at(-1) || path.at(-1) === grid.length - 1) return;
  event.preventDefault();
  board.setPointerCapture(event.pointerId);
  pointer = { id: event.pointerId, point };
});

board.addEventListener("pointermove", event => {
  if (pointer?.id !== event.pointerId) return;
  const point = position(event);
  const previous = pointer.point;
  const dx = point.x - previous.x, dy = point.y - previous.y;
  const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 4);
  for (let step = 1; step <= steps; step++) {
    const fraction = step / steps;
    extend(cellAt({ x: previous.x + dx * fraction, y: previous.y + dy * fraction }));
  }
  pointer.point = point;
});

function finish(event) {
  if (pointer?.id === event.pointerId) pointer = null;
}

for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  board.addEventListener(type, finish);
}
level.addEventListener("change", () => {
  puzzleIndex = 0;
  loadPuzzle();
});
theme.addEventListener("change", loadPuzzle);
byId("reset").addEventListener("click", reset);
byId("next").addEventListener("click", () => {
  puzzleIndex = (puzzleIndex + 1) % puzzles[period].length;
  loadPuzzle();
});
loadPuzzle();

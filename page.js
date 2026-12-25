// Animations de la page. Sans ce script, tout le contenu reste visible à l'état final.
(() => {
  const root = document.documentElement;
  const $ = (s, e = document) => e.querySelector(s);
  const $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const dark = matchMedia("(prefers-color-scheme: dark)");
  let still = reduced.matches;
  root.classList.add("js");
  root.classList.toggle("still", still);

  // Attente interrompue par « Figer » : la séquence s'arrête et l'état final est rétabli.
  const stopped = Symbol("figé");
  const wait = ms => new Promise((ok, no) => setTimeout(() => (still ? no(stopped) : ok()), ms));
  const visible = new Set();

  // MARK: Façade perforée
  const holes = $(".holes"), hero = $(".hero");
  let pointer = null, holesStart = performance.now();
  function drawHoles(now) {
    const box = hero.getBoundingClientRect(), ratio = Math.min(devicePixelRatio, 2);
    const w = Math.round(box.width * ratio), h = Math.round(box.height * ratio);
    if (holes.width !== w || holes.height !== h) { holes.width = w; holes.height = h; }
    const g = holes.getContext("2d"), step = 26, css = getComputedStyle(root);
    const base = css.getPropertyValue("--hole"), lit = css.getPropertyValue("--blue");
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, box.width, box.height);
    const front = still ? -1e4 : ((now - holesStart) / 2.2) % 5200;
    for (let row = 0, y = 14; y < box.height; y += step * .87, row++) {
      for (let x = row % 2 ? step / 2 : 0; x < box.width; x += step) {
        const wave = Math.max(0, 1 - Math.abs(Math.hypot(x, y) - front) / 130);
        const near = pointer && !still ? Math.max(0, 1 - Math.hypot(x - pointer.x, y - pointer.y) / 150) : 0;
        const power = Math.max(wave * .75, near);
        g.globalAlpha = power > 0 ? .35 + power * .65 : 1;
        g.fillStyle = power > .02 ? lit : base;
        g.beginPath(); g.arc(x, y, 1.7 + power * 2.6, 0, 7); g.fill();
      }
    }
  }
  hero.addEventListener("pointermove", e => {
    const box = hero.getBoundingClientRect();
    pointer = e.pointerType === "mouse" ? { x: e.clientX - box.left, y: e.clientY - box.top } : null;
  });
  hero.addEventListener("pointerleave", () => { pointer = null; });

  // MARK: Graphiques
  const wave = (t, a, b, c) => a + b * Math.sin(t * .55) + c * Math.sin(t * 1.7 + 1) + c * .6 * Math.sin(t * 3.1);
  const cpuAt = t => wave(t, 32, 11, 8), memAt = t => wave(t * .35, 58, 4, 1.2);
  let clock = 0, shownAt = -1;
  const charts = $$("[data-chart]");
  function drawChart(canvas) {
    const ratio = Math.min(devicePixelRatio, 2), W = canvas.clientWidth, H = canvas.clientHeight;
    if (canvas.width !== Math.round(W * ratio)) { canvas.width = W * ratio; canvas.height = H * ratio; }
    const g = canvas.getContext("2d");
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, W, H);
    g.strokeStyle = "#343942"; g.lineWidth = 1;
    for (const v of [25, 50, 75]) { g.beginPath(); g.moveTo(0, H * (1 - v / 100)); g.lineTo(W, H * (1 - v / 100)); g.stroke(); }
    for (const [at, color] of [[memAt, "#d97a1e"], [cpuAt, "#3d8bff"]]) {
      const y = x => H * (1 - at(clock - (W - 8 - x) / 42) / 100);
      g.beginPath();
      for (let x = 0; x <= W - 8; x += 3) g.lineTo(x, y(x));
      g.strokeStyle = color; g.lineWidth = 2.2; g.lineJoin = "round"; g.stroke();
      g.beginPath(); g.arc(W - 8, y(W - 8), 4, 0, 7); g.fillStyle = color; g.fill();
    }
  }
  function showValues() {
    for (const e of $$("[data-cpu]")) e.textContent = Math.round(cpuAt(clock)) + " %";
    for (const e of $$("[data-mem]")) e.textContent = Math.round(memAt(clock)) + " %";
  }

  let last = 0, running = false;
  function frame(now) {
    const delta = Math.min(now - last, 60); last = now;
    clock += delta / 1000;
    if (visible.has(hero)) drawHoles(now);
    for (const c of charts) if (visible.has(c)) drawChart(c);
    if (clock - shownAt > 1) { shownAt = clock; showValues(); }
    running = !still && !document.hidden && (visible.has(hero) || charts.some(c => visible.has(c)));
    if (running) requestAnimationFrame(frame);
  }
  function start() {
    if (still) { drawHoles(0); charts.forEach(drawChart); showValues(); }
    else if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
  }

  // MARK: Scènes, rejouées tant qu'elles sont visibles
  const labels = { unknown: "État inconnu", pending: "En attente", connected: "Connecté", reachable: "Accessible" };
  const setState = (e, state, text) => { e.dataset.state = state; e.textContent = text ?? labels[state]; };

  const heroStates = $$(".overview .state");
  const heroScene = {
    host: $(".overview"), once: true,
    final() { ["connected", "connected", "reachable"].forEach((s, i) => setState(heroStates[i], s)); },
    async play() {
      heroStates.forEach(e => setState(e, "unknown"));
      await wait(1900);
      for (const [i, end] of ["connected", "connected", "reachable"].entries()) {
        setState(heroStates[i], "pending"); await wait(650); setState(heroStates[i], end); await wait(180);
      }
    },
  };

  const term = $("[data-term]"), nodes = [...term.childNodes].map(n => n.cloneNode(true));
  const termScene = {
    host: term,
    final() { term.replaceChildren(...nodes.map(n => n.cloneNode(true))); },
    async play() {
      const caret = nodes.at(-1).cloneNode();
      term.replaceChildren(caret);
      for (const node of nodes.slice(0, -1)) {
        const copy = node.cloneNode(true);
        if (node.className === "c") {
          copy.textContent = ""; caret.before(copy); await wait(600);
          for (const letter of node.textContent) { copy.textContent += letter; await wait(75); }
          await wait(350);
        } else caret.before(copy);
      }
      await wait(5000);
    },
  };

  const transfer = $("[data-transfer]"), bar = $(".track div", transfer), pct = $("[data-pct]"), added = $("[data-new]");
  const fileScene = {
    host: transfer,
    final() { bar.style.transform = ""; pct.textContent = "Terminé"; added.classList.remove("off"); },
    async play() {
      added.classList.add("off");
      for (let i = 0; i <= 60; i++) {
        bar.style.transform = `scaleX(${i / 60})`;
        pct.textContent = `${Math.round(i / .6)} %, ${(11.4 + Math.sin(i / 5)).toFixed(1).replace(".", ",")} Mo/s`;
        await wait(60);
      }
      this.final(); await wait(4200);
    },
  };

  const sheet = $("[data-sheet]"), service = $("[data-svc]"), go = $(".go", sheet);
  const serviceScene = {
    host: sheet,
    final() { sheet.classList.remove("off"); go.classList.remove("press"); setState(service, "connected", "Actif"); },
    async play() {
      sheet.classList.add("off"); await wait(900);
      sheet.classList.remove("off"); await wait(3000);
      go.classList.add("press"); await wait(180); go.classList.remove("press"); await wait(160);
      sheet.classList.add("off"); setState(service, "pending", "Redémarrage"); await wait(1300);
      setState(service, "connected", "Actif"); await wait(1800);
      sheet.classList.remove("off"); await wait(1500);
    },
  };

  const rows = $$("[data-scan] tbody tr");
  const scanScene = {
    host: $("[data-scan]"),
    final() { rows.forEach(r => r.classList.remove("read")); },
    async play() {
      for (const row of rows) { row.classList.add("read"); await wait(260); row.classList.remove("read"); }
      await wait(3200);
    },
  };

  const scenes = [heroScene, termScene, fileScene, serviceScene, scanScene];
  async function run(scene) {
    if (scene.busy || still || (scene.once && scene.done)) return;
    scene.busy = true;
    try {
      do { await scene.play(); scene.done = true; } while (!scene.once && visible.has(scene.host) && !document.hidden);
    } catch (error) { if (error !== stopped) throw error; }
    scene.final(); scene.busy = false;
    if (!still && visible.has(scene.host) && !scene.once && !document.hidden) run(scene);
  }

  // MARK: Clé d'hôte modifiée
  const key = $("[data-key]"), shown = $("[data-shown]"), known = $("[data-known]").textContent, tryIt = $(".try");
  const other = "SHA256:ExempleFictifW3nB8xK6fUe1HqV7tMr2ZcD9pLyS";
  let turn = 0;
  tryIt.hidden = false;
  tryIt.addEventListener("click", async () => {
    const bad = key.dataset.key !== "bad", target = bad ? other : known, mine = ++turn;
    key.dataset.key = bad ? "bad" : "ok";
    $(".verdict", key).textContent = bad ? "Empreinte différente, connexion bloquée" : "Empreinte reconnue, connexion autorisée";
    tryIt.textContent = bad ? "Rétablir la bonne clé" : "Simuler une clé modifiée";
    const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    try {
      for (let i = 20; i < target.length; i++) {
        const noise = Array.from({ length: target.length - i }, () => alphabet[Math.random() * alphabet.length | 0]).join("");
        shown.textContent = target.slice(0, i) + noise;
        await wait(28);
        if (mine !== turn) return;
      }
    } catch (error) { if (error !== stopped) throw error; }
    if (mine === turn) shown.textContent = target;
  });

  // MARK: Installation. Le lien télécharge l'image lui-même ; le script ne fait qu'ajouter l'animation et le guide.
  const guide = $(".guide"), installs = $$("[data-install]");
  for (const link of installs) {
    link.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || link.classList.contains("docked")) return;
      link.classList.add("docked");
      $("[data-label]", link).textContent = "Téléchargement lancé";
      setTimeout(() => { if (!guide.open) guide.showModal(); }, still ? 0 : 1100);
    });
  }
  guide.addEventListener("close", () => {
    for (const link of installs) { link.classList.remove("docked"); $("[data-label]", link).textContent = "Installer ServerDock"; }
  });
  guide.addEventListener("click", event => { if (event.target === guide) guide.close(); });

  // MARK: Visibilité et bouton
  const watcher = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      isIntersecting ? visible.add(target) : visible.delete(target);
      if (isIntersecting) scenes.filter(s => s.host === target).forEach(run);
    }
    start();
  }, { threshold: .05 });
  [hero, ...charts, ...scenes.map(s => s.host)].forEach(e => watcher.observe(e));

  const reveal = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); reveal.unobserve(e.target); }
  }, { rootMargin: "0px 0px -8% 0px" });
  $$(".reveal, .deck article").forEach(e => reveal.observe(e));

  const button = $(".motion");
  function setStill(value) {
    still = value;
    root.classList.toggle("still", still);
    button.setAttribute("aria-pressed", still);
    if (still) scenes.forEach(s => s.final()); else scenes.filter(s => visible.has(s.host)).forEach(run);
    start();
  }
  // Si macOS demande déjà de réduire les mouvements, le bouton serait sans effet.
  button.hidden = reduced.matches;
  button.addEventListener("click", () => setStill(!still));
  reduced.addEventListener("change", () => { button.hidden = reduced.matches; setStill(reduced.matches); });
  dark.addEventListener("change", start);
  addEventListener("resize", start);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) { start(); scenes.filter(s => visible.has(s.host)).forEach(run); }
  });
})();

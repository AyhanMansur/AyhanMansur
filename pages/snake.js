///i always use ai for javascript codes//
(function () {
  "use strict";

  var canvas = document.getElementById("snakeCanvas");
  if (!canvas) return;
  var ctx = canvas.getContext("2d");

  var COLS = 20;
  var ROWS = 20;
  var CELL = canvas.width / COLS;

  var BASE_INTERVAL = 140;
  var MIN_INTERVAL = 60;
  var SPEEDUP_EVERY = 5;

  var BEST_KEY = "snake-best-score";
  var dir = { x: 1, y: 0 };
  var queuedDir = { x: 1, y: 0 };
  var snake = [];
  var food = null;
  var score = 0;
  var best = 0;
  var interval = BASE_INTERVAL;
  var state = "idle"; // idle | running | paused | over
  var timerId = null;

  var i18n = {
    en: {
      start: "Press an arrow key to start",
      hint: "Arrow keys / WASD to move · Space to pause · R to restart",
      paused: "Paused",
      gameOver: "Game over",
      newRecord: "New best score!",
      play: "Play",
      resume: "Resume",
      retry: "Try again",
      score: "Score",
      best: "Best",
      pause: "Pause",
      resumeBtn: "Resume",
      restart: "Restart"
    },
    fa: {
      start: "برای شروع یک کلید جهت‌نما را بزنید",
      hint: "حرکت با کلیدهای جهت‌نما / WASD · توقف با Space · شروع دوباره با R",
      paused: "توقف‌کرده",
      gameOver: "بازی تمام شد",
      newRecord: "رکورد جدید!",
      play: "بازی",
      resume: "ادامه",
      retry: "دوباره تلاش کن",
      score: "امتیاز",
      best: "بهترین",
      pause: "توقف",
      resumeBtn: "ادامه",
      restart: "شروع دوباره"
    }
  };
  var currentLang = "en";

  function t(key) {
    var d = i18n[currentLang] || i18n.en;
    return d[key] !== undefined ? d[key] : i18n.en[key];
  }

  function readBest() {
    try {
      var v = parseInt(localStorage.getItem(BEST_KEY), 10);
      return isNaN(v) ? 0 : v;
    } catch (e) {
      return 0;
    }
  }
  function writeBest(v) {
    try {
      localStorage.setItem(BEST_KEY, String(v));
    } catch (e) {}
  }

  var els = {
    score: document.getElementById("snakeScore"),
    best: document.getElementById("snakeBest"),
    overlay: document.getElementById("snakeOverlay"),
    overlayTitle: document.getElementById("snakeOverlayTitle"),
    overlayText: document.getElementById("snakeOverlayText"),
    start: document.getElementById("snakeStart"),
    pause: document.getElementById("snakePause"),
    restart: document.getElementById("snakeRestart")
  };

  best = readBest();

  function randomFood() {
    var empty = [];
    var occ = {};
    for (var i = 0; i < snake.length; i++) {
      occ[snake[i].x + "," + snake[i].y] = true;
    }
    for (var y = 0; y < ROWS; y++) {
      for (var x = 0; x < COLS; x++) {
        if (!occ[x + "," + y]) empty.push({ x: x, y: y });
      }
    }
    return empty.length ? empty[Math.floor(Math.random() * empty.length)] : null;
  }

  function resetGame() {
    var cy = Math.floor(ROWS / 2);
    snake = [
      { x: 5, y: cy },
      { x: 4, y: cy },
      { x: 3, y: cy }
    ];
    dir = { x: 1, y: 0 };
    queuedDir = { x: 1, y: 0 };
    score = 0;
    interval = BASE_INTERVAL;
    food = randomFood();
    updateHud();
  }

  function updateHud() {
    if (els.score) els.score.textContent = String(score);
    if (els.best) els.best.textContent = String(best);
  }

  function draw() {
    var w = canvas.width;
    var h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // board background
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--navy") || "#0a1c30";
    ctx.fillRect(0, 0, w, h);

    // grid
    ctx.strokeStyle = "rgba(125, 211, 252, 0.07)";
    ctx.lineWidth = 1;
    for (var gx = 1; gx < COLS; gx++) {
      ctx.beginPath();
      ctx.moveTo(gx * CELL + 0.5, 0);
      ctx.lineTo(gx * CELL + 0.5, h);
      ctx.stroke();
    }
    for (var gy = 1; gy < ROWS; gy++) {
      ctx.beginPath();
      ctx.moveTo(0, gy * CELL + 0.5);
      ctx.lineTo(w, gy * CELL + 0.5);
      ctx.stroke();
    }

    if (food) {
      ctx.fillStyle = "#f4a261";
      ctx.beginPath();
      ctx.arc(
        food.x * CELL + CELL / 2,
        food.y * CELL + CELL / 2,
        CELL * 0.32,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    ctx.fillStyle = "#7dd3fc";
    for (var i = 0; i < snake.length; i++) {
      var s = snake[i];
      var inset = i === 0 ? 1 : 2;
      ctx.fillRect(
        s.x * CELL + inset,
        s.y * CELL + inset,
        CELL - inset * 2,
        CELL - inset * 2
      );
    }
    // head highlight
    if (snake.length) {
      var head = snake[0];
      ctx.fillStyle = "#c3ecff";
      ctx.fillRect(
        head.x * CELL + 1,
        head.y * CELL + 1,
        CELL - 2,
        CELL - 2
      );
    }
  }

  function setOverlay(mode) {
    if (!els.overlay) return;
    var title =
      mode === "over" ? t("gameOver") : mode === "paused" ? t("paused") : t("start");
    if (mode === "over" && score > 0 && score >= best) {
      title = title + " — " + t("newRecord");
    }
    els.overlayTitle.textContent = title;
    els.overlayText.textContent =
      t("hint");
    if (els.start) {
      els.start.textContent =
        mode === "paused" ? t("resume") : mode === "over" ? t("retry") : t("play");
    }
    if (els.pause) {
      els.pause.textContent = mode === "paused" ? t("resumeBtn") : t("pause");
    }
    var show = mode !== "running";
    els.overlay.style.display = show ? "flex" : "none";
  }

  function tick() {
    dir = queuedDir;
    var head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

    // wall collision
    if (head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS) {
      gameOver();
      return;
    }
    // self collision (tail cell is fine when moving, but simple check works)
    for (var i = 0; i < snake.length; i++) {
      if (snake[i].x === head.x && snake[i].y === head.y) {
        gameOver();
        return;
      }
    }

    snake.unshift(head);

    if (food && head.x === food.x && head.y === food.y) {
      score++;
      if (score > best) {
        best = score;
        writeBest(best);
      }
      if (score % SPEEDUP_EVERY === 0 && interval > MIN_INTERVAL) {
        interval = Math.max(MIN_INTERVAL, interval - 8);
      }
      food = randomFood();
      updateHud();
      if (!food) {
        gameOver();
        return;
      }
    } else {
      snake.pop();
    }
    draw();
    scheduleTick();
  }

  function scheduleTick() {
    if (timerId) window.clearTimeout(timerId);
    timerId = window.setTimeout(tick, interval);
  }

  function startGame() {
    resetGame();
    state = "running";
    draw();
    setOverlay("running");
    scheduleTick();
  }

  function pauseGame() {
    if (state !== "running") return;
    state = "paused";
    if (timerId) {
      window.clearTimeout(timerId);
      timerId = null;
    }
    setOverlay("paused");
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "running";
    setOverlay("running");
    scheduleTick();
  }

  function gameOver() {
    state = "over";
    if (timerId) {
      window.clearTimeout(timerId);
      timerId = null;
    }
    draw();
    setOverlay("over");
  }

  function queueDirection(x, y) {
    // prevent 180° reversal
    if (x === -dir.x && y === -dir.y) return;
    queuedDir = { x: x, y: y };
    if (state === "idle") startGame();
  }

  document.addEventListener("keydown", function (e) {
    var k = e.key;
    var handled = true;
    if (k === "ArrowUp" || k === "w" || k === "W") queueDirection(0, -1);
    else if (k === "ArrowDown" || k === "s" || k === "S") queueDirection(0, 1);
    else if (k === "ArrowLeft" || k === "a" || k === "A") queueDirection(-1, 0);
    else if (k === "ArrowRight" || k === "d" || k === "D") queueDirection(1, 0);
    else if (k === " " || k === "p" || k === "P") {
      if (state === "running") pauseGame();
      else if (state === "paused") resumeGame();
      else startGame();
    } else if (k === "r" || k === "R") {
      startGame();
    } else {
      handled = false;
    }
    if (handled) e.preventDefault();
  });

  // touch D-pad
  var dpad = document.querySelectorAll(".snake-dpad-btn");
  dpad.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var d = btn.getAttribute("data-dir");
      if (d === "up") queueDirection(0, -1);
      else if (d === "down") queueDirection(0, 1);
      else if (d === "left") queueDirection(-1, 0);
      else if (d === "right") queueDirection(1, 0);
    });
  });

  // swipe on canvas
  var touchStart = null;
  canvas.addEventListener(
    "touchstart",
    function (e) {
      var t0 = e.touches[0];
      touchStart = { x: t0.clientX, y: t0.clientY };
    },
    { passive: true }
  );
  canvas.addEventListener(
    "touchend",
    function (e) {
      if (!touchStart) return;
      var t0 = e.changedTouches[0];
      var dx = t0.clientX - touchStart.x;
      var dy = t0.clientY - touchStart.y;
      if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
      if (Math.abs(dx) > Math.abs(dy)) queueDirection(dx > 0 ? 1 : -1, 0);
      else queueDirection(0, dy > 0 ? 1 : -1);
      touchStart = null;
    },
    { passive: true }
  );

  if (els.start)
    els.start.addEventListener("click", function () {
      if (state === "paused") resumeGame();
      else startGame();
      this.blur();
    });
  if (els.pause)
    els.pause.addEventListener("click", function () {
      if (state === "running") pauseGame();
      else if (state === "paused") resumeGame();
      else startGame();
      this.blur();
    });
  if (els.restart)
    els.restart.addEventListener("click", function () {
      startGame();
      this.blur();
    });

  // auto-pause when tab hidden
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && state === "running") pauseGame();
  });

  // live sync with site language (site toggles <html lang> and dir)
  function applyLang() {
    currentLang =
      document.documentElement.getAttribute("lang") === "fa" ? "fa" : "en";
    if (state === "idle") setOverlay("idle");
    else if (state === "over") setOverlay("over");
    else if (state === "paused") setOverlay("paused");
    updateHud();
  }
  var langObserver = new MutationObserver(applyLang);
  langObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["lang"]
  });

  // paint idle board
  resetGame();
  draw();
  applyLang();
})();

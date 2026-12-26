///i always use ai for javascript codes//
(function () {
  "use strict";
  var canvas = document.getElementById("duckCanvas");
  if (!canvas) return;
  var ctx = canvas.getContext("2d");
  var COLS = 12;
  var ROWS = 9;
  var CELL_W = canvas.width / COLS;
  var CELL_H = canvas.height / ROWS;
  var duck = { x: 5, y: ROWS - 1 };
  var obstacles = [];
  var score = 0;
  var best = 0;
  var BEST_KEY = "duck-best-score";
  var state = "idle";
  var dropInterval = null;
  var moveDelay = null;

  var i18n = {
    en: {
      start: "Press Play or an arrow key to start",
      hint: "Left / Right to move · Space pauses · R restarts",
      paused: "Paused",
      gameOver: "Game over",
      newRecord: "New best score!",
      play: "Play",
      resume: "Resume",
      retry: "Try again",
      score: "Score",
      best: "Best",
      pause: "Pause"
    },
    fa: {
      start: "برای شروع Play یا کلید جهت‌نما را بزنید",
      hint: "حرکت با چپ / راست · توقف با Space · شروع دوباره با R",
      paused: "توقف",
      gameOver: "بازی تمام شد",
      newRecord: "رکورد جدید!",
      play: "بازی",
      resume: "ادامه",
      retry: "تلاش دوباره",
      score: "امتیاز",
      best: "بهترین",
      pause: "توقف"
    }
  };
  var currentLang = "en";

  function t(key) {
    var d = i18n[currentLang] || i18n.en;
    return d[key] !== undefined ? d[key] : i18n.en[key];
  }

  function readBest() {
    try { return parseInt(localStorage.getItem(BEST_KEY) || "0", 10) || 0; } catch (e) { return 0; }
  }
  function writeBest(value) {
    try { localStorage.setItem(BEST_KEY, String(value)); } catch (e) {}
  }
  best = readBest();

  var els = {
    score: document.getElementById("duckScore"),
    best: document.getElementById("duckBest"),
    overlay: document.getElementById("duckOverlay"),
    overlayTitle: document.getElementById("duckOverlayTitle"),
    overlayText: document.getElementById("duckOverlayText"),
    start: document.getElementById("duckStart"),
    pause: document.getElementById("duckPause"),
    restart: document.getElementById("duckRestart")
  };

  function updateHud() {
    if (els.score) els.score.textContent = String(score);
    if (els.best) els.best.textContent = String(best);
  }

  function resetGame() {
    duck = { x: Math.floor(COLS / 2), y: ROWS - 1 };
    obstacles = [];
    score = 0;
    updateHud();
    draw();
  }

  function spawnObstacle() {
    var x = Math.floor(Math.random() * COLS);
    obstacles.push({ x: x, y: 0, speed: 1 });
  }

  function draw() {
    var w = canvas.width;
    var h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#0a1c30";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(125, 211, 252, 0.07)";
    ctx.lineWidth = 1;
    for (var gx = 1; gx < COLS; gx++) {
      ctx.beginPath();
      ctx.moveTo(gx * CELL_W + 0.5, 0);
      ctx.lineTo(gx * CELL_W + 0.5, h);
      ctx.stroke();
    }
    for (var gy = 1; gy < ROWS; gy++) {
      ctx.beginPath();
      ctx.moveTo(0, gy * CELL_H + 0.5);
      ctx.lineTo(w, gy * CELL_H + 0.5);
      ctx.stroke();
    }
    ctx.fillStyle = "#f4a261";
    ctx.beginPath();
    ctx.arc(duck.x * CELL_W + CELL_W / 2, duck.y * CELL_H + CELL_H / 2, CELL_W * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#071d18";
    ctx.beginPath();
    ctx.arc(duck.x * CELL_W + CELL_W * 0.62, duck.y * CELL_H + CELL_H * 0.38, Math.max(1.5, CELL_W * 0.08), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e74c3c";
    for (var i = 0; i < obstacles.length; i++) {
      var obstacle = obstacles[i];
      ctx.fillRect(obstacle.x * CELL_W + 2, obstacle.y * CELL_H + 2, CELL_W - 4, CELL_H - 4);
    }
  }

  function gameOver() {
    state = "over";
    if (dropInterval) clearInterval(dropInterval);
    if (moveDelay) clearTimeout(moveDelay);
    dropInterval = null;
    moveDelay = null;
    if (score > best) {
      best = score;
      writeBest(best);
    }
    updateHud();
    setOverlay("over");
    draw();
  }

  function tick() {
    for (var i = obstacles.length - 1; i >= 0; i--) {
      var obstacle = obstacles[i];
      obstacle.y += obstacle.speed;
      if (obstacle.y >= ROWS) {
        obstacles.splice(i, 1);
        score += 1;
        if (score > best) {
          best = score;
          writeBest(best);
        }
      } else if (obstacle.y === duck.y && obstacle.x === duck.x) {
        gameOver();
        return;
      }
    }
    if (Math.random() < 0.35) spawnObstacle();
    updateHud();
    draw();
  }

  function setOverlay(mode) {
    if (!els.overlay) return;
    var title = mode === "over" ? t("gameOver") : mode === "paused" ? t("paused") : t("start");
    if (mode === "over" && score > 0 && score === best) {
      title = title + " — " + t("newRecord");
    }
    els.overlayTitle.textContent = title;
    els.overlayText.textContent = t("hint");
    if (els.start) {
      els.start.textContent = mode === "paused" ? t("resume") : mode === "over" ? t("retry") : t("play");
    }
    if (els.pause) {
      els.pause.textContent = mode === "paused" ? t("resume") : t("pause");
    }
    els.overlay.style.display = mode === "running" ? "none" : "flex";
  }

  function startGame() {
    resetGame();
    state = "running";
    setOverlay("running");
    if (dropInterval) clearInterval(dropInterval);
    dropInterval = setInterval(tick, 220);
  }

  function pauseGame() {
    if (state !== "running") return;
    state = "paused";
    if (dropInterval) clearInterval(dropInterval);
    dropInterval = null;
    setOverlay("paused");
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "running";
    if (!dropInterval) dropInterval = setInterval(tick, 220);
    setOverlay("running");
  }

  function queueDirection(dx) {
    if (state === "idle" || state === "over") {
      startGame();
      return;
    }
    if (state !== "running") return;
    var nextX = duck.x + dx;
    if (nextX < 0 || nextX >= COLS) return;
    duck.x = nextX;
    draw();
  }

  document.addEventListener("keydown", function (event) {
    var key = event.key;
    var handled = true;
    if (key === "ArrowLeft" || key === "a" || key === "A") queueDirection(-1);
    else if (key === "ArrowRight" || key === "d" || key === "D") queueDirection(1);
    else if (key === " " || key === "p" || key === "P") {
      if (state === "running") pauseGame();
      else if (state === "paused") resumeGame();
      else startGame();
    } else if (key === "r" || key === "R") startGame();
    else handled = false;
    if (handled) event.preventDefault();
  });

  var dpadButtons = document.querySelectorAll(".duck-dpad-btn");
  dpadButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      var direction = button.getAttribute("data-dir");
      if (direction === "left") queueDirection(-1);
      else if (direction === "right") queueDirection(1);
      else if (direction === "pause") {
        if (state === "running") pauseGame();
        else if (state === "paused") resumeGame();
        else startGame();
      }
    });
  });

  var touchStart = null;
  canvas.addEventListener("touchstart", function (event) {
    touchStart = { x: event.touches[0].clientX, y: event.touches[0].clientY };
  }, { passive: true });
  canvas.addEventListener("touchend", function (event) {
    if (!touchStart) return;
    var touch = event.changedTouches[0];
    var dx = touch.clientX - touchStart.x;
    var dy = touch.clientY - touchStart.y;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) >= 12) queueDirection(dx > 0 ? 1 : -1);
    else if (Math.abs(dy) >= 12) {
      if (state === "running") pauseGame();
      else if (state === "paused") resumeGame();
      else startGame();
    }
    touchStart = null;
  }, { passive: true });

  if (els.start) {
    els.start.addEventListener("click", function () {
      if (state === "paused") resumeGame();
      else startGame();
      this.blur();
    });
  }
  if (els.pause) {
    els.pause.addEventListener("click", function () {
      if (state === "running") pauseGame();
      else if (state === "paused") resumeGame();
      else startGame();
      this.blur();
    });
  }
  if (els.restart) {
    els.restart.addEventListener("click", function () {
      startGame();
      this.blur();
    });
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden && state === "running") pauseGame();
  });

  function applyLang() {
    currentLang = document.documentElement.getAttribute("lang") === "fa" ? "fa" : "en";
    if (state === "idle") setOverlay("idle");
    else if (state === "over") setOverlay("over");
    else if (state === "paused") setOverlay("paused");
    updateHud();
  }
  var langObserver = new MutationObserver(applyLang);
  langObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  resetGame();
  setOverlay("idle");
  applyLang();
})();


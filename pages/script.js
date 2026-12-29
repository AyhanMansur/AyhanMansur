///i always use ai for javascript codes//
(function () {
  "use strict";

  var christmasThemeTimer = null;
  var CHRISTMAS_THEME_STORAGE_KEY = "christmas-theme-mode";

  function isChristmasSeason(date) {
    var month = date.getMonth() + 1;
    var day = date.getDate();
    return month === 12 || (month === 1 && day <= 31);
  }

  function applyChristmasTheme() {
    var now = new Date();
    var inSeason = isChristmasSeason(now);
    var mode = null;

    try {
      mode = localStorage.getItem(CHRISTMAS_THEME_STORAGE_KEY);
    } catch (error) {}

    if (!inSeason) {
      try {
        localStorage.removeItem(CHRISTMAS_THEME_STORAGE_KEY);
      } catch (error) {}
      mode = null;
    }

    var christmasEnabled = inSeason && mode !== "default";
    document.body.classList.toggle("christmas", christmasEnabled);
    document.body.dataset.theme = christmasEnabled ? "christmas" : "default";

    var themeToggle = document.getElementById("themeToggle");
    if (themeToggle) {
      themeToggle.hidden = !inSeason;
      themeToggle.innerHTML = '<svg class="icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 2 5 6h-3l4 5h-3l4 6H5l4-6H6l4-5H7z"/><path d="M12 19v3"/><path d="M8 22h8"/></svg>';
      themeToggle.setAttribute("aria-label", christmasEnabled ? "Switch to default theme" : "Switch to Christmas theme");
      themeToggle.setAttribute("aria-pressed", christmasEnabled ? "true" : "false");
    }

    if (christmasThemeTimer !== null) window.clearTimeout(christmasThemeTimer);
    var nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    christmasThemeTimer = window.setTimeout(applyChristmasTheme, nextMidnight.getTime() - now.getTime() + 100);
  }

  applyChristmasTheme();
  var themeToggle = document.getElementById("themeToggle");
  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      var christmasEnabled = document.body.classList.contains("christmas");
      try {
        localStorage.setItem(CHRISTMAS_THEME_STORAGE_KEY, christmasEnabled ? "default" : "christmas");
      } catch (error) {}
      applyChristmasTheme();
    });
  }
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) applyChristmasTheme();
  });

  const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
  const isLowPower = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const isMobile = window.innerWidth < 768 || isTouch;

  const navToggle = document.getElementById("navToggle"),
    navLinks = document.getElementById("navLinks"),
    navOverlay = document.getElementById("navOverlay");
  function openNav() {
    navLinks.classList.add("open");
    navOverlay.classList.add("active");
    navToggle.classList.add("active");
    navToggle.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
  }
  function closeNav() {
    navLinks.classList.remove("open");
    navOverlay.classList.remove("active");
    navToggle.classList.remove("active");
    navToggle.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
  }
  navToggle.addEventListener("click", () => {
    navToggle.getAttribute("aria-expanded") === "true" ? closeNav() : openNav();
  });
  navOverlay.addEventListener("click", closeNav);
  document
    .querySelectorAll(".nav-links a")
    .forEach((l) => l.addEventListener("click", closeNav));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeNav();
  });

  const typingText =
    document.getElementById("typingText") || document.createElement("span");
  const hasTyping = !!document.getElementById("typingText");
  const rolesByLang = {
    en: [
      "Python Developer",
      "Frontend Developer",
      "Software Builder",
      "AI Tool Enthusiast",
    ],
    fa: [
      "توسعه‌دهنده پایتون",
      "توسعه‌دهنده فرانت‌اند",
      "سازنده نرم‌افزار",
      "علاقه‌مند به ابزارهای هوش مصنوعی",
    ],
  };
  let roles = rolesByLang.en,
    roleIndex = 0,
    charIndex = 0,
    isDeleting = false,
    typingTimeout = null;
  const typeSpeed = isMobile ? 95 : 75,
    deleteSpeed = isMobile ? 48 : 38,
    pause = isMobile ? 1800 : 1600;
  let heroVisible = true;
  const heroEl = document.getElementById("hero");
  if ("IntersectionObserver" in window && heroEl) {
    new IntersectionObserver((es) => {
      heroVisible = es[0].isIntersecting;
    }).observe(heroEl);
  }
  function typeEffect() {
    if (!heroVisible) {
      typingTimeout = setTimeout(typeEffect, 500);
      return;
    }
    const current = roles[roleIndex];
    if (isDeleting) {
      typingText.textContent = current.substring(0, charIndex - 1);
      charIndex--;
      if (charIndex === 0) {
        isDeleting = false;
        roleIndex = (roleIndex + 1) % roles.length;
        typingTimeout = setTimeout(typeEffect, 350);
        return;
      }
      typingTimeout = setTimeout(typeEffect, deleteSpeed);
    } else {
      typingText.textContent = current.substring(0, charIndex + 1);
      charIndex++;
      if (charIndex === current.length) {
        isDeleting = true;
        typingTimeout = setTimeout(typeEffect, pause);
        return;
      }
      typingTimeout = setTimeout(typeEffect, typeSpeed);
    }
  }
  function restartTyping(lang) {
    roles = rolesByLang[lang] || rolesByLang.en;
    roleIndex = 0;
    charIndex = 0;
    isDeleting = false;
    clearTimeout(typingTimeout);
    if (!isLowPower && hasTyping) typeEffect();
    else typingText.textContent = roles[0];
  }
  if (!isLowPower && hasTyping) typeEffect();
  else {
    typingText.textContent = roles[0];
    if (hasTyping)
      document.getElementById("typingCursor").style.display = "none";
  }

  const isIOS =
    /iP(hone|ad|od)/.test(navigator.platform) ||
    (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));

  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const ro = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("visible");
            ro.unobserve(en.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" },
    );
    reveals.forEach((el) => ro.observe(el));
  } else reveals.forEach((el) => el.classList.add("visible"));

  const backBtn = document.getElementById("backToTop");
  if (backBtn) {
    let st = false;
    let lastShow = false;
    window.addEventListener(
      "scroll",
      () => {
        if (!st) {
          st = true;
          requestAnimationFrame(() => {
            const show = window.scrollY > 500;
            if (show !== lastShow) {
              lastShow = show;
              backBtn.classList.toggle("visible", show);
            }
            st = false;
          });
        }
      },
      { passive: true },
    );
    backBtn.addEventListener("click", () =>
      window.scrollTo({ top: 0, behavior: isIOS ? "auto" : "smooth" }),
    );
  }

  const translations = {
    en: {
      "nav.home": "Home",
      "nav.about": "About",
      "nav.skills": "Skills",
      "nav.projects": "Projects",
      "nav.contact": "Contact",
      "nav.snake": "Games",
      "snake.fig": "Fig. 06 — Play",
      "snake.title": 'Snake <span class="accent">Game</span>',
      "snake.subtitle": "Classic arcade gameplay — eat, grow, and survive the walls.",
      "snake.score": "Score",
      "snake.best": "Best",
      "snake.pause": "Pause",
      "snake.restart": "Restart",
      "snake.start": "Press an arrow key to start",
      "snake.hint": "Arrow keys / WASD to move · Space to pause · R to restart",
      "snake.play": "Play",
      "snake.keys": "Move with Arrow keys or WASD · Space pauses · R restarts",
"games.fig": "Fig. 06 — Play",
      "games.title": 'Pick a <span class="accent">Game</span>',
      "games.subtitle": "Two arcade games. Choose your arena and play.",
      "games.back": "All games",
      "games.note": "On every game page: Arrow keys / WASD to move · Space to pause · R to restart.",
      "game.play": "Play",
      "game.snake.title": "Snake",
      "game.snake.desc": "Classic arcade gameplay — eat, grow, and survive the walls.",
      "game.duck.title": "Duck Dodge",
      "game.duck.desc": "Dodge the falling blocks. Every block that clears scores a point.",
      "duck.fig": "Fig. 07 — Dodge",
      "duck.title": 'Duck <span class="accent">Dodge</span>',
      "duck.subtitle": "Dodge the falling blocks. Every block that clears scores a point.",
      "duck.score": "Score",
      "duck.best": "Best",
      "duck.pause": "Pause",
      "duck.restart": "Restart",
      "duck.start": "Press Play or an arrow key to start",
      "duck.hint": "Left / Right to move · Space to pause · R to restart",
      "duck.play": "Play",
      "duck.keys": "Move with Arrow keys or A / D · Space pauses · R restarts",
      "hero.badge": "Developer Profile",
      "hero.description":
        "I build practical software projects with Python and web technologies, from automation tools and terminal applications to responsive websites and AI-powered utilities.",
      "hero.viewProjects": "View projects",
      "hero.hireMe": "Hire me",
      "about.fig": "Fig. 01 — Profile",
      "about.title": "Python &amp; Frontend Developer",
      "about.subtitle":
        "I build software tools, command-line applications, and responsive web interfaces, with Python as my strongest programming language.",
      "about.p1":
        "I'm a developer and technology enthusiast who enjoys learning by building real projects. I'm highly proficient in <strong>Python</strong> and have completed Python training with a certificate. I have a strong foundation in <strong>HTML and CSS</strong>, and I'm currently learning <strong>JavaScript</strong> to expand my frontend skills. I also use <strong>Bash</strong> and <strong>Docker</strong> in practical projects.",
      "about.p2":
        "I enjoy turning ideas into working tools, exploring existing solutions, and combining technologies to build useful projects. I also use AI development tools when they help me research, compare approaches, or speed up implementation.",
      "about.journey": "How I Work",
      "about.t1title": "Build",
      "about.t1desc":
        "Turn ideas into practical projects and working prototypes.",
      "about.t2title": "Research",
      "about.t2desc":
        "Compare documentation, examples, and existing solutions.",
      "about.t3title": "Improve",
      "about.t3desc":
        "Test, refine, and keep learning through hands-on development.",
      "skills.fig": "Fig. 03 — Toolkit",
      "skills.title": "Skills &amp; technologies",
      "skills.subtitle": "Technologies I use, practice, and continue to learn.",
      "skills.python": "Strong proficiency · Certificate",
      "skills.web": "Strong foundation in frontend structure and styling",
      "skills.js": "Currently learning and building with JavaScript",
      "skills.bash": "Used for scripting and command-line workflows",
      "skills.docker": "Used in project setup and deployment workflows",
      "skills.linux": "Basic hands-on experience, including Kali Linux on WSL",
      "skills.git": "Version control and publishing open-source projects",
      "skills.ai":
        "Use AI tools for research, iteration, and selected implementation tasks",
      "project.agent":
        "An AI-powered terminal agent with streaming responses, multiple model-provider options, conversation history, and built-in tools for everyday terminal tasks. Developed primarily by me, with AI-assisted implementation of local-model support.",
      "project.direct":
        "A multi-panel configuration tool for 3x-ui, Pasarguard, and Marzban. Integrates my earlier scanner project with panel-management and configuration workflows. Based on pdnczone/3x-ui-pro-configs, with additional integration and modifications.",
      "project.scanner":
        "A Python utility for scanning IP ranges and checking candidate endpoints, designed for practical use in Linux and Termux environments.",
      "project.railway":
        "A project exploring deployment of a 3x-ui / Xray-core-based panel on Railway without managing a traditional VPS, using Docker and shell scripts.",
      "project.mirror":
        "A GitHub Pages website that organizes and presents shell-script resources collected from different public repositories, using HTML, CSS, and JavaScript.",
      "project.downwib":
        "A web platform project for presenting software downloads across desktop and mobile operating systems.",
      "project.aura":
        "A Persian, responsive freelancer finance dashboard for tracking income, expenses, clients, projects, transactions, and monthly reports, with Jalali calendar support and server synchronization.",
      "project.chat":
        "A chat application project. Explore the repository for its current implementation and features.",
      "projects.fig": "Fig. 04 — Repositories",
      "projects.title": "Projects",
      "projects.subtitle":
        "Tools and utilities I've built, from scanners to chat and web apps.",
      "contact.fig": "Fig. 05 — Contact",
      "contact.title": "Contact",
      "contact.subtitle": "Reach out via any of the channels below.",
      "contact.email": "Email",
      "footer.text":
        '&copy; 2026 Ayhan Mansur. Built with <span class="heart">&hearts;</span> and code.',
      "meta.title":
        "Ayhan Mansur | Python Developer &amp; Frontend Developer (HTML/CSS/JS/Bash)",
    },
    fa: {
      "nav.home": "خانه",
      "nav.about": "درباره",
      "nav.skills": "مهارت‌ها",
      "nav.projects": "پروژه‌ها",
      "nav.contact": "تماس",
      "nav.snake": "بازی‌ها",
      "snake.fig": "شکل ۰۶ — بازی",
      "snake.title": 'بازی <span class="accent">اژدها</span>',
      "snake.subtitle": "بازی آرکید کلاسیک — غذا بخور، بزرگ شو و از دیوارها نزن.",
      "snake.score": "امتیاز",
      "snake.best": "بهترین",
      "snake.pause": "توقف",
      "snake.restart": "شروع دوباره",
      "snake.start": "برای شروع یک کلید جهت‌نما را بزنید",
      "snake.hint": "حرکت با کلیدهای جهت‌نما / WASD · توقف با Space · شروع دوباره با R",
      "snake.play": "بازی",
      "snake.keys": "حرکت با کلیدهای جهت‌نما یا WASD · توقف با Space · شروع دوباره با R",
"games.fig": "شکل ۰۶ — بازی",
      "games.title": 'یک <span class="accent">بازی</span> انتخاب کن',
      "games.subtitle": "دو بازی آرکید. میدان خودت را انتخاب کن و بازی کن.",
      "games.back": "همه بازی‌ها",
      "games.note": "در هر صفحه بازی: کلیدهای جهت‌نما / WASD برای حرکت · Space برای توقف · R برای شروع دوباره.",
      "game.play": "بازی",
      "game.snake.title": "اژدها",
      "game.snake.desc": "بازی آرکید کلاسیک — غذا بخور، بزرگ شو و از دیوارها نزن.",
      "game.duck.title": "اردک داج",
      "game.duck.desc": "از بلوک‌های فرودانده فرار کن. هر بلوکی که رد شود یک امتیاز می‌دهد.",
      "duck.fig": "شکل ۰۷ — فرار",
      "duck.title": 'اردک <span class="accent">داج</span>',
      "duck.subtitle": "از بلوک‌های فرودانده فرار کن. هر بلوکی که رد شود یک امتیاز می‌دهد.",
      "duck.score": "امتیاز",
      "duck.best": "بهترین",
      "duck.pause": "توقف",
      "duck.restart": "شروع دوباره",
      "duck.start": "برای شروع، Play یا کلید جهت‌نما را بزنید",
      "duck.hint": "حرکت با چپ / راست · توقف با Space · شروع دوباره با R",
      "duck.play": "بازی",
      "duck.keys": "حرکت با کلیدهای جهت‌نما یا A / D · توقف با Space · شروع دوباره با R",
      "hero.badge": "پروفایل توسعه‌دهنده",
      "hero.description":
        "با Python و فناوری‌های وب پروژه‌های کاربردی می‌سازم؛ از ابزارهای اتوماسیون و برنامه‌های ترمینالی تا وب‌سایت‌های واکنش‌گرا و ابزارهای مجهز به هوش مصنوعی.",
      "hero.viewProjects": "مشاهده پروژه‌ها",
      "hero.hireMe": "ارتباط با من",
      "about.fig": "شکل ۰۱ — پروفایل",
      "about.title": "توسعه‌دهنده Python و فرانت‌اند",
      "about.subtitle":
        "ابزارهای نرم‌افزاری، برنامه‌های خط فرمان و رابط‌های وب واکنش‌گرا می‌سازم و زبان اصلی برنامه‌نویسی من Python است.",
      "about.p1":
        "من توسعه‌دهنده‌ای علاقه‌مند به فناوری هستم و از یادگیری از طریق ساخت پروژه‌های واقعی لذت می‌برم. در <strong>Python</strong> مهارت بالایی دارم و گواهی آموزش پایتون دریافت کرده‌ام. در <strong>HTML و CSS</strong> پایهٔ قوی دارم و در حال یادگیری <strong>JavaScript</strong> هستم. همچنین در پروژه‌های عملی از <strong>Bash</strong> و <strong>Docker</strong> استفاده می‌کنم.",
      "about.p2":
        "از تبدیل ایده‌ها به ابزارهای قابل استفاده، بررسی راه‌حل‌های موجود و ترکیب فناوری‌ها برای ساخت پروژه‌های مفید لذت می‌برم. همچنین هرجا مفید باشد از ابزارهای هوش مصنوعی برای تحقیق، مقایسهٔ راه‌حل‌ها و سرعت‌دادن به پیاده‌سازی کمک می‌گیرم.",
      "about.journey": "روش کار من",
      "about.t1title": "ساختن",
      "about.t1desc":
        "تبدیل ایده‌ها به پروژه‌های کاربردی و نمونه‌های قابل اجرا.",
      "about.t2title": "تحقیق",
      "about.t2desc": "بررسی مستندات، نمونه‌کدها و راه‌حل‌های موجود.",
      "about.t3title": "بهبود",
      "about.t3desc": "آزمایش، اصلاح و ادامهٔ یادگیری از طریق توسعهٔ عملی.",
      "skills.fig": "شکل ۰۳ — ابزارها",
      "skills.title": "مهارت‌ها و فناوری‌ها",
      "skills.subtitle":
        "فناوری‌هایی که استفاده می‌کنم، تمرین می‌کنم و همچنان در حال یادگیری آن‌ها هستم.",
      "skills.python": "تسلط بالا · دارای گواهی پایتون",
      "skills.web": "پایهٔ قوی در ساختار و طراحی رابط کاربری وب",
      "skills.js": "در حال یادگیری و ساخت پروژه با JavaScript",
      "skills.bash": "استفاده در اسکریپت‌نویسی و کارهای خط فرمان",
      "skills.docker": "استفاده در راه‌اندازی و استقرار پروژه‌ها",
      "skills.linux": "تجربهٔ عملی پایه، از جمله Kali Linux روی WSL",
      "skills.git": "کنترل نسخه و انتشار پروژه‌های متن‌باز",
      "skills.ai":
        "استفاده از ابزارهای هوش مصنوعی برای تحقیق، بهبود و بخشی از پیاده‌سازی‌ها",
      "project.agent":
        "یک ایجنت هوش مصنوعی برای ترمینال با پاسخ‌دهی جریانی، پشتیبانی از چند ارائه‌دهندهٔ مدل، تاریخچهٔ گفتگو و ابزارهای داخلی برای کارهای روزمرهٔ ترمینال. توسعهٔ اصلی پروژه توسط من انجام شده و پیاده‌سازی پشتیبانی از مدل محلی با کمک هوش مصنوعی انجام شده است.",
      "project.direct":
        "ابزاری برای کار با پنل‌های 3x-ui، Pasarguard و Marzban که اسکنر قبلی من را با روندهای مدیریت پنل و نصب کانفیگ یکپارچه می‌کند. این پروژه بر پایهٔ pdnczone/3x-ui-pro-configs ساخته شده و شامل یکپارچه‌سازی‌ها و تغییرات تکمیلی است.",
      "project.scanner":
        "ابزار پایتونی برای اسکن محدوده‌های IP و بررسی آدرس‌های کاندید، با هدف استفادهٔ عملی در محیط‌های لینوکس و ترموکس.",
      "project.railway":
        "پروژه‌ای برای بررسی استقرار پنل مبتنی بر 3x-ui و Xray-core روی Railway بدون مدیریت VPS سنتی، با استفاده از Docker و اسکریپت‌های Shell.",
      "project.mirror":
        "وب‌سایتی مبتنی بر GitHub Pages برای مرتب‌سازی و نمایش منابع اسکریپت‌های Shell که از مخزن‌های عمومی مختلف گردآوری شده‌اند؛ ساخته‌شده با HTML، CSS و JavaScript.",
      "project.downwib":
        "پروژه‌ای تحت وب برای نمایش و ارائهٔ دانلود نرم‌افزارها در سیستم‌عامل‌های دسکتاپ و موبایل.",
      "project.aura":
        "داشبورد مالی فارسی و واکنش‌گرا برای فریلنسرها جهت ثبت درآمد، هزینه، مشتری، پروژه، تراکنش و گزارش‌های ماهانه با تقویم جلالی و همگام‌سازی روی سرور.",
      "project.chat":
        "پروژهٔ یک اپلیکیشن چت. برای مشاهدهٔ پیاده‌سازی و قابلیت‌های فعلی، مخزن آن را ببینید.",
      "projects.fig": "شکل ۰۴ — مخزن‌ها",
      "projects.title": "پروژه‌های من",
      "projects.subtitle": "ابزارهایی که ساختم، از اسکنر تا اپ‌های چت و وب.",
      "contact.fig": "شکل ۰۵ — تماس",
      "contact.title": "در ارتباط باشیم",
      "contact.subtitle":
        "از هر کدوم از راه‌های زیر می‌تونی باهام در ارتباط باشی.",
      "contact.email": "ایمیل",
      "footer.text":
        '&copy; ۲۰۲۶ آیهان منصور. ساخته‌شده با <span class="heart">&hearts;</span> و کد.',
      "meta.title": "آیهان منصور | توسعه‌دهنده Python و فرانت‌اند",
    },
  };

  const langToggle = document.getElementById("langToggle");
  let faFontLoaded = false;
  function loadFaFont() {
    if (faFontLoaded) return;
    faFontLoaded = true;
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href =
      "https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;600;700&display=swap";
    document.head.appendChild(l);
  }
  function applyLanguage(lang) {
    if (lang === "fa") loadFaFont();
    const dict = translations[lang] || translations.en;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
    langToggle.textContent = lang === "fa" ? "EN" : "FA";
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const k = el.getAttribute("data-i18n");
      if (dict[k] !== undefined) el.textContent = dict[k];
    });
    document.querySelectorAll("[data-i18n-html]").forEach((el) => {
      const k = el.getAttribute("data-i18n-html");
      if (dict[k] !== undefined) el.innerHTML = dict[k];
    });
    if (dict["meta.title"] && document.body.dataset.page === "home")
      document.title = dict["meta.title"].replace(/&amp;/g, "&");
    restartTyping(lang);
  }
  let currentLang = "en";
  try {
    if (localStorage.getItem("lang") === "fa") currentLang = "fa";
  } catch (e) {}
  if (currentLang === "fa") applyLanguage("fa");
  langToggle.addEventListener("click", () => {
    currentLang = currentLang === "fa" ? "en" : "fa";
    try {
      localStorage.setItem("lang", currentLang);
    } catch (e) {}
    applyLanguage(currentLang);
  });
})();

  /* SCROLL EFFECTS (Progress & Directional Nav) */
  (function () {
    const progress = document.createElement("div");
    progress.className = "scroll-progress";
    document.body.appendChild(progress);

    let lastScroll = 0;
    const nav = document.querySelector(".navbar");

    window.addEventListener("scroll", () => {
      const winScroll = document.body.scrollTop || document.documentElement.scrollTop;
      const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const scrolled = (winScroll / height) * 100;
      progress.style.width = scrolled + "%";

      const currentScroll = window.pageYOffset;
      if (currentScroll <= 0) {
        nav.classList.remove("nav--hidden");
      } else if (currentScroll > lastScroll && !nav.classList.contains("nav--hidden") && currentScroll > 100) {
        nav.classList.add("nav--hidden");
      } else if (currentScroll < lastScroll && nav.classList.contains("nav--hidden")) {
        nav.classList.remove("nav--hidden");
      }
      lastScroll = currentScroll;
    }, { passive: true });
  })();
  

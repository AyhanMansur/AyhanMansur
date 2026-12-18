(function () {
  "use strict";
  var USE_GITHUB_CARD = false;
  var TTL = 12 * 60 * 60 * 1000;
  var KEY = "projectImages";
  var BAD =
    /shields\.io|badge|komarev|skillicons|img\.shields|travis-ci|codecov|github\.com\/[^\/]+\/[^\/]+\/(actions|workflows)|visitor|counter|capsule-render|readme-typing|githubusercontent\.com\/ayhanmansur\/ayhanmansur\/main\/profiles/i;
  var IMG_EXT = /\.(png|jpe?g|gif|webp|avif|svg)(\?|#|$)/i;
  var NAME_HINT =
    /(preview|screenshot|screen|banner|cover|demo|thumbnail|thumb|social|og|logo|hero|poster)/i;

  var grid = document.querySelector("#projects .proj-grid");
  var head = document.querySelector("#projects .sec-head");
  if (!grid || !head) return;

  var T = {
    en: {
      on: "Project images: ON",
      off: "Project images: OFF",
      alt: "Image from the {n} repository on GitHub",
    },
    fa: {
      on: "تصاویر پروژه‌ها: روشن",
      off: "تصاویر پروژه‌ها: خاموش",
      alt: "تصویر مخزن {n} در گیت‌هاب",
    },
  };
  var enabled = true;
  try {
    if (localStorage.getItem(KEY) === "off") enabled = false;
  } catch (e) {}

  function cacheGet(k) {
    try {
      var v = JSON.parse(localStorage.getItem("projImg:" + k));
      if (v && Date.now() - v.t < TTL) return v;
    } catch (e) {}
    return null;
  }
  function cacheSet(k, url) {
    try {
      localStorage.setItem(
        "projImg:" + k,
        JSON.stringify({ u: url, t: Date.now() }),
      );
    } catch (e) {}
  }

  function rawUrl(owner, repo, path) {
    return (
      "https://raw.githubusercontent.com/" +
      owner +
      "/" +
      repo +
      "/HEAD/" +
      path.replace(/^\.?\//, "")
    );
  }
  function absolutize(src, owner, repo) {
    src = src.trim().replace(/^<|>$/g, "");
    if (/^\/\//.test(src)) return "https:" + src;
    if (/^https?:\/\//i.test(src)) {
      var m = src.match(
        /^https:\/\/github\.com\/([^\/]+)\/([^\/]+)\/(?:blob|raw)\/([^\/]+)\/(.+?)(\?.*)?$/,
      );
      if (m)
        return (
          "https://raw.githubusercontent.com/" +
          m[1] +
          "/" +
          m[2] +
          "/" +
          m[3] +
          "/" +
          m[4]
        );
      return src;
    }
    if (/^data:/i.test(src)) return null;
    return rawUrl(owner, repo, src);
  }
  function firstReadmeImage(md, owner, repo) {
    var found = [];
    var re =
        /!\[[^\]]*\]\(\s*(<[^>]+>|[^)\s]+)[^)]*\)|<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi,
      m;
    while ((m = re.exec(md))) found.push(m[1] || m[2]);
    for (var i = 0; i < found.length; i++) {
      var u = absolutize(found[i], owner, repo);
      if (!u || BAD.test(u)) continue;
      if (
        IMG_EXT.test(u) ||
        /github\.com\/user-attachments\/assets\//.test(u) ||
        /user-images\.githubusercontent\.com/.test(u)
      )
        return u;
    }
    return null;
  }

  function getJson(url) {
    return fetch(url, {
      headers: { Accept: "application/vnd.github+json" },
    }).then(function (r) {
      if (r.status === 404) return { missing: true };
      if (!r.ok) throw new Error("github " + r.status);
      return r.json();
    });
  }
  function getReadme(owner, repo) {
    // raw.githubusercontent.com has no API rate limit, so the README is read from there
    var names = ["README.md", "readme.md", "Readme.md", "README.MD"],
      i = 0;
    function next() {
      if (i >= names.length) return Promise.resolve("");
      return fetch(rawUrl(owner, repo, names[i++])).then(function (r) {
        return r.ok ? r.text() : next();
      });
    }
    return next();
  }

  function resolve(owner, repo) {
    return getReadme(owner, repo)
      .then(function (md) {
        return firstReadmeImage(md, owner, repo);
      })
      .then(function (u) {
        if (u) return u;
        var api = "https://api.github.com/repos/" + owner + "/" + repo;
        return getJson(api + "/contents/").then(function (list) {
          if (!Array.isArray(list)) return null;
          var imgs = list.filter(function (f) {
            return f.type === "file" && IMG_EXT.test(f.name) && f.download_url;
          });
          var hit =
            imgs.filter(function (f) {
              return NAME_HINT.test(f.name);
            })[0] || null;
          return hit ? hit.download_url : null;
        });
      });
  }

  var items = [];
  Array.prototype.forEach.call(grid.querySelectorAll(".proj"), function (card) {
    var link = card.querySelector('a[href*="github.com/"]');
    var m = link && link.href.match(/github\.com\/([^\/]+)\/([^\/?#]+)/);
    if (!m) return;
    var fig = document.createElement("figure");
    fig.className = "proj-img";
    fig.hidden = true;
    var img = document.createElement("img");
    img.width = 1200;
    img.height = 600;
    img.decoding = "async";
    img.loading = "lazy";
    img.addEventListener("error", function () {
      fig.classList.add("failed");
    });
    fig.appendChild(img);
    card.insertBefore(fig, card.firstChild);
    items.push({
      card: card,
      fig: fig,
      img: img,
      owner: m[1],
      repo: m[2],
      url: undefined,
      started: false,
    });
  });
  if (!items.length) return;

  var btn = document.createElement("button");
  btn.type = "button";
  btn.className = "proj-toggle";
  head.appendChild(btn);

  function lang() {
    return document.documentElement.lang === "fa" ? "fa" : "en";
  }

  function show(it) {
    var t = T[lang()];
    it.img.alt = t.alt.replace("{n}", it.repo);
    it.fig.hidden = !(enabled && it.url);
    if (enabled && it.url && !it.img.getAttribute("src")) it.img.src = it.url;
  }

  function load(it) {
    if (it.started) return;
    it.started = true;
    var own = it.card.getAttribute("data-img");
    if (own) {
      it.url = own;
      return show(it);
    }
    var key = it.owner + "/" + it.repo;
    var c = cacheGet(key);
    if (c) {
      it.url =
        c.u ||
        (USE_GITHUB_CARD
          ? "https://opengraph.githubassets.com/1/" + key
          : null);
      return show(it);
    }
    resolve(it.owner, it.repo).then(
      function (u) {
        cacheSet(key, u);
        it.url =
          u ||
          (USE_GITHUB_CARD
            ? "https://opengraph.githubassets.com/1/" + key
            : null);
        show(it);
      },
      function () {
        it.started = false; /* rate-limited or offline: try again next visit, nothing cached */
      },
    );
  }

  function render() {
    var t = T[lang()];
    btn.textContent = enabled ? t.on : t.off;
    btn.setAttribute("aria-pressed", enabled ? "true" : "false");
    items.forEach(function (it) {
      if (enabled) load(it);
      show(it);
    });
  }

  btn.addEventListener("click", function () {
    enabled = !enabled;
    try {
      localStorage.setItem(KEY, enabled ? "on" : "off");
    } catch (e) {}
    render();
  });
  new MutationObserver(render).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["lang"],
  });
  render();
})();
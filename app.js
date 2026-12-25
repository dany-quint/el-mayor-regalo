/* ==========================================================
   El mayor regalo — fases, música en bucle y transiciones
   ========================================================== */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sinMovimiento = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const portada = $("#portada");
  const fases = $$(".fase");
  const segmentos = $$(".historias span");
  let actual = 0; // 0 = portada
  let ocupado = false;

  const mmss = (s) => {
    s = Math.max(0, Math.floor(s || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };
  const pantalla = (n) => (n === 0 ? portada : fases[n - 1]);
  const tarjeta = () => (actual > 0 ? $(".tarjeta", fases[actual - 1]) : null);

  /* ---------------- Reproductor de YouTube ---------------- */
  let yt = null, listo = false, pendiente = null, sonando = false, esperaTimer = 0;

  window.onYouTubeIframeAPIReady = () => {
    yt = new YT.Player("yt", {
      width: 200, height: 200,
      playerVars: { autoplay: 0, controls: 0, playsinline: 1, rel: 0, modestbranding: 1 },
      events: {
        onReady: () => {
          listo = true;
          yt.setVolume(85);
          if (pendiente) { cargar(pendiente); pendiente = null; }
        },
        onError: () => {
          const t = tarjeta();
          if (!t) return;
          t.classList.remove('cargando');
          const a = $('.respaldo', t);
          a.href = 'https://www.youtube.com/watch?v=' + fases[actual - 1].dataset.video;
          a.hidden = false;
        },
        onStateChange: (e) => {
          const t = tarjeta();
          if (e.data === YT.PlayerState.ENDED) { yt.seekTo(0, true); yt.playVideo(); return; } // bucle
          if (e.data === YT.PlayerState.PLAYING) marcar(true);
          if (e.data === YT.PlayerState.PAUSED && t) { t.classList.remove("cargando"); }
        }
      }
    });
  };
  const s = document.createElement("script");
  s.src = "https://www.youtube.com/iframe_api";
  document.head.appendChild(s);

  const vidActual = () => { try { const d = yt && yt.getVideoData && yt.getVideoData(); return d ? d.video_id : null; } catch (e) { return null; } };

  function cargar(id) {
    const t = tarjeta();
    if (t) { t.classList.add("cargando"); $(".respaldo", t).hidden = true; }
    if (!listo) { pendiente = id; return; }
    pausaPedida = false; ultimoT = -1;
    yt.unMute();
    yt.loadVideoById({ videoId: id, startSeconds: 0 });
    clearTimeout(esperaTimer);
    // Si el navegador bloquea el inicio automático, deja listo el botón de reproducir
    esperaTimer = setTimeout(() => { const c = tarjeta(); if (c && !sonando) c.classList.remove("cargando"); }, 3000);
  }

  $$(".reproducir").forEach((b) => b.addEventListener("click", () => {
    if (!listo) return;
    if (sonando) { pausaPedida = true; yt.pauseVideo(); marcar(false); return; }
    pausaPedida = false;
    const id = fases[actual - 1].dataset.video;
    const vid = vidActual();
    if (vid === id) { yt.unMute(); yt.playVideo(); } else cargar(id);
  }));

  /* ---------------- Progreso ---------------- */
  // El estado se deduce también del avance del tiempo: en algunos dominios
  // YouTube no envía los eventos de reproducción.
  let ultimoT = -1, ultimoAvance = 0, pausaPedida = false;
  function marcar(estado) {
    const t = tarjeta();
    if (estado === sonando && (!t || t.classList.contains('sonando') === estado)) return;
    sonando = estado;
    if (!t) return;
    t.classList.toggle('sonando', estado);
    if (estado) t.classList.remove('cargando');
    $('.reproducir', t).setAttribute('aria-label', estado ? 'Pausar' : 'Reproducir');
  }
  function cuadro(ahora) {
    requestAnimationFrame(cuadro);
    const t = tarjeta();
    if (t && listo && yt.getCurrentTime) {
      const f = fases[actual - 1];
      const vid = vidActual();
      if (vid === f.dataset.video) {
        const dur = yt.getDuration() || Number(f.dataset.dur);
        const cur = yt.getCurrentTime() || 0;
        if (cur !== ultimoT) { if (cur > ultimoT && ultimoT >= 0 && cur > 0.05) ultimoAvance = ahora; ultimoT = cur; }
        marcar(!pausaPedida && ahora - ultimoAvance < 900);
        if (dur && cur >= dur - 0.35 && !pausaPedida) { yt.seekTo(0, true); yt.playVideo(); } // bucle
        const p = dur ? Math.min(1, cur / dur) : 0;
        $(".barra i", t).style.transform = `scaleX(${p})`;
        $(".t-actual", t).textContent = mmss(cur);
        $(".t-total", t).textContent = "-" + mmss(dur - cur);
        segmentos[actual - 1].style.setProperty("--p", p);
      }
    }
  }
  requestAnimationFrame(cuadro);

  /* ---------------- Cambiar de fase ---------------- */
  function ir(n) {
    if (n === actual || ocupado || n < 0 || n > fases.length) return;
    ocupado = true;
    const desde = pantalla(actual);
    const hacia = pantalla(n);
    const atras = n < actual;
    const salida = sinMovimiento ? 0 : 420;

    desde.classList.add("saliendo");
    desde.classList.remove("activa");
    hacia.classList.toggle("atras", atras);

    // La música cambia dentro del mismo toque, para que el navegador la permita
    actual = n;
    document.body.dataset.fase = String(n);
    if (n > 0) {
      const t = tarjeta();
      $(".barra i", t).style.transform = "scaleX(0)";
      $(".t-actual", t).textContent = "0:00";
      $(".t-total", t).textContent = mmss(Number(fases[n - 1].dataset.dur));
      cargar(fases[n - 1].dataset.video);
    }
    segmentos.forEach((seg, i) => {
      seg.classList.toggle("hecha", i < n - 1);
      seg.classList.toggle("actual", i === n - 1);
      if (i !== n - 1) seg.style.setProperty("--p", 0);
    });
    if (n > 0) history.replaceState(null, "", `#fase-${n}`);

    setTimeout(() => {
      desde.classList.remove("saliendo");
      $$(".tarjeta").forEach((c) => { if (c !== tarjeta()) c.classList.remove("sonando", "cargando"); });
      hacia.scrollTop = 0;
      hacia.classList.add("activa");
      if (n === 4) setTimeout(confeti, 700);
      setTimeout(() => {
        ocupado = false;
        const foco = $(".boton--primario", hacia) || hacia;
        foco.focus({ preventScroll: true });
      }, 600);
    }, salida);
  }

  $("#comenzar").addEventListener("click", () => {
    const m = location.hash.match(/fase-(\d)/);
    const n = m ? Math.min(4, Math.max(1, Number(m[1]))) : 1;
    ir(n);
  });
  $$("[data-ir]").forEach((b) => b.addEventListener("click", () => ir(Number(b.dataset.ir))));

  addEventListener("keydown", (e) => {
    if (actual === 0) return;
    if (e.key === "ArrowRight" && actual < 4) ir(actual + 1);
    if (e.key === "ArrowLeft" && actual > 1) ir(actual - 1);
  });

  /* ---------------- Confeti (fase 4) ---------------- */
  const lienzo = $("#confeti");
  const ctx = lienzo.getContext("2d");
  function confeti() {
    if (sinMovimiento) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const W = innerWidth, H = innerHeight;
    lienzo.width = W * dpr; lienzo.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const colores = ["#b4152b", "#d9a943", "#0f3b2c", "#f3d58a", "#e2435a"];
    const piezas = Array.from({ length: 120 }, () => ({
      x: W / 2 + (Math.random() - 0.5) * W * 0.4,
      y: H * 0.42,
      vx: (Math.random() - 0.5) * 12,
      vy: -6 - Math.random() * 10,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      w: 5 + Math.random() * 6,
      h: 8 + Math.random() * 8,
      c: colores[Math.floor(Math.random() * colores.length)]
    }));
    const inicio = performance.now();
    (function paso(t) {
      const dt = (t - inicio) / 1000;
      ctx.clearRect(0, 0, W, H);
      for (const p of piezas) {
        p.vy += 0.32; p.vx *= 0.99; p.vy *= 0.99;
        p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - dt / 3.2);
        ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)));
        ctx.restore();
      }
      if (dt < 3.3) requestAnimationFrame(paso); else ctx.clearRect(0, 0, W, H);
    })(inicio);
  }
})();

gsap.registerPlugin(ScrollTrigger);

const dot = document.getElementById('dot');
let mx = innerWidth / 2, my = innerHeight / 2;
let dx = mx, dy = my;

if (dot) {
  addEventListener('mousemove', e => {
    mx = e.clientX;
    my = e.clientY;
  }, { passive: true });

  (function loop() {
    dx += (mx - dx) * 0.22;
    dy += (my - dy) * 0.22;
    dot.style.transform = `translate3d(${dx}px, ${dy}px, 0) translate(-50%, -50%)`;
    requestAnimationFrame(loop);
  })();
}

function initIntro() {
  const tl = gsap.timeline();
  tl.to('#loader-bar', { width: '100%', duration: 0.9, ease: 'power2.inOut' })
    .to('#loader', { yPercent: -100, duration: 0.75, ease: 'power4.inOut' })
    .from('.hero-line', { yPercent: 100, opacity: 0, duration: 0.9, stagger: 0.1, ease: 'power4.out' }, '-=0.45')
    .to('.hero-fade', { opacity: 1, duration: 0.6 }, '-=0.7')
    .to('#navbar', { opacity: 1, duration: 0.6 }, '-=0.5');
}

document.readyState === 'complete' ? initIntro() : addEventListener('load', initIntro);

const animConfig = { opacity: 0, y: 24, duration: 0.7, ease: 'power3.out', once: true };

gsap.utils.toArray('.work-row').forEach((r, i) =>
  gsap.from(r, { ...animConfig, y: 28, delay: i * 0.04, scrollTrigger: { trigger: r, start: 'top 94%', once: true } })
);
gsap.utils.toArray('.about-line').forEach((t, i) =>
  gsap.from(t, { ...animConfig, y: 18, delay: i * 0.06, scrollTrigger: { trigger: t, start: 'top 92%', once: true } })
);
gsap.utils.toArray('.stack-line').forEach((t, i) =>
  gsap.from(t, { opacity: 0, x: -16, duration: 0.6, ease: 'power2.out', delay: i * 0.04, scrollTrigger: { trigger: t, start: 'top 94%', once: true } })
);

let lastScroll = 0, blurTimer = null, blurRaf = null;
const blurs = document.querySelectorAll('.motion-blur');

addEventListener('scroll', () => {
  if (blurRaf) return;
  blurRaf = requestAnimationFrame(() => {
    blurRaf = null;
    const y = scrollY;
    const b = Math.min(Math.abs(y - lastScroll) * 0.1, 4);
    blurs.forEach(el => el.style.filter = `blur(${b}px)`);
    clearTimeout(blurTimer);
    blurTimer = setTimeout(() => blurs.forEach(el => el.style.filter = 'blur(0px)'), 80);
    lastScroll = y;
  });
}, { passive: true });

const invertibles = document.querySelectorAll('[data-invert]');
const orbs = document.querySelectorAll('.glow-orb');
let invLast = 0;

function invTick(now) {
  if (now - invLast >= 90) {
    invLast = now;

    const orbRects = [];
    for (const orb of orbs) {
      const r = orb.getBoundingClientRect();
      orbRects.push([r.left + r.width / 2, r.top + r.height / 2, r.width / 2]);
    }

    const invRects = [];
    for (const el of invertibles) {
      const r = el.getBoundingClientRect();
      invRects.push([el, r.left + r.width / 2, r.top + r.height / 2]);
    }

    for (const [el, ex, ey] of invRects) {
      let inside = false;
      for (const [cx, cy, rad] of orbRects) {
        if (Math.hypot(cx - ex, cy - ey) < rad) {
          inside = true;
          break;
        }
      }
      el.classList.toggle('inverted', inside);
    }
  }
  requestAnimationFrame(invTick);
}
requestAnimationFrame(invTick);

const orbObserver = new IntersectionObserver(entries => {
  entries.forEach(e => e.target.classList.toggle('offscreen', !e.isIntersecting));
}, { rootMargin: '200px' });
orbs.forEach(o => orbObserver.observe(o));

const GAP = 1.4;
const items = [...document.querySelectorAll('.gal-item')];
const imgs = items.map(it => it.querySelector('img'));

function loadRatio(img) {
  return new Promise(res => {
    if (!img) return res({ img: null, r: 1 });
    const done = () => res({ img, r: (img.naturalWidth / img.naturalHeight) || 1 });
    if (img.complete && img.naturalWidth) done();
    else {
      img.onload = done;
      img.onerror = () => res({ img, r: 1 });
    }
  });
}
const avg = a => a.reduce((s, i) => s + i.r, 0) / a.length;
const sumR = a => a.reduce((s, i) => s + i.r, 0);
const sumInv = a => a.reduce((s, i) => s + 1 / i.r, 0);

function pack(list, x, y, w, h, out) {
  if (!list.length) return;
  if (list.length === 1) { out.push({ img: list[0].img, x, y, w, h }); return; }
  const sorted = [...list].sort((a, b) => a.r - b.r);
  const mid = Math.ceil(sorted.length / 2);
  const g1 = sorted.slice(0, mid), g2 = sorted.slice(mid);
  const a1 = avg(g1), a2 = avg(g2);
  const regionAspect = w / h;
  const vertical = regionAspect > 1 || (Math.abs(regionAspect - 1) < 0.02 && a1 < a2);
  let k;
  if (vertical) {
    k = sumR(g1) / (sumR(g1) + sumR(g2));
    k = Math.min(.8, Math.max(.2, k));
    pack(g1, x, y, w * k, h, out);
    pack(g2, x + w * k, y, w * (1 - k), h, out);
  } else {
    k = sumInv(g1) / (sumInv(g1) + sumInv(g2));
    k = Math.min(.8, Math.max(.2, k));
    pack(g1, x, y, w, h * k, out);
    pack(g2, x, y + h * k, w, h * (1 - k), out);
  }
}

function layout() {
  if (!items.length) return;
  Promise.all(imgs.map(loadRatio)).then(list => {
    const out = [];
    pack(list, 0, 0, 1, 1, out);
    out.forEach(o => {
      if (!o.img) return;
      const el = o.img.closest('.gal-item');
      if (!el) return;
      el.style.left = `calc(${o.x * 100}% + ${GAP / 2}%)`;
      el.style.top = `calc(${o.y * 100}% + ${GAP / 2}%)`;
      el.style.width = `calc(${o.w * 100}% - ${GAP}%)`;
      el.style.height = `calc(${o.h * 100}% - ${GAP}%)`;
      gsap.fromTo(el, { opacity: 0, scale: .94 }, { opacity: 1, scale: 1, duration: .7, ease: 'power3.out' });
    });
  });
}
layout();

(function initLightbox() {
  const lb = document.getElementById('lightbox');
  const fig = document.getElementById('lbFig');
  const img = document.getElementById('lbImg');
  const nameEl = document.getElementById('lbName');
  const stage = lb.querySelector('.lb-stage');
  const closeBtn = document.getElementById('lbClose');
  let scale = 1, tx = 0, ty = 0, dragging = false, sx = 0, sy = 0;

  function apply() {
    fig.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;
    stage.classList.toggle('panning', dragging);
  }
  function reset() {
    scale = 1; tx = 0; ty = 0;
    fig.classList.remove('no-anim');
    apply();
  }
  function open(src, name) {
    img.src = src; nameEl.textContent = name;
    reset();
    lb.classList.add('open');
    document.body.classList.add('lb-lock');
  }
  function close() {
    lb.classList.remove('open');
    document.body.classList.remove('lb-lock');
    setTimeout(() => { img.src = ''; }, 350);
  }
  function zoomTo(ns, cx, cy) {
    ns = Math.min(6, Math.max(1, ns));
    const rect = stage.getBoundingClientRect();
    const scx = rect.left + rect.width / 2;
    const scy = rect.top + rect.height / 2;
    const cursorX = (cx ?? scx) - scx;
    const cursorY = (cy ?? scy) - scy;
    const px = (cursorX - tx) / scale;
    const py = (cursorY - ty) / scale;
    tx = cursorX - px * ns;
    ty = cursorY - py * ns;
    scale = ns;
    apply();
  }

  document.querySelectorAll('.gal-item').forEach(item => {
    const im = item.querySelector('img');
    const label = item.querySelector('.label');
    item.style.cursor = 'none';
    item.addEventListener('click', () => {
      if (!im) return;
      const nm = (label ? label.textContent.trim().replace(/\s+/g, '_').toLowerCase() : 'frame') + '.png';
      open(im.src, nm);
    });
  });

  closeBtn.addEventListener('click', e => { e.stopPropagation(); close(); });
  lb.addEventListener('click', e => { if (e.target === lb) close(); });
  stage.addEventListener('dblclick', e => { e.stopPropagation(); fig.classList.add('no-anim'); zoomTo(scale > 1 ? 1 : 2.5, e.clientX, e.clientY); });
  stage.addEventListener('wheel', e => { e.preventDefault(); fig.classList.add('no-anim'); zoomTo(scale * (e.deltaY < 0 ? 1.15 : 0.87), e.clientX, e.clientY); }, { passive: false });
  stage.addEventListener('mousedown', e => {
    dragging = true;
    sx = e.clientX - tx;
    sy = e.clientY - ty;
    fig.classList.add('no-anim');
  });
  window.addEventListener('mousemove', e => { if (!dragging) return; tx = e.clientX - sx; ty = e.clientY - sy; apply(); });
  window.addEventListener('mouseup', () => { dragging = false; fig.classList.remove('no-anim'); apply(); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && lb.classList.contains('open')) close(); });
})();

(function initVault() {
  const TRACKS = [
    { label: "AUDIO 01", url: "assets/enc/track.enc", salt: "EA/iZzYjr2HJxi0WIyZ+pQ==", iv: "dnFLybOOeXsi5JIA" },
    { label: "AUDIO 02", url: "assets/enc/track2.enc", salt: "8CUct36LcjltSmrhDs27Vg==", iv: "oQkuKRN0ZqgTs+3p" },
    { label: "AUDIO 03", url: "assets/enc/track3.enc", salt: "i3Vu4I6NMidCtWAFqpVw/Q==", iv: "c8DNxEWjvejz4OTD" },
    { label: "AUDIO 04", url: "assets/enc/track4.enc", salt: "QZcN9OrXJmXKZ55pgF3g8w==", iv: "6y/oqEL10ZjmChlk" },
    { label: "AUDIO 05", url: "assets/enc/track5.enc", salt: "ycrrib0lb2FRHmwxa5zUWQ==", iv: "hhNtA/X2OEbUlPos" },
    { label: "AUDIO 06", url: "assets/enc/track6.enc", salt: "PkCV6PNEqwG2fcKk+DNdPQ==", iv: "lQp633+NDo6xNxc8" },
    { label: "AUDIO 07", url: "assets/enc/track7.enc", salt: "TtIwpLVJu8xZkD8aceEKxg==", iv: "d3Wx7okEb+e+boun" }
  ];
  const devTrigger = document.getElementById('devTrigger');
  const modal = document.getElementById('vaultModal');
  const win = modal.querySelector('.vault-window');
  const closeBtn = document.getElementById('vaultClose');
  const form = document.getElementById('vaultForm');
  const input = document.getElementById('vaultInput');
  const submitBtn = document.getElementById('vaultSubmit');
  const status = document.getElementById('vaultStatus');
  const audio = document.getElementById('vaultAudio');
  const playerWrap = modal.querySelector('.vault-player-wrap');
  const playerTabs = document.getElementById('playerTabs');
  const tabButtons = [...playerTabs.querySelectorAll('.p-tab')];
  const playerIndex = document.getElementById('playerIndex');
  const playerState = document.getElementById('playerState');
  const curEl = document.getElementById('playerCur');
  const durEl = document.getElementById('playerDur');
  const scrub = document.getElementById('playerScrub');
  const bufferEl = document.getElementById('playerBuffer');
  const fillEl = document.getElementById('playerFill');
  const thumbEl = document.getElementById('playerThumb');
  const pPlay = document.getElementById('pPlay');
  const pBack = document.getElementById('pBack');
  const pFwd = document.getElementById('pFwd');
  const pLoop = document.getElementById('pLoop');
  const playerVolBox = document.getElementById('playerVolBox');
  const pVolBtn = document.getElementById('pVolBtn');
  const volTrack = document.getElementById('playerVol');
  const volFill = document.getElementById('playerVolFill');
  const volThumb = document.getElementById('playerVolThumb');
  const canvas = document.getElementById('playerViz');
  const ctx2d = canvas.getContext('2d');
  const buffers = TRACKS.map(() => null);
  const unlocked = TRACKS.map(() => null);
  let activeIndex = -1, targetIndex = -1, scrubbing = false, volDragging = false;
  let audioCtx = null, analyser = null, sourceNode = null, freqData = null, vizRaf = null;

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function isValidConfig(t) {
    return t && typeof t.salt === 'string' && typeof t.iv === 'string' && !t.salt.startsWith('PASTE_') && !t.iv.startsWith('PASTE_');
  }
  function fmtTime(s) {
    if (!isFinite(s) || s < 0) return "0:00";
    const m = Math.floor(s / 60), sec = Math.floor(s % 60);
    return m + ":" + (sec < 10 ? "0" : "") + sec;
  }
  function setStatus(text, type) {
    status.textContent = text;
    status.classList.remove('ok', 'err');
    if (type) status.classList.add(type);
  }
  function updateTabsUI() {
    tabButtons.forEach((btn, i) => {
      const isUnlocked = !!unlocked[i];
      const isActive = activeIndex === i;
      const isTarget = targetIndex === i && !isUnlocked;
      btn.classList.toggle('unlocked', isUnlocked);
      btn.classList.toggle('active', isActive);
      btn.textContent = isTarget ? TRACKS[i].label + ' *' : TRACKS[i].label;
    });
  }
  function updatePlayUI() {
    const playing = !audio.paused && !audio.ended;
    pPlay.textContent = playing ? 'PAUSE' : (audio.ended ? 'REPLAY' : 'PLAY');
    playerState.textContent = playing ? 'PLAYING' : (audio.ended ? 'ENDED' : 'READY');
    playerState.classList.toggle('playing', playing);
  }
  function updateLoopUI() {
    pLoop.classList.toggle('active', audio.loop);
    pLoop.textContent = audio.loop ? 'LOOP ON' : 'LOOP';
  }
  function updateVolumeUI() {
    const v = audio.muted ? 0 : audio.volume;
    const pct = Math.round(v * 100);
    volFill.style.width = pct + '%';
    volThumb.style.left = pct + '%';
    pVolBtn.classList.toggle('muted', audio.muted || audio.volume === 0);
    pVolBtn.textContent = audio.muted ? 'MUTE' : 'VOL';
  }
  function updateScrubUI() {
    const dur = audio.duration || 0;
    const cur = audio.currentTime || 0;
    const pct = dur ? Math.min(100, (cur / dur) * 100) : 0;
    curEl.textContent = fmtTime(cur);
    durEl.textContent = fmtTime(dur);
    fillEl.style.width = pct + '%';
    thumbEl.style.left = pct + '%';
    if (audio.buffered.length && dur) {
      const end = audio.buffered.end(audio.buffered.length - 1);
      bufferEl.style.width = Math.min(100, (end / dur) * 100) + '%';
    } else bufferEl.style.width = '0%';
  }
  function fitCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w && h && (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr))) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
  }
  function initAudioGraph() {
    if (audioCtx) {
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.78;
    sourceNode = audioCtx.createMediaElementSource(audio);
    sourceNode.connect(analyser);
    analyser.connect(audioCtx.destination);
    freqData = new Uint8Array(analyser.frequencyBinCount);
    fitCanvas();
    drawViz();
  }
  function drawViz() {
    if (vizRaf) cancelAnimationFrame(vizRaf);
    const bars = 32, gap = 3;
    function frame() {
      if (!modal.classList.contains('open') && audio.paused) {
        vizRaf = null;
        return;
      }
      const W = canvas.width, H = canvas.height;
      ctx2d.clearRect(0, 0, W, H);
      ctx2d.fillStyle = '#030303';
      ctx2d.fillRect(0, 0, W, H);
      ctx2d.fillStyle = 'rgba(255,255,255,.06)';
      ctx2d.fillRect(0, Math.floor(H / 2), W, 1);
      const active = !audio.paused && analyser && freqData;
      if (active) analyser.getByteFrequencyData(freqData);
      const barW = Math.floor((W - (bars - 1) * gap) / bars);
      for (let i = 0; i < bars; i++) {
        const x = i * (barW + gap);
        let val = 0;
        if (active) {
          const idx = Math.floor((i / bars) * (freqData.length * 0.72));
          val = Math.pow(freqData[idx] / 255, 1.35);
        } else {
          const wave = Math.sin(Date.now() * 0.002 + i * 0.45) * 0.5 + 0.5;
          val = 0.04 + wave * 0.05;
        }
        const bh = Math.max(2, Math.floor(val * (H - 12)));
        const y = Math.floor((H - bh) / 2);
        ctx2d.fillStyle = active ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.08)';
        ctx2d.fillRect(x, 4, barW, H - 8);
        ctx2d.fillStyle = active ? '#ffffff' : 'rgba(255,255,255,.35)';
        ctx2d.fillRect(x, y, barW, bh);
      }
      vizRaf = requestAnimationFrame(frame);
    }
    frame();
  }
  function seekByClientX(clientX) {
    const r = scrub.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    if (isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = ratio * audio.duration;
      updateScrubUI();
    }
  }
  function setVolByClientX(clientX) {
    const r = volTrack.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    audio.muted = false;
    audio.volume = ratio;
    updateVolumeUI();
  }
  async function togglePlay() {
    if (!audio.src) return;
    initAudioGraph();
    if (!vizRaf) drawViz();
    if (audio.paused) {
      try { await audio.play(); } catch (_) {}
    } else audio.pause();
    updatePlayUI();
  }
  function loadTrack(index, autoplay) {
    if (!unlocked[index]) return;
    const wasSame = activeIndex === index;
    activeIndex = index;
    targetIndex = -1;
    if (!wasSame) {
      audio.pause();
      audio.src = unlocked[index].blobUrl;
      audio.load();
      playerIndex.textContent = TRACKS[index].label + ' / DECRYPTED';
      updateScrubUI();
    }
    updateTabsUI();
    if (autoplay) {
      initAudioGraph();
      if (!vizRaf) drawViz();
      audio.play().catch(() => {});
    }
    updatePlayUI();
  }
  function deriveKey(password, salt) {
    return crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
      .then(km => crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['decrypt']));
  }
  async function unlock(password) {
    submitBtn.disabled = true;
    input.disabled = true;
    setStatus("STATUS: DECRYPTING...");
    let anyFetched = false, anyConfigValid = false, matchedIndex = -1, matchedBuffer = null;
    const order = [];
    if (targetIndex >= 0) order.push(targetIndex);
    for (let i = 0; i < TRACKS.length; i++) if (i !== targetIndex) order.push(i);
    for (const i of order) {
      const track = TRACKS[i];
      if (!isValidConfig(track)) continue;
      anyConfigValid = true;
      if (!buffers[i]) {
        try {
          const res = await fetch(track.url);
          if (!res.ok) throw new Error("fetch");
          buffers[i] = await res.arrayBuffer();
        } catch (_) { continue; }
      }
      anyFetched = true;
      try {
        const salt = b64ToBytes(track.salt);
        const iv = b64ToBytes(track.iv);
        const key = await deriveKey(password, salt);
        const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, buffers[i]);
        matchedIndex = i;
        matchedBuffer = decrypted;
        break;
      } catch (_) { continue; }
    }
    if (!anyConfigValid) {
      setStatus("STATUS: CRYPTO CONFIG ERROR", "err");
      input.disabled = false;
      submitBtn.disabled = false;
      return;
    }
    if (matchedIndex === -1) {
      win.classList.remove('shake');
      void win.offsetWidth;
      win.classList.add('shake');
      setStatus(!anyFetched ? "STATUS: FILE ERROR // track.enc NOT FOUND" : "STATUS: ACCESS DENIED // INVALID KEY", "err");
      input.select();
      input.disabled = false;
      submitBtn.disabled = false;
      return;
    }
    if (!unlocked[matchedIndex]) {
      const blob = new Blob([matchedBuffer], { type: 'audio/mpeg' });
      unlocked[matchedIndex] = { blobUrl: URL.createObjectURL(blob) };
    }
    playerWrap.classList.add('active');
    setStatus("STATUS: ACCESS GRANTED // " + TRACKS[matchedIndex].label, "ok");
    updateVolumeUI();
    updateLoopUI();
    loadTrack(matchedIndex, true);
    updateTabsUI();
    input.value = '';
    input.disabled = false;
    submitBtn.disabled = false;
  }

  audio.addEventListener('loadedmetadata', () => { updateScrubUI(); updatePlayUI(); });
  audio.addEventListener('durationchange', updateScrubUI);
  audio.addEventListener('timeupdate', () => { if (!scrubbing) updateScrubUI(); });
  audio.addEventListener('progress', updateScrubUI);
  audio.addEventListener('play', updatePlayUI);
  audio.addEventListener('pause', updatePlayUI);
  audio.addEventListener('ended', updatePlayUI);
  audio.addEventListener('volumechange', updateVolumeUI);
  tabButtons.forEach((btn, i) => {
    btn.addEventListener('click', () => {
      if (unlocked[i]) {
        const wasPlaying = !audio.paused && !audio.ended;
        loadTrack(i, wasPlaying);
      } else {
        targetIndex = i;
        updateTabsUI();
        setStatus("STATUS: ENTER KEY FOR " + TRACKS[i].label);
        input.focus();
      }
    });
  });
  pPlay.addEventListener('click', togglePlay);
  pBack.addEventListener('click', () => { audio.currentTime = Math.max(0, (audio.currentTime || 0) - 10); updateScrubUI(); });
  pFwd.addEventListener('click', () => { if (isFinite(audio.duration)) { audio.currentTime = Math.min(audio.duration, (audio.currentTime || 0) + 10); updateScrubUI(); } });
  pLoop.addEventListener('click', () => { audio.loop = !audio.loop; updateLoopUI(); });
  scrub.addEventListener('mousedown', e => { e.preventDefault(); scrubbing = true; seekByClientX(e.clientX); });
  volTrack.addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); volDragging = true; setVolByClientX(e.clientX); });
  pVolBtn.addEventListener('click', e => { e.stopPropagation(); playerVolBox.classList.toggle('open'); });
  document.addEventListener('mousedown', e => { if (playerVolBox.classList.contains('open') && !playerVolBox.contains(e.target)) playerVolBox.classList.remove('open'); });
  window.addEventListener('mousemove', e => { if (scrubbing) seekByClientX(e.clientX); if (volDragging) setVolByClientX(e.clientX); });
  window.addEventListener('mouseup', () => { scrubbing = false; volDragging = false; });

  function openModal() {
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('lb-lock');
    setStatus("STATUS: AWAITING KEY");
    if (audioCtx && !vizRaf) drawViz();
    setTimeout(() => input.focus(), 120);
  }
  function closeModal() {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lb-lock');
    playerVolBox.classList.remove('open');
    audio.pause();
    updatePlayUI();
  }
  if (devTrigger) devTrigger.addEventListener('click', openModal);
  closeBtn.addEventListener('click', e => { e.stopPropagation(); closeModal(); });
  modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
  form.addEventListener('submit', e => { e.preventDefault(); const pw = input.value; if (!pw) return; unlock(pw); });
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && modal.classList.contains('open')) closeModal();
    if (e.code === 'Space' && modal.classList.contains('open') && document.activeElement !== input) { e.preventDefault(); togglePlay(); }
  });
  audio.loop = false;
  updateTabsUI();
  updateLoopUI();
  updateVolumeUI();
  updateScrubUI();
})();

(function initNavbar() {
  const nav = document.getElementById('navbar');
  let lastY = 0, ticking = false;
  function update() {
    const y = window.scrollY;
    const goingDown = y > lastY;
    const pastHero = y > window.innerHeight * 0.35;
    if (goingDown && pastHero) nav.classList.add('nav-hidden');
    else nav.classList.remove('nav-hidden');
    lastY = y;
    ticking = false;
  }
  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(update);
      ticking = true;
    }
  }, { passive: true });
})();

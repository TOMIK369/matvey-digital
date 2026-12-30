'use strict';
(() => {
  const one = (sel) => document.querySelector(sel);
  const all = (sel) => document.querySelectorAll(sel);
  // Directory links keep the public canonical URLs, while the unpacked folder opens directly.
  if (location.protocol === 'file:') {
    all('a.case').forEach(a => a.href += 'index.html');
  }
  const header = one('.mast'), menu = one('.toggle'), nav = one('#nav');
  const menuOpen = () => menu.getAttribute('aria-expanded') === 'true';
  function navigation(open) {
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    if (open) nav.querySelector('a').focus({preventScroll:true});
  }
  menu.addEventListener('click', () => navigation(!menuOpen()));
  document.addEventListener('click', (e) => {
    if (menuOpen() && !menu.contains(e.target)) navigation(false);
  });
  document.addEventListener('focusin', (e) => {
    if (menuOpen() && !header.contains(e.target)) navigation(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menuOpen()) { navigation(false); menu.focus(); }
  });
  matchMedia('(min-width: 791px)').addEventListener('change', () => navigation(false));

  const dialog = one('#brief'), form = one('#request'), result = one('#result');
  const goal = form.elements.goal, kind = form.elements.kind, text = one('#message');
  const status = one('#message-status'), copy = one('#copy');
  let session = 0, trigger;
  function toEditor() {
    ++session;
    text.value = status.textContent = '';
    result.hidden = true;
    form.hidden = false;
    copy.disabled = false;
    dialog.scrollTop = 0;
  }
  all('[data-brief]').forEach(button => button.addEventListener('click', () => {
    trigger = button;
    navigation(false);
    toEditor();
    kind.value = button.dataset.brief || 'Пока выбираю';
    dialog.showModal();
  }));
  one('#edit').addEventListener('click', () => {
    toEditor();
    goal.focus();
  });
  one('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientY < r.top || e.clientX > r.right || e.clientY > r.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    form.reset();
    goal.setCustomValidity('');
    toEditor();
    trigger?.focus({preventScroll:true});
  });
  window.addEventListener('pagehide', () => {
    if (dialog.open) dialog.close();
    form.reset();
    goal.setCustomValidity('');
    toEditor();
  });
  goal.addEventListener('input', () => goal.setCustomValidity(''));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!goal.value.trim()) {
      goal.setCustomValidity('Коротко опишите задачу.');
      goal.reportValidity();
      return;
    }
    const data = new FormData(form);
    const lines = ['Матвей, здравствуйте! Хочу обсудить проект.', '', 'Формат — ' + kind.value, goal.value.trim()];
    for (const [field, label] of [['budget','Бюджет'],['time','Желаемый срок']]) {
      const entry = String(data.get(field) || '').trim();
      if (entry) lines.push(label + ' — ' + entry);
    }
    text.value = lines.join('\n');
    status.textContent = 'Скопируйте текст и вставьте его в личное сообщение в Telegram. Отправку подтверждаете вы.';
    form.hidden = true;
    result.hidden = false;
    dialog.scrollTop = 0;
    copy.focus({preventScroll:true});
  });
  copy.addEventListener('click', async () => {
    const current = session;
    copy.disabled = true;
    let copied = false;
    try {
      await navigator.clipboard.writeText(text.value);
      copied = true;
    } catch {
      if (current !== session || !dialog.open) return;
      text.focus(); text.select(); text.setSelectionRange(0, text.value.length);
      try { copied = document.execCommand('copy'); } catch {}
    }
    if (current !== session || !dialog.open) return;
    copy.disabled = false;
    status.textContent = copied
      ? 'Текст скопирован. Откройте Telegram, вставьте его и отправьте Матвею.'
      : 'Браузер запретил копирование. Текст выделен — скопируйте его вручную и отправьте в Telegram.';
  });

  // Short, optional interface clicks. No audio until the footer control is used.
  const audioBtn = one('#sound'), Engine = window.AudioContext || window.webkitAudioContext;
  let audio;
  function disableSound() {
    const engine = audio;
    audio = null;
    audioBtn.setAttribute('aria-pressed','false');
    audioBtn.textContent = 'Включить звук';
    if (engine && engine.state !== 'closed') engine.close().catch(()=>{});
  }
  function clickSound() {
    if (!audio || audio.state !== 'running' || document.hidden) return;
    const t = audio.currentTime, osc = audio.createOscillator(), gain = audio.createGain();
    osc.frequency.setValueAtTime(925,t);
    osc.frequency.exponentialRampToValueAtTime(336,t+.027);
    gain.gain.setValueAtTime(.016,t); gain.gain.exponentialRampToValueAtTime(.00001,t+.048);
    osc.connect(gain); gain.connect(audio.destination); osc.start(t); osc.stop(t+.055);
  }
  if (Engine) {
    audioBtn.hidden = false;
    audioBtn.addEventListener('click', async () => {
      if (audio) { disableSound(); return; }
      try {
        const engine = audio = new Engine();
        await engine.resume();
        if (audio !== engine) return;
        audioBtn.setAttribute('aria-pressed','true'); audioBtn.textContent = 'Выключить звук'; clickSound();
      } catch {
        disableSound(); audioBtn.textContent = 'Звук недоступен';
      }
    });
    document.addEventListener('click', e => {
      if (e.target !== audioBtn && e.target.closest('button, a, summary')) clickSound();
    });
    window.addEventListener('pagehide', disableSound);
  }

  // Load the WebGL enhancement only after the static cover has painted.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData &&
      window.WebGL2RenderingContext && window.IntersectionObserver && window.ResizeObserver) {
    const enhance = () => {
      const canvas = one('#mark canvas');
      try {
        if (!canvas.getContext('webgl2', {alpha:true,antialias:true,powerPreference:'low-power'})) return;
        const script = document.createElement('script');
        script.src = 'assets/mark.js'; script.fetchPriority = 'low';
        document.head.append(script);
      } catch { /* The poster is already visible. */ }
    };
    if ('requestIdleCallback' in window) requestIdleCallback(enhance,{timeout:1600});
    else setTimeout(enhance,250);
  }
})();

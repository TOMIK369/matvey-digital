(() => {
  'use strict';
  const id = name => document.getElementById(name);
  const projects = [
    {
      key: 'bor', name: 'Бор', area: 112, levels: 1, beds: 2, feature: 'Высокий потолок',
      alt: 'Одноэтажный дом с панорамным фронтоном в сосновом бору',
      detail: 'Компактный дом для небольшой семьи. Гостиная с высоким потолком выходит на террасу, а две спальни отделены от общей зоны.',
      plans: ['Две спальни в глубине дома. Напротив входа — санузел, справа — общая кухня-гостиная с выходом на террасу.']
    },
    {
      key: 'bereg', name: 'Берег', area: 154, levels: 1, beds: 3, feature: 'Защищённая терраса',
      alt: 'Дом с плоской кровлей, отделкой из дерева и камня и террасой у озера',
      detail: 'Два крыла дома образуют тихий двор. Гостиная и кухня выходят на общую террасу, вдоль сада расположены три спальни.',
      plans: ['Г-образный дом с тремя спальнями в левом крыле, гостиной и кухней в правом и террасой между ними.']
    },
    {
      key: 'lug', name: 'Луг', area: 188, levels: 2, beds: 4, feature: 'Спальня на первом этаже',
      alt: 'Двухэтажный дом из светлого дерева и кирпича на цветущем лугу',
      detail: 'На первом этаже — просторная кухня-гостиная и спальня для гостей. Наверху три отдельные спальни и гардеробная.',
      plans: ['Первый этаж. Слева спальня для гостей и лестница. Справа кухня, столовая и гостиная с выходом в сад.', 'Второй этаж. Три спальни вокруг холла, санузел и гардеробная рядом с лестницей.']
    }
  ];
  const packageDetails = [
    'Готовый дом с инженерными системами и чистовой отделкой.',
    'Фундамент, утеплённые стены, кровля, окна и наружные двери. Без инженерных систем и внутренней отделки.',
    'Планировка, архитектурные и конструктивные решения. Без строительных работ.'
  ];
  const byKey = key => projects.find(project => project.key === key);
  const pressed = (node, selected) => node.setAttribute('aria-pressed', String(selected));
  const topbar = document.querySelector('.topbar');
  const menu = document.querySelector('.menu-toggle');
  const nav = id('navigation');
  const buttons = Array.from(document.querySelectorAll('[data-project]'));
  const marks = Array.from(document.querySelectorAll('.slide-count i'));
  const poster = id('panorama');
  const config = id('config');
  const note = id('feedback');
  const result = id('result');
  const draft = id('draft');
  const copy = id('copy-button');
  const selection = id('type');
  const size = id('metres');
  let heroIndex = 0;
  let active = projects[0];
  let view = 0;
  let clipboardRequest = 0;

  function setMenu(expand) {
    topbar.classList.toggle('expanded', expand);
    menu.setAttribute('aria-expanded', String(expand));
    menu.setAttribute('aria-label', expand ? 'Закрыть меню' : 'Открыть меню');
    if (expand) nav.querySelector('a').focus({preventScroll:true});
  }
  menu.addEventListener('click', () => setMenu(!topbar.classList.contains('expanded')));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && topbar.classList.contains('expanded')) {
      setMenu(false);
      menu.focus({preventScroll:true});
    }
  });
  document.addEventListener('click', event => {
    if (!topbar.classList.contains('expanded')) return;
    if (!topbar.contains(event.target) || event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('focusin', event => {
    if (topbar.classList.contains('expanded') && !topbar.contains(event.target)) setMenu(false);
  });
  window.matchMedia('(max-width:960px)').addEventListener('change', () => setMenu(false));

  function renderView(next) {
    view = next > active.levels ? 1 : next;
    const plans = active.plans;
    id('upstairs').hidden = active.levels === 1;
    id('floor').lastChild.textContent = active.levels === 1 ? 'Планировка' : '1 этаж';
    [id('facade'), id('floor'), id('upstairs')].forEach((item, index) => pressed(item, index === view));
    if (view) {
      id('drawing').src = 'assets/' + active.key + (view === 2 ? '-2' : '') + '.svg';
      id('drawing').alt = plans[view - 1];
    }
    id('drawing').hidden = !view;
    id('detail').hidden = Boolean(view);
  }
  function showModel(project, resetView = false) {
    if (!project) return;
    active = project;
    buttons.forEach(button => pressed(button, button.dataset.project === project.key));
    const base = 'assets/' + project.key;
    const featured = project === projects[heroIndex];
    const detail = id('detail');
    detail.sizes = featured ? poster.sizes : '(max-width:760px) 96vw, (max-width:960px) 64vw, (max-width:1850px) 53vw, 920px';
    detail.srcset = featured ? poster.srcset : base + '-640.webp 640w, ' + base + '-960.webp 960w, ' + base + '.webp 1672w';
    detail.src = featured ? poster.src : base + '-960.webp';
    id('detail').alt = project.alt;
    id('house-name').textContent = project.name;
    id('house-copy').textContent = project.detail;
    id('metric-area').textContent = project.area + ' м²';
    id('metric-levels').textContent = String(project.levels);
    id('metric-beds').textContent = String(project.beds);
    id('metric-feature').textContent = project.feature;
    renderView(resetView ? 0 : view);
    // Browsing another concept must not overwrite edits to a prepared request.
    if (result.hidden && config.dataset.touched !== 'yes') setPreset(project);
  }
  function rotate(step) {
    heroIndex = (heroIndex + step + projects.length) % projects.length;
    const project = projects[heroIndex];
    const base = 'assets/' + project.key;
    poster.srcset = base + '-960.webp 960w, ' + base + '.webp 1672w';
    poster.src = base + '.webp';
    poster.alt = project.alt;
    marks.forEach((element, index) => element.classList.toggle('current', heroIndex === index));
    id('slide-name').textContent = 'Дом «' + project.name + '»';
    id('slide-area').textContent = project.area + ' м²';
    showModel(project, true);
  }
  id('prev').addEventListener('click', () => rotate(-1));
  id('next').addEventListener('click', () => rotate(1));
  document.querySelectorAll('.hero a[href="#houses"]').forEach(link =>
    link.addEventListener('click', () => showModel(projects[heroIndex], true)));
  buttons.forEach(button => {
    button.addEventListener('click', () => showModel(byKey(button.dataset.project)));
  });
  [id('facade'), id('floor'), id('upstairs')].forEach((item, index) => {
    item.addEventListener('click', () => renderView(index));
  });

  function setPreset(project) {
    selection.value = project.key;
    size.value = String(project.area);
    size.setCustomValidity('');
  }
  function edit() {
    clipboardRequest++;
    note.textContent = '';
    copy.disabled = false;
    result.hidden = true;
    config.hidden = false;
  }
  id('pick').addEventListener('click', () => {
    edit();
    setPreset(active);
    config.dataset.touched = 'yes';
  });
  id('edit').addEventListener('click', () => {
    edit();
    selection.focus();
  });
  selection.addEventListener('change', () => {
    const model = byKey(selection.value);
    if (model) setPreset(model);
  });
  function packageInfo() {
    const checked = Array.from(config.elements.pack).findIndex(item => item.checked);
    id('package-copy').textContent = packageDetails[checked] || '';
  }
  config.addEventListener('input', () => {config.dataset.touched = 'yes';});
  config.addEventListener('change', packageInfo);
  size.addEventListener('invalid', () => size.setCustomValidity('Введите целую площадь от 40 до 500 м².'));
  size.addEventListener('input', () => size.setCustomValidity(''));
  config.addEventListener('submit', event => {
    event.preventDefault();
    if (!config.reportValidity()) return;
    const model = byKey(selection.value);
    draft.value = [
      'Здравствуйте! Хочу получить предварительный расчёт стоимости.',
      '',
      model ? 'За основу беру дом «' + model.name + '».' : 'Мне нужен индивидуальный проект.',
      'Желаемая площадь — ' + size.valueAsNumber + ' м².',
      ['Участок уже есть.', 'Участок пока выбираю.', 'Нужна помощь с подбором участка.'][id('land').selectedIndex],
      'Начало работ — ' + id('when').value.toLowerCase() + '.',
      'Интересует ' + (config.elements.pack.value === 'Под ключ' ? 'дом под ключ' : config.elements.pack.value.toLowerCase()) + '.',
      '',
      'Подскажите, что входит в стоимость и какие сведения нужны для расчёта?'
    ].join('\n');
    config.hidden = true;
    result.hidden = false;
    note.textContent = '';
    copy.disabled = false;
    draft.style.height = 'auto';
    draft.style.height = Math.min(draft.scrollHeight + 3, 560) + 'px';
    draft.scrollTop = 0;
    result.focus({preventScroll:true});
    result.scrollIntoView({block:'nearest'});
  });
  draft.addEventListener('input', () => {
    clipboardRequest++;
    note.textContent = '';
    copy.disabled = false;
  });
  copy.addEventListener('click', async () => {
    if (!draft.value.trim()) {
      draft.focus();
      note.textContent = 'Добавьте текст, чтобы его можно было скопировать.';
      return;
    }
    const request = ++clipboardRequest;
    const payload = draft.value;
    note.textContent = '';
    copy.disabled = true;
    try {
      await navigator.clipboard.writeText(payload);
      if (request === clipboardRequest) note.textContent = 'Текст скопирован. Заявка не отправлена.';
    } catch {
      if (request !== clipboardRequest) return;
      draft.focus();
      draft.select();
      draft.setSelectionRange(0, draft.value.length);
      note.textContent = 'Браузер не разрешил копирование. Текст выделен — выберите «Копировать» в меню или нажмите Ctrl+C.';
    } finally {
      if (request === clipboardRequest) copy.disabled = false;
    }
  });
  packageInfo();
  id('prepare').disabled = false;
})();

(() => {
  'use strict';
  const rooms = {
    morning: {
      title: 'Зал «Утро»', size: 64, rate: 2400,
      features: 'Большие окна, бумажные фоны и постоянный свет.',
      alt: 'Солнечный интерьер с большими окнами, светлым креслом и студийным прожектором.'
    },
    shadow: {
      title: 'Зал «Тень»', size: 48, rate: 1900,
      features: 'Тёмный фон, высокие окна и большой софтбокс.',
      alt: 'Тёмный интерьер с угольным фоном, деревянным табуретом и софтбоксом.'
    }
  };
  const OPEN = 9, CLOSE = 21, HORIZON = 28;
  const $ = id => document.getElementById(id);
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const modal = $('modal');
  const content = $('content');
  const dayName = new Intl.DateTimeFormat('ru-RU', {weekday:'long', timeZone:'UTC'});
  const shortName = new Intl.DateTimeFormat('ru-RU', {weekday:'short', timeZone:'UTC'});
  const fullName = new Intl.DateTimeFormat('ru-RU', {day:'numeric', month:'long', timeZone:'UTC'});
  const moscow = new Intl.DateTimeFormat('sv-SE', {
    timeZone:'Europe/Moscow', year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', hourCycle:'h23'
  });
  const hourLabel = hour => String(hour).padStart(2,'0') + ':00';
  const price = item => (rooms[item.room].rate * item.length).toLocaleString('ru-RU') + ' ₽';
  const interval = item => hourLabel(item.start) + '–' + hourLabel(item.start + item.length);
  const asUTC = day => new Date(day + 'T00:00:00Z');
  const shift = (day, offset) => {
    const date = asUTC(day);
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0,10);
  };
  const diff = (from, to) => (asUTC(to) - asUTC(from)) / 86400000;
  function clock() {
    const parts = Object.fromEntries(moscow.formatToParts(new Date()).map(({type,value}) => [type,value]));
    return { day:[parts.year,parts.month,parts.day].join('-'), hour:Number(parts.hour) };
  }
  function longDate(day) {
    return fullName.format(asUTC(day)) + ' ' + day.slice(0,4);
  }
  const shortDate = day => fullName.format(asUTC(day)) + ', ' + dayName.format(asUTC(day));
  const future = (item,now) => item.day > now.day || (item.day === now.day && item.start > now.hour);
  const notOver = (item,now) => item.day > now.day || (item.day === now.day && item.start + item.length > now.hour);
  const same = (a,b) => a && b && a.day === b.day && a.start === b.start && a.length === b.length && a.room === b.room;
  const valid = item => item && Object.hasOwn(rooms,item.room) && typeof item.room === 'string' &&
    typeof item.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(item.day) && shift(item.day,0) === item.day &&
    Number.isInteger(item.length) && item.length >= 1 && item.length <= 3 &&
    Number.isInteger(item.start) && item.start >= OPEN && item.start + item.length <= CLOSE;

  // Stable sample schedule, never a request to an actual studio.
  function free(item, rows, ignore, now) {
    if (!valid(item) || !future(item,now) || diff(now.day,item.day) >= HORIZON) return false;
    const seed = Math.floor(asUTC(item.day).valueOf()/86400000) + (item.room === 'shadow' ? 2 : 0);
    const busy = [10 + seed%3, 14 + (seed+1)%3, 17 + Math.floor(seed/4)%3];
    if (busy.some(hour => item.start <= hour && item.start + item.length > hour)) return false;
    return !rows.some(row => row.id !== ignore && row.room === item.room && row.day === item.day &&
      row.start < item.start + item.length && item.start < row.start + row.length);
  }

  // Access to the demo store is limited to this origin. Conflict check and write
  // happen in a single IndexedDB readwrite transaction, including across tabs.
  const storeName = 'reservations';
  const storageError = 'Не удалось прочитать или сохранить записи. Разрешите локальное хранение в браузере и обновите страницу.';
  let db, channel, records = [], ready = false, writing = false;
  function connect() {
    return new Promise((resolve,reject) => {
      const open = indexedDB.open('matvey-digital.svetovoy-zal.v1',1);
      open.onupgradeneeded = () => open.result.createObjectStore(storeName,{keyPath:'id'});
      open.onsuccess = () => resolve(open.result);
      open.onerror = open.onblocked = () => reject(new Error('storage'));
    });
  }
  function transact(change) {
    return new Promise((resolve,reject) => {
      const tx = db.transaction(storeName,change ? 'readwrite' : 'readonly');
      const store = tx.objectStore(storeName);
      let result;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(new Error('storage'));
      const read = store.getAll();
      read.onsuccess = () => {
        try {
          const now = clock();
          const rows = read.result;
          if (!rows.every(row => valid(row) && typeof row.id === 'string' && /^[a-f0-9]{32}$/.test(row.id))) {
            throw new Error('schema');
          }
          const active = rows.filter(row => notOver(row,now));
          result = {rows:active, now};
          if (!change) return;
          const {before,after} = change;
          const old = before && active.find(row => row.id === before.id);
          if (before && (!same(old,before) || !future(before,now))) {
            result.error = 'Эта запись изменилась или уже началась. Проверьте раздел «Мои записи».';
            return;
          }
          if (after && (!free(after,active,before?.id,now) || same(before,after))) {
            result.error = 'Это время уже недоступно. Выберите другой час или день.';
            return;
          }
          rows.filter(row => !notOver(row,now)).forEach(row => store.delete(row.id));
          if (before) store.delete(before.id);
          result.rows = active.filter(row => row.id !== before?.id);
          if (after) {
            const id = before?.id || Array.from(crypto.getRandomValues(new Uint8Array(16)),
              n => n.toString(16).padStart(2,'0')).join('');
            const row = {...after,id};
            store.add(row);
            result.rows.push(row);
          }
        } catch { tx.abort(); }
      };
    });
  }

  let now = clock(), page = 0, editing = null, view = '';
  let choice = {day:now.day, room:'morning', start:null, length:1};
  const canBook = item => free(item,records,editing?.id,now);
  const firstSlot = day => {
    for(let start = OPEN; start < CLOSE; start++) {
      if(canBook({...choice,day,start})) return start;
    }
    return null;
  };
  function chooseDay(target, keepTime = false) {
    const inPage = Math.max(0,Math.min(HORIZON-1,diff(now.day,target)));
    page = Math.floor(inPage/7);
    choice.day = target;
    if (keepTime && canBook(choice)) return;
    if (diff(now.day,target) < 0 || diff(now.day,target) >= HORIZON || firstSlot(target) === null) {
      choice.day = shift(now.day,page*7);
      for(let i = 0; i < 7; i++) {
        const day = shift(now.day,page*7+i);
        if(firstSlot(day) !== null) { choice.day = day; break; }
      }
    }
    choice.start = firstSlot(choice.day);
  }
  function note(message) {
    $('status').hidden = !message;
    $('status').textContent = message || '';
  }
  function disabledStorage() {
    ready = false;
    $('issues').hidden = false;
    $('issues').textContent = storageError;
    $('proceed').disabled = true;
  }
  function adopt(snapshot) {
    records = snapshot.rows;
    now = snapshot.now;
    records.sort((a,b) => a.day.localeCompare(b.day) || a.start-b.start);
    if (editing && (!records.some(row => row.id === editing.id && same(row,editing)) || !future(editing,now))) {
      editing = null;
      note('Прежняя запись изменилась или уже началась. Перенос остановлен.');
    }
    chooseDay(choice.day,true);
  }
  function redraw() {
    const focused = document.activeElement;
    const room = rooms[choice.room];
    const image = $('photo');
    const base = 'assets/' + choice.room;
    if(image.getAttribute('src') !== base + '.webp') {
      image.srcset = base + '-small.webp 770w, ' + base + '.webp 1400w';
      image.src = base + '.webp';
      image.alt = room.alt;
    }
    $('features').textContent = room.features;
    for(const button of document.querySelectorAll('[data-room]')) {
      button.setAttribute('aria-pressed',String(button.dataset.room === choice.room));
    }
    $('count').hidden = !records.length;
    $('count').textContent = records.length;
    $('edit').hidden = !editing;
    $('editLabel').textContent = editing ? 'Перенос записи · ' + rooms[editing.room].title + ' · ' +
      fullName.format(asUTC(editing.day)) + ', ' + interval(editing) : '';
    $('booking').textContent = editing ? 'Перенос записи' : 'Запись в студию';
    $('stepLabel').textContent = editing ? 'Перенести запись' : 'Продолжить';
    $('dateLabel').textContent = shortDate(choice.day);
    $('prev').disabled = !page;
    $('next').disabled = (page + 1)*7 >= HORIZON;
    $('shorter').disabled = choice.length === 1;
    $('longer').disabled = choice.length === 3;
    $('hours').textContent = choice.length + (choice.length === 1 ? ' час' : ' часа');
    $('dates').replaceChildren();
    for(let i=0; i<7; i++) {
      const day = shift(now.day,page*7+i);
      const date = asUTC(day);
      const button = el('button');
      button.dataset.day = day;
      button.append(el('small',shortName.format(date)),' ' + date.getUTCDate());
      button.setAttribute('aria-pressed',String(choice.day === day && choice.start !== null));
      button.setAttribute('aria-label',shortName.format(date) + ' ' + longDate(day));
      button.disabled = firstSlot(day) === null;
      button.title = longDate(day) + (button.disabled ? ' · нет свободного времени' : '');
      button.onclick = () => { note(''); chooseDay(day,true); redraw(); };
      $('dates').append(button);
    }
    $('times').replaceChildren();
    for(let start = OPEN; start < CLOSE; start++) {
      const button = el('button',hourLabel(start));
      button.dataset.start = start;
      button.disabled = !canBook({...choice,start});
      button.setAttribute('aria-pressed',String(start === choice.start && !button.disabled));
      if(button.disabled) button.title = 'Недоступно для выбранной длительности';
      button.onclick = () => { note(''); choice.start = start; redraw(); };
      $('times').append(button);
    }
    $('price').textContent = choice.start === null ? '' : price(choice);
    $('proceed').disabled = !ready || !canBook(choice) || same(choice,editing);
    if (choice.start === null) note('На этой неделе нет подходящего времени. Выберите другую неделю, зал или длительность.');
    else if (same(choice,editing)) note('Выберите другое время, длительность или зал. Прежняя запись сохранится до подтверждения.');
    if (focused && !focused.isConnected) {
      const key = focused.dataset.day ? 'day' : 'start';
      const value = focused.dataset[key];
      if(value) document.querySelector('[data-' + key + '="' + value + '"]:not(:disabled)')?.focus({preventScroll:true});
    }
  }

  for(const button of document.querySelectorAll('[data-room]')) {
    button.onclick = () => {
      note('');
      choice.room = button.dataset.room;
      chooseDay(choice.day,true);
      redraw();
    };
  }
  function changeWeek(dir) {
    note('');
    chooseDay(shift(now.day,(page+dir)*7));
    redraw();
  }
  function adjustLength(dir) {
    note('');
    choice.length += dir;
    chooseDay(choice.day,true);
    redraw();
  }
  $('prev').onclick = () => changeWeek(-1);
  $('next').onclick = () => changeWeek(1);
  $('shorter').onclick = () => adjustLength(-1);
  $('longer').onclick = () => adjustLength(1);

  function action(label,handler,cls='primary') {
    const button = el('button',label,cls);
    button.onclick = handler;
    return button;
  }
  function show(type,title) {
    view = type;
    modal.classList.toggle('lightbox',type === 'lightbox');
    const heading = el('h2',title,type === 'lightbox' ? 'visually-hidden' : '');
    heading.id = 'modalHeading';
    heading.tabIndex = -1;
    content.replaceChildren(heading);
    if(!modal.open) modal.showModal();
    modal.scrollTop = 0;
    (type === 'lightbox' ? $('closeDialog') : heading).focus({preventScroll:true});
  }
  function close() {
    if(!writing) {
      modal.close();
      view = '';
    }
  }
  $('closeDialog').onclick = close;
  modal.oncancel = event => {
    if(writing) event.preventDefault();
    else view = '';
  };
  modal.onclick = event => {
    if(event.target !== modal) return;
    const rect = modal.getBoundingClientRect();
    if(event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
  };
  function details(item, controls = false) {
    const room = rooms[item.room];
    const section = el('article',null,'entry');
    const title = el('div',null,'summary-title');
    const image = el('img');
    image.alt = '';
    image.src = 'assets/' + item.room + '-thumb.webp';
    const name = el('div');
    name.append(el('div',room.title,'photo-title'), el('p',room.size+' м² · '+item.length+(item.length === 1 ? ' час' : ' часа')));
    title.append(image,name);
    const list = el('dl');
    list.append(el('dt','Дата'),el('dd',longDate(item.day)),el('dt','Время'),el('dd',interval(item)+' мск'),
      el('dt','Стоимость'),el('dd',price(item)));
    section.append(title,list);
    if(controls) {
      if(future(item,now)) {
        const buttons = el('div',null,'inline-actions');
        buttons.append(action('Перенести',() => move(item),'under'), action('Отменить запись',() => confirm(item,null),'under'));
        section.append(buttons);
      } else section.append(el('p','Съёмка уже началась.'));
    }
    return section;
  }
  function move(item) {
    close();
    editing = item;
    choice = {day:item.day,start:item.start,length:item.length,room:item.room};
    note('');
    chooseDay(choice.day,true);
    redraw();
    $('edit').scrollIntoView({block:'start'});
    $('booking').focus({preventScroll:true});
  }
  $('exitEdit').onclick = () => {
    editing = null;
    note('');
    chooseDay(choice.day,true);
    redraw();
    $('booking').focus();
  };
  function listRecords() {
    show('records','Мои записи');
    if(!ready) {
      content.append(el('p',storageError),action('Закрыть',close));
      return;
    }
    if(!records.length) {
      content.append(el('p','Пока нет предстоящих записей. Выберите зал и время, чтобы попробовать.'));
    } else {
      content.append(el('p','Демонстрационные записи в этом браузере. Время московское.'));
      records.forEach(row => content.append(details(row,true)));
    }
    content.append(action(records.length ? 'К расписанию' : 'Выбрать время',close));
  }
  function confirm(before,after) {
    const question = !after ? 'Отменить запись?' : before ? 'Перенести запись?' : 'Проверьте запись';
    show('confirm',question);
    if (after && before) content.append(el('p','Было — '+rooms[before.room].title+', '+longDate(before.day)+', '+interval(before)+' мск.'));
    content.append(details(after || before));
    content.append(el('p',after ? 'Демо без оплаты. Запись сохранится только в этом браузере. Настоящей брони в студии не будет.' :
      'Время снова станет доступно. Эта демонстрационная запись будет удалена из браузера.'));
    const apply = action(!after ? 'Да, отменить' : before ? 'Подтвердить перенос' : 'Сохранить демо-запись',() => save(before,after));
    content.append(apply, action(after ? 'Изменить выбор' : 'Оставить запись',after ? close : listRecords,'under'));
  }
  async function save(before,after) {
    if(writing || view !== 'confirm') return;
    writing = true;
    modal.querySelectorAll('button').forEach(button => button.disabled = true);
    let result;
    try {
      result = await transact({before,after});
    } catch {
      disabledStorage();
      show('storage','Изменения не сохранены');
      content.append(el('p',storageError),action('Закрыть',close));
      return;
    } finally {
      writing = false;
      modal.querySelectorAll('button').forEach(button => button.disabled = false);
    }
    note('');
    if(!result.error && (!editing || after || editing.id === before?.id)) editing = null;
    adopt(result);
    redraw();
    if(result.error) {
      show('conflict','Расписание изменилось');
      content.append(el('p',result.error),action('К расписанию',close),action('Мои записи',listRecords,'under'));
      return;
    }
    channel?.postMessage('updated');
    show('success',!after ? 'Запись отменена' : before ? 'Запись перенесена' : 'Демо-запись сохранена');
    const icon = el('div',null,'success-sign');
    icon.innerHTML = '<svg aria-hidden="true"><use href="#check"/></svg>';
    content.prepend(icon);
    if(after) content.append(details(after),el('p','Перенести или отменить можно в разделе «Мои записи». Запись видна только в этом браузере.'));
    else content.append(el('p','Выбранное время снова доступно в расписании.'));
    content.append(action('Мои записи', listRecords), action('Готово',close,'under'));
  }
  $('proceed').onclick = () => confirm(editing,{...choice});
  $('zoom').onclick = () => {
    const room = rooms[choice.room];
    show('lightbox',room.title);
    const enlarged = el('img');
    enlarged.src = 'assets/'+choice.room+'.webp';
    enlarged.alt = room.alt;
    content.append(enlarged);
  };
  function about() {
    show('about','Об аренде');
    content.append(el('p','Пример фотостудии в Москве. Залы, расписание и цены демонстрационные. Реальных броней и оплаты нет.'));
    for(const room of Object.values(rooms)) {
      content.append(el('h3',room.title+' · '+room.size+' м²'),el('p',room.features+' '+room.rate.toLocaleString('ru-RU')+' ₽ за час.'));
    }
    content.append(el('h3','Расписание и перенос'),
      el('p','С 09:00 до 21:00 по Москве на ближайшие 28 дней. Выберите от одного до трёх часов подряд. Зачёркнутые варианты недоступны.'),
      el('p','До начала съёмки запись можно изменить или отменить в разделе «Мои записи». Данные хранятся в этом браузере и не отправляются в студию.'),
      action('К расписанию',close));
  }
  $('about').onclick = $('more').onclick = about;

  async function refresh(force = false) {
    if(!ready || writing) return;
    try {
      const current = await transact();
      if(writing) return;
      if(!force && current.now.day === now.day && current.now.hour === now.hour &&
        current.rows.length === records.length && current.rows.every(row => records.some(r => r.id === row.id && same(r,row)))) return;
      const previous = {...choice};
      adopt(current);
      if(!same(previous,choice) && !modal.open) note('Расписание обновилось. Проверьте выбранное время.');
      redraw();
      if(modal.open && view === 'records') listRecords();
    } catch { disabledStorage(); }
  }
  $('records').onclick = async () => { await refresh(); listRecords(); };
  async function start() {
    chooseDay(now.day);
    redraw();
    try {
      db = await connect();
      db.onversionchange = () => { db.close(); disabledStorage(); };
      db.onclose = disabledStorage;
      const snapshot = await transact();
      ready = true;
      adopt(snapshot);
      redraw();
    } catch { disabledStorage(); return; }
    try {
      channel = new BroadcastChannel('matvey-digital.svetovoy-zal.v1');
      channel.onmessage = () => refresh();
    } catch { /* The transaction itself always re-checks availability. */ }
    window.addEventListener('focus',() => refresh());
    window.addEventListener('pageshow',() => refresh());
    document.addEventListener('visibilitychange',() => { if(!document.hidden) refresh(); });
    window.setInterval(() => {
      if(document.hidden) return;
      const current = clock();
      if(current.day !== now.day || current.hour !== now.hour) refresh();
    },15000);
  }
  start();
})();

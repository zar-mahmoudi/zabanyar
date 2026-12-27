'use strict';

const byId = id => document.getElementById(id);
const digits = value => String(value).replace(/\d/g, n => '۰۱۲۳۴۵۶۷۸۹'[n]);
const skills = ['گرامر', 'لغت', 'مکالمه', 'خواندن', 'شنیداری', 'نوشتن'];
const durations = [15, 25, 45];
const pad = n => String(n).padStart(2, '0');

function dayKey(date = new Date()) {
  return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
}

function warn(message) {
  byId('warning').hidden = false;
  byId('warning').textContent = message;
}
const validTime = value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
function validTask(task) {
  return task && typeof task.title === 'string' && task.title.trim() &&
    skills.includes(task.skill) && validTime(task.start) &&
    (task.end === '' || (validTime(task.end) && task.end > task.start)) &&
    typeof task.done === 'boolean';
}

const key = 'study.v2';
const undoKey = key + '.beforeImport';
const names = ['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
const general = 'آزاد';
const uid = () => crypto.randomUUID();
const asDate = day => new Date(day + 'T12:00:00');
const shift = (day, offset) => {
  const date = asDate(day);
  date.setDate(date.getDate() + offset);
  return dayKey(date);
};
const weekday = day => (asDate(day).getDay() + 1) % 7;
const dateLabel = day => asDate(day).toLocaleDateString('fa-IR', {day:'numeric', month:'long'});
const validDay = day => typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day) && dayKey(asDate(day)) === day;
const record = value => value && typeof value === 'object' && !Array.isArray(value);
const validId = id => typeof id === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(id);
const validDuration = ms => Number.isSafeInteger(ms) && ms >= 0;
const freshTimer = minutes => ({minutes, remaining:minutes * 60000, deadline:null, target:null});

function validTimer(value) {
  return record(value) && durations.includes(value.minutes) &&
    validDuration(value.remaining) && value.remaining <= value.minutes * 60000 &&
    (value.deadline === null || (validDuration(value.deadline) && value.deadline > 0 &&
      value.deadline < 8640000000000000));
}

function validate(data) {
  if (!record(data) || data.version !== 2 || !record(data.days) ||
      !validTimer(data.timer) || !Array.isArray(data.log)) return false;
  const ids = new Set();
  for (const [day, tasks] of Object.entries(data.days)) {
    if (!validDay(day) || !Array.isArray(tasks)) return false;
    for (const task of tasks) {
      if (!validTask(task) || !validId(task.id) || ids.has(task.id) ||
          !(task.series === null || validId(task.series))) return false;
      ids.add(task.id);
    }
  }
  const target = data.timer.target;
  if (target !== null && !(record(target) && ids.has(target.id) &&
      typeof target.title === 'string' && skills.includes(target.skill))) return false;
  return data.log.every(item => record(item) && validDay(item.day) &&
    (item.id === null || validId(item.id)) && [...skills,general].includes(item.skill) &&
    validDuration(item.ms) && item.ms <= 45 * 60000);
}

function migrate() {
  const days = JSON.parse(localStorage.getItem('study.days') ?? '{}');
  const timer = JSON.parse(localStorage.getItem('study.timer') ?? JSON.stringify(freshTimer(25)));
  if (!record(days) || !validTimer(timer)) throw Error('Invalid legacy data');
  for (const tasks of Object.values(days)) {
    if (!Array.isArray(tasks) || !tasks.every(validTask)) throw Error('Invalid task');
    for (const task of tasks) Object.assign(task, {id:uid(), series:null});
  }
  return {version:2, days, timer:{...timer,target:null}, log:[]};
}

let saved = null;
let locked = false;
function load() {
  try {
    saved = localStorage.getItem(key);
    const data = saved === null ? migrate() : JSON.parse(saved);
    if (!validate(data)) throw Error('Invalid state');
    return data;
  } catch {
    locked = true;
    warn('خواندن اطلاعات ممکن نشد. برای محافظت از داده‌های قبلی، ذخیره متوقف شد. می‌توانی فایل پشتیبان سالم را بازیابی کنی.');
    return {version:2, days:{}, timer:freshTimer(25), log:[]};
  }
}

let state = load();
let today = dayKey();
let selected = today;
let view = 'plan';

function persist(next = state, restoring = false) {
  if (locked && !restoring) return false;
  try {
    if (localStorage.getItem(key) !== saved) {
      warn('اطلاعات در پنجره دیگری تغییر کرده است. قبل از ادامه صفحه را تازه کن.');
      return false;
    }
    const raw = JSON.stringify(next);
    localStorage.setItem(key, raw);
    saved = raw;
    state = next;
    locked = false;
    byId('warning').hidden = true;
    return true;
  } catch {
    warn('ذخیره انجام نشد. پیش از بستن برنامه فایل پشتیبان بگیر و فضای مرورگر را بررسی کن.');
    return false;
  }
}

const tasksOn = day => state.days[day] || [];
const completed = day => tasksOn(day).filter(task => task.done).length;
function streakLength() {
  let day = completed(today) ? today : shift(today,-1);
  let length = 0;
  while (completed(day)) {
    length++;
    day = shift(day,-1);
  }
  return length;
}

function weekDates() {
  return Array.from({length:7}, (_,i) => shift(selected,i-weekday(selected)));
}

function selectDay(day) {
  selected = day;
  render();
}
byId('prev').onclick = () => selectDay(shift(selected,-7));
byId('next').onclick = () => selectDay(shift(selected,7));
byId('today').onclick = () => selectDay(today);

function renderCalendar() {
  const week = weekDates();
  byId('range').textContent = dateLabel(week[0]) + ' تا ' + dateLabel(week[6]) +
    ' ' + asDate(week[6]).toLocaleDateString('fa-IR',{year:'numeric'});
  byId('today').hidden = selected === today;
  byId('week').replaceChildren(...week.map((day,i) => {
    const button = document.createElement('button');
    button.setAttribute('aria-pressed',selected === day);
    button.classList.toggle('current',day === today);
    button.title = names[i] + ' ' + dateLabel(day);
    button.innerHTML = `${names[i][0]}<b>${asDate(day).toLocaleDateString('fa-IR',{day:'numeric'})}</b>
      <small>${digits(completed(day) + '/' + tasksOn(day).length)}</small>`;
    button.onclick = () => selectDay(day);
    return button;
  }));
}

function duration(ms) {
  const seconds = Math.floor(ms / 1000);
  return digits(seconds < 60 ? seconds + ' ثانیه' :
    Math.floor(seconds/60) + ' دقیقه' + (seconds%60 ? ' و ' + seconds%60 + ' ثانیه' : ''));
}

function change() {
  persist();
  render();
}

function taskRow(task, day) {
  const row = document.createElement('li');
  row.innerHTML = `
    <input type="checkbox">
    <div><b dir="auto"></b><small><svg viewBox="0 0 24 24"><use href="#clock"/></svg><span></span></small><small></small></div>
    <span class="tag"></span>
    <button class="edit">ویرایش</button>
    <button class="remove"><svg viewBox="0 0 24 24"><use href="#trash"/></svg></button>`;
  row.querySelector('b').textContent = task.title;
  row.querySelector('small span').textContent = digits(task.start + (task.end ? ' تا ' + task.end : '') + (task.series ? ' ↻' : ''));
  const ms = state.log.reduce((sum,item) => sum + (item.id === task.id ? item.ms : 0),0);
  if (ms) row.querySelector('small:last-child').textContent = 'تمرکز ' + duration(ms);
  const tag = row.querySelector('.tag');
  tag.textContent = task.skill;
  tag.classList.add('s' + skills.indexOf(task.skill));
  const check = row.querySelector('input');
  check.checked = task.done;
  check.disabled = day > today;
  check.setAttribute('aria-label',task.title);
  check.onchange = () => {
    task.done = check.checked;
    change();
  };
  row.querySelector('.edit').onclick = () => openForm(task);
  const remove = row.querySelector('.remove');
  remove.setAttribute('aria-label','حذف ' + task.title);
  remove.onclick = () => {
    if (!confirm('این فعالیت از برنامه این روز حذف شود؟ زمان ثبت‌شده در آمار باقی می‌ماند.')) return;
    const future = task.series && confirm('تکرارهای انجام‌نشده بعدی هم حذف شوند؟ برای حذف فقط همین روز، لغو را بزن.');
    for (const [date,tasks] of Object.entries(state.days)) {
      state.days[date] = tasks.filter(item => item.id !== task.id &&
        !(future && date > day && item.series === task.series && !item.done));
    }
    if (state.timer.target && !findTask(state.timer.target.id)) {
      pause();
      state.timer.target = null;
    }
    change();
  };
  return row;
}

const form = byId('form');
const fields = form.elements;
let editing, formDay;
skills.forEach(skill => fields.skill.add(new Option(skill, skill)));
names.forEach(name => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = name[0];
  button.title = name;
  button.setAttribute('aria-label',name);
  button.onclick = () => button.setAttribute('aria-pressed',button.getAttribute('aria-pressed') !== 'true');
  byId('weekdays').append(button);
});
const repeatButtons = [...byId('weekdays').children];

function openForm(task = null) {
  form.reset();
  editing = task;
  formDay = selected;
  byId('heading').textContent = (task ? 'ویرایش فعالیت' : 'افزودن فعالیت') + ' · ' + dateLabel(formDay);
  byId('series').hidden = !task?.series;
  byId('repeat').hidden = !!task;
  fields.weeks.disabled = !!task;
  repeatButtons.forEach(button => button.setAttribute('aria-pressed',false));
  if (task) for (const name of ['title','skill','start','end']) fields[name].value = task[name];
  byId('error').textContent = '';
  byId('modal').showModal();
}
byId('add').onclick = () => openForm();
byId('cancel').onclick = () => byId('modal').close();

function addTask(day, values, series = null) {
  (state.days[day] ??= []).push({...values, done:false, id:uid(), series});
}

form.onsubmit = event => {
  event.preventDefault();
  const values = {title:fields.title.value.trim(), skill:fields.skill.value,
    start:fields.start.value, end:fields.end.value};
  if (!validTask({...values,done:false})) {
    byId('error').textContent = values.title ? 'زمان پایان باید بعد از شروع باشد.' : 'عنوان را وارد کن.';
    return;
  }
  if (editing) {
    Object.assign(editing,values);
    if (editing.series && fields.future.checked) {
      for (const [day,tasks] of Object.entries(state.days)) {
        if (day > formDay) for (const item of tasks) {
          if (item.series === editing.series && !item.done) Object.assign(item,values);
        }
      }
    }
  } else {
    const chosen = repeatButtons.map(button => button.getAttribute('aria-pressed') === 'true');
    const series = chosen.some(Boolean) ? uid() : null;
    addTask(formDay,values,series);
    if (series) for (let i=1; i < Number(fields.weeks.value)*7; i++) {
      const day = shift(formDay,i);
      if (chosen[weekday(day)]) addTask(day,values,series);
    }
  }
  byId('modal').close();
  change();
};

byId('sample').onclick = () => {
  addTask(selected,{title:'مرور لغات جدید',skill:'لغت',start:'08:00',end:'08:20'});
  addTask(selected,{title:'تمرین زمان گذشته',skill:'گرامر',start:'10:30',end:'11:00'});
  addTask(selected,{title:'خواندن یک داستان کوتاه',skill:'خواندن',start:'16:00',end:''});
  addTask(selected,{title:'تمرین مکالمه روزمره',skill:'مکالمه',start:'19:00',end:'19:25'});
  change();
};

function findTask(id) {
  for (const tasks of Object.values(state.days)) {
    const task = tasks.find(item => item.id === id);
    if (task) return task;
  }
}

function remainingTime(timer, now = Date.now()) {
  if (timer.deadline === null) return timer.remaining;
  return Math.max(0, Math.min(timer.remaining, timer.deadline - now));
}

// A running segment is committed exactly once, together with the paused timer.
function pause(data = state, now = Date.now()) {
  const timer = data.timer;
  if (timer.deadline === null) return;
  let start = timer.deadline - timer.remaining;
  const end = Math.min(now,timer.deadline);
  while (start < end) {
    const date = new Date(start);
    const day = dayKey(date);
    const stop = Math.min(end,date.setHours(24,0,0,0));
    data.log.push({day, ms:stop-start, id:timer.target?.id ?? null,
      skill:timer.target?.skill ?? general});
    start = stop;
  }
  timer.remaining = remainingTime(timer,now);
  timer.deadline = null;
}

function renderFocus() {
  const select = byId('focus');
  const target = state.timer.target;
  select.replaceChildren(new Option('تمرکز آزاد',''));
  const tasks = [...tasksOn(today)];
  if (target && !tasks.some(task => task.id === target.id)) tasks.push(findTask(target.id));
  for (const task of tasks) select.add(new Option(task.start + ' · ' + task.title,task.id));
  select.value = target?.id || '';
  select.disabled = !!state.timer.deadline;
  byId('focusHint').textContent = state.timer.deadline ? 'برای تغییر فعالیت، تایمر را مکث کن.' :
    'فعالیت‌های امروز · زمان در روز اجرای تایمر ثبت می‌شود.';
}

byId('focus').onchange = event => {
  const task = findTask(event.target.value);
  state.timer.target = task ? {id:task.id,title:task.title,skill:task.skill} : null;
  change();
};

function resetTimer(minutes) {
  pause();
  state.timer = {...freshTimer(minutes),target:state.timer.target};
  change();
}

durations.forEach(minutes => {
  const button = document.createElement('button');
  button.textContent = digits(minutes) + ' دقیقه';
  button.onclick = () => {
    if (minutes !== state.timer.minutes) resetTimer(minutes);
  };
  byId('choices').append(button);
});
byId('reset').onclick = () => resetTimer(state.timer.minutes);
byId('toggle').onclick = () => {
  const timer = state.timer;
  if (timer.deadline) pause();
  else {
    const task = timer.target && findTask(timer.target.id);
    if (task) timer.target = {id:task.id,title:task.title,skill:task.skill};
    timer.remaining ||= timer.minutes * 60000;
    timer.deadline = Date.now() + timer.remaining;
  }
  change();
};

function renderTimer() {
  const timer = state.timer;
  const remaining = remainingTime(timer);
  const seconds = Math.ceil(remaining / 1000);
  byId('time').textContent = digits(pad(Math.floor(seconds / 60)) + ':' + pad(seconds % 60));
  byId('ring').style.setProperty('--amount', remaining / (timer.minutes * 600) + '%');
  byId('status').textContent = !remaining ? 'پایان تمرکز' : timer.deadline ? 'در حال تمرکز' :
    remaining === timer.minutes * 60000 ? 'زمان تمرکز' : 'مکث';
  const label = timer.deadline ? 'Ⅱ  مکث' : remaining === 0 ? 'شروع دوباره' :
    remaining < timer.minutes * 60000 ? '▶  ادامه' : '▶  شروع';
  if (byId('toggle').textContent !== label) byId('toggle').textContent = label;
  [...byId('choices').children].forEach((button, i) =>
    button.setAttribute('aria-pressed', durations[i] === timer.minutes));
}

function chart(id, entries) {
  const max = Math.max(1,...entries.map(([,value]) => value));
  byId(id).replaceChildren(...entries.map(([name,value]) => {
    const item = document.createElement('div');
    item.innerHTML = '<div class="row"><span></span><b></b></div><progress></progress>';
    item.querySelector('span').textContent = name;
    item.querySelector('b').textContent = duration(value);
    const bar = item.querySelector('progress');
    bar.setAttribute('aria-label',name);
    bar.max = max;
    bar.value = value;
    return item;
  }));
}

function renderReport() {
  const week = weekDates();
  const data = structuredClone(state);
  pause(data);
  const logs = data.log.filter(item => week.includes(item.day));
  const sum = items => items.reduce((total,item) => total + item.ms,0);
  const tasks = week.flatMap(tasksOn);
  const done = tasks.filter(task => task.done).length;
  const totals = [
    ['تمرکز هفته',duration(sum(logs))],
    ['فعالیت انجام‌شده',digits(done + ' از ' + tasks.length)],
    ['روز مطالعه',digits(week.filter(completed).length)],
    ['پیشرفت هفته',digits(tasks.length ? Math.round(100*done/tasks.length) : 0) + '٪']
  ];
  byId('totals').replaceChildren(...totals.map(([name,value]) => {
    const item = document.createElement('div');
    item.textContent = name;
    const label = document.createElement('strong');
    label.textContent = value;
    item.append(label);
    return item;
  }));
  chart('daily',week.map((day,i) => [names[i],sum(logs.filter(item => item.day === day))]));
  chart('skills',[...skills,general].map(skill => [skill,sum(logs.filter(item => item.skill === skill))]));
}

function message(text) {
  byId('message').textContent = text;
}

byId('download').onclick = () => {
  const copy = structuredClone(state);
  pause(copy);
  const url = URL.createObjectURL(new Blob([JSON.stringify(copy)],{type:'application/json'}));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'zabanyar-' + today + '.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url),60000);
};

function restore(raw, undo = false) {
  const data = JSON.parse(raw);
  if (!validate(data) || data.timer.deadline !== null) throw Error('Invalid backup');
  const count = Object.values(data.days).flat().length;
  const notice = locked ? 'داده‌های ناخوانا جدا نگه داشته می‌شوند.' : 'نسخه فعلی برای بازگشت نگه داشته می‌شود.';
  if (!confirm(digits('این نسخه شامل ' + count + ' فعالیت است. جایگزین اطلاعات فعلی شود؟ ' + notice))) return;
  if (localStorage.getItem(key) !== saved) throw Error('Stale data');
  if (!locked) {
    const previous = structuredClone(state);
    pause(previous);
    localStorage.setItem(undoKey,JSON.stringify(previous));
  } else if (saved !== null) {
    localStorage.setItem(key + '.damaged.' + Date.now(),saved);
  }
  if (!persist(data,true)) throw Error('Write failed');
  selected = today;
  message(undo ? 'نسخه قبلی بازگردانده شد.' : 'بازیابی انجام شد.');
  render();
}

byId('upload').onclick = () => byId('file').click();
byId('file').onchange = async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    restore(await file.text());
  } catch {
    message('بازیابی انجام نشد. فایل، فضای ذخیره‌سازی و باز نبودن برنامه در پنجره دیگر را بررسی کن.');
  }
};
byId('undo').onclick = () => {
  try {
    restore(localStorage.getItem(undoKey),true);
  } catch {
    message('بازگشت انجام نشد. اطلاعات فعلی تغییر نکرد.');
  }
};

const views = ['plan','stats','backup'];
views.forEach(id => {
  byId(id).onclick = () => {
    view = id;
    render();
  };
});

function render() {
  const total = tasksOn(today).length;
  const done = completed(today);
  const percent = total ? Math.round(done * 100 / total) : 0;
  byId('date').textContent = new Date().toLocaleDateString('fa-IR', {
    weekday:'long', day:'numeric', month:'long', year:'numeric'
  });
  byId('percent').textContent = digits(percent) + '٪';
  byId('progress').value = percent;
  byId('count').textContent = digits(`${done} از ${total} فعالیت انجام شده`);
  byId('streak').textContent = digits(streakLength()) + ' روز متوالی';
  views.forEach(id => byId(id).setAttribute('aria-pressed',view === id));
  byId('calendar').hidden = view === 'backup';
  byId('planner').hidden = view !== 'plan';
  byId('report').hidden = view !== 'stats';
  byId('storage').hidden = view !== 'backup';
  byId('download').disabled = locked;
  byId('plan').disabled = locked;
  byId('stats').disabled = locked;
  try { byId('undo').hidden = !localStorage.getItem(undoKey); } catch { byId('undo').hidden = true; }
  renderCalendar();
  if (view === 'stats') renderReport();
  byId('dayTitle').textContent = selected === today ? 'برنامه امروز' : dateLabel(selected);
  byId('empty').hidden = tasksOn(selected).length > 0;
  tasksOn(selected).sort((a,b) => a.start.localeCompare(b.start));
  byId('tasks').replaceChildren(...tasksOn(selected).map(task => taskRow(task,selected)));
  renderFocus();
  renderTimer();
}

function refresh() {
  const day = dayKey();
  if (today !== day) {
    if (selected === today) selected = day;
    today = day;
    render();
  }
  if (state.timer.deadline && !remainingTime(state.timer)) {
    pause();
    change();
  } else if (state.timer.deadline) renderTimer();
}

if (!locked && saved === null) persist();
if (locked) view = 'backup';
render();
refresh();
setInterval(refresh,500);
document.addEventListener('visibilitychange',refresh);
window.addEventListener('storage',event => {
  if (event.key === key && event.newValue !== saved) {
    warn('اطلاعات در پنجره دیگری تغییر کرده است. صفحه را تازه کن.');
  }
});
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then(registration => {
    function showUpdate() {
      warn('نسخه تازه آماده است. برای دریافت آن، همه پنجره‌های زبان‌یار را ببند و دوباره باز کن.');
    }
    if (registration.waiting) showUpdate();
    registration.onupdatefound = () => {
      const worker = registration.installing;
      worker.onstatechange = () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) showUpdate();
      };
    };
  }).catch(() => warn('اجرای آفلاین فعال نشد.'));
}

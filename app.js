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

function read(key, fallback, validate) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const value = JSON.parse(raw);
    if (validate(value)) return value;
  } catch {}
  warn('بخشی از داده‌های ذخیره‌شده خوانده نشد.');
  return fallback;
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    warn('ذخیره‌سازی در مرورگر ممکن نیست. تغییرات ممکن است با بستن صفحه از دست بروند.');
  }
}

const validTime = value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
function validTask(task) {
  return task && typeof task.title === 'string' && task.title.trim() &&
    skills.includes(task.skill) && validTime(task.start) &&
    (task.end === '' || (validTime(task.end) && task.end > task.start)) &&
    typeof task.done === 'boolean';
}

let today = dayKey();
const days = read('study.days', {}, value => value && typeof value === 'object' &&
  !Array.isArray(value) && Object.entries(value).every(([day, tasks]) =>
    /^\d{4}-\d{2}-\d{2}$/.test(day) && Array.isArray(tasks) && tasks.every(validTask)));

function streakLength(date = new Date()) {
  const studied = () => days[dayKey(date)]?.some(task => task.done);
  if (!studied()) date.setDate(date.getDate() - 1);
  let length = 0;
  while (studied()) {
    length++;
    date.setDate(date.getDate() - 1);
  }
  return length;
}

function updateTasks(tasks) {
  days[today] = tasks.sort((a, b) => a.start.localeCompare(b.start));
  save('study.days', days);
  renderDay();
}

function taskRow(task, tasks) {
  const row = document.createElement('li');
  row.innerHTML = `
    <input type="checkbox">
    <div><b dir="auto"></b><small><svg viewBox="0 0 24 24"><use href="#clock"/></svg><span></span></small></div>
    <span class="tag"></span>
    <button class="remove"><svg viewBox="0 0 24 24"><use href="#trash"/></svg></button>`;
  row.querySelector('b').textContent = task.title;
  row.querySelector('small span').textContent = digits(task.start + (task.end ? ' تا ' + task.end : ''));
  const tag = row.querySelector('.tag');
  tag.textContent = task.skill;
  tag.classList.add('s' + skills.indexOf(task.skill));
  const check = row.querySelector('input');
  check.checked = task.done;
  check.setAttribute('aria-label', task.title);
  check.onchange = () => {
    task.done = check.checked;
    updateTasks(tasks);
  };
  const remove = row.querySelector('button');
  remove.setAttribute('aria-label', 'حذف ' + task.title);
  remove.onclick = () => updateTasks(tasks.filter(item => item !== task));
  return row;
}

function renderDay() {
  const tasks = days[today] || [];
  const done = tasks.filter(task => task.done).length;
  const percent = tasks.length ? Math.round(done * 100 / tasks.length) : 0;
  byId('date').textContent = new Date().toLocaleDateString('fa-IR', {
    weekday:'long', day:'numeric', month:'long', year:'numeric'
  });
  byId('percent').textContent = digits(percent) + '٪';
  byId('progress').value = percent;
  byId('count').textContent = digits(`${done} از ${tasks.length} فعالیت انجام شده`);
  byId('streak').textContent = digits(streakLength()) + ' روز متوالی';
  byId('tasks').replaceChildren(...tasks.map(task => taskRow(task, tasks)));
  byId('empty').hidden = tasks.length > 0;
}

const form = byId('form');
skills.forEach(skill => form.elements.skill.add(new Option(skill, skill)));
byId('add').onclick = () => {
  form.reset();
  byId('error').textContent = '';
  byId('modal').showModal();
};
byId('cancel').onclick = () => byId('modal').close();
form.onsubmit = event => {
  event.preventDefault();
  const task = Object.fromEntries(new FormData(form));
  task.title = task.title.trim();
  task.done = false;
  if (!validTask(task)) {
    byId('error').textContent = task.title ? 'زمان پایان باید بعد از شروع باشد.' : 'عنوان را وارد کن.';
    return;
  }
  today = dayKey();
  updateTasks([...(days[today] || []), task]);
  byId('modal').close();
};
byId('sample').onclick = () => updateTasks([
  {title:'مرور لغات جدید', skill:'لغت', start:'08:00', end:'08:20', done:false},
  {title:'تمرین زمان گذشته', skill:'گرامر', start:'10:30', end:'11:00', done:false},
  {title:'خواندن یک داستان کوتاه', skill:'خواندن', start:'16:00', end:'', done:false},
  {title:'تمرین مکالمه روزمره', skill:'مکالمه', start:'19:00', end:'19:25', done:false}
]);

function freshTimer(minutes) {
  return {minutes, remaining:minutes * 60000, deadline:null};
}

let timer = read('study.timer', freshTimer(25), value => value &&
  durations.includes(value.minutes) && Number.isFinite(value.remaining) &&
  value.remaining >= 0 && value.remaining <= value.minutes * 60000 &&
  (value.deadline === null || (Number.isSafeInteger(value.deadline) && value.deadline > 0)));

function remainingTime() {
  if (timer.deadline === null) return timer.remaining;
  return Math.max(0, Math.min(timer.minutes * 60000, timer.deadline - Date.now()));
}

function setTimer(next) {
  timer = next;
  save('study.timer', timer);
  renderTimer();
}

function renderTimer() {
  const remaining = remainingTime();
  if (!remaining && timer.deadline) {
    return setTimer({...timer, remaining:0, deadline:null});
  }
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

durations.forEach(minutes => {
  const button = document.createElement('button');
  button.textContent = digits(minutes) + ' دقیقه';
  button.onclick = () => {
    if (minutes !== timer.minutes) setTimer(freshTimer(minutes));
  };
  byId('choices').append(button);
});
byId('reset').onclick = () => setTimer(freshTimer(timer.minutes));
byId('toggle').onclick = () => {
  if (timer.deadline) {
    setTimer({...timer, remaining:remainingTime(), deadline:null});
  } else {
    const remaining = timer.remaining || timer.minutes * 60000;
    setTimer({...timer, remaining, deadline:Date.now() + remaining});
  }
};

function refresh() {
  if (today !== dayKey()) {
    today = dayKey();
    renderDay();
  }
  renderTimer();
}

renderDay();
refresh();
setInterval(refresh, 500);
document.addEventListener('visibilitychange', refresh);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => warn('اجرای آفلاین فعال نشد.'));
}

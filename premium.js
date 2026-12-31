// إضافات Bac Tracker Premium
const THEMES = { emerald: 156, ocean: 210, violet: 258, gold: 42, rose: 340 };
const hue = () => THEMES[data.theme] ?? 156;
const color = (l = 60, s = 70) => `hsl(${hue()}, ${s}%, ${l}%)`;

function applyTheme() {
  document.documentElement.style.setProperty('--h', hue());
  document.querySelector('meta[name=theme-color]').content = color(6, 40);
}

// اقتراح المادة الأقل دراسة وأول درس ما خلص فيها
function suggestion() {
  return subjects
    .filter(s => s.lessons.some(l => !l.completed))
    .sort((a, b) => (a.studyMinutes || 0) - (b.studyMinutes || 0))[0];
}

let noise = null;
function toggleNoise() {
  if (noise) { noise.close(); noise = null; return; }
  noise = new (window.AudioContext || window.webkitAudioContext)();
  const buf = noise.createBuffer(1, noise.sampleRate * 8, noise.sampleRate);
  const out = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < out.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    out[i] = last * 3;
  }
  const src = noise.createBufferSource(), gain = noise.createGain();
  src.buffer = buf;
  src.loop = true;
  gain.gain.value = 0.35;
  src.connect(gain).connect(noise.destination);
  src.start();
}

// بطاقة إنجاز كصورة للمشاركة
function shareCard() {
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 1350;
  const x = c.getContext('2d');
  x.fillStyle = color(5, 40);
  x.fillRect(0, 0, 1080, 1350);
  x.textAlign = 'center';
  x.direction = 'rtl';
  const write = (t, y, size, color) => {
    x.font = `700 ${size}px "IBM Plex Sans Arabic", sans-serif`;
    x.fillStyle = color;
    x.fillText(t, 540, y);
  };
  const week = [0, 1, 2, 3, 4, 5, 6].reduce((n, i) => n + (data.log[dateStr(-i)] || 0), 0);
  write('Bac Tracker', 180, 60, color(78));
  write(String(week), 620, 280, color());
  write('دقيقة دراسة بآخر 7 أيام', 750, 56, '#edf7f1');
  write(`🔥 ${streak()} أيام متتالية`, 1000, 64, '#edf7f1');
  write('مستمر، خطوة بخطوة', 1200, 42, '#91a69a');
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = `bac-week-${dateStr()}.png`;
  a.click();
}

function heatmap() {
  const cells = [];
  for (let i = -83; i <= 0; i++) {
    const m = data.log[dateStr(i)] || 0;
    const o = m ? 0.3 + 0.7 * Math.min(1, m / data.goal) : 0.08;
    cells.push(`<i style="--o:${o}" title="${dateStr(i)}: ${m} دقيقة"></i>`);
  }
  return card('🗓️ التزامك بآخر 12 أسبوع', `<div class="heat">${cells.join('')}</div>`);
}

function ring() {
  const el = $('#clock');
  if (!el) return;
  el.classList.add('ring');
  const p = timer ? 100 - secondsLeft() / (timer.min * 60) * 100 : 0;
  el.style.setProperty('--p', p + '%');
}

function celebrate() {
  const today = dateStr();
  if ((data.log[today] || 0) < data.goal || localStorage.getItem('bacParty') === today) return;
  localStorage.setItem('bacParty', today);
  for (let i = 0; i < 60; i++) {
    const p = document.createElement('i');
    p.className = 'confetti';
    p.style.cssText = `left:${Math.random() * 100}vw;background:${`hsl(${Object.values(THEMES)[i % 5]},80%,60%)`};animation-delay:${Math.random()}s`;
    document.body.append(p);
    setTimeout(() => p.remove(), 4000);
  }
}

Object.assign(actions, {
  theme: el => { data.theme = el.dataset.v; },
  noise: toggleNoise,
  share: shareCard,
  quick: el => {
    data.lastMin = 25;
    timer = { min: 25, subject: el.dataset.id, rest: false, end: Date.now() + 25 * 60000 };
  }
});

// امتحانات المواد والملاحظات
function examsCard() {
  const rows = (data.exams || []).slice().sort((a, b) => a.date.localeCompare(b.date)).map(e => {
    const d = Math.round((new Date(e.date + 'T00:00') - new Date(dateStr() + 'T00:00')) / 864e5);
    return `<div class="item"><span>${esc(e.name)}<br><small>${d > 0 ? 'باقي ' + d + ' يوم' : d === 0 ? 'اليوم، بالتوفيق!' : 'خلص'}</small></span>${del('delExam', e.id)}</div>`;
  }).join('');
  return card('📅 برنامج الامتحانات', rows + `<form data-f="exam"><input name="name" placeholder="المادة" required><input type="date" name="date" required><button>إضافة</button></form>`);
}

const notesCard = () => card('📝 ملاحظاتي',
  `<textarea id="notes" rows="5" placeholder="أفكار، أسئلة للأستاذ، صفحات لازم ترجعلها...">${esc(data.notes || '')}</textarea>`);

document.addEventListener('input', e => {
  if (e.target.id === 'notes') { data.notes = e.target.value; save(); }
});
document.addEventListener('submit', e => {
  if (e.target.dataset.f !== 'exam') return;
  const v = Object.fromEntries(new FormData(e.target));
  (data.exams ||= []).push({ id: Date.now(), ...v });
  update();
});
actions.delExam = el => { data.exams = data.exams.filter(x => x.id != el.dataset.id); };

const baseRender = render;
render = function () {
  applyTheme();
  baseRender();
  const page = $('#p-' + tab);

  if (tab === 'today') {
    const s = suggestion();
    if (s && !timer) {
      const lesson = s.lessons.find(l => !l.completed);
      page.querySelector('.hero').insertAdjacentHTML('afterend',
        `<div class="card smart"><h2>✨ شو أدرس هلق؟</h2>
        <p>${esc(s.title)}: ${esc(lesson.title)}</p>
        <button data-a="quick" data-id="${s.id}">ابدأ 25 دقيقة</button></div>`);
    }
    $('#clock').closest('.card').insertAdjacentHTML('beforeend',
      `<div class="row"><button class="ghost" data-a="noise">${noise ? '🔇 وقّف صوت التركيز' : '🎧 صوت تركيز'}</button></div>`);
    ring();
  }

  if (tab === 'more') {
    page.insertAdjacentHTML('afterbegin', examsCard() + notesCard() + heatmap());
    page.insertAdjacentHTML('beforeend',
      card('🎨 لون التطبيق', `<div class="swatches">${Object.entries(THEMES).map(([k, t]) =>
        `<button data-a="theme" data-v="${k}" style="--c:hsl(${t},70%,58%)" class="${hue() === t ? 'sel' : ''}" aria-label="${k}"></button>`).join('')}</div>`) +
      card('📤 شارك إنجازك', '<button data-a="share">حمّل صورة أسبوعك</button>'));
  }

  celebrate();
};

setInterval(ring, 1000);
render();

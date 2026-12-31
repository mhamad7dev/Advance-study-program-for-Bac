const $ = s => document.querySelector(s);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const INTERVALS = [1, 3, 7, 14, 30];
const DAYS = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const PRESET = ['اللغة العربية','اللغة الإنكليزية','اللغة الفرنسية','الفلسفة','التاريخ','الجغرافيا','التربية الدينية'];
const QUOTES = ['درس صغير اليوم أحسن من تراكم كبير بكرا.','المراجعة هي سر الحفظ.','مو لازم يكون يومك مثالي، المهم تكمل.','تعبك هلق فرحتك يوم النتائج.'];

const dateStr = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map(n => String(n).padStart(2, '0')).join('-');
};

let subjects = load('bacSubjects', []);
let data = {
  exam: '',
  goal: 180,
  log: {},
  tasks: [],
  plan: [],
  cards: [],
  ...load('bacData', {})
};
let timer = load('bacTimer', null);
let tab = 'today', flipped = false, cardIndex = 0;

function save() {
  localStorage.setItem('bacSubjects', JSON.stringify(subjects));
  localStorage.setItem('bacData', JSON.stringify(data));
  localStorage.setItem('bacTimer', JSON.stringify(timer));
}

const update = () => { save(); render(); };
const find = id => subjects.find(s => s.id == id);
const options = first =>
  `<option value="">${first}</option>` +
  subjects.map(s => `<option value="${s.id}">${esc(s.title)}</option>`).join('');

const pct = (a, b) => b ? Math.min(100, Math.round(a / b * 100)) : 0;
const bar = p => `<div class="bar"><i style="width:${p}%"></i></div>`;
const del = (a, id) => `<button class="del" data-a="${a}" data-id="${id}" aria-label="حذف">✕</button>`;
const card = (title, body) => `<div class="card"><h2>${title}</h2>${body}</div>`;
const empty = t => `<p>${t}</p>`;
const clock = s =>
  [Math.floor(s / 60), s % 60]
    .map(n => String(n).padStart(2, '0')).join(':');

const formatTime12 = value => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value || ''));
  if (!match) return esc(value || '');

  const hour = Number(match[1]);
  const minute = match[2];

  if (hour > 23 || Number(minute) > 59) return esc(value);

  const period = hour < 12 ? 'ص' : 'م';
  const hour12 = hour % 12 || 12;

  return `${hour12}:${minute} ${period}`;
};

const secondsLeft = () =>
  !timer ? null :
  timer.end ? Math.max(0, Math.round((timer.end - Date.now()) / 1000)) :
  timer.left;

function streak() {
  let n = 0, i = data.log[dateStr()] ? 0 : -1;
  while (data.log[dateStr(i)]) {
    n++;
    i--;
  }
  return n;
}

const views = {
  today() {
    const days = data.exam
      ? Math.ceil((new Date(data.exam + 'T00:00') - new Date()) / 864e5)
      : null;

    const studied = data.log[dateStr()] || 0;

    const due = subjects.flatMap(s =>
      s.lessons
        .filter(l => l.completed && l.nextReview && l.nextReview <= dateStr())
        .map(l => [s, l])
    );

    const plan = data.plan.filter(p => p.day == new Date().getDay());

    return `<div class="card hero">
      ${days === null
        ? '<p>حدد تاريخ أول امتحان</p>'
        : `<b>${Math.max(0, days)}</b><p>يوم للامتحان</p>`}
      <div class="row">
        <input type="date" data-c="exam" value="${data.exam}" aria-label="تاريخ الامتحان">
      </div>
    </div>
    <p class="card">💡 ${QUOTES[new Date().getDate() % QUOTES.length]}</p>` +

    card(
      `🎯 هدف اليوم · 🔥 ${streak()} يوم متتالي`,
      `<p>${studied} من ${data.goal} دقيقة</p>${bar(pct(studied, data.goal))}`
    ) +

    card(
      '⏱️ مؤقت التركيز',
      `<div class="timer" id="clock">
        ${clock(secondsLeft() ?? (data.lastMin || 25) * 60)}
      </div>
      ${timer
        ? `<div class="row">
            <button data-a="pause">${timer.end ? 'إيقاف مؤقت' : 'متابعة'}</button>
            <button class="ghost" data-a="reset">إلغاء</button>
          </div>`
        : `<form data-f="timer">
            <select name="s">${options('بدون مادة')}</select>
            <input type="number" name="m" id="minutes" min="1" max="600" required value="${data.lastMin || 25}" aria-label="المدة بالدقائق">
            <small>دقيقة</small>
            <button>ابدأ</button>
            <button class="ghost" value="rest">استراحة</button>
          </form>`}`
    ) +

    card(
      `🧠 مراجعات اليوم (${due.length})`,
      due.map(([s, l]) =>
        `<div class="item">
          <span>${esc(l.title)}<br><small>${esc(s.title)}</small></span>
          <button data-a="review" data-id="${l.id}" data-s="${s.id}">راجعت ✓</button>
        </div>`
      ).join('') || empty('ما في مراجعات مستحقة. علّم على درس أنهيته لتنجدول مراجعته.')
    ) +

    card(
      '✅ مهام اليوم',
      data.tasks.map(t =>
        `<div class="item">
          <input type="checkbox" data-c="task" data-id="${t.id}" ${t.done ? 'checked' : ''}>
          <span class="${t.done ? 'done' : ''}">${esc(t.text)}</span>
          ${del('delTask', t.id)}
        </div>`
      ).join('') +
      `<form data-f="task">
        <input name="text" placeholder="مهمة جديدة" required>
        <button>إضافة</button>
      </form>`
    ) +

    card(
      '📌 برنامج اليوم',
      plan.map(p =>
        `<div class="item plan-item">
          <span>
            <b class="plan-time">${formatTime12(p.time)}</b>
            <span class="plan-separator"> · </span>
            ${esc(p.text)}
          </span>
        </div>`
      ).join('') || empty('ضيف حصصك من صفحة الجدول.')
    );
  },

  subjects() {
    const all = subjects.flatMap(s => s.lessons);
    const total = pct(all.filter(l => l.completed).length, all.length);

    return card(
      `الإنجاز العام ${total}%`,
      bar(total) +
      `<form data-f="subject">
        <input name="text" placeholder="مادة جديدة" required>
        <button>إضافة</button>
      </form>
      ${subjects.length
        ? ''
        : '<div class="row"><button class="ghost" data-a="preset">أضف مواد الأدبي دفعة وحدة</button></div>'}`
    ) +

    subjects.map(s => {
      const p = pct(s.lessons.filter(l => l.completed).length, s.lessons.length);

      return `<div class="card">
        <div class="item">
          <span>
            <b>${esc(s.title)}</b><br>
            <small>${p}% · ${s.studyMinutes || 0} دقيقة دراسة</small>
          </span>
          ${del('delSubject', s.id)}
        </div>
        ${bar(p)}
        ${s.lessons.map(l =>
          `<div class="item">
            <input type="checkbox" data-c="lesson" data-s="${s.id}" data-id="${l.id}" ${l.completed ? 'checked' : ''}>
            <span class="${l.completed ? 'done' : ''}">
              ${esc(l.title)}
              ${l.completed && l.nextReview
                ? `<br><small>المراجعة: ${l.nextReview}</small>`
                : ''}
            </span>
            <button class="del" data-a="delLesson" data-s="${s.id}" data-id="${l.id}" aria-label="حذف">✕</button>
          </div>`
        ).join('')}
        <form data-f="lesson" data-s="${s.id}">
          <input name="text" placeholder="درس أو وحدة" required>
          <button class="ghost">+ درس</button>
        </form>
      </div>`;
    }).join('');
  },

  plan() {
    return card(
      '🔔 تنبيهات الحصص',
      `<div class="row">
        <button data-a="notify">
          ${window.Notification?.permission === 'granted'
            ? 'التنبيهات مفعّلة ✓'
            : 'فعّل التنبيهات'}
        </button>
        <button class="ghost" data-a="ics">📅 أضف للتقويم</button>
      </div>
      <p>تنبيه التطبيق بيشتغل وهو مفتوح. للتنبيه وهو مسكّر استخدم التقويم.</p>`
    ) +

    card(
      'حصة جديدة',
      `<form data-f="plan">
        <select name="day">
          ${DAYS.map((d, i) => `<option value="${i}">${d}</option>`).join('')}
        </select>
        <input type="time" name="time" required>
        <input name="text" placeholder="المادة أو الدرس" required>
        <button>إضافة</button>
      </form>`
    ) +

    [6, 0, 1, 2, 3, 4, 5].map(i =>
      card(
        DAYS[i],
        data.plan
          .filter(p => p.day == i)
          .sort((a, b) => a.time.localeCompare(b.time))
          .map(p =>
            `<div class="item plan-item">
              <span>
                <b class="plan-time">${formatTime12(p.time)}</b>
                <span class="plan-separator"> · </span>
                ${esc(p.text)}
              </span>
              ${del('delPlan', p.id)}
            </div>`
          ).join('') || empty('فاضي')
      )
    ).join('');
  },

  cards() {
    const c = data.cards[cardIndex % data.cards.length];

    return card(
      'بطاقات الحفظ',
      `<p>للتواريخ والتعاريف والمفردات والشواهد.</p>
      <form data-f="card">
        <input name="q" placeholder="السؤال" required>
        <input name="a" placeholder="الجواب" required>
        <button>إضافة</button>
      </form>`
    ) +

    (c
      ? `<div class="card flash" data-a="flip" role="button" tabindex="0">
          ${esc(flipped ? c.a : c.q)}
          <p>${flipped ? 'الجواب' : 'اكبس لتشوف الجواب'}</p>
        </div>
        <div class="row">
          <button data-a="next">التالية (${cardIndex % data.cards.length + 1}/${data.cards.length})</button>
          <button class="del" data-a="delCard" data-id="${c.id}">حذف البطاقة</button>
        </div>`
      : empty('ضيف أول بطاقة.')
    );
  },

  achievements() {
    const allLessons = subjects.flatMap(subject =>
      Array.isArray(subject.lessons) ? subject.lessons : []
    );
    const completedLessons = allLessons.filter(lesson => lesson.completed).length;
    const totalMinutes = Object.values(data.log || {}).reduce(
      (total, minutes) => total + (Number(minutes) || 0), 0
    );
    const todayMinutes = Number(data.log?.[dateStr()] || 0);
    const currentStreak = streak();
    const doneTasks = (data.tasks || []).filter(task => task.done).length;

    const xp = totalMinutes + completedLessons * 25 + currentStreak * 10 + doneTasks * 5;
    const level = Math.floor(xp / 250) + 1;
    const levelXp = xp % 250;
    const levelProgress = pct(levelXp, 250);

    const challenges = [
      {
        icon: '⏱️', title: 'جلسة تركيز', detail: 'ادرس 25 دقيقة اليوم',
        value: Math.min(todayMinutes, 25), target: 25, unit: 'دقيقة'
      },
      {
        icon: '📚', title: 'إنجاز الدروس', detail: 'أكمل 3 دروس',
        value: completedLessons, target: 3, unit: 'دروس'
      },
      {
        icon: '✅', title: 'المهام', detail: 'أنجز 3 مهام',
        value: doneTasks, target: 3, unit: 'مهام'
      },
      {
        icon: '🔥', title: 'الاستمرارية', detail: 'حافظ على سلسلة 3 أيام',
        value: currentStreak, target: 3, unit: 'أيام'
      }
    ];

    const badges = [
      { icon: '🌱', title: 'أول خطوة', desc: 'سجّل أول دقيقة دراسة', unlocked: totalMinutes > 0 },
      { icon: '📖', title: 'أول درس', desc: 'أكمل درساً واحداً', unlocked: completedLessons >= 1 },
      { icon: '⚡', title: 'نصف ساعة', desc: 'اجمع 30 دقيقة دراسة', unlocked: totalMinutes >= 30 },
      { icon: '🎯', title: 'ملتزم بالهدف', desc: 'حقق هدفك اليومي', unlocked: todayMinutes >= Number(data.goal || 180) },
      { icon: '🔥', title: 'ثلاثة أيام', desc: 'حافظ على سلسلة 3 أيام', unlocked: currentStreak >= 3 },
      { icon: '🏅', title: 'عشرة دروس', desc: 'أكمل 10 دروس', unlocked: completedLessons >= 10 },
      { icon: '🧠', title: 'صانع البطاقات', desc: 'أنشئ 5 بطاقات حفظ', unlocked: (data.cards || []).length >= 5 },
      { icon: '💎', title: 'عشر ساعات', desc: 'اجمع 600 دقيقة دراسة', unlocked: totalMinutes >= 600 }
    ];

    const unlocked = badges.filter(badge => badge.unlocked).length;

    return `<div class="card achievement-hero">
      <div class="achievement-kicker">BAC TRACKER · YOUR PROGRESS</div>
      <div class="achievement-top">
        <div>
          <h2>رحلتك نحو التفوق</h2>
          <span class="xp-total">${xp.toLocaleString('ar-SY')} <small>XP</small></span>
          <small>نقاط الخبرة المكتسبة</small>
        </div>
        <div class="trophy-orb" aria-hidden="true">🏆</div>
      </div>
      <div class="level-track">
        <div class="level-track-label"><span>المستوى ${level}</span><span>${levelXp} / 250 XP</span></div>
        ${bar(levelProgress)}
      </div>
      <div class="achievement-stats">
        <div><b>${totalMinutes}</b><small>دقيقة دراسة</small></div>
        <div><b>${completedLessons}</b><small>درس مكتمل</small></div>
        <div><b>${currentStreak}</b><small>يوم متتالي 🔥</small></div>
      </div>
    </div>` +

    card(
      '⚔️ تحدياتك',
      challenges.map(challenge => {
        const progress = pct(challenge.value, challenge.target);
        const done = challenge.value >= challenge.target;
        return `<div class="challenge-row ${done ? 'challenge-done' : ''}">
          <div class="challenge-icon">${challenge.icon}</div>
          <div class="challenge-info">
            <div class="challenge-title">${challenge.title}${done ? '<small>مكتمل ✓</small>' : ''}</div>
            <p>${challenge.detail}</p>
            ${bar(progress)}
            <small>${Math.min(challenge.value, challenge.target)} / ${challenge.target} ${challenge.unit}</small>
          </div>
          <div class="challenge-check">${done ? '✓' : '·'}</div>
        </div>`;
      }).join('')
    ) +

    card(
      `🏆 الأوسمة · ${unlocked} من ${badges.length}`,
      `<div class="badge-grid">${badges.map(badge =>
        `<div class="badge-tile ${badge.unlocked ? 'unlocked' : 'locked'}">
          <div class="badge-art">${badge.unlocked ? badge.icon : '🔒'}</div>
          <b>${badge.title}</b>
          <small>${badge.desc}</small>
          <span>${badge.unlocked ? 'تم فتح الوسام' : 'لم يُفتح بعد'}</span>
        </div>`
      ).join('')}</div>`
    );
  },

  more() {
    const week = [-6, -5, -4, -3, -2, -1, 0].map(i =>
      [new Date(dateStr(i) + 'T00:00').getDay(), data.log[dateStr(i)] || 0]
    );

    const max = Math.max(1, ...week.map(w => w[1]));
    const marked = subjects.filter(s => s.max > 0);
    const sum = k => marked.reduce((n, s) => n + (Number(s[k]) || 0), 0);

    return card(
      '📊 دقائق آخر 7 أيام',
      `<div class="chart">
        ${week.map(([d, m]) =>
          `<div>${m}<i style="height:${m / max * 80}px"></i>${DAYS[d].replace('ال', '')}</div>`
        ).join('')}
      </div>`
    ) +

    card(
      '🧮 حاسبة المجموع',
      subjects.map(s =>
        `<div class="item">
          <span>${esc(s.title)}</span>
          <input type="number" min="0" data-c="mark" data-id="${s.id}" value="${s.mark ?? ''}" placeholder="علامتي">
          <input type="number" min="0" data-c="max" data-id="${s.id}" value="${s.max ?? ''}" placeholder="العظمى">
        </div>`
      ).join('') +
      `<p>المجموع: ${sum('mark')} من ${sum('max')} (${pct(sum('mark'), sum('max'))}%)</p>` +
      (subjects.length ? '' : empty('ضيف موادك أولاً.'))
    ) +

    card(
      '⚙️ الإعدادات',
      `<div class="row">
        <label for="goal">الهدف اليومي (دقيقة)</label>
        <input id="goal" type="number" min="10" data-c="goal" value="${data.goal}">
      </div>
      <div class="row">
        <button data-a="export">حفظ نسخة احتياطية</button>
        <button class="ghost" data-a="import">استرجاع نسخة</button>
      </div>`
    );
  }
};

function render() {
  $('#today-label').textContent = new Date().toLocaleDateString('ar-SY', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });

  document.querySelectorAll('.page').forEach(p => {
    p.hidden = p.id !== 'p-' + tab;
  });

  const page = $('#p-' + tab);
  if (page && typeof views[tab] === 'function') {
    page.innerHTML = views[tab]();
  }

  document.querySelectorAll('nav button').forEach(b => {
    b.classList.toggle('on', b.dataset.v === tab);
  });
}

const actions = {
  tab: el => {
    tab = el.dataset.v;
    scrollTo(0, 0);
  },

  preset: () => PRESET.forEach((title, i) =>
    subjects.push({
      id: Date.now() + i,
      title,
      studyMinutes: 0,
      lessons: []
    })
  ),

  pause: () => {
    if (timer.end) {
      timer.left = secondsLeft();
      timer.end = null;
    } else {
      timer.end = Date.now() + timer.left * 1000;
    }
  },

  reset: () => {
    timer = null;
  },

  review: el => {
    const subject = find(el.dataset.s);
    if (!subject) return;
    const lesson = subject.lessons.find(l => l.id == el.dataset.id);
    if (!lesson) return;

    lesson.reviewStage = (lesson.reviewStage || 0) + 1;
    lesson.nextReview = lesson.reviewStage < INTERVALS.length
      ? dateStr(INTERVALS[lesson.reviewStage])
      : null;
  },

  delTask: el => {
    data.tasks = data.tasks.filter(x => x.id != el.dataset.id);
  },

  delPlan: el => {
    data.plan = data.plan.filter(x => x.id != el.dataset.id);
  },

  delCard: el => {
    if (confirm('حذف البطاقة؟')) {
      data.cards = data.cards.filter(x => x.id != el.dataset.id);
      cardIndex = 0;
    }
  },

  delSubject: el => {
    if (confirm('حذف المادة مع كل دروسها؟')) {
      subjects = subjects.filter(x => x.id != el.dataset.id);
    }
  },

  delLesson: el => {
    const s = find(el.dataset.s);
    if (s && confirm('حذف الدرس؟')) {
      s.lessons = s.lessons.filter(l => l.id != el.dataset.id);
    }
  },

  flip: () => {
    flipped = !flipped;
  },

  next: () => {
    cardIndex++;
    flipped = false;
  },

  notify: async () => {
    if (!window.Notification) {
      return alert('متصفحك ما بيدعم الإشعارات، استخدم التقويم.');
    }

    if (await Notification.requestPermission() !== 'granted') {
      return alert('الإشعارات مرفوضة، فعّلها من إعدادات الموقع.');
    }

    render();
    checkPlan();
  },

  ics: () => exportCalendar(),

  import: () => $('#import-file').click(),

  export: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify({ subjects, data })], {
        type: 'application/json'
      })
    );
    a.download = `bac-backup-${dateStr()}.json`;
    a.click();
  }
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el) return;

  const action = actions[el.dataset.a];
  if (typeof action === 'function') {
    action(el);
    update();
  }
});

document.addEventListener('submit', e => {
  e.preventDefault();

  const f = e.target;
  const v = Object.fromEntries(new FormData(f));
  const id = Date.now();
  const type = f.dataset.f;

  if (type === 'timer') {
    const rest = e.submitter?.value === 'rest';
    if (!rest) data.lastMin = +v.m;

    timer = {
      min: +v.m,
      subject: v.s,
      rest,
      end: id + v.m * 60000
    };
  }

  if (type === 'subject') {
    subjects.push({
      id,
      title: v.text,
      studyMinutes: 0,
      lessons: []
    });
  }

  if (type === 'lesson') {
    const subject = find(f.dataset.s);
    if (!subject) return;

    subject.lessons.push({
      id,
      title: v.text,
      completed: false,
      reviewStage: 0,
      nextReview: null
    });
  }

  if (type === 'task') {
    data.tasks.push({
      id,
      text: v.text,
      done: false
    });
  }

  if (type === 'plan') {
    data.plan.push({ id, ...v });
  }

  if (type === 'card') {
    data.cards.push({ id, ...v });
  }

  update();
});

document.addEventListener('change', async e => {
  const el = e.target;
  const { c, id, s } = el.dataset;

  if (el.id === 'import-file') {
    try {
      if (!el.files?.[0]) return;
      const b = JSON.parse(await el.files[0].text());

      if (!Array.isArray(b.subjects) || !b.data) throw new Error('Invalid backup');

      if (confirm('رح تنستبدل بياناتك الحالية. متأكد؟')) {
        subjects = b.subjects;
        data = {
          exam: '',
          goal: 180,
          log: {},
          tasks: [],
          plan: [],
          cards: [],
          ...b.data
        };
      }
    } catch {
      alert('الملف مو نسخة احتياطية صحيحة');
    }

    el.value = '';
  } else if (c === 'exam') {
    data.exam = el.value;
  } else if (c === 'goal') {
    data.goal = +el.value || 180;
  } else if (c === 'task') {
    const task = data.tasks.find(t => t.id == id);
    if (task) task.done = el.checked;
  } else if (c === 'mark' || c === 'max') {
    const subject = find(id);
    if (subject) subject[c] = el.value;
  } else if (c === 'lesson') {
    const subject = find(s);
    const lesson = subject?.lessons.find(l => l.id == id);
    if (!lesson) return;

    lesson.completed = el.checked;
    lesson.reviewStage = 0;
    lesson.nextReview = el.checked ? dateStr(INTERVALS[0]) : null;
  } else {
    return;
  }

  update();
});

function tick() {
  if (!timer || !timer.end) return;

  const left = secondsLeft();

  if ($('#clock')) {
    $('#clock').textContent = clock(left);
  }

  if (left > 0) return;

  const { min, subject, rest } = timer;
  timer = null;

  if (!rest) {
    data.log[dateStr()] = (data.log[dateStr()] || 0) + min;
    const s = find(subject);

    if (s) {
      s.studyMinutes = (s.studyMinutes || 0) + min;
    }
  }

  update();
  navigator.vibrate?.([300, 100, 300]);

  alert(!rest
    ? `أحسنت! تسجلت ${min} دقيقة. خود استراحة.`
    : 'خلصت الاستراحة، يلا نكمل.'
  );
}

setInterval(tick, 1000);

let prompter = null;

const standalone =
  matchMedia('(display-mode: standalone)').matches ||
  navigator.standalone;

$('#install-btn').hidden = !!standalone;

addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  prompter = e;
});

addEventListener('appinstalled', () => {
  $('#install-btn').hidden = true;
});

$('#install-btn').addEventListener('click', async () => {
  if (prompter) {
    prompter.prompt();
    await prompter.userChoice;
    prompter = null;
  } else {
    alert('أندرويد (كروم): قائمة ⋮ ثم "تثبيت التطبيق".\nآيفون (سفاري): زر المشاركة ثم "إضافة إلى الشاشة الرئيسية".');
  }
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

render();
tick();

document.addEventListener('input', e => {
  if (e.target.id === 'minutes') {
    $('#clock').textContent = clock((+e.target.value || 0) * 60);
  }
});

async function checkPlan() {
  if (window.Notification?.permission !== 'granted') return;

  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const sent = load('bacSent', {});

  for (const p of data.plan) {
    if (!p.time) continue;

    const [h, m] = p.time.split(':').map(Number);
    const late = mins - (h * 60 + m);

    if (
      p.day != now.getDay() ||
      late < 0 ||
      late > 10 ||
      sent[p.id] === dateStr()
    ) continue;

    sent[p.id] = dateStr();
    localStorage.setItem('bacSent', JSON.stringify(sent));

    try {
      const reg = await navigator.serviceWorker.ready;
      reg.showNotification('📚 حان وقت الدراسة', {
        body: p.text,
        icon: 'icon-192.png',
        vibrate: [300, 100, 300],
        tag: 'plan-' + p.id
      });
    } catch (error) {
      console.error('Notification error:', error);
    }
  }
}

setInterval(checkPlan, 30000);

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) checkPlan();
});

checkPlan();

function exportCalendar() {
  if (!data.plan.length) {
    return alert('ضيف حصص للجدول أولاً.');
  }

  const events = data.plan.map(p => {
    const offset = (p.day - new Date().getDay() + 7) % 7;
    const start =
      dateStr(offset).replaceAll('-', '') +
      'T' + p.time.replace(':', '') + '00';

    const title = p.text.replace(/([\\,;])/g, '\\$1');

    return [
      'BEGIN:VEVENT',
      `UID:${p.id}@bac-tracker`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
      `DTSTART:${start}`,
      'DURATION:PT1H',
      'RRULE:FREQ=WEEKLY',
      `SUMMARY:📚 ${title}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:حان وقت الدراسة',
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT'
    ].join('\r\n');
  });

  const a = document.createElement('a');

  a.href = URL.createObjectURL(
    new Blob(
      [[
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//BacTracker//AR',
        ...events,
        'END:VCALENDAR'
      ].join('\r\n')],
      { type: 'text/calendar' }
    )
  );

  a.download = 'bac-schedule.ics';
  a.click();
}
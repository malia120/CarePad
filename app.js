{
const byId = id => document.getElementById(id);

// {name}, {hers} and {shes} are filled from the profile, so the partner's copy follows the chosen names and gender.
const PHASES = {
  period: {
    name: 'Period', title: 'Period',
    his: day => `{name} is on day ${day} of {hers} period`,
    ahead: day => `{name} will probably be on day ${day}`,
    prepare: 'Check there are pads or tampons in.',
    body: 'The womb lining is shedding. It usually lasts two to seven days.',
    feeling: 'Cramps and tiredness are common, mostly in the first two days.',
    avoid: 'Don’t ask if {shes} annoyed because of {hers} period.',
    tips: ['Make a hot water bottle', 'Sort dinner without being asked', 'Check there are pads or tampons'],
  },
  follicular: {
    name: 'Follicular', title: 'Follicular phase',
    his: () => '{name}’s period has finished',
    ahead: () => '{name}’s period should be over',
    prepare: 'Nothing to sort.',
    body: 'Oestrogen rises and an egg matures.',
    feeling: 'Many people have more energy now.',
    avoid: 'Don’t stop making an effort now the period is over.',
    tips: ['Book something for the two of you', 'Ask how {hers} week is going'],
  },
  ovulation: {
    // The partner's wording avoids fertile-day language, which can be used to pressure someone.
    name: 'Ovulation', title: 'Ovulation',
    his: () => '{name} is mid-cycle',
    ahead: () => '{name} will be mid-cycle',
    prepare: 'Nothing to sort.',
    body: 'An egg is released around now. The date is an estimate.',
    feeling: 'Some people feel more sociable. Many notice nothing.',
    avoid: 'Don’t read anything into the date.',
    tips: ['Put your phone away at dinner', 'Go out for coffee together'],
  },
  luteal: {
    name: 'Luteal', title: 'Luteal phase',
    his: () => '{name}’s next period is on its way',
    ahead: () => '{name} will be in the run-up to {hers} period',
    prepare: 'Get {hers} favourite snacks in.',
    body: 'Progesterone rises, then falls before the next period.',
    feeling: 'Bloating, cravings and a shorter temper are common in the last week. Plenty of people get none.',
    avoid: 'Don’t blame {hers} feelings on hormones.',
    tips: ['Buy {hers} favourite snacks', 'Take a chore off {hers} list'],
  },
};
const PRONOUNS = { Woman: ['her', 'she’s'], Man: ['his', 'he’s'], 'Non-binary': ['their', 'they’re'] };
const SYMPTOMS = ['Crampy', 'Tired', 'Bloated', 'Headache'];
const MOODS = ['Good', 'Low', 'Irritable', 'Unsociable'];
const SUGGESTIONS = ['Flowers', 'Hot water bottle', 'My favourite snacks', 'A cuddle', 'Cook tonight', 'Leave me be'];
const REPLIES = ['On it', 'Can’t right now'];
const LIMITS = { periodLength: [2, 9], cycleLength: [21, 40] };
// A general tip on the same topic as the tracker's own words would only repeat them.
const TIP_TOPICS = [/hot water/i, /pads|tampons/i, /dinner|cook/i, /snack/i, /chore/i];

// Dates are whole-day numbers, so clock changes can't shift a day.
const MS_PER_DAY = 864e5;
const now = new Date();
const realToday = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / MS_PER_DAY;
// "See another day" moves this, so every view treats the sample day as today.
let today = realToday;
const formatDay = (day, options) => new Date(day * MS_PER_DAY).toLocaleDateString('en-GB', { timeZone: 'UTC', ...options });
const longDate = day => formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' });
const shortDate = day => formatDay(day, { day: 'numeric', month: 'long' });
const daysFrom = (start, count) => Array.from({ length: count }, (_, i) => start + i);
const listWords = (items, last) => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${last} ${items.at(-1)}`;

const SAMPLE_START = realToday - 1;
const sampleLoggedDays = () => [
  ...daysFrom(SAMPLE_START - 56, 5), ...daysFrom(SAMPLE_START - 28, 5),
  ...daysFrom(SAMPLE_START, 5).filter(day => day <= today),
];
const SAMPLE_DAYS = {
  'Day 2': () => 0,
  'Mid-cycle': () => state.cycleLength - 16,
  'Two days before': () => state.cycleLength - 3,
  'Next period': () => state.cycleLength - 1,
};

const NO_USUAL_HELP = { period: '', follicular: '', ovulation: '', luteal: '' };
const INVITE_CODE = 'K7M2QD';

let state = {
  herName: 'Maya',
  partnerName: 'Jake',
  gender: 'Woman',
  partnerGender: '',
  dayShift: 0,
  loggedDays: sampleLoggedDays(),
  endedPeriod: null,
  periodLength: 5,
  cycleLength: 28,
  herMonth: 0,
  hisMonth: 0,
  viewedDay: today,
  symptom: 'Crampy',
  mood: '',
  draft: '',
  request: '',
  reply: '',
  usualHelp: { period: 'Hot water bottle, then leave me under the blanket', follicular: '', ovulation: '', luteal: '' },
  otherPhasesOpen: false,
  introducedPhase: '',
  sharePhase: true,
  shareSymptoms: false,
  shareMoods: false,
  // Goes up with every message, so the partner's tab can tell a repeated message from an old one.
  messageId: 0,
  // True until someone enters their own, so onboarding starts blank instead of showing the sample.
  sampleNames: true,
  sampleDays: true,
};

// Both interfaces share one saved state. Without storage, each page falls back to the sample data.
const STORAGE_KEY = 'carepad';
function readSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved?.loggedDays) ? saved : null;
  } catch {
    return null;
  }
}
// Reads before writing, so a change here never undoes one just made in the other tab.
function store(changes) {
  Object.assign(state, readSaved(), changes);
  today = realToday + state.dayShift;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, savedOn: realToday }));
  } catch {
    // The page still works from memory.
  }
}
function clearSaved() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was saved.
  }
}

const herName = () => state.herName.trim() || 'Maya';
const partnerName = () => state.partnerName.trim() || 'Jake';
function personalise(text) {
  const [hers, shes] = PRONOUNS[state.gender] || PRONOUNS['Non-binary'];
  return text.replace(/\{(\w+)\}/g, (_, key) => ({ name: herName(), hers, shes })[key]);
}

// A gap of up to two unlogged days still counts as the same period.
const periodStarts = () => state.loggedDays.filter(day => ![1, 2, 3].some(gap => state.loggedDays.includes(day - gap)));
const currentStart = () => periodStarts().findLast(start => start <= today);
const isOverdue = () => currentStart() !== undefined && periodStarts().at(-1) + state.cycleLength <= today;

function nextPeriodDay() {
  const lastStart = periodStarts().at(-1);
  // An overdue period stays due tomorrow until it is logged.
  return lastStart === undefined ? null : Math.max(lastStart + state.cycleLength, today + 1);
}

function cycleOn(day) {
  const starts = periodStarts();
  const loggedStart = starts.findLast(start => start <= day);
  if (loggedStart === undefined) return null;
  const nextLogged = starts.find(start => start > day);
  const nextPredicted = nextPeriodDay();
  const predicted = !nextLogged && day >= nextPredicted;
  const length = nextLogged ? nextLogged - loggedStart : state.cycleLength;
  const dayInCycle = predicted ? (day - nextPredicted) % state.cycleLength + 1 : day - loggedStart + 1;
  const ended = !predicted && state.endedPeriod?.start === loggedStart && day >= state.endedPeriod.day;
  const expectedBleeding = day >= today && dayInCycle <= state.periodLength && !ended;
  const ovulationDay = length - 14;
  const phase = state.loggedDays.includes(day) || expectedBleeding ? 'period'
    : dayInCycle < ovulationDay - 1 ? 'follicular'
    : dayInCycle <= ovulationDay + 1 ? 'ovulation' : 'luteal';
  return { dayInCycle, phase };
}

function calendarHtml(monthOffset, isHers) {
  const shown = new Date(today * MS_PER_DAY);
  const monthStart = offset => Date.UTC(shown.getUTCFullYear(), shown.getUTCMonth() + offset, 1) / MS_PER_DAY;
  const firstOfMonth = monthStart(monthOffset);
  const weekday = (new Date(firstOfMonth * MS_PER_DAY).getUTCDay() + 6) % 7;
  // The first row starts on Monday, so last month's final days stay tappable early in a month.
  const firstShown = firstOfMonth - weekday;
  const cells = daysFrom(firstShown, monthStart(monthOffset + 1) - firstShown).map(day => {
    const cycle = cycleOn(day);
    const logged = state.loggedDays.includes(day);
    const expected = !logged && day >= today && cycle?.phase === 'period';
    const viewed = !isHers && day === state.viewedDay;
    const classes = [logged && 'logged', expected && 'expected', viewed && 'viewed'].filter(Boolean).join(' ');
    const label = [shortDate(day), logged && 'period day', expected && 'expected period'].filter(Boolean).join(', ');
    const disabled = isHers ? day > today : !cycle;
    return `<button data-day="${day}" class="${classes}" aria-label="${label}" aria-pressed="${isHers ? logged : viewed}"
      ${day === today ? 'aria-current="date"' : ''} ${disabled ? 'disabled' : ''}>${new Date(day * MS_PER_DAY).getUTCDate()}</button>`;
  }).join('');
  return `<div class="month"><button data-month="-1" aria-label="Previous month">‹</button>
    <b>${formatDay(firstOfMonth, { month: 'long', year: 'numeric' })}</b>
    <button data-month="1" aria-label="Next month">›</button></div>
    <div class="grid">${['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(name => `<span aria-hidden="true">${name}</span>`).join('')}${cells}</div>
    <div class="key"><span class="logged">Period</span><span>Expected</span></div>`;
}

// Redrawing replaces the buttons, so keyboard focus has to be put back.
function drawCalendar(id, html) {
  const container = byId(id);
  const focused = container.contains(document.activeElement) ? document.activeElement.dataset : null;
  container.innerHTML = html;
  if (focused) container.querySelector(focused.day ? `[data-day="${focused.day}"]` : `[data-month="${focused.month}"]`)?.focus();
}
const popDay = (calendarId, day) => byId(calendarId).querySelector(`[data-day="${day}"]`)?.classList.add('pop');

const buttonsHtml = (labels, pressable) => labels.map(label =>
  `<button type="button" ${pressable ? 'aria-pressed="false"' : ''}>${label}</button>`).join('');
const markPressed = (id, isPressed) => byId(id).querySelectorAll('button').forEach(button =>
  button.setAttribute('aria-pressed', isPressed(button.textContent)));

// The one sentence that says what the partner can see. renderHis reads the same three settings.
function sharingSummary() {
  const items = [[true, 'messages'], [state.sharePhase, 'calendar'], [state.shareSymptoms, 'symptoms'], [state.shareMoods, 'moods']];
  const seen = items.filter(([shared]) => shared).map(([, name]) => name);
  const hidden = items.filter(([shared]) => !shared).map(([, name]) => name);
  return `${partnerName()} sees your ${listWords(seen, 'and')}.${hidden.length ? ` Not your ${listWords(hidden, 'or')}.` : ''}`;
}

function renderHerCalendar() {
  drawCalendar('her-calendar', calendarHtml(state.herMonth, true));
  byId('her-today').hidden = state.herMonth === 0;
}

function renderHer(cycle) {
  const due = nextPeriodDay();
  const overdue = isOverdue();
  const dueSoon = due !== null && !overdue && due - today <= 3;
  const endedToday = state.endedPeriod?.day === today && state.endedPeriod.start === currentStart();

  byId('her-date').textContent = `${herName()}, ${longDate(today)}`;
  byId('her-title').textContent = !cycle ? 'When was your last period?'
    : overdue ? 'Your period is due'
    : cycle.phase === 'period' ? `Day ${cycle.dayInCycle} of your period` : `Day ${cycle.dayInCycle}, ${PHASES[cycle.phase].name.toLowerCase()}`;
  byId('her-next').textContent = !cycle ? 'Tap the days below.' : overdue ? 'Mark it below when it starts.' : `Next period around ${shortDate(due)}`;
  byId('period-ended').hidden = !endedToday && !(cycle?.phase === 'period' && cycle.dayInCycle > 1 && !overdue);
  byId('period-ended').textContent = endedToday ? 'Undo “period ended”' : 'Period ended?';

  byId('request-heading').textContent = dueSoon ? `Period due soon. Anything ${partnerName()} should sort?` : 'What would make you feel better today?';
  if (byId('request').value !== state.draft) byId('request').value = state.draft;
  byId('sent').hidden = !state.request;
  byId('sent-line').textContent = `You: ${state.request}`;
  byId('jake-reply').hidden = !state.reply;
  byId('jake-reply').firstChild.textContent = `${partnerName()}: ${state.reply}.`;
  byId('feeling-now').textContent = [state.symptom, state.mood].filter(Boolean).join(', ') || 'Add';

  byId('start-shortcuts').hidden = Boolean(cycle) && !overdue && !dueSoon;
  renderHerCalendar();

  byId('feeling-visibility').textContent = state.shareSymptoms && state.shareMoods ? `${partnerName()} can see both.`
    : state.shareSymptoms ? `${partnerName()} can see symptoms, not moods.`
    : state.shareMoods ? `${partnerName()} can see moods, not symptoms.`
    : 'Just for you.';
  markPressed('symptoms', label => label === state.symptom);
  markPressed('moods', label => label === state.mood);

  const currentPhase = cycle?.phase || 'period';
  byId('usual-intro').textContent = state.sharePhase
    ? `${partnerName()} sees this when you haven’t sent anything.`
    : `${partnerName()} can’t see this while your calendar is private.`;
  for (const phase in PHASES) {
    byId(`usual-${phase}`).value = state.usualHelp[phase];
    byId(`usual-${phase}`).parentElement.hidden = !state.otherPhasesOpen && phase !== currentPhase;
  }
  byId('open-other-phases').hidden = state.otherPhasesOpen;
}

function renderHerProfile() {
  byId('period-length').textContent = `${state.periodLength} days`;
  byId('cycle-length').textContent = `${state.cycleLength} days`;
  byId('share-phase').checked = state.sharePhase;
  byId('share-symptoms').checked = state.shareSymptoms;
  byId('share-moods').checked = state.shareMoods;
  byId('sharing-summary').textContent = sharingSummary();
}

function renderHis() {
  const isToday = state.viewedDay === today;
  const cycle = state.sharePhase ? cycleOn(state.viewedDay) : null;
  const phase = cycle && PHASES[cycle.phase];
  const day = cycle?.dayInCycle;

  byId('his-date').textContent = `${isToday ? `${partnerName()},` : state.viewedDay > today ? 'Looking ahead to' : 'Looking back at'} ${longDate(state.viewedDay)}`;
  byId('his-back').hidden = isToday;
  byId('open-profile').hidden = !isToday;
  byId('his-title').textContent = personalise(!state.sharePhase ? '{name} isn’t sharing {hers} cycle'
    : !phase ? '{name} hasn’t added any dates yet'
    : isToday ? phase.his(day)
    : state.viewedDay > today ? phase.ahead(day) : `${phase.name}, day ${day}`);
  // The partner gets no due date once a period is late, because lateness could disclose a possible pregnancy.
  const due = nextPeriodDay();
  byId('his-next').textContent = !phase ? ''
    : state.viewedDay > today ? personalise(`Before then: ${phase.prepare}`)
    : !isToday || isOverdue() ? '' : `Next period around ${shortDate(due)}`;
  byId('open-phase').hidden = !phase;

  const note = phase ? state.usualHelp[cycle.phase].trim() : '';
  const [askHeading, askWords] = state.request ? [`${herName()} asked for`, state.request]
    : note ? ['This usually helps', note]
    : phase && ['period', 'luteal'].includes(cycle.phase) ? ['Idea for today', personalise(phase.tips[0])]
    : [phase ? 'Nothing needed today.' : 'No message today.', ''];
  const sharedFeelings = [state.shareSymptoms && state.symptom, state.shareMoods && state.mood].filter(Boolean).map(word => word.toLowerCase());
  byId('ask').hidden = !isToday;
  byId('ask-heading').textContent = askHeading;
  byId('ask-words').textContent = askWords;
  byId('ask-words').hidden = !askWords;
  byId('his-feeling').hidden = !sharedFeelings.length;
  byId('his-feeling').textContent = `${herName()} feels ${listWords(sharedFeelings, 'and')}.`;
  byId('replies').hidden = !state.request;
  markPressed('replies', label => label === state.reply);

  const sameTopic = tip => TIP_TOPICS.some(topic => topic.test(tip) && topic.test(askWords));
  const moreTips = phase ? phase.tips.map(personalise).filter(tip => tip !== askWords && !sameTopic(tip)).slice(0, 2) : [];
  byId('more-block').hidden = !isToday || !moreTips.length;
  byId('tips').replaceChildren(...moreTips.map(tip => Object.assign(document.createElement('li'), { textContent: tip })));

  byId('advice-block').hidden = !phase || !isToday;
  byId('calendar-block').hidden = !phase;
  if (phase) {
    byId('avoid').textContent = personalise(phase.avoid);
    drawCalendar('his-calendar', calendarHtml(state.hisMonth, false));
    byId('viewed-phase').textContent = isToday ? '' : `${shortDate(state.viewedDay)}: ${phase.name.toLowerCase()}, day ${day}`;
  }
  byId('his-today').hidden = isToday && state.hisMonth === 0;
}

function render() {
  document.querySelectorAll('.her-name').forEach(element => { element.textContent = herName(); });
  document.querySelectorAll('.partner-name').forEach(element => { element.textContent = partnerName(); });
  byId('her-phone')?.setAttribute('aria-label', `${herName()}’s phone`);
  byId('his-phone')?.setAttribute('aria-label', `${partnerName()}’s phone`);
  document.querySelectorAll('[data-name]').forEach(input => {
    if (input.value !== state[input.dataset.name]) input.value = state[input.dataset.name];
  });
  if (byId('genders')) markPressed('genders', label => label === state[genderField]);
  if (byId('sample-days')) markPressed('sample-days', label => SAMPLE_DAYS[label]() === state.dayShift);
  if (byId('her-home')) renderHer(cycleOn(today));
  else if (byId('her-calendar')) renderHerCalendar();
  if (byId('her-profile')) renderHerProfile();
  if (byId('his-title')) renderHis();
}

function update(changes) {
  store(changes);
  render();
}

function toggleLoggedDay(day) {
  const logging = !state.loggedDays.includes(day);
  const loggedDays = logging
    ? [...state.loggedDays, day].sort((a, b) => a - b)
    : state.loggedDays.filter(logged => logged !== day);
  const endedPeriod = logging && state.endedPeriod && day >= state.endedPeriod.day ? null : state.endedPeriod;
  update({ loggedDays, endedPeriod, viewedDay: today });
  const starts = periodStarts();
  if (starts.length > 1) {
    const average = Math.round((starts.at(-1) - starts[0]) / (starts.length - 1));
    const [min, max] = LIMITS.cycleLength;
    // Outside this range a month has probably gone unlogged.
    if (average >= min && average <= max) update({ cycleLength: average });
  }
  if (logging) popDay('her-calendar', day);
}

function showSampleDay(shift) {
  today = realToday + shift;
  update({
    dayShift: shift, loggedDays: sampleLoggedDays(), sampleDays: true, endedPeriod: null, herMonth: 0, hisMonth: 0, viewedDay: today,
    symptom: shift ? '' : 'Crampy', mood: '', draft: '', request: '', reply: '',
  });
}

// Replays the arrival animation where something has just come from the other person.
function markArrived(id) {
  const element = byId(id);
  element.classList.remove('arrived');
  void element.offsetWidth;
  element.classList.add('arrived');
  setTimeout(() => element.classList.remove('arrived'), 2600);
}

function openPhasePopup(key) {
  const phase = PHASES[key];
  byId('phase-popup-title').textContent = phase.title;
  byId('phase-body').textContent = phase.body;
  byId('phase-feeling').textContent = phase.feeling;
  byId('phase-popup').showModal();
}

// The partner gets the pop-up once per phase. It waits while a message is unanswered, so it never covers the message.
function introducePhase() {
  const key = state.sharePhase && cycleOn(today)?.phase;
  if (!key || key === state.introducedPhase || (state.request && !state.reply)) return;
  store({ introducedPhase: key });
  openPhasePopup(key);
}

function onButton(containerId, handle) {
  byId(containerId).addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) handle(button);
  });
}
const onClick = (id, handle) => byId(id).addEventListener('click', handle);
const onInput = (id, handle) => byId(id).addEventListener('input', event => handle(event.target));

const go = page => { location.href = page; };

// Onboarding pages carry the chosen role in the address, so two tabs can sign up as different people.
const isPartner = new URLSearchParams(location.search).get('role') === 'partner';
const genderField = isPartner ? 'partnerGender' : 'gender';

function startPopups() {
  document.querySelectorAll('dialog').forEach(dialog => dialog.addEventListener('click', event => {
    if (event.target === dialog || event.target.closest('[data-close]')) dialog.close();
  }));
}

function startSampleDays() {
  byId('sample-days').innerHTML = buttonsHtml(Object.keys(SAMPLE_DAYS), true);
  onButton('sample-days', button => showSampleDay(SAMPLE_DAYS[button.textContent]()));
}

function startNames() {
  document.querySelectorAll('[data-name]').forEach(input => input.addEventListener('input', () =>
    update({ [input.dataset.name]: input.value, sampleNames: false })));
}

function startGenders() {
  byId('genders').innerHTML = buttonsHtml(Object.keys(PRONOUNS), true);
  onButton('genders', button => update({ [genderField]: button.textContent }));
}

function startHerCalendar() {
  onClick('her-today', () => {
    update({ herMonth: 0 });
    byId('her-calendar').querySelector('[aria-current]').focus();
  });
  onButton('her-calendar', ({ dataset }) => dataset.day
    ? toggleLoggedDay(Number(dataset.day)) : update({ herMonth: state.herMonth + Number(dataset.month) }));
}

function startHerHome() {
  byId('suggestions').innerHTML = buttonsHtml(SUGGESTIONS);
  byId('symptoms').innerHTML = buttonsHtml(SYMPTOMS, true);
  byId('moods').innerHTML = buttonsHtml(MOODS, true);
  byId('usual-help').innerHTML = Object.entries(PHASES).map(([key, phase]) =>
    `<label for="usual-${key}">${phase.name}<textarea id="usual-${key}" rows="2" maxlength="160" placeholder="Nothing here yet"></textarea></label>`).join('');

  onClick('period-ended', () => {
    if (state.endedPeriod?.day === today) return update({ endedPeriod: null });
    update({ loggedDays: state.loggedDays.filter(day => day !== today), endedPeriod: { start: currentStart(), day: today } });
  });
  const startPeriod = day => {
    update({ herMonth: 0 });
    if (!state.loggedDays.includes(day)) toggleLoggedDay(day);
    byId('her-title').focus();
  };
  onClick('started-today', () => startPeriod(today));
  onClick('started-yesterday', () => startPeriod(today - 1));

  const clearWarning = () => { byId('request-status').textContent = ''; };
  onInput('request', textarea => { store({ draft: textarea.value }); clearWarning(); });
  onButton('suggestions', button => {
    clearWarning();
    update({ draft: [state.draft.trim(), button.textContent].filter(Boolean).join(', ').slice(0, 200) });
  });
  onClick('send', () => {
    const request = state.draft.trim();
    byId('request-status').textContent = request ? '' : 'Write something first, or tap a suggestion.';
    if (!request) return;
    update({ request, messageId: state.messageId + 1, draft: '', reply: '', viewedDay: today, hisMonth: 0 });
    markArrived('sent-line');
  });
  onClick('take-back', () => {
    update({ request: '', reply: '' });
    byId('request').focus();
  });

  onClick('open-feeling', () => byId('feeling-popup').showModal());
  onButton('symptoms', button => update({ symptom: button.textContent === state.symptom ? '' : button.textContent }));
  onButton('moods', button => update({ mood: button.textContent === state.mood ? '' : button.textContent }));
  onClick('open-usual', () => { update({ otherPhasesOpen: false }); byId('usual-popup').showModal(); });
  onClick('open-other-phases', () => { update({ otherPhasesOpen: true }); byId('usual-popup').querySelector('textarea').focus(); });
  byId('usual-help').addEventListener('input', event => {
    store({ usualHelp: { ...state.usualHelp, [event.target.id.replace('usual-', '')]: event.target.value } });
  });
}

function startHerProfile() {
  document.querySelectorAll('[data-setting]').forEach(button => button.addEventListener('click', () => {
    const { setting, by } = button.dataset;
    const [min, max] = LIMITS[setting];
    update({ [setting]: Math.min(max, Math.max(min, state[setting] + Number(by))) });
  }));
  byId('share-phase').addEventListener('change', event => update({ sharePhase: event.target.checked, viewedDay: today, hisMonth: 0 }));
  byId('share-symptoms').addEventListener('change', event => update({ shareSymptoms: event.target.checked }));
  byId('share-moods').addEventListener('change', event => update({ shareMoods: event.target.checked }));
}

function startHisHome() {
  byId('replies').innerHTML = buttonsHtml(REPLIES, true);
  onButton('replies', button => update({ reply: button.textContent === state.reply ? '' : button.textContent }));
  const backToToday = () => { update({ viewedDay: today, hisMonth: 0 }); byId('his-title').focus(); };
  onClick('his-back', backToToday);
  onClick('his-today', backToToday);
  onButton('his-calendar', ({ dataset }) => {
    if (!dataset.day) return update({ hisMonth: state.hisMonth + Number(dataset.month) });
    update({ viewedDay: Number(dataset.day) });
    popDay('his-calendar', dataset.day);
  });
  onClick('open-phase', () => openPhasePopup(cycleOn(state.viewedDay).phase));
}

// Login and onboarding. Nothing here checks a real account.
function onNext(problem, next) {
  const form = document.querySelector('form');
  form.addEventListener('input', () => { byId('form-status').textContent = ''; });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const [message, fieldId] = problem() || [];
    byId('form-status').textContent = message || '';
    if (message) byId(fieldId).focus();
    else next();
  });
}

function startLogin() {
  // The address is checked for shape only. It is never stored.
  onNext(() => !/^\S+@\S+$/.test(byId('email').value.trim()) && ['Enter your email address.', 'email'],
    () => go('onboarding-role.html'));
}

function startRole() {
  const choices = { tracker: byId('role-tracker'), partner: byId('role-partner') };
  let role = new URLSearchParams(location.search).get('role');
  const choose = chosen => {
    role = chosen;
    for (const key in choices) choices[key].setAttribute('aria-pressed', key === role);
    byId('step').textContent = `Step 1 of ${role === 'partner' ? 3 : 4}`;
    byId('form-status').textContent = '';
  };
  for (const key in choices) choices[key].addEventListener('click', () => choose(key));
  choose(choices[role] ? role : '');
  onNext(() => !role && ['Choose one to carry on.', 'role-tracker'], () => go(`onboarding-profile.html?role=${role}`));
}

function startOnboardingProfile() {
  const [yours, theirs] = isPartner ? ['partnerName', 'herName'] : ['herName', 'partnerName'];
  byId('your-name').dataset.name = yours;
  byId('their-name').dataset.name = theirs;
  byId('step').textContent = `Step 2 of ${isPartner ? 3 : 4}`;
  byId('back').dataset.go = `onboarding-role.html?role=${isPartner ? 'partner' : 'tracker'}`;
  if (state.sampleNames) store({ herName: '', partnerName: '', gender: '', sampleNames: false });
  onNext(() => !state[yours].trim() ? ['Add your name.', 'your-name']
    : !state[theirs].trim() && ['Add your partner’s name.', 'their-name'],
    () => go(isPartner ? 'join.html' : 'onboarding-cycle.html'));
}

function startOnboardingCycle() {
  if (!state.sampleDays) return;
  // Someone entering their own days shouldn't find the sample's feelings, notes or messages attached to them.
  store({
    dayShift: 0, loggedDays: [], sampleDays: false, endedPeriod: null, herMonth: 0, hisMonth: 0, viewedDay: realToday,
    symptom: '', mood: '', draft: '', request: '', reply: '', usualHelp: NO_USUAL_HELP, introducedPhase: '',
  });
}

function startRefer() {
  byId('invite-code').textContent = INVITE_CODE;
  onClick('copy-code', async () => {
    let message = 'Code copied.';
    try {
      await navigator.clipboard.writeText(INVITE_CODE);
    } catch {
      message = 'Couldn’t copy. Select the code instead.';
    }
    byId('copy-status').textContent = message;
  });
}

function startJoin() {
  onNext(() => [...byId('code').value.trim()].length !== 6 && ['Enter all six characters.', 'code'], () => go('his/home.html'));
}

// Shows what the other person just did. The animation waits if this tab is in the background.
function whenSeen(action) {
  if (document.hidden) document.addEventListener('visibilitychange', action, { once: true });
  else action();
}
function receive() {
  const before = { ...state };
  Object.assign(state, readSaved());
  today = realToday + state.dayShift;
  render();
  if (byId('ask') && state.request && state.messageId !== before.messageId) {
    // The phase pop-up must never cover a message.
    byId('phase-popup').close();
    whenSeen(() => markArrived('ask'));
  }
  if (byId('jake-reply') && state.reply && state.reply !== before.reply) whenSeen(() => markArrived('jake-reply'));
}
addEventListener('storage', event => {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  if (event.newValue) receive();
  // Logging out ends the demo in every open tab.
  else if (byId('her-phone') || byId('his-phone')) go('../index.html');
});
// A page restored by the browser's back button may have missed changes.
addEventListener('pageshow', event => { if (event.persisted) location.reload(); });

const saved = readSaved();
Object.assign(state, saved);
today = realToday + state.dayShift;
// The saved view belongs to the day it was saved on.
if (saved && saved.savedOn !== realToday) store({ viewedDay: today, herMonth: 0, hisMonth: 0 });

// The installed app reopens on the home page of whoever uses this phone. In a browser, index.html is always the welcome screen.
const isApp = Boolean(window.Capacitor?.isNativePlatform?.() || navigator.standalone || matchMedia('(display-mode: standalone)').matches);
if (isApp && byId('her-home')) store({ home: 'her/home.html' });
if (isApp && byId('his-title')) store({ home: 'his/home.html' });
if (isApp && byId('welcome') && ['her/home.html', 'his/home.html'].includes(state.home)) location.replace(state.home);

if (byId('email')) startLogin();
if (byId('role-tracker')) startRole();
if (byId('your-name')) startOnboardingProfile();
if (byId('onboarding-cycle')) startOnboardingCycle();
if (byId('invite-code')) startRefer();
if (byId('code')) startJoin();
if (byId('sample-days')) startSampleDays();
if (byId('genders')) startGenders();
if (byId('her-calendar')) startHerCalendar();
if (byId('her-home')) startHerHome();
if (byId('her-profile')) startHerProfile();
if (byId('his-title')) startHisHome();
startPopups();
startNames();
document.querySelectorAll('[data-go]').forEach(button => button.addEventListener('click', () => go(button.dataset.go)));
byId('log-out')?.addEventListener('click', () => { clearSaved(); go('../index.html'); });

render();
if (byId('phase-popup')) introducePhase();
}

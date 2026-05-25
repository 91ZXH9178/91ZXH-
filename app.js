/**
 * 习惯打卡 App - 纯前端逻辑
 * 数据持久化：localStorage
 */

const STORAGE_KEY = 'habitTrackerData';

const HABITS = ['reading', 'exercise', 'meditation'];

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

const WEEKDAY_FULL = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

/** @type {{ username: string, dailyHabits: Record<string, string[]>, readingRecords: Array }} */
let appData = loadData();

let selectedMood = '';

/* ========== 数据持久化 ========== */

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {
    /* 忽略损坏数据 */
  }
  return {
    username: '小明',
    dailyHabits: {},
    readingRecords: [],
  };
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
}

function todayKey() {
  return formatDateKey(new Date());
}

function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/* ========== 工具函数 ========== */

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return '早上好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

function updateDateDisplay() {
  const now = new Date();
  const dateEl = document.getElementById('home-date');
  if (dateEl) {
    dateEl.textContent = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 ${WEEKDAY_FULL[now.getDay()]}`;
  }
  const greetingEl = document.querySelector('#page-home h1');
  if (greetingEl) {
    greetingEl.innerHTML = `${getGreeting()}，<span id="home-username">${appData.username}</span> 👋`;
  }
}

function escapeHtml(str) {
  const el = document.createElement('div');
  el.textContent = str;
  return el.innerHTML;
}

/* ========== 页面切换 ========== */

function switchPage(pageName) {
  document.querySelectorAll('.page').forEach((page) => page.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach((btn) => btn.classList.remove('active'));

  const target = document.getElementById(`page-${pageName}`);
  const tab = document.querySelector(`.tab-btn[data-page="${pageName}"]`);

  if (target) target.classList.add('active');
  if (tab) tab.classList.add('active');

  if (pageName === 'stats') renderStats();
  if (pageName === 'home') renderHome();
  if (pageName === 'profile') renderProfile();
  if (pageName === 'checkin') renderCheckinHistory();
}

function initNavigation() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchPage(btn.dataset.page));
  });

  document.querySelectorAll('.quick-entry').forEach((btn) => {
    btn.addEventListener('click', () => switchPage(btn.dataset.goto));
  });
}

/* ========== 首页 ========== */

function getTodayHabits() {
  return appData.dailyHabits[todayKey()] || [];
}

function toggleHabit(habitId) {
  const key = todayKey();
  if (!appData.dailyHabits[key]) appData.dailyHabits[key] = [];

  const list = appData.dailyHabits[key];
  const idx = list.indexOf(habitId);

  if (idx >= 0) {
    list.splice(idx, 1);
    showToast('已取消打卡');
  } else {
    list.push(habitId);
    showToast('打卡成功！继续保持 💪');
  }

  saveData();
  renderHome();
  updateAchievements();
}

function calcStreak() {
  const dates = Object.keys(appData.dailyHabits).filter(
    (d) => appData.dailyHabits[d].length > 0
  ).sort();

  if (dates.length === 0) return 0;

  let streak = 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let i = 0; i < 365; i++) {
    const check = new Date(today);
    check.setDate(check.getDate() - i);
    const key = formatDateKey(check);

    if (appData.dailyHabits[key] && appData.dailyHabits[key].length > 0) {
      streak++;
    } else if (i === 0) {
      continue;
    } else {
      break;
    }
  }

  return streak;
}

function calcMonthRate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const today = now.getDate();
  let completedDays = 0;

  for (let d = 1; d <= today; d++) {
    const key = formatDateKey(new Date(year, month, d));
    const habits = appData.dailyHabits[key] || [];
    if (habits.length >= HABITS.length) completedDays++;
  }

  return today === 0 ? 0 : Math.round((completedDays / today) * 100);
}

function renderHome() {
  const todayHabits = getTodayHabits();
  const streak = calcStreak();
  const monthRate = calcMonthRate();

  document.getElementById('streak-days').textContent = streak;
  document.getElementById('month-rate').textContent = monthRate;
  document.getElementById('month-progress').style.width = `${monthRate}%`;
  document.getElementById('home-username').textContent = appData.username;

  document.querySelectorAll('.habit-check-btn').forEach((btn) => {
    const habit = btn.dataset.habit;
    const checked = todayHabits.includes(habit);
    btn.classList.toggle('checked', checked);
  });
}

function initHabitButtons() {
  document.querySelectorAll('.habit-check-btn').forEach((btn) => {
    btn.addEventListener('click', () => toggleHabit(btn.dataset.habit));
  });
}

/* ========== 阅读打卡 ========== */

function initCheckinForm() {
  const form = document.getElementById('checkin-form');

  document.querySelectorAll('.mood-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mood-btn').forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');
      selectedMood = btn.dataset.mood;
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const bookName = document.getElementById('book-name').value.trim();
    const pages = parseInt(document.getElementById('read-pages').value, 10) || 0;
    const duration = parseInt(document.getElementById('read-duration').value, 10) || 0;
    const note = document.getElementById('read-note').value.trim();

    if (!bookName) {
      showToast('请输入书名');
      return;
    }

    const submitBtn = document.getElementById('checkin-submit');
    submitBtn.classList.add('loading');
    submitBtn.textContent = '提交中...';

    setTimeout(() => {
      const record = {
        id: Date.now(),
        date: todayKey(),
        time: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
        bookName,
        pages,
        duration,
        mood: selectedMood || '😊',
        note,
      };

      appData.readingRecords.unshift(record);

      const key = todayKey();
      if (!appData.dailyHabits[key]) appData.dailyHabits[key] = [];
      if (!appData.dailyHabits[key].includes('reading')) {
        appData.dailyHabits[key].push('reading');
      }

      saveData();
      form.reset();
      selectedMood = '';
      document.querySelectorAll('.mood-btn').forEach((b) => b.classList.remove('selected'));

      submitBtn.classList.remove('loading');
      submitBtn.textContent = '完成打卡 ✓';

      showToast('阅读打卡成功！📚');
      renderCheckinHistory();
      updateAchievements();
    }, 400);
  });
}

function renderCheckinHistory() {
  const container = document.getElementById('checkin-history');
  const records = appData.readingRecords.slice(0, 5);

  if (records.length === 0) {
    container.innerHTML = [
      '<div class="empty-state rounded-2xl bg-white p-8 text-center shadow-card">',
      '  <svg class="mx-auto h-12 w-12 text-gray-200" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24">',
      '    <path stroke-linecap="round" stroke-linejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>',
      '  </svg>',
      '  <p class="mt-3 text-sm text-gray-400">暂无打卡记录，开始你的第一次阅读吧</p>',
      '</div>',
    ].join('');
    return;
  }

  container.innerHTML = records.map((r) => {
    const noteHtml = r.note
      ? `<p class="mt-2 text-xs text-gray-400 line-clamp-2">${escapeHtml(r.note)}</p>`
      : '';
    return [
      '<div class="history-item rounded-2xl bg-white p-4 shadow-card">',
      '  <div class="flex items-start justify-between">',
      '    <div>',
      `      <p class="font-medium text-gray-800">${escapeHtml(r.bookName)}</p>`,
      `      <p class="mt-0.5 text-xs text-gray-400">${r.date} ${r.time}</p>`,
      '    </div>',
      `    <span class="text-xl">${r.mood}</span>`,
      '  </div>',
      '  <div class="mt-3 flex gap-4 text-xs text-gray-500">',
      `    <span>📖 ${r.pages} 页</span>`,
      `    <span>⏱ ${r.duration} 分钟</span>`,
      '  </div>',
      noteHtml,
      '</div>',
    ].join('');
  }).join('');
}

/* ========== 统计页 ========== */

function renderStats() {
  renderStatCards();
  renderWeekChart();
  renderHabitRates();
  renderCalendar();
}

function renderStatCards() {
  const allDates = new Set([
    ...Object.keys(appData.dailyHabits).filter((d) => appData.dailyHabits[d].length > 0),
    ...appData.readingRecords.map((r) => r.date),
  ]);

  const totalPages = appData.readingRecords.reduce((sum, r) => sum + r.pages, 0);
  const totalDuration = appData.readingRecords.reduce((sum, r) => sum + r.duration, 0);
  const avgDuration = appData.readingRecords.length
    ? Math.round(totalDuration / appData.readingRecords.length)
    : 0;

  document.getElementById('stat-total-days').textContent = allDates.size;
  document.getElementById('stat-total-pages').textContent = totalPages;
  document.getElementById('stat-avg-duration').textContent = avgDuration;
}

function renderWeekChart() {
  const chart = document.getElementById('week-chart');
  const today = new Date();
  const dayOfWeek = today.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  let maxCount = 1;
  const weekData = [];

  for (let i = 0; i < 7; i++) {
    const date = new Date(today);
    date.setDate(today.getDate() + mondayOffset + i);
    const key = formatDateKey(date);
    const count = (appData.dailyHabits[key] || []).length;
    maxCount = Math.max(maxCount, count);
    weekData.push({ key, count, label: WEEKDAYS[date.getDay()] });
  }

  chart.innerHTML = weekData.map((d) => {
    const height = d.count > 0 ? Math.max(12, (d.count / maxCount) * 80) : 4;
    const isToday = d.key === todayKey();
    const barClass = ['chart-bar', d.count === 0 ? 'empty' : '', isToday ? 'today' : ''].filter(Boolean).join(' ');
    const labelClass = isToday ? 'text-[10px] font-bold text-mint' : 'text-[10px] text-gray-400';
    return [
      '<div class="chart-bar-wrap">',
      `  <span class="text-[10px] font-medium text-gray-500">${d.count}</span>`,
      `  <div class="${barClass}" style="height: ${height}px"></div>`,
      `  <span class="${labelClass}">${d.label}</span>`,
      '</div>',
    ].join('');
  }).join('');
}

function renderHabitRates() {
  const now = new Date();
  const daysInMonth = now.getDate();

  HABITS.forEach((habit) => {
    let count = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const key = formatDateKey(new Date(now.getFullYear(), now.getMonth(), d));
      if ((appData.dailyHabits[key] || []).includes(habit)) count++;
    }
    const rate = daysInMonth === 0 ? 0 : Math.round((count / daysInMonth) * 100);

    const rateEl = document.getElementById(`rate-${habit}`);
    const barEl = document.getElementById(`rate-bar-${habit}`);
    if (rateEl) rateEl.textContent = `${rate}%`;
    if (barEl) barEl.style.width = `${rate}%`;
  });
}

function renderCalendar() {
  const grid = document.getElementById('calendar-grid');
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = now.getDate();

  const parts = WEEKDAYS.map((d) => `<div class="calendar-header">${d}</div>`);

  for (let i = 0; i < firstDay; i++) {
    parts.push('<div class="calendar-day other-month"></div>');
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const key = formatDateKey(new Date(year, month, d));
    const checked = appData.dailyHabits[key] && appData.dailyHabits[key].length > 0;
    const isToday = d === today;
    const cls = ['calendar-day', checked ? 'checked' : '', isToday ? 'today' : ''].filter(Boolean).join(' ');
    parts.push(`<div class="${cls}">${d}</div>`);
  }

  grid.innerHTML = parts.join('');
}

/* ========== 个人中心 ========== */

function renderProfile() {
  document.getElementById('profile-username').textContent = appData.username;
  document.getElementById('avatar-text').textContent = appData.username.charAt(0);
  document.getElementById('profile-streak').textContent = calcStreak();
  updateAchievements();
}

function updateAchievements() {
  const streak = calcStreak();
  const totalRecords = appData.readingRecords.length;
  const totalPages = appData.readingRecords.reduce((s, r) => s + r.pages, 0);

  const badges = {
    first: totalRecords >= 1,
    week: streak >= 7,
    month: streak >= 30,
    bookworm: totalPages >= 100,
  };

  document.querySelectorAll('.achievement-item').forEach((item) => {
    item.classList.toggle('unlocked', !!badges[item.dataset.badge]);
  });
}

function initProfileActions() {
  document.getElementById('edit-name-btn').addEventListener('click', () => {
    const name = prompt('请输入新昵称', appData.username);
    if (name && name.trim()) {
      appData.username = name.trim();
      saveData();
      renderProfile();
      renderHome();
      showToast('昵称已更新');
    }
  });

  document.getElementById('export-data-btn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(appData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `habit-tracker-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('数据已导出');
  });

  document.getElementById('clear-data-btn').addEventListener('click', () => {
    if (confirm('确定要清除所有数据吗？此操作不可恢复。')) {
      appData = { username: '小明', dailyHabits: {}, readingRecords: [] };
      saveData();
      renderHome();
      renderCheckinHistory();
      renderProfile();
      showToast('数据已清除');
    }
  });
}

/* ========== 初始化 ========== */

function init() {
  updateDateDisplay();
  initNavigation();
  initHabitButtons();
  initCheckinForm();
  initProfileActions();
  renderHome();
  renderCheckinHistory();
}

document.addEventListener('DOMContentLoaded', init);

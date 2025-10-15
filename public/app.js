const API_BASE = '/api/tasks';

const el = {
  form: document.getElementById('taskForm'),
  title: document.getElementById('title'),
  deadline: document.getElementById('deadline'),
  priority: document.getElementById('priority'),
  color: document.getElementById('color'),
  list: document.getElementById('taskList'),
  progress: document.getElementById('progressBar'),
  tpl: document.getElementById('taskItemTpl'),
  confetti: document.getElementById('confetti')
};

let tasks = [];

function fmtTimeLeft(deadline) {
  if (!deadline) return '';
  const ms = new Date(deadline) - new Date();
  if (ms <= 0) return '⏰ Time\'s up!';
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${h}h ${m}m ${sec}s left`;
}

function renderProgress() {
  const total = tasks.length;
  const done = tasks.filter(t => t.completed).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  el.progress.style.width = pct + '%';
}

function createConfettiBurst(x, y) {
  const colors = ['#ff4d4d', '#4d79ff', '#ffd54f', '#4dff88', '#ff79c6'];
  for (let i = 0; i < 30; i++) {
    const c = document.createElement('div');
    c.className = 'confetto';
    c.style.left = x + (Math.random() * 80 - 40) + 'px';
    c.style.top = y + (Math.random() * 20 - 10) + 'px';
    c.style.background = colors[i % colors.length];
    c.style.transform = `rotate(${Math.random() * 360}deg)`;
    el.confetti.appendChild(c);
    setTimeout(() => c.remove(), 2000);
  }
}

function applyPriorityStyles(node, priority) {
  const badge = node.querySelector('.priority');
  badge.textContent = priority.toUpperCase();
  if (priority === 'high') badge.style.background = 'var(--red)';
  else if (priority === 'low') badge.style.background = 'var(--green)';
  else badge.style.background = 'var(--yellow)';
}

function renderTasks() {
  el.list.innerHTML = '';
  const frag = document.createDocumentFragment();
  tasks.forEach(t => {
    const li = el.tpl.content.firstElementChild.cloneNode(true);
    li.dataset.id = t._id;
    li.style.borderLeftColor = t.color || 'var(--yellow)';
    li.querySelector('.title').textContent = t.title;
    applyPriorityStyles(li, t.priority);
    li.querySelector('.deadline').textContent = t.deadline ? 'Due: ' + new Date(t.deadline).toLocaleString() : '';
    li.classList.toggle('completed', !!t.completed);

    // Timer update
    const timerEl = li.querySelector('.timer');
    function tick() { timerEl.textContent = fmtTimeLeft(t.deadline); }
    tick();
    const interval = setInterval(tick, 1000);

    // Actions
    li.querySelector('.check').addEventListener('click', async (e) => {
      const rect = e.target.getBoundingClientRect();
      createConfettiBurst(rect.left + rect.width/2, rect.top + rect.height/2);
      await apiUpdate(t._id, { completed: !t.completed });
    });
    li.querySelector('.delete').addEventListener('click', async () => {
      await apiDelete(t._id);
      clearInterval(interval);
    });
    li.querySelector('.edit').addEventListener('click', async () => {
      const nextTitle = prompt('Update title', t.title);
      if (nextTitle && nextTitle.trim()) {
        await apiUpdate(t._id, { title: nextTitle.trim() });
      }
    });

    frag.appendChild(li);
  });
  el.list.appendChild(frag);
  renderProgress();
}

async function apiList() {
  const res = await fetch(API_BASE);
  tasks = await res.json();
  renderTasks();
}

async function apiCreate(doc) {
  const res = await fetch(API_BASE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(doc) });
  if (!res.ok) { alert('Error creating'); return; }
}

async function apiUpdate(id, doc) {
  const res = await fetch(`${API_BASE}/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(doc) });
  if (!res.ok) { alert('Error updating'); return; }
}

async function apiDelete(id) {
  const res = await fetch(`${API_BASE}/${id}`, { method: 'DELETE' });
  if (!res.ok) { alert('Error deleting'); return; }
}

// Form submit
el.form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const doc = {
    title: el.title.value.trim(),
    priority: el.priority.value,
    deadline: el.deadline.value ? new Date(el.deadline.value) : null,
    color: el.color.value,
  };
  if (!doc.title) return;
  await apiCreate(doc);
  el.form.reset();
  el.color.value = '#ffd54f';
});

// SSE
const evt = new EventSource('/events');
const applyEvent = (type, payload) => {
  if (type === 'task:create') tasks.unshift(payload);
  else if (type === 'task:update') tasks = tasks.map(t => t._id === payload._id ? payload : t);
  else if (type === 'task:delete') tasks = tasks.filter(t => t._id !== payload._id);
  renderTasks();
};
['task:create','task:update','task:delete'].forEach(ev => {
  evt.addEventListener(ev, (e) => applyEvent(ev, JSON.parse(e.data)));
});

evt.addEventListener('hello', () => apiList());

// Initial load
apiList();

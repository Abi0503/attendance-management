const app = document.getElementById('app');
const $ = id => document.getElementById(id);
const esc = s => String(s || '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
let user = null, date = '';

async function api(url, body) {
  const res = await fetch('/api/' + url, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: user?.token || '' },
    body: body && JSON.stringify(body)
  });
  const data = await res.json();
  if (!res.ok) { alert(data.error); throw new Error(data.error); }
  return data;
}
async function login() {
  user = await api('login', { id: $('uid').value.trim(), password: $('pw').value });
  date = '';
  render();
}
function logout() { user = null; render(); }
async function act(url, body = {}) { await api(url, body); render(); }
async function addStudent() {
  await act('admin/students', { id: $('nid').value.trim(), name: $('nname').value.trim(), password: $('npw').value });
}
function pick(v) { date = v; render(); }
const table = (head, rows) => `<table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows}</table>`;
const out = '<button onclick="logout()">Log out</button>';

async function render() {
  if (!user) {
    app.innerHTML = `<section><h2>Attendance login</h2><input id="uid" placeholder="User ID">
      <input id="pw" type="password" placeholder="Password"><button onclick="login()">Log in</button></section>`;
  } else if (user.role === 'student') {
    const { today, records } = await api('me/records');
    const r = records.find(x => x.date === today) || {};
    app.innerHTML = `<section><h2>Hi, ${esc(user.name)}</h2><p>In: ${r.in || '-'} | Out: ${r.out || '-'}</p>
      <button onclick="act('checkin')" ${r.in ? 'disabled' : ''}>Check in</button>
      <button onclick="act('checkout')" ${!r.in || r.out ? 'disabled' : ''}>Check out</button></section>
      <section><h3>Daily task</h3><textarea id="task" rows="4">${esc(r.task)}</textarea>
      <button onclick="act('task', { task: $('task').value })">Save task</button></section>
      <section>${table(['Date', 'In', 'Out', 'Task'], records.map(x =>
        `<tr><td>${x.date}</td><td>${x.in || '-'}</td><td>${x.out || '-'}</td><td>${x.task ? 'Yes' : 'No'}</td></tr>`).join(''))}</section>${out}`;
  } else {
    const report = await api('admin/report?date=' + date);
    app.innerHTML = `<section><h2>Admin dashboard</h2><input type="date" value="${report.date}" onchange="pick(this.value)">
      <p>Tasks uploaded: ${report.rows.filter(r => r.task).length} of ${report.rows.length}</p>
      ${table(['Student', 'In', 'Out', 'Task'], report.rows.map(r =>
        `<tr><td>${esc(r.name)}</td><td>${r.in || '-'}</td><td>${r.out || '-'}</td><td>${r.task ? esc(r.task) : 'Not uploaded'}</td></tr>`).join(''))}</section>
      <section><h3>Add student</h3><input id="nid" placeholder="User ID"><input id="nname" placeholder="Name">
      <input id="npw" placeholder="Password"><button onclick="addStudent()">Add student</button></section>${out}`;
  }
}
render();

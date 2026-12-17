const express = require('express'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const app = express(), DB = path.join(__dirname, 'data.json'), sessions = {};
const hash = (p, salt = crypto.randomBytes(8).toString('hex')) => salt + ':' + crypto.scryptSync(p, salt, 32).toString('hex');
const match = (p, h) => hash(p, h.split(':')[0]) === h;
const db = fs.existsSync(DB) ? JSON.parse(fs.readFileSync(DB)) : {
  users: [{ id: 'admin', name: 'Admin', role: 'admin', pass: hash('admin123') },
          { id: 'student1', name: 'Student One', role: 'student', pass: hash('1234') }],
  records: []
};
const save = () => fs.writeFileSync(DB, JSON.stringify(db, null, 2));
const today = () => new Date().toLocaleDateString('en-CA');
const now = () => new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

const auth = role => (req, res, next) => {
  req.user = db.users.find(u => u.id === sessions[req.headers.authorization]);
  if (!req.user || req.user.role !== role) return res.status(401).json({ error: 'Please log in again' });
  next();
};
const record = id => {
  let r = db.records.find(x => x.userId === id && x.date === today());
  if (!r) db.records.push(r = { userId: id, date: today() });
  return r;
};

app.post('/api/login', (req, res) => {
  const { id, password } = req.body;
  const u = db.users.find(x => x.id === id);
  if (!u || !match(String(password), u.pass)) return res.status(401).json({ error: 'Wrong ID or password' });
  const token = crypto.randomUUID();
  sessions[token] = u.id;
  res.json({ token, name: u.name, role: u.role });
});
app.get('/api/me/records', auth('student'), (req, res) =>
  res.json({ today: today(), records: db.records.filter(r => r.userId === req.user.id).reverse() }));
app.post('/api/checkin', auth('student'), (req, res) => {
  const r = record(req.user.id);
  if (r.in) return res.status(400).json({ error: 'Already checked in' });
  r.in = now(); save(); res.json(r);
});
app.post('/api/checkout', auth('student'), (req, res) => {
  const r = record(req.user.id);
  if (!r.in || r.out) return res.status(400).json({ error: 'Check in first, and check out only once' });
  r.out = now(); save(); res.json(r);
});
app.post('/api/task', auth('student'), (req, res) => {
  const task = String(req.body.task || '').trim();
  if (!task) return res.status(400).json({ error: 'Write your task first' });
  const r = record(req.user.id);
  r.task = task; save(); res.json(r);
});
app.get('/api/admin/report', auth('admin'), (req, res) => {
  const date = req.query.date || today();
  res.json({ date, rows: db.users.filter(u => u.role === 'student').map(u =>
    ({ id: u.id, name: u.name, ...db.records.find(r => r.userId === u.id && r.date === date) })) });
});
app.post('/api/admin/students', auth('admin'), (req, res) => {
  const { id, name, password } = req.body;
  if (!id || !name || !password) return res.status(400).json({ error: 'Fill all fields' });
  if (db.users.some(u => u.id === id)) return res.status(400).json({ error: 'ID already exists' });
  db.users.push({ id, name, role: 'student', pass: hash(String(password)) });
  save(); res.json({ ok: true });
});
// app.listen(3000, () => console.log('Open http://localhost:3000'));

app.listen(process.env.PORT || 3000, () => console.log('Open http://localhost:3000'));

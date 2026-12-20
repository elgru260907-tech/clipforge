const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = 'clipforge-secret-key-change-me-in-production';
const CONTENT_PATH = path.join(__dirname, 'data', 'content.json');

// Middleware
app.use(cors());
app.use(bodyParser.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Helper: read content
function readContent() {
  try {
    const raw = fs.readFileSync(CONTENT_PATH, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Error reading content.json:', err);
    return null;
  }
}

// Helper: write content
function writeContent(data) {
  try {
    fs.writeFileSync(CONTENT_PATH, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('Error writing content.json:', err);
    return false;
  }
}

// Auth middleware
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Нет токена авторизации' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Неверный или просроченный токен' });
  }
}

// ========== PUBLIC API ==========

app.get('/api/content', (req, res) => {
  const content = readContent();
  if (!content) {
    return res.status(500).json({ error: 'Не удалось загрузить контент' });
  }
  const { admin, ...publicContent } = content;
  res.json(publicContent);
});

// ========== ADMIN API ==========

app.post('/api/admin/login', async (req, res) => {
  const { username, password } = req.body;

  if (username === 'admin' && password === 'admin123') {
    const token = jwt.sign({ username: 'admin' }, JWT_SECRET, { expiresIn: '24h' });
    return res.json({ token, message: 'Успешный вход' });
  }

  return res.status(401).json({ error: 'Неверный логин или пароль' });
});

app.get('/api/admin/content', authMiddleware, (req, res) => {
  const content = readContent();
  if (!content) {
    return res.status(500).json({ error: 'Не удалось загрузить контент' });
  }
  res.json(content);
});

app.put('/api/admin/content', authMiddleware, (req, res) => {
  const newContent = req.body;

  if (!newContent || typeof newContent !== 'object') {
    return res.status(400).json({ error: 'Некорректные данные' });
  }

  const current = readContent();
  if (current && current.admin && !newContent.admin) {
    newContent.admin = current.admin;
  }

  const success = writeContent(newContent);
  if (!success) {
    return res.status(500).json({ error: 'Не удалось сохранить' });
  }

  res.json({ message: 'Контент успешно обновлён' });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.listen(PORT, () => {
  console.log(`ClipForge запущен на порту ${PORT}`);
});

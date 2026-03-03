// ═══════════════════════════════════════════════════
// Pulse Social — Express.js + SQLite Backend (sql.js)
// ═══════════════════════════════════════════════════
// Setup:  npm install
// Run:    node server.js
// API:    http://localhost:3000
// ═══════════════════════════════════════════════════

const express  = require('express');
const initSqlJs = require('sql.js');
const fs       = require('fs');
const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const cors     = require('cors');
const path     = require('path');

const app = express();
let db = null;

const JWT_SECRET = process.env.JWT_SECRET || 'pulse_dev_secret_change_in_prod';
const PORT       = process.env.PORT || 3000;
const DB_FILE    = 'pulse.db';

// ── Middleware ─────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public'))); // serve frontend

// ── Helper to save/load DB ─────────────────────────
function saveDb() {
  if (db) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_FILE, buffer);
  }
}

// ── Database initialization ────────────────────────
async function initDb() {
  const SQL = await initSqlJs();
  if (fs.existsSync(DB_FILE)) {
    const buffer = fs.readFileSync(DB_FILE);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }
  
  // Create tables
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      username   TEXT    UNIQUE NOT NULL,
      name       TEXT    NOT NULL,
      bio        TEXT    DEFAULT '',
      password   TEXT    NOT NULL,
      color      TEXT    DEFAULT '#6c63ff',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS posts (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      author     TEXT    NOT NULL,
      content    TEXT    NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS comments (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id    INTEGER NOT NULL,
      author     TEXT    NOT NULL,
      text       TEXT    NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS likes (
      post_id    INTEGER NOT NULL,
      username   TEXT    NOT NULL,
      PRIMARY KEY (post_id, username)
    );

    CREATE TABLE IF NOT EXISTS follows (
      follower   TEXT NOT NULL,
      following  TEXT NOT NULL,
      PRIMARY KEY (follower, following)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      to_user    TEXT    NOT NULL,
      from_user  TEXT    NOT NULL,
      type       TEXT    NOT NULL,
      post_id    INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Seed demo data
  try {
    const result = db.exec('SELECT COUNT(*) as c FROM users');
    const existing = result.length > 0 ? result[0].values[0][0] : 0;
    if (existing === 0) {
      const hash = bcrypt.hashSync('pass', 10);
      const colors = ['#6c63ff', '#ff6584', '#43e97b'];
      const demos = [
        { username:'alice', name:'Alice Chen',  bio:'Full-stack dev 🚀 Coffee addict.', color: colors[0] },
        { username:'bob',   name:'Bob Martin',  bio:'Designer & maker. Typography nerd. ✏️', color: colors[1] },
        { username:'carol', name:'Carol White', bio:'ML engineer 🤖 Open source contributor.', color: colors[2] },
      ];
      
      demos.forEach(u => {
        db.run('INSERT INTO users (username,name,bio,password,color) VALUES (?,?,?,?,?)', [u.username, u.name, u.bio, hash, u.color]);
      });

      const ago = h => new Date(Date.now() - h * 3600000).toISOString();

      db.run('INSERT INTO posts (author,content,created_at) VALUES (?,?,?)', ['alice', 'Just shipped a new feature! 🎉 The dark mode toggle now has a smooth animation.', ago(2)]);
      db.run('INSERT INTO posts (author,content,created_at) VALUES (?,?,?)', ['bob', 'Typography tip: pair a serif display font with a clean sans-serif body for readability.', ago(5)]);
      db.run('INSERT INTO posts (author,content,created_at) VALUES (?,?,?)', ['carol', 'Trained a new model overnight. Results are surprisingly good 🔥', ago(8)]);
      db.run('INSERT INTO posts (author,content,created_at) VALUES (?,?,?)', ['alice', 'Good commit messages are a love letter to your future self.', ago(24)]);

      db.run('INSERT OR IGNORE INTO likes (post_id,username) VALUES (?,?)', [1, 'bob']);
      db.run('INSERT OR IGNORE INTO likes (post_id,username) VALUES (?,?)', [1, 'carol']);
      db.run('INSERT OR IGNORE INTO likes (post_id,username) VALUES (?,?)', [2, 'alice']);
      db.run('INSERT OR IGNORE INTO likes (post_id,username) VALUES (?,?)', [3, 'alice']);
      db.run('INSERT OR IGNORE INTO likes (post_id,username) VALUES (?,?)', [3, 'bob']);

      db.run('INSERT INTO comments (post_id,author,text) VALUES (?,?,?)', [1, 'bob', 'Looks amazing! Love the attention to detail 🔥']);
      db.run('INSERT INTO comments (post_id,author,text) VALUES (?,?,?)', [1, 'carol', 'Can we get a preview?']);
      db.run('INSERT INTO comments (post_id,author,text) VALUES (?,?,?)', [2, 'alice', 'This is gold 💯']);

      db.run('INSERT OR IGNORE INTO follows (follower,following) VALUES (?,?)', ['alice', 'bob']);
      db.run('INSERT OR IGNORE INTO follows (follower,following) VALUES (?,?)', ['alice', 'carol']);
      db.run('INSERT OR IGNORE INTO follows (follower,following) VALUES (?,?)', ['bob', 'alice']);
      db.run('INSERT OR IGNORE INTO follows (follower,following) VALUES (?,?)', ['carol', 'alice']);
      db.run('INSERT OR IGNORE INTO follows (follower,following) VALUES (?,?)', ['carol', 'bob']);

      saveDb();
    }
  } catch(e) {
    console.log('Seed check failed:', e.message);
  }
}


// ── Auth middleware ────────────────────────────────
function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.user = jwt.verify(header.slice(7), JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

// ── Helpers ────────────────────────────────────────
function getValue(query, params = []) {
  const result = db.exec(query, params);
  return result.length > 0 && result[0].values.length > 0 ? result[0].values[0] : null;
}

function getAll(query, params = []) {
  const result = db.exec(query, params);
  if (result.length === 0) return [];
  const columns = result[0].columns;
  return result[0].values.map(row => {
    const obj = {};
    columns.forEach((col, i) => { obj[col] = row[i]; });
    return obj;
  });
}

function getOne(query, params = []) {
  const result = db.exec(query, params);
  if (result.length === 0 || result[0].values.length === 0) return null;
  const columns = result[0].columns;
  const row = result[0].values[0];
  const obj = {};
  columns.forEach((col, i) => { obj[col] = row[i]; });
  return obj;
}

function getPostWithMeta(postId, viewerUsername) {
  const post = getOne('SELECT * FROM posts WHERE id = ?', [postId]);
  if (!post) return null;
  post.likes    = getAll('SELECT username FROM likes WHERE post_id = ?', [postId]).map(r => r.username);
  post.comments = getAll(`
    SELECT c.id, c.post_id, c.author, c.text, c.created_at, u.name, u.color FROM comments c
    JOIN users u ON u.username = c.author
    WHERE c.post_id = ? ORDER BY c.created_at ASC
  `, [postId]);
  post.likedByMe = viewerUsername ? post.likes.includes(viewerUsername) : false;
  const author = getOne('SELECT username,name,color FROM users WHERE username=?', [post.author]);
  post.authorInfo = author;
  return post;
}

// ═══════════════════════════════════════════════════
// ROUTES
// ═══════════════════════════════════════════════════

// ── Auth ───────────────────────────────────────────

// POST /api/auth/register
app.post('/api/auth/register', (req, res) => {
  const { username, name, bio, password } = req.body;
  if (!username || !name || !password) return res.status(400).json({ error: 'Missing fields' });
  if (username.length < 3)             return res.status(400).json({ error: 'Username too short (min 3)' });
  if (password.length < 4)             return res.status(400).json({ error: 'Password too short (min 4)' });

  const existing = getOne('SELECT id FROM users WHERE username=?', [username.toLowerCase()]);
  if (existing) return res.status(409).json({ error: 'Username taken' });

  const colors = ['#6c63ff','#ff6584','#43e97b','#f6a623','#4ecdc4','#ff8c42'];
  const color  = colors[Math.floor(Math.random() * colors.length)];
  const hashed = bcrypt.hashSync(password, 10);
  
  db.run('INSERT INTO users (username,name,bio,password,color) VALUES (?,?,?,?,?)', 
    [username.toLowerCase(), name, bio || '', hashed, color]);
  saveDb();

  const user = getOne('SELECT username, name, bio, color FROM users WHERE username=?', [username.toLowerCase()]);
  const token = jwt.sign({ username: user.username, name: user.name }, JWT_SECRET, { expiresIn: '30d' });
  res.json({ token, user });
});

// POST /api/auth/login
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  const user = getOne('SELECT * FROM users WHERE username=?', [username?.toLowerCase()]);
  if (!user || !bcrypt.compareSync(password, user.password))
    return res.status(401).json({ error: 'Invalid credentials' });

  const token = jwt.sign({ username: user.username, name: user.name }, JWT_SECRET, { expiresIn: '30d' });
  res.json({ token, user: { username: user.username, name: user.name, bio: user.bio, color: user.color } });
});

// ── Users ──────────────────────────────────────────

// GET /api/users/:username
app.get('/api/users/:username', auth, (req, res) => {
  const user = getOne('SELECT username,name,bio,color,created_at FROM users WHERE username=?', [req.params.username]);
  if (!user) return res.status(404).json({ error: 'User not found' });

  user.followers      = getAll('SELECT follower FROM follows WHERE following=?', [req.params.username]).map(r=>r.follower);
  user.following      = getAll('SELECT following FROM follows WHERE follower=?', [req.params.username]).map(r=>r.following);
  user.followersCount = user.followers.length;
  user.followingCount = user.following.length;
  user.postsCount     = getValue('SELECT COUNT(*) as c FROM posts WHERE author=?', [req.params.username])[0];
  user.isFollowing    = user.followers.includes(req.user.username);

  res.json(user);
});

// PATCH /api/users/me
app.patch('/api/users/me', auth, (req, res) => {
  const { name, bio } = req.body;
  if (!name) return res.status(400).json({ error: 'Name required' });
  db.run('UPDATE users SET name=?, bio=? WHERE username=?', [name, bio || '', req.user.username]);
  saveDb();
  res.json({ message: 'Profile updated' });
});

// GET /api/users — list all users (for explore)
app.get('/api/users', auth, (req, res) => {
  const users = getAll('SELECT username,name,bio,color FROM users WHERE username != ?', [req.user.username]);
  users.forEach(u => {
    u.followersCount = getValue('SELECT COUNT(*) as c FROM follows WHERE following=?', [u.username])[0];
    u.isFollowing    = !!getOne('SELECT 1 FROM follows WHERE follower=? AND following=?', [req.user.username, u.username]);
  });
  res.json(users);
});

// POST /api/users/:username/follow
app.post('/api/users/:username/follow', auth, (req, res) => {
  const target = req.params.username;
  if (target === req.user.username) return res.status(400).json({ error: "Can't follow yourself" });
  const exists = getOne('SELECT 1 FROM follows WHERE follower=? AND following=?', [req.user.username, target]);
  if (exists) {
    db.run('DELETE FROM follows WHERE follower=? AND following=?', [req.user.username, target]);
    saveDb();
    res.json({ following: false });
  } else {
    db.run('INSERT OR IGNORE INTO follows (follower, following) VALUES (?,?)', [req.user.username, target]);
    db.run('INSERT INTO notifications (to_user,from_user,type) VALUES (?,?,?)', [target, req.user.username, 'follow']);
    saveDb();
    res.json({ following: true });
  }
});

// ── Posts ──────────────────────────────────────────

// GET /api/posts — feed (for you / following)
app.get('/api/posts', auth, (req, res) => {
  const { feed = 'forYou', page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;

  let rows;
  if (feed === 'following') {
    rows = getAll(`
      SELECT p.* FROM posts p
      JOIN follows f ON f.following = p.author AND f.follower = ?
      ORDER BY p.created_at DESC LIMIT ? OFFSET ?
    `, [req.user.username, +limit, +offset]);
  } else {
    rows = getAll('SELECT * FROM posts ORDER BY created_at DESC LIMIT ? OFFSET ?', [+limit, +offset]);
  }

  const posts = rows.map(p => getPostWithMeta(p.id, req.user.username));
  res.json(posts);
});

// GET /api/posts/user/:username
app.get('/api/posts/user/:username', auth, (req, res) => {
  const rows = getAll('SELECT * FROM posts WHERE author=? ORDER BY created_at DESC', [req.params.username]);
  res.json(rows.map(p => getPostWithMeta(p.id, req.user.username)));
});

// POST /api/posts
app.post('/api/posts', auth, (req, res) => {
  const { content } = req.body;
  if (!content?.trim())       return res.status(400).json({ error: 'Content required' });
  if (content.length > 280)   return res.status(400).json({ error: 'Max 280 characters' });
  db.run('INSERT INTO posts (author, content) VALUES (?, ?)', [req.user.username, content.trim()]);
  saveDb();
  
  const result = getAll('SELECT id FROM posts WHERE author=? ORDER BY id DESC LIMIT 1', [req.user.username]);
  const newId = result.length > 0 ? result[0].id : null;
  if (newId) {
    res.status(201).json(getPostWithMeta(newId, req.user.username));
  } else {
    res.status(500).json({ error: 'Post creation failed' });
  }
});

// DELETE /api/posts/:id
app.delete('/api/posts/:id', auth, (req, res) => {
  const post = getOne('SELECT * FROM posts WHERE id=?', [req.params.id]);
  if (!post)                          return res.status(404).json({ error: 'Not found' });
  if (post.author !== req.user.username) return res.status(403).json({ error: 'Forbidden' });
  db.run('DELETE FROM posts WHERE id=?', [req.params.id]);
  saveDb();
  res.json({ message: 'Deleted' });
});

// POST /api/posts/:id/like
app.post('/api/posts/:id/like', auth, (req, res) => {
  const post = getOne('SELECT * FROM posts WHERE id=?', [req.params.id]);
  if (!post) return res.status(404).json({ error: 'Post not found' });

  const exists = getOne('SELECT 1 FROM likes WHERE post_id=? AND username=?', [req.params.id, req.user.username]);
  if (exists) {
    db.run('DELETE FROM likes WHERE post_id=? AND username=?', [req.params.id, req.user.username]);
  } else {
    db.run('INSERT OR IGNORE INTO likes (post_id, username) VALUES (?,?)', [req.params.id, req.user.username]);
    if (post.author !== req.user.username) {
      db.run('INSERT INTO notifications (to_user,from_user,type,post_id) VALUES (?,?,?,?)', [post.author, req.user.username, 'like', post.id]);
    }
  }
  saveDb();
  const count = getValue('SELECT COUNT(*) as c FROM likes WHERE post_id=?', [req.params.id])[0];
  res.json({ liked: !exists, count });
});

// ── Comments ───────────────────────────────────────

// POST /api/posts/:id/comments
app.post('/api/posts/:id/comments', auth, (req, res) => {
  const { text } = req.body;
  if (!text?.trim()) return res.status(400).json({ error: 'Comment text required' });
  const post = getOne('SELECT * FROM posts WHERE id=?', [req.params.id]);
  if (!post) return res.status(404).json({ error: 'Post not found' });

  db.run('INSERT INTO comments (post_id, author, text) VALUES (?,?,?)', [req.params.id, req.user.username, text.trim()]);
  saveDb();
  
  const comment = getOne('SELECT c.id,c.post_id,c.author,c.text,c.created_at,u.name,u.color FROM comments c JOIN users u ON u.username=c.author WHERE c.author=? AND c.post_id=? ORDER BY c.id DESC LIMIT 1', [req.user.username, req.params.id]);

  if (post.author !== req.user.username) {
    db.run('INSERT INTO notifications (to_user,from_user,type,post_id) VALUES (?,?,?,?)', [post.author, req.user.username, 'comment', post.id]);
    saveDb();
  }
  res.status(201).json(comment);
});

// DELETE /api/comments/:id
app.delete('/api/comments/:id', auth, (req, res) => {
  const comment = getOne('SELECT * FROM comments WHERE id=?', [req.params.id]);
  if (!comment) return res.status(404).json({ error: 'Not found' });
  if (comment.author !== req.user.username) return res.status(403).json({ error: 'Forbidden' });
  db.run('DELETE FROM comments WHERE id=?', [req.params.id]);
  saveDb();
  res.json({ message: 'Deleted' });
});

// ── Notifications ──────────────────────────────────

// GET /api/notifications
app.get('/api/notifications', auth, (req, res) => {
  const notifs = getAll(`
    SELECT n.id, n.to_user, n.from_user, n.type, n.post_id, n.created_at, u.name as from_name, u.color as from_color
    FROM notifications n
    JOIN users u ON u.username = n.from_user
    WHERE n.to_user = ?
    ORDER BY n.created_at DESC LIMIT 50
  `, [req.user.username]);
  res.json(notifs);
});

// ── Search ─────────────────────────────────────────

// GET /api/search?q=...
app.get('/api/search', auth, (req, res) => {
  const q = `%${req.query.q || ''}%`;
  const users = getAll('SELECT username,name,bio,color FROM users WHERE name LIKE ? OR username LIKE ? LIMIT 10', [q, q]);
  const posts = getAll('SELECT * FROM posts WHERE content LIKE ? ORDER BY created_at DESC LIMIT 20', [q]);
  res.json({
    users,
    posts: posts.map(p => getPostWithMeta(p.id, req.user.username))
  });
});

// ── Start ──────────────────────────────────────────
initDb().then(() => {
  app.listen(PORT, () => {
    console.log(`
  ╔═══════════════════════════════╗
  ║   Pulse Social — Running 🚀   ║
  ║   http://localhost:${PORT}        ║
  ╚═══════════════════════════════╝
  
  Demo accounts (password: pass):
    alice / bob / carol
  `);
  });
}).catch(err => {
  console.error('Database initialization failed:', err);
  process.exit(1);
});

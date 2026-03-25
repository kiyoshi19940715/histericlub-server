const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Player state
const players = {};
const SHIRT_COLORS = [
  '#e74c3c', '#3498db', '#2ecc71', '#f39c12', '#9b59b6',
  '#1abc9c', '#e67e22', '#ec407a', '#26c6da', '#ab47bc'
];
let colorIndex = 0;

// Health check
app.get('/', (req, res) => {
  res.json({ status: 'ok', players: Object.keys(players).length });
});

io.on('connection', (socket) => {
  console.log(`Connected: ${socket.id}`);

  socket.on('login', (data) => {
    const color = SHIRT_COLORS[colorIndex % SHIRT_COLORS.length];
    colorIndex++;

    players[socket.id] = {
      username: data.username || 'Guest',
      x: 0,
      z: 5,
      angle: 0,
      color: color
    };

    // Send existing players to the new player
    socket.emit('current-players', players);

    // Notify others
    socket.broadcast.emit('player-joined', {
      id: socket.id,
      ...players[socket.id]
    });

    // System message
    io.emit('chat-message', {
      username: '',
      text: `${players[socket.id].username} が参加しました`,
      system: true
    });

    console.log(`Login: ${players[socket.id].username} (${socket.id})`);
  });

  socket.on('move', (data) => {
    if (!players[socket.id]) return;
    players[socket.id].x = data.x;
    players[socket.id].z = data.z;
    players[socket.id].angle = data.angle;

    socket.broadcast.emit('player-moved', {
      id: socket.id,
      x: data.x,
      z: data.z,
      angle: data.angle
    });
  });

  socket.on('chat', (data) => {
    if (!players[socket.id]) return;
    io.emit('chat-message', {
      username: players[socket.id].username,
      text: data.text,
      system: false
    });
  });

  socket.on('disconnect', () => {
    if (players[socket.id]) {
      io.emit('chat-message', {
        username: '',
        text: `${players[socket.id].username} が退出しました`,
        system: true
      });
      console.log(`Disconnect: ${players[socket.id].username} (${socket.id})`);
      io.emit('player-left', { id: socket.id });
      delete players[socket.id];
    }
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();

// Allow Express to handle CORS requests
app.use(cors({
  origin: "*",
  methods: ["GET", "POST"]
}));

const server = http.createServer(app);

// Configure Socket.IO with CORS
const io = new Server(server, {
  cors: {
    // We allow all origins (*) to make it easy, 
    // but typically you'd put your Vercel URL here in production.
    origin: "*", 
    methods: ["GET", "POST"],
    allowedHeaders: ["my-custom-header"],
    credentials: true
  }
});

// --- IN-MEMORY DATA STORE ---
const rooms = {}; 

// --- UTILS ---
const generateRoomCode = () => {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
};

const validateQuizData = (data) => {
  if (!Array.isArray(data) || data.length === 0) return { valid: false, error: "Empty CSV" };
  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    if (!row['Question Text']) return { valid: false, error: `Row ${i+1}: Missing Question Text` };
    if (!row['Answer 1'] || !row['Answer 2']) return { valid: false, error: `Row ${i+1}: Must have at least Answer 1 and Answer 2` };
    if (!row['Correct Answer(s)']) return { valid: false, error: `Row ${i+1}: Missing Correct Answer(s)` };
  }
  return { valid: true };
};

// --- SOCKET LOGIC ---
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('create_room', (quizData, callback) => {
    const validation = validateQuizData(quizData);
    if (!validation.valid) {
      return callback({ error: validation.error });
    }

    const roomCode = generateRoomCode();
    rooms[roomCode] = {
      hostId: socket.id,
      quizData: quizData.map(q => ({
        ...q,
        timeLimit: Math.min(parseInt(q['Time Limit (sec)']) || 30, 300)
      })),
      players: {},
      gameState: 'LOBBY',
      currentQuestionIndex: -1,
      questionStartTime: null,
      answersLocked: false
    };

    socket.join(roomCode);
    callback({ roomCode });
    console.log(`Room ${roomCode} created by ${socket.id}`);
  });

  socket.on('join_room', ({ roomCode, nickname }, callback) => {
    const room = rooms[roomCode];
    if (!room) return callback({ error: "Room not found" });
    if (room.gameState !== 'LOBBY') return callback({ error: "Quiz has already started" });
    if (Object.values(room.players).some(p => p.nickname === nickname)) return callback({ error: "Nickname taken" });

    room.players[socket.id] = {
      id: socket.id,
      nickname,
      score: 0,
      lastAnswer: null
    };

    socket.join(roomCode);
    io.to(roomCode).emit('update_players', Object.values(room.players));
    callback({ success: true, roomCode });
  });

  socket.on('kick_player', ({ roomCode, playerId }) => {
    const room = rooms[roomCode];
    if (room && room.hostId === socket.id) {
      delete room.players[playerId];
      io.to(roomCode).emit('player_kicked', playerId);
      io.to(roomCode).emit('update_players', Object.values(room.players));
      io.sockets.sockets.get(playerId)?.leave(roomCode);
    }
  });

  socket.on('start_quiz', (roomCode) => {
    const room = rooms[roomCode];
    if (room && room.hostId === socket.id) {
      room.currentQuestionIndex = -1;
      nextQuestion(roomCode);
    }
  });

  const nextQuestion = (roomCode) => {
    const room = rooms[roomCode];
    if (!room) return;

    room.currentQuestionIndex++;

    if (room.currentQuestionIndex >= room.quizData.length) {
      room.gameState = 'END';
      io.to(roomCode).emit('game_over', calculateLeaderboard(room));
      return;
    }

    const question = room.quizData[room.currentQuestionIndex];
    room.gameState = 'QUESTION';
    room.questionStartTime = Date.now();
    room.answersLocked = false;
    
    Object.keys(room.players).forEach(pid => {
      room.players[pid].lastAnswer = null;
    });

    const options = [];
    ['Answer 1', 'Answer 2', 'Answer 3 (Optional)', 'Answer 4 (Optional)', 'Answer 5 (Optional)'].forEach((key, idx) => {
      if (question[key] && question[key].trim() !== "") {
        options.push({ id: idx + 1, text: question[key] });
      }
    });

    io.to(roomCode).emit('new_question', {
      index: room.currentQuestionIndex + 1,
      total: room.quizData.length,
      text: question['Question Text'],
      options: options,
      timeLimit: question.timeLimit
    });

    setTimeout(() => {
      if (rooms[roomCode]?.currentQuestionIndex === room.currentQuestionIndex) {
        finishQuestion(roomCode);
      }
    }, (question.timeLimit * 1000) + 1000);
  };

  const finishQuestion = (roomCode) => {
    const room = rooms[roomCode];
    if (!room || room.answersLocked) return;

    room.answersLocked = true;
    room.gameState = 'LEADERBOARD';

    const currentQ = room.quizData[room.currentQuestionIndex];
    const correctIndices = currentQ['Correct Answer(s)']
      .toString().split(',').map(s => parseInt(s.trim()));

    Object.keys(room.players).forEach(pid => {
      const player = room.players[pid];
      if (player.lastAnswer) {
        if (correctIndices.includes(player.lastAnswer)) {
          player.score += 1; 
        }
      }
    });

    io.to(roomCode).emit('question_results', {
      correctAnswers: correctIndices,
      leaderboard: calculateLeaderboard(room)
    });
  };

  const calculateLeaderboard = (room) => {
    return Object.values(room.players)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  };

  socket.on('submit_answer', ({ roomCode, answerId }) => {
    const room = rooms[roomCode];
    if (!room || room.answersLocked) return;
    if (room.players[socket.id] && room.players[socket.id].lastAnswer === null) {
      room.players[socket.id].lastAnswer = answerId;
    }
  });

  socket.on('trigger_next', (roomCode) => {
     const room = rooms[roomCode];
     if(room && room.hostId === socket.id) {
         if(room.gameState === 'LEADERBOARD') {
             nextQuestion(roomCode);
         }
     }
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    for (const code in rooms) {
      if (rooms[code].hostId === socket.id) {
        io.to(code).emit('host_left');
        delete rooms[code];
      } else if (rooms[code].players[socket.id]) {
        delete rooms[code].players[socket.id];
        io.to(code).emit('update_players', Object.values(rooms[code].players));
      }
    }
  });
});

// --- CRITICAL FIX: USE PROCESS.ENV.PORT ---
const PORT = process.env.PORT || 3001;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});

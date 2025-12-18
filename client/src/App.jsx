import React, { useState, useEffect } from 'react';
import io from 'socket.io-client';
import Papa from 'papaparse';
import QRCode from 'react-qr-code';

// Detect LAN IP automatically or use localhost
const SOCKET_URL = "https://quizz-mania.onrender.com"; // Your Render URL
  ? 'http://localhost:3001' 
  : `http://${window.location.hostname}:3001`;

const socket = io(SOCKET_URL);

// --- COMPONENTS ---

// 1. WELCOME SCREEN
const Welcome = ({ setRole, setNickname, joinRoom }) => {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');

  // Auto-fill Room Code if scanned via QR
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const codeParam = params.get('code');
    if (codeParam) {
      setCode(codeParam);
    }
  }, []);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-quiz-purple text-white p-4">
      <h1 className="text-6xl font-bold mb-8 drop-shadow-lg text-center">Quiz Mania</h1>
      
      <div className="bg-white text-gray-800 p-8 rounded-lg shadow-xl w-full max-w-md">
        <div className="mb-6 border-b pb-6">
          <h2 className="text-2xl font-bold mb-4">Join a Game</h2>
          <input 
            type="text" 
            placeholder="Room Code" 
            className="w-full p-3 border rounded mb-3 text-lg uppercase font-mono tracking-widest"
            value={code} onChange={e => setCode(e.target.value.toUpperCase())}
            maxLength={6}
          />
          <input 
            type="text" 
            placeholder="Nickname" 
            className="w-full p-3 border rounded mb-3 text-lg"
            value={name} onChange={e => setName(e.target.value)}
            maxLength={12}
          />
          <button 
            onClick={() => { if(code && name) joinRoom(code, name); }}
            className="w-full bg-green-600 text-white p-3 rounded font-bold hover:bg-green-700 transition"
          >
            JOIN GAME
          </button>
        </div>

        <div>
          <h2 className="text-xl font-bold mb-2">Host a Game</h2>
          <button 
            onClick={() => setRole('HOST')}
            className="w-full bg-gray-200 text-gray-800 p-3 rounded font-bold hover:bg-gray-300 transition"
          >
            Create Room
          </button>
        </div>
      </div>
    </div>
  );
};

// 2. HOST VIEW
const HostView = ({ roomCode, setRoomCode, players, gameState, questionData, leaderboard, onStart, onNext }) => {
  const [parseError, setParseError] = useState('');
  const [uploaded, setUploaded] = useState(false);

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          socket.emit('create_room', results.data, (res) => {
             if(res.error) {
               setParseError(res.error);
             } else {
               // FIX: Save the room code from the server response
               setRoomCode(res.roomCode); 
               setUploaded(true);
             }
          });
        },
        error: (err) => setParseError("CSV Parse Error: " + err.message)
      });
    }
  };

  // Upload Screen
  if (!uploaded) {
    return (
      <div className="min-h-screen bg-gray-100 p-8 flex flex-col items-center justify-center">
        <h1 className="text-4xl font-bold mb-6 text-quiz-purple">Create Quiz</h1>
        
        {/* Warning if using localhost */}
        {window.location.hostname === 'localhost' && (
           <div className="bg-yellow-100 border-l-4 border-yellow-500 text-yellow-700 p-4 mb-6 max-w-lg">
              <p className="font-bold">⚠️ Host Warning</p>
              <p>You are using 'localhost'. Players on other devices won't be able to join via QR code. Please open this page using your <b>Network IP Address</b> (check terminal).</p>
           </div>
        )}

        <div className="bg-white p-8 rounded shadow-xl w-full max-w-lg">
          <label className="block mb-4 font-bold text-lg">Upload Quiz CSV</label>
          <input type="file" accept=".csv" onChange={handleFileUpload} className="mb-6 block w-full text-sm text-gray-500 file:mr-4 file:py-3 file:px-6 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-violet-50 file:text-violet-700 hover:file:bg-violet-100 cursor-pointer"/>
          
          {parseError && <div className="bg-red-100 text-red-700 p-3 rounded mb-4">{parseError}</div>}
          
          <div className="text-sm text-gray-600 bg-gray-50 p-4 rounded border">
            <strong>Required Columns:</strong><br/>
            Question Text, Answer 1, Answer 2, Correct Answer(s)<br/><br/>
            <strong>Optional:</strong><br/>
            Answer 3-5, Time Limit (sec)
          </div>
        </div>
      </div>
    );
  }

  // Lobby Screen
  if (gameState === 'LOBBY') {
    // Generate a link that includes the code
    const joinLink = `${window.location.protocol}//${window.location.host}?code=${roomCode}`;

    return (
      <div className="min-h-screen bg-quiz-purple text-white p-8 flex flex-col items-center">
        <div className="flex flex-col md:flex-row items-center justify-center gap-10 mb-8 w-full max-w-6xl">
          
          {/* Room Code Box */}
          <div className="flex flex-col items-center">
            <span className="text-xl uppercase tracking-widest mb-2 opacity-80">Room Code</span>
            <div className="bg-white text-quiz-purple px-10 py-6 rounded-2xl shadow-2xl">
               <h1 className="text-8xl font-black tracking-widest font-mono">{roomCode}</h1>
            </div>
          </div>

          {/* QR Code Box */}
          <div className="bg-white p-5 rounded-xl shadow-2xl flex flex-col items-center">
             <div className="text-gray-800 font-bold mb-2 text-sm uppercase tracking-wide">Scan to Join</div>
             <div style={{ height: "auto", margin: "0 auto", maxWidth: 160, width: "100%" }}>
                {roomCode ? (
                  <QRCode
                    size={256}
                    style={{ height: "auto", maxWidth: "100%", width: "100%" }}
                    value={joinLink}
                    viewBox={`0 0 256 256`}
                  />
                ) : (
                  <div>Loading QR...</div>
                )}
             </div>
          </div>
        </div>
        
        <div className="flex-1 w-full max-w-5xl bg-white/10 rounded-xl p-6 backdrop-blur-sm">
          <div className="flex justify-between items-center border-b border-white/20 pb-4 mb-4">
            <h2 className="text-2xl font-bold">Players ({players.length})</h2>
            <button 
              onClick={onStart} 
              className={`px-8 py-3 rounded-full font-bold shadow-lg transform transition text-lg
                ${players.length === 0 
                  ? 'bg-gray-400 cursor-not-allowed opacity-50' 
                  : 'bg-green-500 hover:bg-green-400 hover:scale-105'
                }`}
              disabled={players.length === 0}
            >
              START GAME ►
            </button>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {players.map(p => (
              <div key={p.id} className="bg-white text-quiz-purple p-3 rounded-lg font-bold text-center shadow-lg relative group animate-bounce-short">
                {p.nickname}
                <button 
                  onClick={() => socket.emit('kick_player', {roomCode, playerId: p.id})} 
                  className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition shadow-sm hover:bg-red-600"
                  title="Kick Player"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Question Screen
  if (gameState === 'QUESTION') {
    return (
      <div className="min-h-screen bg-gray-100 p-4 flex flex-col items-center justify-center">
        <div className="w-full max-w-5xl text-center">
          <div className="flex justify-between items-end mb-4 px-4">
            <span className="text-gray-500 font-bold text-xl">Question {questionData.index} / {questionData.total}</span>
            <span className="text-quiz-purple font-black text-4xl">{questionData.timeLimit}s</span>
          </div>

          <h2 className="text-4xl font-bold mb-8 bg-white p-10 rounded-2xl shadow-xl text-gray-800 leading-tight">
            {questionData.text}
          </h2>
          
          <div className="w-full bg-gray-300 rounded-full h-4 mb-8 overflow-hidden">
             <div className="bg-quiz-purple h-full transition-all duration-1000 ease-linear" style={{width: '100%'}}></div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
             {questionData.options.map((opt, i) => (
               <div key={i} className={`p-8 text-2xl text-white font-bold rounded-xl shadow-lg flex items-center
                 ${i===0 ? 'bg-quiz-red' : i===1 ? 'bg-quiz-blue' : i===2 ? 'bg-quiz-yellow' : 'bg-quiz-green'}
                 ${i >= 4 ? 'bg-purple-600' : ''}
               `}>
                 <span className="bg-black/20 w-10 h-10 flex items-center justify-center rounded mr-4 text-lg">
                    {String.fromCharCode(65+i)}
                 </span>
                 {opt.text}
               </div>
             ))}
          </div>
        </div>
      </div>
    );
  }

  // Leaderboard / End Screen
  if (gameState === 'LEADERBOARD' || gameState === 'END') {
    return (
      <div className="min-h-screen bg-quiz-purple text-white p-8 flex flex-col items-center">
        <h1 className="text-5xl font-bold mb-8 drop-shadow-md">{gameState === 'END' ? '🏆 Final Results 🏆' : '📊 Scoreboard'}</h1>
        
        <div className="bg-white text-gray-800 w-full max-w-3xl rounded-xl shadow-2xl overflow-hidden mb-8">
          <div className="bg-gray-50 p-4 grid grid-cols-12 font-bold text-gray-400 border-b uppercase text-sm">
             <div className="col-span-2 text-center">Rank</div>
             <div className="col-span-8">Nickname</div>
             <div className="col-span-2 text-right">Score</div>
          </div>
          {leaderboard.map((p, i) => (
            <div key={p.id} className={`grid grid-cols-12 p-4 border-b text-xl items-center ${i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
               <div className="col-span-2 flex justify-center">
                 <span className={`font-black w-8 h-8 flex items-center justify-center rounded-full ${i===0 ? 'bg-yellow-400 text-white' : i===1 ? 'bg-gray-400 text-white' : i===2 ? 'bg-orange-400 text-white' : 'text-gray-500'}`}>
                   {i+1}
                 </span>
               </div>
               <div className="col-span-8 font-semibold">{p.nickname}</div>
               <div className="col-span-2 text-right font-bold text-quiz-purple">{p.score}</div>
            </div>
          ))}
          {leaderboard.length === 0 && <div className="p-8 text-center text-gray-500">No scores yet.</div>}
        </div>

        {gameState !== 'END' ? (
          <button onClick={onNext} className="bg-white text-quiz-purple text-2xl px-12 py-4 rounded-full font-bold hover:scale-105 transition shadow-xl">
            Next Question ►
          </button>
        ) : (
          <button onClick={() => window.location.reload()} className="bg-white text-quiz-purple text-xl px-8 py-3 rounded font-bold hover:bg-gray-100 transition">
            New Game
          </button>
        )}
      </div>
    );
  }

  return null;
};

// 3. PLAYER VIEW
const PlayerView = ({ roomCode, nickname, gameState, questionData, submitted, onSubmit, correctAnswers }) => {
  const [timeLeft, setTimeLeft] = useState(0);

  useEffect(() => {
    if (gameState === 'QUESTION' && questionData) {
      setTimeLeft(questionData.timeLimit);
      const timer = setInterval(() => {
        setTimeLeft(prev => Math.max(0, prev - 1));
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [gameState, questionData]);

  if (gameState === 'LOBBY') {
    return (
      <div className="min-h-screen bg-quiz-purple text-white flex flex-col items-center justify-center p-6 text-center">
        <div className="animate-pulse mb-8">
           <h2 className="text-4xl font-bold mb-2">You're In!</h2>
           <p className="text-xl opacity-90">Watch the big screen</p>
        </div>
        <div className="bg-white text-quiz-purple px-8 py-4 rounded-lg shadow-lg">
           <div className="text-sm uppercase text-gray-500 font-bold mb-1">Your Name</div>
           <div className="text-3xl font-black">{nickname}</div>
        </div>
      </div>
    );
  }

  if (gameState === 'QUESTION') {
    if (submitted) {
      return (
        <div className="min-h-screen bg-quiz-blue text-white flex flex-col items-center justify-center p-4 text-center">
          <div className="bg-white/20 p-8 rounded-full mb-6">
             <svg className="w-16 h-16 animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
          </div>
          <h1 className="text-3xl font-bold mb-2">Answer Submitted</h1>
          <p className="opacity-80">Wait for the timer...</p>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-gray-100 flex flex-col">
        <div className="bg-white p-4 flex justify-between items-center shadow-md sticky top-0 z-10">
          <div className="font-bold text-gray-600">Q {questionData.index}</div>
          <div className={`font-black text-2xl ${timeLeft < 5 ? 'text-red-600 animate-pulse' : 'text-gray-800'}`}>
            {timeLeft}
          </div>
        </div>
        
        <div className="flex-1 grid grid-cols-1 gap-3 p-3 pb-safe">
           {questionData.options.map((opt, i) => (
             <button
               key={opt.id}
               onClick={() => onSubmit(opt.id)}
               className={`w-full h-full min-h-[80px] text-xl font-bold text-white rounded-xl shadow-sm transition transform active:scale-95 flex items-center px-6
                 ${i===0 ? 'bg-quiz-red' : i===1 ? 'bg-quiz-blue' : i===2 ? 'bg-quiz-yellow' : 'bg-quiz-green'}
                 ${i >= 4 ? 'bg-purple-600' : ''}
               `}
             >
               <span className="bg-black/20 w-8 h-8 flex items-center justify-center rounded mr-4 text-sm">
                  {String.fromCharCode(65+i)}
               </span>
               <span className="text-left flex-1">{opt.text}</span>
             </button>
           ))}
        </div>
      </div>
    );
  }

  if (gameState === 'LEADERBOARD' || gameState === 'END') {
    const isCorrect = correctAnswers && correctAnswers.includes(submitted);
    // If user didn't submit, it counts as incorrect
    const bgClass = (!submitted) ? 'bg-gray-700' : (isCorrect ? 'bg-green-500' : 'bg-red-500');
    const text = (!submitted) ? "Time's Up!" : (isCorrect ? 'Correct!' : 'Wrong!');
    const icon = isCorrect ? '🌟' : '❌';

    return (
      <div className={`min-h-screen ${bgClass} text-white flex flex-col items-center justify-center p-4 transition-colors duration-500`}>
        <div className="text-6xl mb-4">{icon}</div>
        <h1 className="text-5xl font-black mb-4 drop-shadow-md">{text}</h1>
        <p className="text-xl opacity-90 font-medium">
          {gameState === 'END' ? 'Check the podium!' : 'Look at the host screen'}
        </p>
      </div>
    );
  }

  return <div className="min-h-screen flex items-center justify-center text-quiz-purple font-bold">Connecting...</div>;
};

// --- APP ROOT ---
function App() {
  const [role, setRole] = useState(null); // 'HOST' or 'PLAYER'
  const [roomCode, setRoomCode] = useState(null);
  const [nickname, setNickname] = useState('');
  
  // Shared State
  const [gameState, setGameState] = useState('LOBBY'); // LOBBY, QUESTION, LEADERBOARD, END
  const [players, setPlayers] = useState([]);
  const [questionData, setQuestionData] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  
  // Player specific
  const [submittedAnswer, setSubmittedAnswer] = useState(null);
  const [correctAnswers, setCorrectAnswers] = useState(null);

  useEffect(() => {
    socket.on('update_players', (list) => setPlayers(list));
    
    socket.on('new_question', (data) => {
      setGameState('QUESTION');
      setQuestionData(data);
      setSubmittedAnswer(null); // Reset for player
      setCorrectAnswers(null);
    });

    socket.on('question_results', (data) => {
      setGameState('LEADERBOARD');
      setLeaderboard(data.leaderboard);
      setCorrectAnswers(data.correctAnswers);
    });

    socket.on('game_over', (finalLeaderboard) => {
      setGameState('END');
      setLeaderboard(finalLeaderboard);
    });

    socket.on('player_kicked', (id) => {
      if(socket.id === id) {
        alert("You have been kicked by the host.");
        window.location.reload();
      }
    });

    socket.on('host_left', () => {
      alert("Host disconnected. Game over.");
      window.location.reload();
    });

    return () => socket.off();
  }, []);

  const joinRoom = (code, name) => {
    socket.emit('join_room', { roomCode: code, nickname: name }, (res) => {
      if (res.error) alert(res.error);
      else {
        setRoomCode(res.roomCode);
        setNickname(name);
        setRole('PLAYER');
      }
    });
  };

  const startQuiz = () => socket.emit('start_quiz', roomCode);
  const nextQuestion = () => socket.emit('trigger_next', roomCode);
  
  const submitAnswer = (id) => {
    if (!submittedAnswer) {
      setSubmittedAnswer(id);
      socket.emit('submit_answer', { roomCode, answerId: id });
    }
  };

  if (!role) return <Welcome setRole={setRole} setNickname={setNickname} joinRoom={joinRoom} />;

  if (role === 'HOST') {
    return (
      <HostView 
        roomCode={roomCode}
        setRoomCode={setRoomCode} // <--- This was missing!
        players={players}
        gameState={gameState}
        questionData={questionData}
        leaderboard={leaderboard}
        onStart={startQuiz}
        onNext={nextQuestion}
      />
    );
  }

  return (
    <PlayerView 
      roomCode={roomCode}
      nickname={nickname}
      gameState={gameState}
      questionData={questionData}
      submitted={submittedAnswer}
      onSubmit={submitAnswer}
      correctAnswers={correctAnswers}
    />
  );
}

export default App;

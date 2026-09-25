import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUDIO_DIR = path.join(__dirname, 'public', 'assets', 'audio');

// Ensure directory exists
if (!fs.existsSync(AUDIO_DIR)) {
  fs.mkdirSync(AUDIO_DIR, { recursive: true });
}

const lines = [
  // KOFI (Chill)
  { bot: "Kofi", file: "kofi_plays_card_1", text: "Small small, let me drop this one." },
  { bot: "Kofi", file: "kofi_plays_card_2", text: "Ehen, make I play this one." },
  { bot: "Kofi", file: "kofi_defends_1", text: "No vex, I get cover." },
  { bot: "Kofi", file: "kofi_defends_2", text: "Hold your load, e no reach me." },
  { bot: "Kofi", file: "kofi_forced_to_draw_1", text: "Card no favor me today." },
  { bot: "Kofi", file: "kofi_forced_to_draw_2", text: "Small market journey, no wahala." },
  { bot: "Kofi", file: "kofi_penalizes_player_1", text: "Chop two small, no press." },
  { bot: "Kofi", file: "kofi_penalizes_player_2", text: "Collect this one drink tea." },
  { bot: "Kofi", file: "kofi_suspends_player_1", text: "Hold on first, rest small." },
  { bot: "Kofi", file: "kofi_suspends_player_2", text: "Calm your body, no dey rush." },
  { bot: "Kofi", file: "kofi_general_market_1", text: "Make everybody go market small." },
  { bot: "Kofi", file: "kofi_general_market_2", text: "Market time, no carry last." },
  { bot: "Kofi", file: "kofi_plays_whot_1", text: "I need change of shape sha." },
  { bot: "Kofi", file: "kofi_plays_whot_2", text: "Make we try star small." },
  { bot: "Kofi", file: "kofi_player_has_two_cards_1", text: "You dey near finish o, make I watch you." },
  { bot: "Kofi", file: "kofi_player_has_two_cards_2", text: "Two cards? Let me check you." },
  { bot: "Kofi", file: "kofi_player_wins_1", text: "Ah, you try well well. Good game." },
  { bot: "Kofi", file: "kofi_player_wins_2", text: "You play sharp, no cap." },
  { bot: "Kofi", file: "kofi_bot_wins_1", text: "Game don set. Thank you." },
  { bot: "Kofi", file: "kofi_bot_wins_2", text: "I tell you say small small na him dey win." },
  { bot: "Kofi", file: "kofi_eliminated_1", text: "Omo, I don comot. Next round." },
  { bot: "Kofi", file: "kofi_eliminated_2", text: "Hand no balance this round at all." },
  { bot: "Kofi", file: "kofi_player_plays_card_1", text: "Nice move, let me see." },
  { bot: "Kofi", file: "kofi_player_plays_card_2", text: "You dey try sha." },
  { bot: "Kofi", file: "kofi_random_trash_talk_1", text: "No dey stress your head, na game." },
  { bot: "Kofi", file: "kofi_random_trash_talk_2", text: "I just dey observe you small small." },

  // AMAKA (Sharp)
  { bot: "Amaka", file: "amaka_plays_card_1", text: "I dey play sharp, watch am well." },
  { bot: "Amaka", file: "amaka_plays_card_2", text: "Clear road, master dey play." },
  { bot: "Amaka", file: "amaka_defends_1", text: "You think say you sharp? Take am back!" },
  { bot: "Amaka", file: "amaka_defends_2", text: "No be me you go give that load!" },
  { bot: "Amaka", file: "amaka_forced_to_draw_1", text: "Mtcheew! See setup." },
  { bot: "Amaka", file: "amaka_forced_to_draw_2", text: "Who shuffle this card? Hand dey shake you?" },
  { bot: "Amaka", file: "amaka_penalizes_player_1", text: "Receive am with two hands! Sharp sharp!" },
  { bot: "Amaka", file: "amaka_penalizes_player_2", text: "Oya, carry your trailer load!" },
  { bot: "Amaka", file: "amaka_suspends_player_1", text: "Park well! Your turn never reach." },
  { bot: "Amaka", file: "amaka_suspends_player_2", text: "Hold on there! Where you dey rush go?!" },
  { bot: "Amaka", file: "amaka_general_market_1", text: "General market! Carry your basket, oya!" },
  { bot: "Amaka", file: "amaka_general_market_2", text: "Everybody match to market! No sleeping!" },
  { bot: "Amaka", file: "amaka_plays_whot_1", text: "Change of government! Bring triangle!" },
  { bot: "Amaka", file: "amaka_plays_whot_2", text: "Whot 20! I want cross sharp!" },
  { bot: "Amaka", file: "amaka_player_has_two_cards_1", text: "Warning! Make nobody let am escape!" },
  { bot: "Amaka", file: "amaka_player_has_two_cards_2", text: "Two cards remaining?! Block am quick!" },
  { bot: "Amaka", file: "amaka_player_wins_1", text: "You win this one, but rematch dey come!" },
  { bot: "Amaka", file: "amaka_player_wins_2", text: "Card just favor you today, no chest beat." },
  { bot: "Amaka", file: "amaka_bot_wins_1", text: "Check up! Who be your mate?!" },
  { bot: "Amaka", file: "amaka_bot_wins_2", text: "Pack your load go house! I tell you!" },
  { bot: "Amaka", file: "amaka_eliminated_1", text: "Ah-ah! This game na set up!" },
  { bot: "Amaka", file: "amaka_eliminated_2", text: "God abeg, which kind bad luck be this?!" },
  { bot: "Amaka", file: "amaka_player_plays_card_1", text: "You think say you do something now?" },
  { bot: "Amaka", file: "amaka_player_plays_card_2", text: "I see wetin you dey plan." },
  { bot: "Amaka", file: "amaka_random_trash_talk_1", text: "Play card joor, sleep don dey catch me!" },
  { bot: "Amaka", file: "amaka_random_trash_talk_2", text: "You dey calculate algebra? Na simple Whot o!" },

  // TUNDE (Ruthless)
  { bot: "Tunde", file: "tunde_plays_card_1", text: "You no get level at all." },
  { bot: "Tunde", file: "tunde_plays_card_2", text: "See masterclass card!" },
  { bot: "Tunde", file: "tunde_defends_1", text: "Return to sender! Comot for road!" },
  { bot: "Tunde", file: "tunde_defends_2", text: "You wan test boss? Receive defence!" },
  { bot: "Tunde", file: "tunde_forced_to_draw_1", text: "Who give me this nonsense card?!" },
  { bot: "Tunde", file: "tunde_forced_to_draw_2", text: "Market? No wahala, my turn dey come!" },
  { bot: "Tunde", file: "tunde_penalizes_player_1", text: "Suffer must continue! Chop Pick Two!" },
  { bot: "Tunde", file: "tunde_penalizes_player_2", text: "Load your trailer! Body go tell you!" },
  { bot: "Tunde", file: "tunde_suspends_player_1", text: "Stand at attention there! You no dey move!" },
  { bot: "Tunde", file: "tunde_suspends_player_2", text: "Sit down! You never reach to play!" },
  { bot: "Tunde", file: "tunde_general_market_1", text: "Everybody march to market! No mercy!" },
  { bot: "Tunde", file: "tunde_general_market_2", text: "Go buy yam and garri, all of una!" },
  { bot: "Tunde", file: "tunde_plays_whot_1", text: "Square! Cry dey your eye now abi?!" },
  { bot: "Tunde", file: "tunde_plays_whot_2", text: "Whot 20! Star! Make I see who get am!" },
  { bot: "Tunde", file: "tunde_player_has_two_cards_1", text: "You think say you go check? Never!" },
  { bot: "Tunde", file: "tunde_player_has_two_cards_2", text: "Hold am! Give am Pick Three quick!" },
  { bot: "Tunde", file: "tunde_player_wins_1", text: "Na cheat you cheat! I know say you cheat!" },
  { bot: "Tunde", file: "tunde_player_wins_2", text: "Rematch now! You no fit beat me twice!" },
  { bot: "Tunde", file: "tunde_bot_wins_1", text: "Check up! Collect your L! I be master!" },
  { bot: "Tunde", file: "tunde_bot_wins_2", text: "Who dey check am?! Pack your load go house!" },
  { bot: "Tunde", file: "tunde_eliminated_1", text: "Wickedness in high places! How?!" },
  { bot: "Tunde", file: "tunde_eliminated_2", text: "This deck na scam! Real scam!" },
  { bot: "Tunde", file: "tunde_player_plays_card_1", text: "Is that all you got? Weak play!" },
  { bot: "Tunde", file: "tunde_player_plays_card_2", text: "See this mumu move!" },
  { bot: "Tunde", file: "tunde_random_trash_talk_1", text: "You dey build house for there? Drop card!" },
  { bot: "Tunde", file: "tunde_random_trash_talk_2", text: "Your hand don heavy abi? Surrender!" }
];

const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Direct Whot Voice Recorder</title>
  <style>
    body { font-family: system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background: #0f172a; color: #f8fafc; }
    #container { background: #1e293b; border: 1px solid #334155; border-radius: 16px; padding: 40px; max-width: 680px; width: 90%; text-align: center; box-shadow: 0 20px 40px rgba(0,0,0,0.6); }
    .badge { display: inline-block; padding: 6px 16px; border-radius: 9999px; font-size: 13px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 12px; }
    .kofi { background: #0284c7; color: white; }
    .amaka { background: #db2777; color: white; }
    .tunde { background: #ea580c; color: white; }
    h1 { font-size: 26px; margin: 20px 0; min-height: 70px; display: flex; align-items: center; justify-content: center; }
    h3 { font-size: 15px; color: #38bdf8; font-family: monospace; background: #0f172a; padding: 6px 12px; border-radius: 6px; display: inline-block; }
    #status { font-size: 18px; margin-top: 25px; color: #cbd5e1; min-height: 28px; }
    .recording { color: #ef4444 !important; font-weight: bold; animation: pulse 1s infinite; }
    .btn { background: #10b981; color: #042f2e; border: none; padding: 14px 28px; font-size: 16px; font-weight: bold; border-radius: 8px; cursor: pointer; margin-top: 20px; }
    .nav-hints { margin-top: 30px; font-size: 13px; color: #64748b; border-top: 1px solid #334155; padding-top: 15px; }
    @keyframes pulse { 0% { opacity: 1; } 50% { opacity: 0.4; } 100% { opacity: 1; } }
  </style>
</head>
<body>
  <div id="container">
    <div id="setup-view">
      <h2>🎙️ Direct Whot Audio Recorder</h2>
      <p style="color: #94a3b8;">Files will be written directly into <code>public/assets/audio/</code> automatically.</p>
      <button class="btn" onclick="startApp()">🎤 Enable Mic & Start</button>
    </div>
    <div id="recording-view" style="display: none;">
      <span id="bot-badge" class="badge">BOT</span>
      <p id="progress" style="color: #64748b; font-weight: 600;">Line 1 of ${lines.length}</p>
      <h3 id="filename">filename.webm</h3>
      <h1 id="prompt">"Dialogue line"</h1>
      <p id="status">Press <b>SPACEBAR</b> to Record</p>
      <div class="nav-hints">
        <b>[SPACE]</b> Record / Save Directly &nbsp;|&nbsp; <b>[B]</b> Previous Line &nbsp;|&nbsp; <b>[N]</b> Skip Line
      </div>
    </div>
  </div>
  <script>
    const lines = ${JSON.stringify(lines)};
    let currentIndex = 0;
    let mediaRecorder = null;
    let audioChunks = [];
    let isRecording = false;

    async function startApp() {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      let mimeType = 'audio/webm;codecs=opus';
      if (!MediaRecorder.isTypeSupported(mimeType)) mimeType = 'audio/webm';
      
      mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorder.ondataavailable = e => { if (e.data.size > 0) audioChunks.push(e.data); };

      mediaRecorder.onstop = async () => {
        const blob = new Blob(audioChunks, { type: 'audio/webm' });
        audioChunks = [];
        const currentItem = lines[currentIndex];
        
        document.getElementById('status').innerText = "💾 Writing directly to public/assets/audio/...";

        // Send binary data directly to Node backend
        await fetch('/save?file=' + currentItem.file, {
          method: 'POST',
          body: blob
        });

        currentIndex++;
        if (currentIndex < lines.length) {
          updateUI();
        } else {
          document.getElementById('recording-view').innerHTML = "<h1>🎉 Done! All 78 files are saved on disk!</h1>";
        }
      };

      document.getElementById('setup-view').style.display = 'none';
      document.getElementById('recording-view').style.display = 'block';
      updateUI();
    }

    function updateUI() {
      const item = lines[currentIndex];
      document.getElementById('bot-badge').innerText = item.bot;
      document.getElementById('bot-badge').className = 'badge ' + item.bot.toLowerCase();
      document.getElementById('progress').innerText = 'Line ' + (currentIndex + 1) + ' of ' + lines.length;
      document.getElementById('filename').innerText = item.file + '.webm';
      document.getElementById('prompt').innerText = '"' + item.text + '"';
      document.getElementById('status').innerHTML = "Press <b>SPACEBAR</b> to Record";
      document.getElementById('status').className = "";
    }

    window.addEventListener('keydown', (e) => {
      if (!mediaRecorder) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (!isRecording) {
          audioChunks = [];
          mediaRecorder.start();
          isRecording = true;
          document.getElementById('status').innerHTML = "🔴 RECORDING... Press SPACE to Stop & Save";
          document.getElementById('status').className = "recording";
        } else {
          mediaRecorder.stop();
          isRecording = false;
        }
      } else if (e.code === 'KeyB' && !isRecording && currentIndex > 0) {
        currentIndex--;
        updateUI();
      } else if (e.code === 'KeyN' && !isRecording && currentIndex < lines.length - 1) {
        currentIndex++;
        updateUI();
      }
    });
  </script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === 'GET' && parsedUrl.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(htmlContent);
  } else if (req.method === 'POST' && parsedUrl.pathname === '/save') {
    const filename = parsedUrl.searchParams.get('file');
    const targetFile = path.join(AUDIO_DIR, `${filename}.webm`);

    const chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', () => {
      const buffer = Buffer.concat(chunks);
      fs.writeFileSync(targetFile, buffer);
      console.log(`✅ Saved directly to disk: public/assets/audio/${filename}.webm`);
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('OK');
    });
  } else {
    res.writeHead(404);
    res.end();
  }
});

server.listen(3333, () => {
  console.log('\n🎙️ ============================================');
  console.log(' Whot Audio Recorder running!');
  console.log(' Open your browser at: http://localhost:3333');
  console.log(' Target folder: public/assets/audio/');
  console.log('============================================\n');
});
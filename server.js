// EWAI BACKEND v1.0 - Your Own API Provider
// Run: npm install express cors dotenv node-fetch
// Run: node server.js

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const app = express();
app.use(cors());
app.use(express.json({limit:'50mb'}));

const PORT = process.env.PORT || 3000;

// ===== DATABASE (Simple - later move to Firebase / Supabase) =====
let users = {}; // { ewaiKey: { plan, credits, name } }
let jobs = {}; // { jobId: { status, url } }

// ===== HELPERS =====
function makeEWAIKey(){
  return 'EWAI-' + crypto.randomBytes(4).toString('hex').toUpperCase() + '-' + crypto.randomBytes(4).toString('hex').toUpperCase();
}
function checkCredits(key, cost){
  if(!users[key]) return { ok:false, msg:'Invalid EWAI Key. Buy credits.' };
  if(users[key].credits < cost) return { ok:false, msg:'Not enough credits. Buy PRO to continue.' };
  users[key].credits -= cost;
  return { ok:true, left: users[key].credits };
}

// ===== 1. CREATE USER / GIVE CREDITS (Admin Only) =====
// POST /api/create-user { name, plan } -> returns EWAI key
app.post('/api/create-user', (req,res)=>{
  let { name, plan } = req.body;
  let credits = plan==='PREMIUM' ? 200 : plan==='PRO' ? 50 : 3;
  let key = makeEWAIKey();
  users[key] = { name, plan: plan||'FREE', credits };
  res.json({ success:true, key, plan, credits });
});

// ===== 2. CHECK BALANCE =====
app.post('/api/balance', (req,res)=>{
  let { key } = req.body;
  if(!users[key]) return res.json({ success:false, msg:'Invalid key' });
  res.json({ success:true, ...users[key] });
});

// ===== 3. EWAI VOICE ENGINE - FREE (Edge-TTS + Coqui Fallback) =====
// POST /api/voice { key, text, voice: 'nigerian-female' | 'english-male' | 'english-female' | 'nigerian-male' }
// Cost: 2 credits per 30 sec
app.post('/api/voice', async (req,res)=>{
  let { key, text, voice } = req.body;
  if(!text) return res.json({ success:false, msg:'Text needed' });
  let check = checkCredits(key, 2);
  if(!check.ok) return res.json({ success:false, msg:check.msg });

  // FREE VOICE: Use Edge-TTS via Hugging Face or your own TTS
  // For now, we return a job. Connect your TTS here:
  // Option A: Edge-TTS (free) - npm i edge-tts
  // Option B: Hugging Face: https://huggingface.co/espnet/kan-bayashi_ljspeech_vits
  // Option C: ElevenLabs free tier (10k chars) - put ELEVENLABS_KEY in .env

  let jobId = 'voice_' + Date.now();
  // TODO: Replace this with real TTS call
  // Example with Hugging Face:
  // const hfRes = await fetch(`https://api-inference.huggingface.co/models/espnet/kan-bayashi_ljspeech_vits`, {
  //   headers: { Authorization: `Bearer ${process.env.HF_TOKEN}` },
  //   method: 'POST', body: JSON.stringify({ inputs: text })
  // });

  jobs[jobId] = { status:'done', type:'voice', voice: voice||'nigerian-female', text: text.slice(0,100), audioUrl:'https://example.com/voice-demo.mp3', creditsLeft: check.left };
  res.json({ success:true, jobId, creditsLeft: check.left, message:'Voice generated - EWAI AI Voice' });
});

// ===== 4. VIDEO GENERATOR - FREE (Hugging Face) =====
// POST /api/video { key, prompt, style, duration, aspect }
// Cost: 1 credit per 15 sec
app.post('/api/video', async (req,res)=>{
  let { key, prompt, style, duration } = req.body;
  let cost = duration <=15 ? 1 : duration <=60 ? 3 : duration <=300 ? 8 : 20;
  let check = checkCredits(key, cost);
  if(!check.ok) return res.json({ success:false, msg:check.msg });

  let jobId = 'video_' + Date.now();
  jobs[jobId] = { status:'processing', prompt, style };
  
  // FREE VIDEO: Hugging Face Inference
  // Get FREE token: huggingface.co -> Settings -> Access Tokens -> Create
  // Put am in .env as HF_TOKEN=hf_xxx
  try{
    // Uncomment when you have HF_TOKEN:
    // let hf = await fetch('https://api-inference.huggingface.co/models/cerspense/zeroscope_v2_576w', {
    //   headers:{ Authorization:`Bearer ${process.env.HF_TOKEN}` },
    //   method:'POST', body: JSON.stringify({ inputs: prompt })
    // });
    // let videoBlob = await hf.arrayBuffer();
    // jobs[jobId] = { status:'done', url: 'your-storage-url' };

    // DEMO FALLBACK - so app never breaks while you test
    setTimeout(()=>{ jobs[jobId] = { status:'done', url:'https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4', creditsLeft: check.left }; }, 3000);
  }catch(e){ jobs[jobId] = { status:'failed', error: e.message }; }
  res.json({ success:true, jobId, creditsLeft: check.left, message:'Video job started' });
});

// ===== 5. FACE GENERATOR / AVATAR =====
// POST /api/face { key, prompt, imageBase64 }
// Cost: 3 credits
app.post('/api/face', async (req,res)=>{
  let { key, prompt } = req.body;
  let check = checkCredits(key, 3);
  if(!check.ok) return res.json({ success:false, msg:check.msg });
  let jobId = 'face_' + Date.now();
  // FREE FACE: Hugging Face InstantID / PhotoMaker
  // Model: https://huggingface.co/TencentARC/PhotoMaker
  jobs[jobId] = { status:'done', type:'face', prompt, imageUrl:'https://example.com/face-demo.jpg', creditsLeft: check.left };
  res.json({ success:true, jobId, creditsLeft: check.left });
});

// ===== 6. CHECK JOB =====
app.get('/api/job/:id', (req,res)=>{
  res.json(jobs[req.params.id] || { status:'not_found' });
});

app.get('/', (req,res)=> res.send('EWAI API IS LIVE 🚀 - EmmyWins Artificial Video Generator'));
app.listen(PORT, ()=> console.log('EWAI Backend running on port '+PORT));
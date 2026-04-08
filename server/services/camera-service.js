import ffmpeg from 'fluent-ffmpeg';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import db from '../db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Paths
const RECORDINGS_DIR = path.join(__dirname, '..', '..', 'recordings');
const FRAMES_DIR = path.join(__dirname, '..', '..', 'frames');

// Active recordings
const activeRecordings = new Map();

export async function startRecording(lessonId, rtspUrl) {
  if (activeRecordings.has(lessonId)) {
    throw new Error('Bul sabaq boyinsha jazıw allaqashan baslanǵan');
  }

  const lessonDir = path.join(RECORDINGS_DIR, lessonId.toString());
  const framesDir = path.join(FRAMES_DIR, lessonId.toString());
  
  if (!fs.existsSync(lessonDir)) fs.mkdirSync(lessonDir, { recursive: true });
  if (!fs.existsSync(framesDir)) fs.mkdirSync(framesDir, { recursive: true });

  const videoPath = path.join(lessonDir, 'video.mp4');
  const audioPath = path.join(lessonDir, 'audio.wav'); // We decouple audio for Whisper if needed

  console.log(`📹 [Lesson ${lessonId}] Kamera jazıw ashlmaqta...`);
  
  // Use fluent-ffmpeg to capture the stream
  const command = ffmpeg(rtspUrl)
    // Run for testing (timeout 45 mins example) or let it run until stop is called.
    .outputOptions([
      '-c:v copy',          // Copy video stream directly to save CPU
      '-c:a aac',           // Encode audio to AAC
    ])
    .output(videoPath)
    .on('start', (commandLine) => {
      console.log(`[FFmpeg] Spawned: ${commandLine}`);
      db.prepare('UPDATE lessons SET video_path = ?, status = ? WHERE id = ?').run(videoPath, 'recording', lessonId);
      db.prepare('INSERT INTO recording_logs (lesson_id, action) VALUES (?, ?)').run(lessonId, 'started');
    })
    .on('error', (err, stdout, stderr) => {
      if (err.message.includes('SIGKILL') || err.message.includes('Killed')) {
        console.log(`[FFmpeg] Stopped manually for lesson ${lessonId}`);
      } else {
        console.error(`[FFmpeg] Qátelik boladı: ${err.message}`);
        db.prepare('UPDATE lessons SET status = ? WHERE id = ?').run('error', lessonId);
      }
      activeRecordings.delete(lessonId);
    })
    .on('end', () => {
      console.log(`[FFmpeg] Jazıw tamamlandı. Lesson: ${lessonId}`);
      activeRecordings.delete(lessonId);
    });

  // Start FFmpeg process
  command.run();

  // Save reference so we can kill it later
  activeRecordings.set(lessonId, { command, videoPath, audioPath, framesDir });
  
  // Extract frames every 30 seconds (Simulation/parallel process)
  extractFramesPeriodically(rtspUrl, framesDir, lessonId);
}

export function stopRecording(lessonId) {
  const recording = activeRecordings.get(lessonId);
  if (!recording) return false;

  console.log(`🛑 [Lesson ${lessonId}] Jazıw toqtatılmaqta...`);
  
  // Kill the FFmpeg process
  recording.command.kill('SIGKILL');
  
  // Save log
  db.prepare('UPDATE lessons SET status = ? WHERE id = ?').run('processing', lessonId);
  db.prepare('INSERT INTO recording_logs (lesson_id, action) VALUES (?, ?)').run(lessonId, 'stopped');

  // Trigger Audio extraction
  extractAudio(recording.videoPath, recording.audioPath, lessonId);

  return true;
}

// Extract audio from the saved video to pass to Whisper/Speech API
function extractAudio(videoPath, audioPath, lessonId) {
  console.log(`🎵 [Lesson ${lessonId}] Audio ajratılmaqta...`);
  ffmpeg(videoPath)
    .output(audioPath)
    .noVideo()
    .audioCodec('pcm_s16le') // required format for many speech APIs
    .audioFrequency(16000)
    .on('end', () => {
      console.log(`🎵 [Lesson ${lessonId}] Audio ajratıldı`);
      db.prepare('UPDATE lessons SET audio_path = ? WHERE id = ?').run(audioPath, lessonId);
      
      // TRIGGER AI ANALYSIS PIPELINE HERE
      import('./ai-analyzer.js').then(({ analyzeLesson }) => {
        analyzeLesson(lessonId).catch(console.error);
      }).catch(console.error);

    })
    .on('error', (err) => {
      console.error(`Audio ajratiw qate: ${err.message}`);
    })
    .run();
}

// Frame extraction from stream directly at 1 FPS every 30 seconds
function extractFramesPeriodically(rtspUrl, framesDir, lessonId) {
  let frameCount = 0;
  
  const timer = setInterval(() => {
    if (!activeRecordings.has(lessonId)) {
      clearInterval(timer);
      return;
    }

    const frameFile = path.join(framesDir, `frame_${frameCount}.jpg`);
    
    // We open a tiny ffpmeg instance to snap 1 frame
    ffmpeg(rtspUrl)
      .outputOptions(['-vframes 1', '-q:v 2'])
      .output(frameFile)
      .on('end', () => {
        // console.log(`[Frame] Extracted ${frameFile}`);
      })
      .on('error', () => {
        // Ignore errors for single frame snips (usually network blips)
      })
      .run();

    frameCount++;
  }, 30000); // Every 30 seconds
}

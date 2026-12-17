#!/usr/bin/env node
/**
 * ComplianceGuard — Automated 1080p YouTube Demo Video Builder (FFmpeg + ElevenLabs Audio)
 *
 * Automatically uses pre-generated studio audio files in `submission-assets/audio/<scene-id>.mp3`
 * if present; otherwise synthesizes via ElevenLabs API when ELEVENLABS_API_KEY is set,
 * or falls back to a silent preview video.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ASSETS = path.join(ROOT, 'submission-assets');
const SHOTS = path.join(ASSETS, 'screenshots');
const AUDIO_DIR = path.join(ASSETS, 'audio');
const WORK_DIR = path.join(ROOT, '.demo-build');

fs.mkdirSync(WORK_DIR, { recursive: true });

const SCENES_JSON = JSON.parse(
  fs.readFileSync(path.join(ASSETS, 'voiceover-scenes.json'), 'utf8')
);

// Weighted visual choreography synced to each voiceover scene
const SCENE_VISUALS = {
  '01-hook': [
    { path: path.join(ASSETS, 'cover-banner.png'), weight: 0.55 },
    { path: path.join(ASSETS, 'architecture.png'), weight: 0.45 }
  ],
  '02-dashboard': [
    { path: path.join(SHOTS, '01-dashboard-analytics.png'), weight: 1.0 }
  ],
  '03-passport': [
    { path: path.join(SHOTS, '03-issue-passport-gaps.png'), weight: 1.0 }
  ],
  '04-evidence-100': [
    { path: path.join(SHOTS, '04-issue-passport-100-ready.png'), weight: 1.0 }
  ],
  '05-confluence': [
    { path: path.join(SHOTS, '05-confluence-audit-pack-100.png'), weight: 0.58 },
    { path: path.join(SHOTS, '06-confluence-executive-pack.png'), weight: 0.42 }
  ],
  '06-rovo-mcp-outro': [
    { path: path.join(SHOTS, '07-rovo-agent-live.png'), weight: 0.34 },
    { path: path.join(SHOTS, '02-rovo-mcp-playbook.png'), weight: 0.28 },
    { path: path.join(ASSETS, 'architecture.png'), weight: 0.20 },
    { path: path.join(ASSETS, 'cover-banner.png'), weight: 0.18 }
  ]
};

function estimateDurationSec(text) {
  const words = text.trim().split(/\s+/).length;
  return Math.max(8, Math.round((words / 2.45) * 10) / 10);
}

function getAudioDurationSec(filePath) {
  const out = execFileSync('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1',
    filePath
  ], { encoding: 'utf8' });
  return parseFloat(out.trim());
}

async function synthesizeElevenLabs(text, outputMp3) {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  const voiceId = process.env.ELEVENLABS_VOICE_ID || 'nia4v8gpciXL8QXq9Q3K';
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg'
    },
    body: JSON.stringify({
      text,
      model_id: 'eleven_multilingual_v2',
      voice_settings: {
        stability: 0.48,
        similarity_boost: 0.78,
        style: 0.22,
        use_speaker_boost: true
      }
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`ElevenLabs TTS failed (${res.status}): ${errText}`);
  }
  fs.writeFileSync(outputMp3, Buffer.from(await res.arrayBuffer()));
}

function renderSlideClip(imagePath, durationSec, outMp4) {
  const fps = 30;
  const frames = Math.max(30, Math.round(durationSec * fps));
  const fadeDur = Math.min(0.45, durationSec / 4);
  const fadeOutStart = Math.max(0, durationSec - fadeDur);

  const filters = [
    `scale=1920:1080:force_original_aspect_ratio=decrease`,
    `pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=#091E42`,
    `zoompan=z='min(zoom+0.00016,1.038)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1920x1080:fps=${fps}`,
    `format=yuv420p`,
    `fade=t=in:st=0:d=${fadeDur.toFixed(2)}`,
    `fade=t=out:st=${fadeOutStart.toFixed(2)}:d=${fadeDur.toFixed(2)}`
  ];

  execFileSync('ffmpeg', [
    '-y',
    '-loop', '1',
    '-i', imagePath,
    '-t', durationSec.toFixed(3),
    '-vf', filters.join(','),
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', '18',
    '-r', String(fps),
    '-pix_fmt', 'yuv420p',
    outMp4
  ], { stdio: 'pipe' });
}

async function main() {
  const hasLocalAudio = SCENES_JSON.scenes.every((s) =>
    fs.existsSync(path.join(AUDIO_DIR, `${s.id}.mp3`))
  );
  const hasApiAudio = Boolean(process.env.ELEVENLABS_API_KEY);
  const withAudio = hasLocalAudio || hasApiAudio;

  console.log(
    `Building ComplianceGuard 1080p Demo Video (${
      hasLocalAudio
        ? 'using studio ElevenLabs MP3s in submission-assets/audio/'
        : hasApiAudio
        ? 'synthesizing via ElevenLabs API'
        : 'SILENT PREVIEW mode'
    })...`
  );

  const sceneVideoFiles = [];
  const sceneAudioFiles = [];

  for (const scene of SCENES_JSON.scenes) {
    const visuals = (SCENE_VISUALS[scene.id] || []).filter((v) => fs.existsSync(v.path));
    if (visuals.length === 0) {
      throw new Error(`No visual assets found for scene ${scene.id}`);
    }

    let durationSec = estimateDurationSec(scene.text);

    if (withAudio) {
      const localMp3 = path.join(AUDIO_DIR, `${scene.id}.mp3`);
      const mp3Path = hasLocalAudio ? localMp3 : path.join(WORK_DIR, `${scene.id}.mp3`);

      if (!hasLocalAudio) {
        console.log(`  [TTS] Synthesizing ${scene.id}...`);
        await synthesizeElevenLabs(scene.text, mp3Path);
      }

      const rawAudioDur = getAudioDurationSec(mp3Path);
      const padPause = scene.id === '06-rovo-mcp-outro' ? 1.2 : 0.7;
      durationSec = rawAudioDur + padPause;

      const paddedAudioPath = path.join(WORK_DIR, `${scene.id}-padded.wav`);
      execFileSync('ffmpeg', [
        '-y',
        '-i', mp3Path,
        '-af', `apad=pad_dur=${padPause}`,
        '-ar', '48000',
        '-ac', '2',
        paddedAudioPath
      ], { stdio: 'pipe' });
      sceneAudioFiles.push(paddedAudioPath);
    }

    const totalWeight = visuals.reduce((s, v) => s + v.weight, 0);
    console.log(`  [VIDEO] Rendering ${scene.id} (${durationSec.toFixed(2)}s across ${visuals.length} slide(s))...`);

    visuals.forEach((v, idx) => {
      const slideDur = durationSec * (v.weight / totalWeight);
      const clipPath = path.join(WORK_DIR, `${scene.id}-slide-${idx}.mp4`);
      renderSlideClip(v.path, slideDur, clipPath);
      sceneVideoFiles.push(clipPath);
    });
  }

  const videoListPath = path.join(WORK_DIR, 'videos.txt');
  fs.writeFileSync(
    videoListPath,
    sceneVideoFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n')
  );

  const combinedVideo = path.join(WORK_DIR, 'combined-video.mp4');
  execFileSync('ffmpeg', [
    '-y',
    '-f', 'concat',
    '-safe', '0',
    '-i', videoListPath,
    '-c', 'copy',
    combinedVideo
  ], { stdio: 'pipe' });

  if (withAudio) {
    const audioListPath = path.join(WORK_DIR, 'audios.txt');
    fs.writeFileSync(
      audioListPath,
      sceneAudioFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n')
    );

    const combinedAudio = path.join(WORK_DIR, 'combined-audio.wav');
    execFileSync('ffmpeg', [
      '-y',
      '-f', 'concat',
      '-safe', '0',
      '-i', audioListPath,
      '-c', 'copy',
      combinedAudio
    ], { stdio: 'pipe' });

    const finalOut = path.join(ASSETS, 'complianceguard-demo-final.mp4');
    execFileSync('ffmpeg', [
      '-y',
      '-i', combinedVideo,
      '-i', combinedAudio,
      '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11',
      '-c:v', 'copy',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-ar', '48000',
      '-shortest',
      '-movflags', '+faststart',
      finalOut
    ], { stdio: 'pipe' });

    const finalDur = getAudioDurationSec(finalOut);
    console.log(`\nDONE! Final YouTube 1080p narrated video (${finalDur.toFixed(1)}s) saved to:\n  ${finalOut}`);
  } else {
    const previewOut = path.join(ASSETS, 'complianceguard-demo-preview-silent.mp4');
    execFileSync('ffmpeg', [
      '-y',
      '-i', combinedVideo,
      '-c:v', 'copy',
      '-movflags', '+faststart',
      previewOut
    ], { stdio: 'pipe' });
    console.log(`\nDONE! Silent 1080p preview video saved to:\n  ${previewOut}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

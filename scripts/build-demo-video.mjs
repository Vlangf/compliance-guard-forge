#!/usr/bin/env node
/**
 * ComplianceGuard — Automated 1080p Demo Video Builder (FFmpeg + Optional ElevenLabs TTS)
 *
 * Usage:
 *   1. Silent preview (uses estimated durations from voiceover-scenes.json):
 *      node scripts/build-demo-video.mjs
 *
 *   2. Full narrated YouTube 1080p MP4 (when ELEVENLABS_API_KEY is provided):
 *      ELEVENLABS_API_KEY="sk_..." ELEVENLABS_VOICE_ID="pNInz6obpgDQGcFmaJgB" node scripts/build-demo-video.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ASSETS = path.join(ROOT, 'submission-assets');
const SHOTS = path.join(ASSETS, 'screenshots');
const WORK_DIR = path.join(ROOT, '.demo-build');

fs.mkdirSync(WORK_DIR, { recursive: true });

const SCENES_JSON = JSON.parse(
  fs.readFileSync(path.join(ASSETS, 'voiceover-scenes.json'), 'utf8')
);

// Visual slides assigned to each voiceover scene (equal split within each scene's duration)
const SCENE_VISUALS = {
  '01-hook': [
    path.join(ASSETS, 'cover-banner.png'),
    path.join(SHOTS, '01-dashboard-analytics.png')
  ],
  '02-dashboard': [
    path.join(SHOTS, '01-dashboard-analytics.png')
  ],
  '03-passport': [
    path.join(SHOTS, '03-issue-passport-gaps.png')
  ],
  '04-evidence-100': [
    path.join(SHOTS, '04-issue-passport-100-ready.png')
  ],
  '05-confluence': [
    path.join(SHOTS, '05-confluence-audit-pack-100.png'),
    path.join(SHOTS, '06-confluence-executive-pack.png')
  ],
  '06-rovo-mcp-outro': [
    path.join(SHOTS, '07-rovo-agent-live.png'),
    path.join(SHOTS, '02-rovo-mcp-playbook.png'),
    path.join(ASSETS, 'architecture.png'),
    path.join(ASSETS, 'cover-banner.png')
  ]
};

// Default pacing (seconds) for silent preview mode (~150 words/min)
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
  // Default voice: Adam (clear, confident technical narrator); override with ELEVENLABS_VOICE_ID
  const voiceId = process.env.ELEVENLABS_VOICE_ID || 'pNInz6obpgDQGcFmaJgB';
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
      model_id: SCENES_JSON.recommendedSettings?.model_id || 'eleven_multilingual_v2',
      voice_settings: {
        stability: SCENES_JSON.recommendedSettings?.stability ?? 0.48,
        similarity_boost: SCENES_JSON.recommendedSettings?.similarity_boost ?? 0.78,
        style: SCENES_JSON.recommendedSettings?.style ?? 0.22,
        use_speaker_boost: true
      }
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`ElevenLabs TTS failed (${res.status}): ${errText}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(outputMp3, buf);
}

function renderSlideClip(imagePath, durationSec, outMp4, fadeIn = true, fadeOut = true) {
  const fps = 30;
  const frames = Math.max(30, Math.round(durationSec * fps));
  const fadeDur = Math.min(0.45, durationSec / 4);
  const fadeOutStart = Math.max(0, durationSec - fadeDur);

  // Subtle Ken Burns gentle zoom-in (1.00 -> 1.04) on 1920x1080 canvas with clean dark slate pillarbox if needed
  const filters = [
    `scale=1920:1080:force_original_aspect_ratio=decrease`,
    `pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=#091E42`,
    `zoompan=z='min(zoom+0.00018,1.04)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1920x1080:fps=${fps}`,
    `format=yuv420p`
  ];
  if (fadeIn) filters.push(`fade=t=in:st=0:d=${fadeDur.toFixed(2)}`);
  if (fadeOut) filters.push(`fade=t=out:st=${fadeOutStart.toFixed(2)}:d=${fadeDur.toFixed(2)}`);

  execFileSync('ffmpeg', [
    '-y',
    '-loop', '1',
    '-i', imagePath,
    '-t', String(durationSec),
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
  const hasElevenLabs = Boolean(process.env.ELEVENLABS_API_KEY);
  console.log(`Building ComplianceGuard 1080p Demo Video (${hasElevenLabs ? 'WITH ElevenLabs narration' : 'SILENT PREVIEW mode'})...`);

  const sceneVideoFiles = [];
  const sceneAudioFiles = [];

  for (const scene of SCENES_JSON.scenes) {
    const visuals = (SCENE_VISUALS[scene.id] || []).filter((p) => fs.existsSync(p));
    if (visuals.length === 0) {
      throw new Error(`No visual assets found for scene ${scene.id}`);
    }

    let durationSec = estimateDurationSec(scene.text);
    const mp3Path = path.join(WORK_DIR, `${scene.id}.mp3`);

    if (hasElevenLabs) {
      console.log(`  [TTS] Synthesizing ${scene.id} via ElevenLabs...`);
      await synthesizeElevenLabs(scene.text, mp3Path);
      // Add 0.8s breathing pause after each scene
      const rawAudioDur = getAudioDurationSec(mp3Path);
      const paddedAudioPath = path.join(WORK_DIR, `${scene.id}-padded.m4a`);
      execFileSync('ffmpeg', [
        '-y',
        '-i', mp3Path,
        '-af', 'apad=pad_dur=0.8',
        '-c:a', 'aac',
        '-b:a', '192k',
        paddedAudioPath
      ], { stdio: 'pipe' });
      durationSec = rawAudioDur + 0.8;
      sceneAudioFiles.push(paddedAudioPath);
    }

    const perSlideDur = durationSec / visuals.length;
    console.log(`  [VIDEO] Rendering ${scene.id} (${durationSec.toFixed(1)}s across ${visuals.length} slide(s))...`);

    visuals.forEach((imgPath, idx) => {
      const clipPath = path.join(WORK_DIR, `${scene.id}-slide-${idx}.mp4`);
      renderSlideClip(imgPath, perSlideDur, clipPath, true, true);
      sceneVideoFiles.push(clipPath);
    });
  }

  // Concatenate all video clips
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

  if (hasElevenLabs) {
    const audioListPath = path.join(WORK_DIR, 'audios.txt');
    fs.writeFileSync(
      audioListPath,
      sceneAudioFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n')
    );
    const combinedAudio = path.join(WORK_DIR, 'combined-audio.m4a');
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
      '-c:v', 'copy',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-shortest',
      '-movflags', '+faststart',
      finalOut
    ], { stdio: 'pipe' });
    console.log(`\nDONE! Narrated 1080p YouTube video saved to:\n  ${finalOut}`);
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

// Mixes out/music.wav onto the silent renders in out/silent → final MP4s in out/.
import ffmpeg from 'ffmpeg-static';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const out = join(import.meta.dirname, 'out');
for (const name of ['rollcall-launch.mp4', 'rollcall-launch-vertical.mp4']) {
  const video = join(out, 'silent', name);
  if (!existsSync(video)) { console.log('skip (not rendered)', name); continue; }
  execFileSync(ffmpeg, ['-y', '-v', 'error', '-i', video, '-i', join(out, 'music.wav'),
    '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', join(out, name)]);
  console.log('wrote', name);
}

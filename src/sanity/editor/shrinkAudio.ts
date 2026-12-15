// Big uncompressed sound files (.wav, .aiff) are turned into a small .m4a in the
// browser before they're uploaded: about a tenth of the size, so the article's audio
// starts quickly for readers on mobile data. Loaded only when such a file is picked.

const BIG_TYPES = /^audio\/(wav|wave|x-wav|vnd\.wave|aiff|x-aiff)$/i;
const BIG_NAMES = /\.(wav|wave|aif|aiff)$/i;

export function isUncompressed(file: File): boolean {
  return BIG_TYPES.test(file.type) || BIG_NAMES.test(file.name);
}

// The same name with .m4a at the end ("reading.wav" → "reading.m4a").
export function m4aName(name: string): string {
  return BIG_NAMES.test(name) ? name.replace(BIG_NAMES, ".m4a") : `${name}.m4a`;
}

let aacReady: Promise<void> | null = null;

export async function shrinkAudio(file: File, onProgress: (share: number) => void): Promise<Blob> {
  const mb = await import("mediabunny");
  // Browsers that can't make AAC sound themselves get a small built-in encoder.
  aacReady ??= mb.canEncodeAudio("aac").then(async (native) => {
    if (!native) (await import("@mediabunny/aac-encoder")).registerAacEncoder();
  });
  await aacReady;

  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  const target = new mb.BufferTarget();
  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target });
  // 96 kbps AAC: clear speech and music, about 0.7 MB a minute.
  const conversion = await mb.Conversion.init({ input, output, audio: { codec: "aac", quality: new mb.Quality(96_000) } });
  if (!conversion.isValid) throw new Error("This sound file can't be converted.");
  conversion.onProgress = (share) => onProgress(share);
  await conversion.execute();
  if (!target.buffer) throw new Error("The conversion made no file.");
  return new Blob([target.buffer], { type: "audio/mp4" });
}

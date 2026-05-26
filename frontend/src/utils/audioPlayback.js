/**
 * Decode base64-encoded MP3, connect through an AnalyserNode for lip sync,
 * then play via Web Audio API.
 *
 * @param {string}   b64String  Base64-encoded MP3 bytes from server
 * @param {function} onAnalyser Called with (analyser) when playback starts,
 *                              called with (null) when playback ends.
 *                              Use this to drive AvatarFace lip sync.
 * @returns {Promise<void>}     Resolves when audio finishes playing
 */
export async function playBase64Audio(b64String, onAnalyser) {
  const bytes = Uint8Array.from(atob(b64String), (c) => c.charCodeAt(0));
  const ctx = new (window.AudioContext || window.webkitAudioContext)();

  const analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  analyser.smoothingTimeConstant = 0.75;

  const buffer = await ctx.decodeAudioData(bytes.buffer.slice(0));

  return new Promise((resolve) => {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    // audio graph: src → analyser → speakers
    src.connect(analyser);
    analyser.connect(ctx.destination);

    // Give caller the analyser immediately (before start) so rAF loop
    // can begin reading samples on the very first frame.
    onAnalyser?.(analyser);

    src.onended = () => {
      onAnalyser?.(null);
      ctx.close();
      resolve();
    };
    src.start(0);
  });
}

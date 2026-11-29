// Tumbleyard — the yard's own sounds, made on the spot with WebAudio: no audio
// files, no network, nothing borrowed. A thud, a snap, a chime and a boom.
export function createSound() {
  let ctx = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function blip(freq, seconds, type = 'sine', gainValue = 0.12) {
    const ac = ensure();
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    gain.gain.setValueAtTime(gainValue, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + seconds);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + seconds);
  }

  function thud(hard) {
    blip(90 + Math.min(60, hard), 0.12, 'sine', 0.1);
  }

  function snap() {
    blip(220, 0.1, 'sawtooth', 0.08);
    setTimeout(() => blip(140, 0.12, 'sawtooth', 0.06), 40);
  }

  function chime() {
    blip(660, 0.18, 'sine', 0.12);
    setTimeout(() => blip(880, 0.24, 'sine', 0.12), 90);
    setTimeout(() => blip(1320, 0.3, 'sine', 0.08), 180);
  }

  function boom() {
    const ac = ensure();
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(40, ac.currentTime + 0.4);
    gain.gain.setValueAtTime(0.22, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.45);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + 0.45);
  }

  return { blip, thud, snap, chime, boom, ensure };
}

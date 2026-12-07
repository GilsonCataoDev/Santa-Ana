/**
 * Emite um aviso sonoro curto de balcão usando Web Audio API nativa.
 * Ignora silenciosamente caso o navegador bloqueie áudio antes de interação.
 */
export function tocarAlarmePedidoNovo(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const agora = ctx.currentTime;

    const tocarTom = (freq: number, inicio: number, duracao: number) => {
      const osc = ctx.createOscillator();
      const ganho = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, inicio);
      ganho.gain.setValueAtTime(0.001, inicio);
      ganho.gain.exponentialRampToValueAtTime(0.22, inicio + 0.02);
      ganho.gain.exponentialRampToValueAtTime(0.001, inicio + duracao);
      osc.connect(ganho);
      ganho.connect(ctx.destination);
      osc.start(inicio);
      osc.stop(inicio + duracao);
    };

    tocarTom(880, agora, 0.18);
    tocarTom(1174.66, agora + 0.19, 0.28);

    window.setTimeout(() => {
      void ctx.close();
    }, 650);
  } catch {
    // navegador sem suporte ou áudio bloqueado
  }
}

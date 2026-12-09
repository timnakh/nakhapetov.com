import { createLichPlayer } from './yt';

export {};

const btn = document.querySelector<HTMLButtonElement>('[data-music]');
const dock = document.querySelector<HTMLElement>('[data-dock]');
let player: any = null;
let starting = false;

function setOn(on: boolean) {
  btn?.setAttribute('aria-pressed', String(on));
  if (dock) dock.hidden = !on;
}

async function start() {
  setOn(true);
  if (player) { player.playVideo(); return; }
  if (starting) return;
  starting = true;
  const host = dock!.querySelector<HTMLElement>('[data-dock-yt]')!;
  player = await createLichPlayer(host);
  try { player.playVideo(); } catch {}
}

function stop() {
  try { player?.pauseVideo(); } catch {}
  setOn(false);
}

btn?.addEventListener('click', () => (btn.getAttribute('aria-pressed') === 'true' ? stop() : start()));
dock?.querySelector('[data-dock-close]')?.addEventListener('click', stop);
dock?.querySelector('[data-dock-next]')?.addEventListener('click', () => player?.nextVideo());

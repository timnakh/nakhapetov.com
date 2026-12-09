// Shared YouTube IFrame API loader + LoFi Lich playlist player.
export const LICH_PLAYLIST = 'PLcKoUYV9juhf6NGffB2RSLVIYVPAE8LsS';

declare global {
  interface Window {
    YT: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<any> | null = null;

export function loadYT(): Promise<any> {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve) => {
    if (window.YT && window.YT.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT);
    };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    document.head.appendChild(s);
  });
  return apiPromise;
}

export interface LichPlayerHooks {
  onState?: (state: number) => void;
  onTrack?: (title: string) => void;
}

/** Creates a playlist player inside `el` (replaced by an iframe). Resolves when ready. */
export async function createLichPlayer(el: HTMLElement, hooks: LichPlayerHooks = {}, shuffle = true): Promise<any> {
  const YT = await loadYT();
  return new Promise((resolve) => {
    let lastId = '';
    const player = new YT.Player(el, {
      host: 'https://www.youtube-nocookie.com',
      width: '100%',
      height: '100%',
      playerVars: { listType: 'playlist', list: LICH_PLAYLIST, playsinline: 1, rel: 0, modestbranding: 1, autoplay: 1 },
      events: {
        onReady: () => {
          try {
            player.setLoop(true);
            if (shuffle) player.setShuffle(true);
          } catch {}
          resolve(player);
        },
        onStateChange: (e: any) => {
          hooks.onState?.(e.data);
          try {
            const d = player.getVideoData();
            if (d && d.video_id && d.video_id !== lastId) {
              lastId = d.video_id;
              hooks.onTrack?.(d.title || '');
            }
          } catch {}
        },
      },
    });
  });
}

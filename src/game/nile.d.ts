export type NileHud = { score: number; dist: number; lives: number };
export type NileOver = { score: number; dist: number; best: number; isBest: boolean };
export type NileApi = {
    start: () => void;
    restart: () => void;
    setMuted: (m: boolean) => void;
    toggleMute: () => boolean;
    setDir: (d: number) => void;
    readonly state: string;
    game: unknown;
    destroy: () => void;
};
export function mountNileGame(
    root: HTMLElement,
    hooks?: {
        onState?: (s: string, payload?: NileOver) => void;
        onHud?: (h: NileHud) => void;
        onMute?: (m: boolean) => void;
    }
): NileApi;

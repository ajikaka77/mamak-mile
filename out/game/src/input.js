// input.js -- keyboard input for MAMAK MILE
// Left/Right or A/D steer, Up/W throttle, Down/S brake, Enter start/restart,
// M mute. Exposes a singleton Input with a `pressed` map (held keys), an
// `edge` map (keys pressed this frame, consumed by the game), and callbacks.

export class Input {
  constructor() {
    this.keys = new Set();   // currently held
    this.edge = new Set();   // pressed since last consume
    this.handlers = { onFirstKey: null };
    this._seenAny = false;
    this._muted = false;
    this._muteEdge = false;
    this._bind();
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      const k = this._norm(e);
      if (k === null) return;
      if (!this._seenAny) {
        this._seenAny = true;
        if (this.handlers.onFirstKey) this.handlers.onFirstKey();
      }
      if (!this.keys.has(k)) this.edge.add(k);
      this.keys.add(k);
      if (e.key === 'm' || e.key === 'M') this._muteEdge = true;
      // avoid page scroll / back actions on game keys
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
    });

    window.addEventListener('keyup', (e) => {
      const k = this._norm(e);
      if (k !== null) this.keys.delete(k);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
    });
  }

  _norm(e) {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') return 'left';
    if (k === 'ArrowRight' || k === 'd' || k === 'D') return 'right';
    if (k === 'ArrowUp' || k === 'w' || k === 'W') return 'up';
    if (k === 'ArrowDown' || k === 's' || k === 'S') return 'down';
    if (k === 'Enter') return 'enter';
    if (k === ' ') return 'space';
    if (k === 'm' || k === 'M') return 'mute';
    return null;
  }

  // consume the pressed-since-last-frame set (returns it and clears)
  consumeEdges() {
    const out = this.edge;
    this.edge = new Set();
    return out;
  }

  consumeMute() {
    const v = this._muteEdge;
    this._muteEdge = false;
    return v;
  }

  held(k) {
    return this.keys.has(k);
  }

  // a "confirmation" press: Enter or Space on a menu / game-over frame
  confirm() {
    const e = this.edge;
    return e.has('enter') || e.has('space');
  }

  get anyInputSeen() {
    return this._seenAny;
  }
}

export const input = new Input();

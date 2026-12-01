/* ======================================================================
 * Input (round 22: the main button as in Version 23, plus the round-21 brake).
 *   main   Space, W / ArrowUp, ArrowRight / D, a left click or a touch anywhere on the screen (outside the brake
 *          button): press and hold = race (the tuck), release = jump; a quick tap is a quick jump. The longer the race,
 *          the faster the rider, the higher the jump (jumpScale). The presses and releases become a queue of edges that
 *          the fixed-step simulation consumes one per step, so a tap shorter than a frame still registers; each edge
 *          remembers its source ('key', 'keyR' for ArrowRight / D, 'ptr').
 *   brake  ArrowLeft / A held, or the brake button (bottom left on touch): the rider carves and slows while on the snow;
 *          pressed while the main button is held it ends the race without the jump (the release then does nothing).
 * In the air: a release within 0.25 s is remembered for a moment (a jump right on landing; not for ArrowRight / D, whose
 * press in the air is a front flip); a quick touch or click is a grab; a touch or click held in the air spins backwards
 * (one-handed play, as in Version 23). ArrowLeft / A (or the brake button) pressed in the air = backflip, ArrowRight / D
 * pressed in the air = front flip (a fresh press: one held from the ground does not flip); ArrowDown / S = grab.
 * ==================================================================== */
const Input = {
  held: false, keys: 0, pointers: new Set(), q: [], state: false, src: 'key',
  lHeld: false, rHeld: false, lEdge: 0, rEdge: 0, grabs: 0, lSrc: new Set(), rSrc: new Set(),
  push(down, src) { if (this.q.length < 16) this.q.push({ down, src: src || this.src }); },
  tap(src) { this.push(true, src); this.push(false, src); }, // (tests, scripted inputs) a press and its release on the next step
  consume() { if (this.q.length) { const e = this.q.shift(); this.state = e.down; this.src = e.src; } return this.state; },
  // the brake / backflip (left) and the front-flip edge (right) are held while any of their sources is down
  setL(id, on) { if (on) { if (!this.lSrc.size) this.lEdge++; this.lSrc.add(id); } else this.lSrc.delete(id); this.lHeld = this.lSrc.size > 0; },
  setR(id, on) { if (on) { if (!this.rSrc.size) this.rEdge++; this.rSrc.add(id); } else this.rSrc.delete(id); this.rHeld = this.rSrc.size > 0; },
  clear() { this.held = false; this.keys = 0; this.pointers.clear(); this.q.length = 0; this.state = false; this.lHeld = false; this.rHeld = false; this.lSrc.clear(); this.rSrc.clear(); this.grabs = 0; }
};

import { Controller } from "@hotwired/stimulus"
import { closestTo, nextInDirection } from "../../lib/spatial_focus"

// Plays the games with a PC gamepad. It sits on the shared stage, so every game
// page has it.
//
// It highlights and clicks the page's own buttons and links, so games need
// hardly any gamepad code. Two events let them take part:
//   games--gamepad:direction { direction }  cancel it to take over the D-pad
//   games--gamepad:cycle { step }           LB / RB
//
// Markup:
//   data-gamepad-key="primary|hint|back"  clicked by Start / Y / View
//   data-gamepad-skip                     never highlighted
//
// Button numbers follow the browser's "standard" layout (Xbox, PlayStation).
const BUTTONS = {
  0: "press", 3: "hint", 4: "previous", 5: "next", 8: "back", 9: "primary",
  12: "up", 13: "down", 14: "left", 15: "right"
}
const DIRECTIONS = [ "up", "down", "left", "right" ]

// The stick must be pushed this far to count, and relax to this to let go.
const STICK_PRESS = 0.6
const STICK_RELEASE = 0.4

// A held direction repeats.
const REPEAT_AFTER_MS = 400
const REPEAT_EVERY_MS = 200

// A timer, not requestAnimationFrame: on a slow computer the animated snow
// leaves frames so far apart that a quick tap would fall between two.
const POLL_MS = 16

// Kept between page visits: is the player using the gamepad right now?
let usingPad = false

export default class extends Controller {
  connect() {
    this.held = new Map() // input -> when it may repeat
    this.fresh = true
    this.observer = new MutationObserver(() => this.settle())
    this.observer.observe(this.element, { subtree: true, attributes: true, attributeFilter: [ "class", "disabled" ] })
    this.settle()
    this.start()
  }

  disconnect() {
    this.clear()
    this.stop()
  }

  // Poll while a pad is connected. Browsers only reveal one after a button press.
  start() {
    this.timer ||= setInterval(this.poll, POLL_MS)
  }

  // The mouse or a finger took over, or the pad was unplugged.
  hide() {
    usingPad = false
    this.highlight(null)
  }

  // Leaving the page: don't let the highlight end up in Turbo's cached copy.
  clear() {
    this.observer.disconnect()
    this.highlight(null)
  }

  // Private

  poll = () => {
    const pads = [ ...(navigator.getGamepads?.() ?? []) ].filter(Boolean)
    if (!pads.length) return this.stop()

    this.read(pads, performance.now())
  }

  stop() {
    clearInterval(this.timer)
    this.timer = null
    this.fresh = true
  }

  // Acts on new presses only. Whatever is already held at the first reading is
  // ignored, so one long press can't click again on the next page.
  read(pads, time) {
    const active = this.activeInputs(pads)

    for (const input of active) {
      if (!this.held.has(input)) {
        this.held.set(input, time + REPEAT_AFTER_MS)
        if (this.fresh) {
          usingPad = true
          this.settle()
        } else {
          this.handle(input)
        }
      } else if (DIRECTIONS.includes(input) && time >= this.held.get(input)) {
        this.held.set(input, time + REPEAT_EVERY_MS)
        this.handle(input)
      }
    }

    for (const input of this.held.keys()) {
      if (!active.has(input)) this.held.delete(input)
    }
    this.fresh = false
  }

  activeInputs(pads) {
    const active = new Set()
    let stick = null

    for (const pad of pads) {
      pad.buttons.forEach((button, i) => {
        if (button.pressed && BUTTONS[i]) active.add(BUTTONS[i])
      })
      stick ||= this.stickDirection(pad.axes)
    }

    this.stick = stick
    if (stick) active.add(stick)
    return active
  }

  // The left stick as one of four directions. It keeps the current one until
  // another is clearly stronger, so that a diagonal doesn't flicker.
  stickDirection([ x = 0, y = 0 ]) {
    const push = { up: -y, down: y, left: -x, right: x }
    const strongest = DIRECTIONS.reduce((best, direction) => (push[direction] > push[best] ? direction : best))

    if (push[this.stick] > STICK_RELEASE && push[strongest] - push[this.stick] < 0.2) return this.stick
    return push[strongest] > STICK_PRESS ? strongest : null
  }

  handle(input) {
    const wasHidden = !usingPad
    usingPad = true

    // After mouse or touch, the first press only brings the highlight back.
    if (wasHidden && (input === "press" || DIRECTIONS.includes(input))) {
      this.settle()
      if (this.current) return
    }

    if (DIRECTIONS.includes(input)) return this.direction(input)

    if (input === "press") this.current?.click()
    else if (input === "previous") this.dispatch("cycle", { detail: { step: -1 } })
    else if (input === "next") this.dispatch("cycle", { detail: { step: 1 } })
    else this.clickKey(input)
  }

  direction(direction) {
    const event = this.dispatch("direction", { detail: { direction }, cancelable: true })
    if (event.defaultPrevented) return
    if (!this.current) return this.settle()

    const next = nextInDirection(this.current, this.candidates(), direction)
    if (next) this.highlight(next)
  }

  clickKey(key) {
    const elements = [ ...this.element.querySelectorAll(`[data-gamepad-key="${key}"]`) ]
    elements.find((element) => !element.disabled && element.checkVisibility())?.click()
  }

  // Keeps the highlight on something sensible whenever the screen changes: on
  // the main button when one appears, otherwise on a letter near the last spot.
  settle() {
    if (!usingPad) return

    const candidates = this.candidates()
    const primary = candidates.find((element) => element.dataset.gamepadKey === "primary")
    const appeared = primary && primary !== this.primary
    this.primary = primary

    if (appeared) return this.highlight(primary)
    if (candidates.includes(this.current)) return

    const tiles = candidates.filter((element) => element.dataset.letter)
    // A used tile: move to its neighbour. A new screen: start at the first tile.
    const next = this.current?.dataset.letter && tiles.length ? closestTo(this.spot, tiles) : tiles[0] ?? candidates[0]
    this.highlight(next ?? null)
  }

  // What can be highlighted right now. Map cells are left out by their tabindex.
  candidates() {
    return [ ...this.element.querySelectorAll("a[href], button") ].filter((element) =>
      !element.disabled && element.tabIndex >= 0 && !element.closest("[data-gamepad-skip]") && element.checkVisibility()
    )
  }

  highlight(element) {
    if (element !== this.current) this.current?.classList.remove("gamepad-focus")
    this.current = element
    if (!element) return

    element.classList.add("gamepad-focus")
    element.focus({ preventScroll: true })
    element.scrollIntoView({ block: "nearest", behavior: "smooth" })
    // Remembered because a used tile is hidden and has no position any more.
    this.spot = element.getBoundingClientRect()
  }
}

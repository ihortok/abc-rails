import { Controller } from "@hotwired/stimulus"
import { replayAnimation } from "../../lib/replay_animation"

// One word with missing letters: pick a tile for the selected blank. Rendered by
// the "games/letter_puzzle" partial.
//
// It only knows about its own word. Games react to the events it dispatches:
// "right" (a blank was filled, more remain), "wrong" and "completed". Dispatch
// "games--letter-puzzle:reset" on its element to start the word over.
const BLANK_EMPTY = [ "border-2", "border-dashed", "border-amber-400", "bg-amber-50" ]
const BLANK_FILLED = [ "bg-green-500", "text-white", "shadow-md", "pop" ]
const BLANK_ACTIVE = [ "ring-4", "ring-amber-300", "bg-white" ]

export default class extends Controller {
  static targets = [ "blank", "tile" ]

  connect() {
    // A filled blank loses its label, so keep it for reset().
    this.labels = new Map(this.blankTargets.map((blank) => [ blank, blank.getAttribute("aria-label") ]))
    this.activate(this.emptyBlanks[0])
  }

  // Tap on an empty blank: choose which blank the next tile goes to.
  select(event) {
    const blank = event.currentTarget
    if (blank.dataset.filled) return

    this.activate(blank)
  }

  // Tap on a letter tile.
  pick(event) {
    const tile = event.currentTarget
    const blank = this.activeBlank
    if (!blank) return

    if (tile.dataset.letter === blank.dataset.expected) {
      this.fill(blank, tile)
    } else {
      replayAnimation(tile, "shake")
      this.dispatch("wrong")
    }
  }

  // LB / RB on a gamepad: choose the previous or next empty blank.
  cycle({ detail: { step } }) {
    const blanks = this.emptyBlanks
    if (!blanks.length || !this.element.checkVisibility()) return // a hidden round

    const index = blanks.indexOf(this.activeBlank)
    this.activate(blanks[(index + step + blanks.length) % blanks.length])
  }

  // Every blank empty again and every tile back in the tray.
  reset() {
    this.blankTargets.forEach((blank) => {
      blank.textContent = ""
      delete blank.dataset.filled
      blank.disabled = false
      blank.setAttribute("aria-label", this.labels.get(blank))
      blank.classList.remove(...BLANK_FILLED, ...BLANK_ACTIVE)
      blank.classList.add(...BLANK_EMPTY)
    })
    this.tileTargets.forEach((tile) => tile.classList.remove("hidden"))
    this.activate(this.emptyBlanks[0])
  }

  // Private

  fill(blank, tile) {
    blank.textContent = tile.dataset.letter.toUpperCase()
    blank.dataset.filled = "true"
    blank.disabled = true
    blank.removeAttribute("aria-label")
    blank.classList.remove(...BLANK_EMPTY, ...BLANK_ACTIVE)
    blank.classList.add(...BLANK_FILLED)
    tile.classList.add("hidden")

    const upcoming = this.emptyBlanks[0]
    this.activate(upcoming)
    this.dispatch(upcoming ? "right" : "completed")
  }

  activate(blank) {
    this.blankTargets.forEach((other) => other.classList.remove(...BLANK_ACTIVE))
    this.activeBlank = blank || null
    blank?.classList.add(...BLANK_ACTIVE)
  }

  get emptyBlanks() {
    return this.blankTargets.filter((blank) => !blank.dataset.filled)
  }
}

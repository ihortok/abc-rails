import { Controller } from "@hotwired/stimulus"
import { replayAnimation } from "../../lib/replay_animation"

// "Знайди оленятко": solve the clue word, then walk Santa around the map until
// he finds the deer behind one of the objects. Every level after the first opens
// with a bonus word.
//
// The server renders every level (.level target) with its words and map. Cells
// describe themselves through data attributes: data-kind ("object", "drift",
// "ice" or "snow"), data-place and data-deer. No state is saved.
//
// Texts come from the `messages` value so that copy stays in the view.
const STEPS = { up: [ 0, -1 ], down: [ 0, 1 ], left: [ -1, 0 ], right: [ 1, 0 ] }
const KEYS = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" }

// Walking distance to the deer -> how warm Santa is. The first match wins.
const WARMTH = [
  { within: 0, bells: 4, key: "hot", color: "text-red-600" },
  { within: 2, bells: 3, key: "warm", color: "text-orange-500" },
  { within: 4, bells: 2, key: "cool", color: "text-sky-600" },
  { within: Infinity, bells: 1, key: "cold", color: "text-blue-800" }
]

const SEARCHED = [ "opacity-40", "grayscale" ]
const HINT_MS = 2000

export default class extends Controller {
  static targets = [ "level", "dot", "message", "elf", "play", "finish" ]
  static values = {
    messages: Object,
    current: { type: Number, default: 0 }
  }

  connect() {
    this.showLevel(0)
  }

  disconnect() {
    clearTimeout(this.hintTimer)
  }

  // Letter puzzle: a blank was filled and more remain.
  right() {
    this.say("right")
    this.cheer()
  }

  wrong() {
    this.say("wrong")
  }

  // Letter puzzle: the bonus word or the clue word is complete.
  solved({ target }) {
    const bonus = target.closest('[data-part="bonus"]')
    this.say(bonus ? "bonus_solved" : "solved")
    this.cheer()
    this.part(bonus ? "onward" : "go").classList.remove("hidden")
  }

  // From the bonus word to the clue.
  showClue() {
    this.part("bonus").classList.add("hidden")
    this.part("clue").classList.remove("hidden")
    this.say("clue")
  }

  // Open the map.
  search() {
    this.part("clue").classList.add("hidden")
    this.part("search").classList.remove("hidden")
    this.searching = true
    this.place(this.level.dataset.start.split(",").map(Number))
    this.updateWarmth()
    this.say("search")
    this.playTarget.scrollIntoView?.({ block: "start", behavior: "smooth" })
  }

  key(event) {
    const direction = KEYS[event.key]
    if (!direction || !this.searching || event.altKey || event.ctrlKey || event.metaKey) return

    event.preventDefault()
    this.move(direction)
  }

  // Gamepad direction: moves Santa while a map is open, otherwise it is left to
  // the gamepad controller to move its highlight.
  pad(event) {
    if (!this.searching) return

    event.preventDefault()
    this.move(event.detail.direction)
  }

  // On-screen arrow button.
  step({ params }) {
    this.move(params.direction)
  }

  // Tap on a cell: only the four neighbours of Santa count.
  tap(event) {
    if (!this.searching) return

    const dx = Number(event.currentTarget.dataset.x) - this.santa[0]
    const dy = Number(event.currentTarget.dataset.y) - this.santa[1]
    const direction = Object.keys(STEPS).find((name) => STEPS[name][0] === dx && STEPS[name][1] === dy)

    if (direction) {
      this.move(direction)
    } else if (dx || dy) {
      this.say("far")
    }
  }

  // The elf's help: antlers peek out from the right object, once per level.
  hint(event) {
    if (!this.searching) return

    event.currentTarget.disabled = true
    const hideout = this.deerCell
    hideout.classList.add("is-peeking")
    this.hintTimer = setTimeout(() => hideout.classList.remove("is-peeking"), HINT_MS)
    this.say("hint")
  }

  next() {
    if (this.currentValue + 1 >= this.levelTargets.length) {
      this.playTarget.classList.add("hidden")
      this.finishTarget.classList.remove("hidden")
    } else {
      this.showLevel(this.currentValue + 1)
    }
  }

  // Private

  showLevel(index) {
    this.currentValue = index
    this.searching = false
    this.levelTargets.forEach((level, i) => level.classList.toggle("hidden", i !== index))
    this.updateDots()
    this.say(this.part("bonus") ? "bonus" : "clue")
  }

  move(direction) {
    if (!this.searching) return

    const ahead = this.cellAt(this.offset(this.santa, direction))
    if (!ahead) return this.say("edge")
    if (ahead.dataset.kind === "object") return this.lookBehind(ahead)
    if (ahead.dataset.kind === "drift") {
      replayAnimation(ahead, "shake")
      return this.say("drift")
    }

    const target = this.destination(this.santa, direction)
    const length = Math.abs(target[0] - this.santa[0]) + Math.abs(target[1] - this.santa[1])
    this.place(target, length)
    this.updateWarmth()
    if (length > 1) this.say("slide")
  }

  // Where Santa comes to rest: the next cell, or further when he slides on ice.
  // Same rule as Board#destination in app/models/games/find_deer/board.rb.
  destination(from, direction) {
    let position = from

    for (;;) {
      const ahead = this.offset(position, direction)
      if (!this.isFree(ahead)) return position

      position = ahead
      if (this.cellAt(position).dataset.kind !== "ice") return position
    }
  }

  lookBehind(cell) {
    if (cell.dataset.deer) return this.found()

    replayAnimation(cell, "shake")
    if (cell.dataset.searched) return this.say("again")

    cell.dataset.searched = "true"
    cell.querySelector("[data-picture]").classList.add(...SEARCHED)
    const clue = this.deerCell.dataset.place
    this.say(cell.dataset.place === clue ? "empty" : "other")
  }

  found() {
    this.searching = false
    this.part("found").classList.remove("hidden")
    this.updateDots(this.currentValue + 1)
    this.say("found")
    this.cheer()
  }

  place(position, length = 0) {
    this.santa = position
    const token = this.part("santa")
    // A longer slide takes a little longer.
    token.style.transitionDuration = `${Math.max(length, 1) * 150}ms`
    token.style.transform = `translate(${position[0] * 100}%, ${position[1] * 100}%)`
  }

  updateWarmth() {
    const distance = this.distanceToDeer(this.santa)
    const warmth = WARMTH.find((entry) => distance <= entry.within)

    this.level.querySelectorAll("[data-bell]").forEach((bell, i) => {
      bell.classList.toggle("opacity-20", i >= warmth.bells)
      bell.classList.toggle("grayscale", i >= warmth.bells)
    })

    const label = this.part("warmth")
    label.classList.remove(...WARMTH.map((entry) => entry.color))
    label.classList.add(warmth.color)
    label.textContent = this.text(warmth.key)
  }

  // Fewest moves until Santa stands next to the deer's hiding place.
  distanceToDeer(from) {
    const hideout = this.positionOf(this.deerCell)
    const seen = new Set([ String(from) ])
    let frontier = [ from ]

    for (let moves = 0; frontier.length; moves++) {
      if (frontier.some(([ x, y ]) => Math.abs(x - hideout[0]) + Math.abs(y - hideout[1]) === 1)) return moves

      frontier = frontier
        .flatMap((position) => Object.keys(STEPS).map((direction) => this.destination(position, direction)))
        .filter((position) => !seen.has(String(position)) && seen.add(String(position)))
    }

    return Infinity
  }

  offset([ x, y ], direction) {
    return [ x + STEPS[direction][0], y + STEPS[direction][1] ]
  }

  cellAt([ x, y ]) {
    return this.level.querySelector(`[data-x="${x}"][data-y="${y}"]`)
  }

  isFree(position) {
    const kind = this.cellAt(position)?.dataset.kind
    return kind === "snow" || kind === "ice"
  }

  positionOf(cell) {
    return [ Number(cell.dataset.x), Number(cell.dataset.y) ]
  }

  updateDots(done = this.currentValue) {
    this.dotTargets.forEach((dot, i) => {
      dot.classList.toggle("bg-green-500", i < done)
      dot.classList.toggle("bg-amber-400", i === this.currentValue && i >= done)
      dot.classList.toggle("bg-white", i >= done && i !== this.currentValue)
    })
  }

  say(kind) {
    this.messageTarget.textContent = this.text(kind)
  }

  // A random phrase of that kind, with the level's hiding place filled in.
  text(kind) {
    const options = this.messagesValue[kind]
    return options[Math.floor(Math.random() * options.length)].replace("{word}", this.level.dataset.word)
  }

  cheer() {
    replayAnimation(this.elfTarget, "bounce-soft")
  }

  // An element of the current level.
  part(name) {
    return this.level.querySelector(`[data-part="${name}"]`)
  }

  get level() {
    return this.levelTargets[this.currentValue]
  }

  get deerCell() {
    return this.level.querySelector("[data-deer]")
  }
}

import { Controller } from "@hotwired/stimulus"
import { replayAnimation } from "../../lib/replay_animation"

// "Допиши слово": a few rounds of letter puzzles, one at a time.
//
// The server renders every round (.puzzle target) and the letter-puzzle
// controller handles the tiles. This controller moves between rounds and lets
// the elf react. No state is saved.
//
// Texts come from the `messages` value so that copy stays in the view.
export default class extends Controller {
  static targets = [ "puzzle", "dot", "message", "elf", "next", "play", "finish" ]
  static values = {
    messages: Object,
    current: { type: Number, default: 0 }
  }

  connect() {
    this.show(0)
  }

  // A blank was filled and more remain.
  right() {
    this.say("right")
    replayAnimation(this.elfTarget, "bounce-soft")
  }

  wrong() {
    this.say("wrong")
  }

  // The whole word is filled in.
  complete() {
    this.say("done")
    replayAnimation(this.elfTarget, "bounce-soft")
    this.nextTarget.classList.remove("hidden")
  }

  next() {
    if (this.currentValue + 1 >= this.puzzleTargets.length) {
      this.finish()
    } else {
      this.show(this.currentValue + 1)
    }
  }

  // Private

  show(index) {
    this.currentValue = index
    this.puzzleTargets.forEach((puzzle, i) => puzzle.classList.toggle("hidden", i !== index))
    this.nextTarget.classList.add("hidden")
    this.updateDots()
    this.say("start")
  }

  finish() {
    this.playTarget.classList.add("hidden")
    this.finishTarget.classList.remove("hidden")
  }

  updateDots() {
    this.dotTargets.forEach((dot, i) => {
      dot.classList.toggle("bg-green-500", i < this.currentValue)
      dot.classList.toggle("bg-amber-400", i === this.currentValue)
      dot.classList.toggle("bg-white", i > this.currentValue)
    })
  }

  say(kind) {
    const options = this.messagesValue[kind]
    if (!options?.length) return

    this.messageTarget.textContent = options[Math.floor(Math.random() * options.length)]
  }
}

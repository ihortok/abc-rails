import { replayAnimation } from "./replay_animation"

const LOST = [ "opacity-20", "grayscale" ]

// The wrong tries a player has left, shown as hearts. The page renders the most
// hearts any round needs (games/_attempts); a round with fewer hides the rest.
export default class Attempts {
  constructor(hearts) {
    this.hearts = hearts
    this.total = hearts.length
    this.left = hearts.length
  }

  // A fresh round with `total` attempts.
  start(total) {
    this.total = total
    this.left = total
    this.render()
  }

  // Uses one attempt. False when there are none left.
  spend() {
    this.left = Math.max(this.left - 1, 0)
    this.render()
    replayAnimation(this.hearts[this.left], "shake")
    return this.left > 0
  }

  render() {
    this.hearts.forEach((heart, i) => {
      heart.classList.toggle("hidden", i >= this.total)
      LOST.forEach((name) => heart.classList.toggle(name, i >= this.left))
    })
  }
}

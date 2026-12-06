import { Controller } from "@hotwired/stimulus"
import { replayAnimation } from "../../lib/replay_animation"
import Attempts from "../../lib/attempts"
import { primeVoices, speak, hush } from "../../lib/speech"

// "Пошта Санти": read the tag of a present and deliver it to the house whose
// window shows that picture. Santa's sleigh flies there, the present drops down
// the chimney, the window lights up and the word is said aloud.
//
// The server renders every street (.street target): a tag per present, in
// delivery order, and the houses. A tag and its house share data-word-id. No
// state is saved.
//
// A wrong house costs an attempt and shows its own word for a moment, so the
// child can compare the two. Words are only said after the right answer, so the
// voice can't do the reading. Without attempts the street starts over.
//
// Texts come from the `messages` value so that copy stays in the view.

// In step with .post-sleigh and @keyframes presentDrop.
const FLY_MS = 700
const DROP_MS = 500
const LABEL_MS = 1500
const SYLLABLE_MS = 700

// Where the present goes in, as parts of house.svg's width and height.
const CHIMNEY = { x: 0.74, top: 0.07 }

const LIT = "is-lit"
const READING = "is-reading"

export default class extends Controller {
  static targets = [ "street", "dot", "heart", "message", "elf", "play", "finish" ]
  static values = {
    messages: Object,
    attempts: Number,
    current: { type: Number, default: 0 }
  }

  connect() {
    this.timers = new Set()
    this.readingTimers = new Set()
    this.attempts = new Attempts(this.heartTargets)
    this.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    primeVoices()
    this.showStreet(0)
  }

  disconnect() {
    this.clearTimers(this.timers)
    this.clearTimers(this.readingTimers)
    hush()
  }

  // Tap on a house.
  deliver({ currentTarget: house }) {
    if (this.busy) return
    if (this.done || house.classList.contains(LIT)) return this.review(house)

    if (house.dataset.wordId === this.tag.dataset.wordId) return this.arrive(house)

    replayAnimation(house, "shake")
    this.flashLabel(house)
    if (this.attempts.spend()) return this.say("wrong")

    this.reset()
    this.say("restart")
  }

  // Reading help: arcs under the syllables, then a light moving from one
  // syllable to the next, like a finger under the word.
  syllables() {
    if (this.done) return

    const word = this.tag.querySelector("[data-word]")
    const syllables = [ ...word.querySelectorAll("[data-syllable]") ]
    word.classList.add("show-arcs")
    this.stopReading()
    this.say("syllables")

    syllables.forEach((syllable, i) => {
      this.later(i * SYLLABLE_MS, () => syllables.forEach((other) => other.classList.toggle(READING, other === syllable)), this.readingTimers)
    })
    this.later(syllables.length * SYLLABLE_MS, () => this.stopReading(), this.readingTimers)
  }

  next() {
    if (this.currentValue + 1 >= this.streetTargets.length) {
      this.playTarget.classList.add("hidden")
      this.finishTarget.classList.remove("hidden")
    } else {
      this.showStreet(this.currentValue + 1)
      this.playTarget.scrollIntoView?.({ block: "start", behavior: "smooth" })
    }
  }

  // Private

  showStreet(index) {
    this.currentValue = index
    this.streetTargets.forEach((street, i) => street.classList.toggle("hidden", i !== index))
    this.updateDots()
    this.reset()
    this.say("start")
  }

  // The current street as it was when it opened, with fresh attempts.
  reset() {
    this.clearTimers(this.timers)
    this.stopReading()
    this.busy = false
    this.done = false

    this.houses.forEach((house) => {
      house.classList.remove(LIT)
      house.querySelector("[data-label]").classList.add("invisible")
    })
    this.tags.forEach((tag) => {
      const word = tag.querySelector("[data-word]")
      word.classList.toggle("show-arcs", "arcs" in word.dataset)
    })
    this.showTag(0)
    this.part("read").classList.remove("hidden")
    this.part("next").classList.add("hidden")
    this.sendSleighHome()
    this.attempts.start(this.attemptsValue)
  }

  // The right house: fly there, drop the present, light the window.
  arrive(house) {
    this.busy = true
    this.stopReading()
    this.fly(house)

    this.later(this.calm ? 0 : FLY_MS, () => {
      replayAnimation(house.querySelector("[data-home]"), "is-dropping")
      this.later(this.calm ? 0 : DROP_MS, () => this.lightUp(house))
    })
  }

  lightUp(house) {
    this.busy = false
    house.classList.add(LIT)
    house.querySelector("[data-label]").classList.remove("invisible")
    replayAnimation(house.querySelector("[data-wish]"), "bounce-soft")
    speak(house.dataset.say)
    this.cheer()
    this.moveSleigh(0, 0)

    if (this.presentIndex + 1 < this.tags.length) {
      this.showTag(this.presentIndex + 1)
      this.say("right")
    } else {
      this.done = true
      this.part("read").classList.add("hidden")
      this.part("next").classList.remove("hidden")
      this.updateDots(this.currentValue + 1)
      this.say("done")
    }
  }

  // A house that already has its present, or any house once the street is
  // done: show and say its word, for free.
  review(house) {
    replayAnimation(house.querySelector("[data-wish]"), "bounce-soft")
    speak(house.dataset.say)
    if (house.classList.contains(LIT)) {
      if (!this.done) this.say("again")
    } else {
      this.flashLabel(house)
    }
  }

  flashLabel(house) {
    const label = house.querySelector("[data-label]")
    label.classList.remove("invisible")
    replayAnimation(label, "pop")
    this.later(LABEL_MS, () => {
      if (!house.classList.contains(LIT)) label.classList.add("invisible")
    })
  }

  showTag(index) {
    this.presentIndex = index
    this.tags.forEach((tag, i) => tag.classList.toggle("hidden", i !== index))
    if (index > 0) replayAnimation(this.tag, "pop")
  }

  // Santa hovers over the chimney of `house`.
  fly(house) {
    const scene = this.part("scene")
    const sleigh = this.part("sleigh")
    const origin = scene.getBoundingClientRect()
    const home = house.querySelector("[data-home]").getBoundingClientRect()

    // The sleigh's resting place, from where its transform counts.
    const left = origin.left + scene.clientLeft + sleigh.offsetLeft
    const top = origin.top + scene.clientTop + sleigh.offsetTop

    this.moveSleigh(
      home.left + home.width * CHIMNEY.x - sleigh.offsetWidth / 2 - left,
      home.top + home.height * CHIMNEY.top - sleigh.offsetHeight * 0.9 - top
    )
  }

  // He turns round to fly to the left.
  moveSleigh(x, y) {
    const backwards = x < this.sleighX
    this.sleighX = x
    this.part("sleigh").style.transform = `translate(${x}px, ${y}px) scaleX(${backwards ? -1 : 1})`
  }

  // Straight back to the corner, without flying.
  sendSleighHome() {
    const sleigh = this.part("sleigh")
    sleigh.style.transition = "none"
    sleigh.style.transform = ""
    void sleigh.offsetWidth
    sleigh.style.transition = ""
    this.sleighX = 0
  }

  stopReading() {
    this.clearTimers(this.readingTimers)
    this.street.querySelectorAll(`.${READING}`).forEach((syllable) => syllable.classList.remove(READING))
  }

  later(ms, callback, timers = this.timers) {
    const id = setTimeout(() => {
      timers.delete(id)
      callback()
    }, ms)
    timers.add(id)
  }

  clearTimers(timers) {
    timers.forEach((id) => clearTimeout(id))
    timers.clear()
  }

  updateDots(done = this.currentValue) {
    this.dotTargets.forEach((dot, i) => {
      dot.classList.toggle("bg-green-500", i < done)
      dot.classList.toggle("bg-amber-400", i === this.currentValue && i >= done)
      dot.classList.toggle("bg-white", i >= done && i !== this.currentValue)
    })
  }

  say(kind) {
    const options = this.messagesValue[kind]
    this.messageTarget.textContent = options[Math.floor(Math.random() * options.length)]
  }

  cheer() {
    replayAnimation(this.elfTarget, "bounce-soft")
  }

  // An element of the current street.
  part(name) {
    return this.street.querySelector(`[data-part="${name}"]`)
  }

  get street() {
    return this.streetTargets[this.currentValue]
  }

  get tags() {
    return [ ...this.street.querySelectorAll('[data-part="tag"]') ]
  }

  get tag() {
    return this.tags[this.presentIndex]
  }

  get houses() {
    return [ ...this.street.querySelectorAll("[data-house]") ]
  }
}

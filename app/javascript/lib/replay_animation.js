// Runs a CSS animation class once, restarting it if it is already running.
export function replayAnimation(element, className) {
  element.classList.remove(className)
  void element.offsetWidth
  element.classList.add(className)
  element.addEventListener("animationend", () => element.classList.remove(className), { once: true })
}

// Which element is "next" in a direction, judged by where things are on screen.
//
// Left and right stay in the same row. Up and down go to the closest row that
// way, then to the element in it that is most nearly above or below.
export function nextInDirection(from, candidates, direction) {
  const origin = from.getBoundingClientRect()
  const sideways = direction === "left" || direction === "right"
  const sign = direction === "left" || direction === "up" ? -1 : 1

  const ahead = candidates
    .filter((element) => element !== from)
    .map((element) => {
      const rect = element.getBoundingClientRect()
      const dx = centreX(rect) - centreX(origin)
      const dy = centreY(rect) - centreY(origin)
      const sameRow = rect.top < origin.bottom && rect.bottom > origin.top

      return { element, sameRow, along: (sideways ? dx : dy) * sign, across: Math.abs(sideways ? dy : dx) }
    })
    .filter(({ along, sameRow }) => along > 1 && (sideways ? sameRow : !sameRow))

  if (!ahead.length) return null
  if (sideways) return smallest(ahead, (item) => item.along).element

  const closest = smallest(ahead, (item) => item.along).along
  const row = ahead.filter((item) => item.along <= closest + origin.height / 2)
  return smallest(row, (item) => item.across).element
}

// The element whose centre is closest to the centre of `rect`.
export function closestTo(rect, candidates) {
  return smallest(candidates, (element) => {
    const other = element.getBoundingClientRect()
    return Math.hypot(centreX(other) - centreX(rect), centreY(other) - centreY(rect))
  })
}

function smallest(items, score) {
  return items.reduce((best, item) => (!best || score(item) < score(best) ? item : best), null)
}

function centreX(rect) {
  return rect.left + rect.width / 2
}

function centreY(rect) {
  return rect.top + rect.height / 2
}

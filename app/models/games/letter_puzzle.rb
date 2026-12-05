module Games
  # A word with some letters blanked out, plus a tray holding the missing letters
  # and a few distractors. Shared by the letter games and rendered by the
  # "games/letter_puzzle" partial.
  class LetterPuzzle < Data.define(:slots, :tray)
    # Letters the games start with.
    LETTERS = %w[у к е н г і а в п р о л д я с м и т б].freeze
    DISTRACTORS = 3

    Slot = Data.define(:letter, :blank)

    def self.for(text, blanks:)
      chars = text.downcase.chars
      blank_indexes = chars.each_index.to_a.sample(blanks)

      slots = chars.each_with_index.map do |char, index|
        Slot.new(letter: char, blank: blank_indexes.include?(index))
      end

      missing = slots.select(&:blank).map(&:letter)
      distractors = (LETTERS - chars).sample(DISTRACTORS)

      new(slots: slots, tray: (missing + distractors).shuffle)
    end
  end
end

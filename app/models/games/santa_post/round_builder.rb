module Games
  module SantaPost
    # Builds the streets of "Пошта Санти". Every house on a street shows a wish
    # picture in its window; the child reads the tag of a present (a word, no
    # picture) and delivers it to the house that wished for it.
    class RoundBuilder
      # houses: houses on a street; presents: how many of them get a present, so
      # the last present still has a few houses to choose from. length: letters
      # in a word. lookalikes: the other houses start like the presents' words,
      # so the first letter alone doesn't tell which house it is. syllables:
      # tags show the word split into syllables.
      Spec = Data.define(:streets, :houses, :presents, :length, :lookalikes, :syllables)

      # The child picks a part and plays it as one game.
      PARTS = {
        1 => Spec.new(streets: 3, houses: 4, presents: 3, length: 3..4, lookalikes: false, syllables: true),
        2 => Spec.new(streets: 3, houses: 6, presents: 4, length: 4..6, lookalikes: true, syllables: false)
      }.freeze

      # Wrong houses allowed per street. When they run out, the street starts over.
      ATTEMPTS_PER_STREET = 4

      Present = Data.define(:word, :syllables)
      # houses: Words, in the order they stand; presents: in delivery order.
      Street = Data.define(:houses, :presents)

      # Needs the same readable picture words as "Допиши слово".
      def self.supports?(alphabet)
        MissingLetters::PuzzleBuilder.supports?(alphabet)
      end

      def initialize(alphabet, part: 1)
        @alphabet = alphabet
        @spec = PARTS.fetch(part)
      end

      # No word turns up twice in one game. Without enough words there are
      # fewer streets, or none.
      def build
        pool = MissingLetters::PuzzleBuilder.new(@alphabet).candidates
          .select { |word| @spec.length.cover?(word.content.size) }
          .shuffle

        Array.new(@spec.streets) { build_street(pool) }.compact
      end

      private

      # Takes the street's words out of `pool`.
      def build_street(pool)
        return if pool.size < @spec.houses

        targets = pool.shift(@spec.presents)
        others = pick_others(pool, targets)
        pool.replace(pool - others)

        Street.new(
          houses: (targets + others).shuffle,
          presents: targets.shuffle.map { |word| Present.new(word: word, syllables: Syllables.split(word.content)) }
        )
      end

      def pick_others(pool, targets)
        count = @spec.houses - @spec.presents
        return pool.first(count) unless @spec.lookalikes

        starts = targets.map { |word| first_letter(word) }
        lookalikes, rest = pool.partition { |word| starts.include?(first_letter(word)) }
        (lookalikes + rest).first(count)
      end

      def first_letter(word)
        word.content[0].downcase
      end
    end
  end
end

module Games
  module MissingLetters
    # Builds the rounds for "Допиши слово": a picture word with a few letters
    # blanked out, plus a tray with the missing letters and some distractors.
    class PuzzleBuilder
      ROUNDS = 5
      WORD_LENGTH = (3..6)
      # Wrong letters allowed per word. When they run out, the word starts over.
      ATTEMPTS_PER_WORD = 3

      Puzzle = Data.define(:word, :letters)

      # The game is only offered for alphabets that contain some of its letters.
      def self.supports?(alphabet)
        alphabet.letters.pluck(:character).any? { |character| LetterPuzzle::LETTERS.include?(character.downcase) }
      end

      # `except` lists words (lower case) that must not be picked.
      def initialize(alphabet, rounds: ROUNDS, except: [])
        @alphabet = alphabet
        @rounds = rounds
        @except = except
      end

      def build
        words = candidates.reject { |word| @except.include?(word.content.downcase) }
        words.sample(@rounds).map { |word| build_puzzle(word) }
      end

      # Words with a picture made only of LetterPuzzle::LETTERS. Filtered in Ruby
      # rather than SQL because case-insensitive Cyrillic matching in Postgres
      # depends on the database locale.
      def candidates
        @alphabet.words
          .includes(pictures: { picture_file_attachment: :blob })
          .select { |word| playable?(word) }
          .uniq(&:content)
      end

      private

      def playable?(word)
        chars = word.content.downcase.chars

        WORD_LENGTH.cover?(chars.size) &&
          chars.all? { |char| LetterPuzzle::LETTERS.include?(char) } &&
          word.picture_attached?
      end

      def build_puzzle(word)
        Puzzle.new(word: word, letters: LetterPuzzle.for(word.content, blanks: blank_count(word.content.size)))
      end

      # 3-4 letter words lose one letter, 5-6 letter words lose two.
      def blank_count(length)
        [ 1, (length / 3.0).round ].max
      end
    end
  end
end

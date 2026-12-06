module Games
  module FindDeer
    # Builds the levels of "Знайди оленятко". Every level has a clue (a hiding
    # place word with missing letters) and a map where the deer is behind one of
    # the objects of that kind. Between two levels there is a bonus word from
    # "Допиши слово".
    class LevelBuilder
      # `key` names the picture in app/assets/images/christmas/find_deer.
      Place = Data.define(:key, :word)

      PLACES = [
        Place.new(key: "tree", word: "ялинка"),
        Place.new(key: "house", word: "будинок"),
        Place.new(key: "present", word: "подарунок"),
        Place.new(key: "snowman", word: "сніговик"),
        Place.new(key: "sleigh", word: "сани")
      ].freeze

      # Mistakes allowed per level: wrong letters in the clue plus wrong hiding
      # places. When they run out, the clue and the search start over. The bonus
      # word has the attempts of "Допиши слово" instead.
      ATTEMPTS_PER_LEVEL = 5

      # targets: objects of the clue's kind; others: decoys; ice: number of patches;
      # min_moves: the shortest walk to the deer.
      Spec = Data.define(:size, :targets, :others, :drifts, :ice, :min_moves, :blanks, :hoofprints)

      # The levels of each part. The child picks a part and plays it as one game.
      # Every level of a part has its own hiding place, so a part can't have more
      # levels than there are PLACES. Crowding a map much further makes it hard to
      # draw within ATTEMPTS.
      PARTS = {
        1 => [
          Spec.new(size: 5, targets: 2, others: 3, drifts: 0, ice: 0, min_moves: 2, blanks: 1, hoofprints: true),
          Spec.new(size: 6, targets: 3, others: 5, drifts: 4, ice: 0, min_moves: 2, blanks: 2, hoofprints: false),
          Spec.new(size: 7, targets: 4, others: 6, drifts: 4, ice: 2, min_moves: 2, blanks: 2, hoofprints: false)
        ],
        2 => [
          Spec.new(size: 7, targets: 5, others: 6, drifts: 4, ice: 2, min_moves: 3, blanks: 2, hoofprints: false),
          Spec.new(size: 7, targets: 5, others: 7, drifts: 5, ice: 2, min_moves: 3, blanks: 2, hoofprints: false),
          Spec.new(size: 8, targets: 6, others: 8, drifts: 7, ice: 3, min_moves: 4, blanks: 2, hoofprints: false),
          Spec.new(size: 8, targets: 7, others: 9, drifts: 7, ice: 3, min_moves: 4, blanks: 2, hoofprints: false)
        ]
      }.freeze

      ICE_PATCHES = [ [ 3, 1 ], [ 1, 3 ], [ 2, 2 ] ].freeze # width, height
      HOOFPRINTS = 3
      ATTEMPTS = 500

      Item = Data.define(:place, :cell, :deer)
      Hoofprint = Data.define(:cell, :direction)
      # bonus: a MissingLetters puzzle to solve before the clue, or nil.
      Level = Data.define(:bonus, :place, :clue, :size, :start, :items, :drifts, :ice, :hoofprints)

      # Offered only when the alphabet can spell every hiding place.
      def self.supports?(alphabet)
        letters = alphabet.letters.pluck(:character).map(&:downcase)
        PLACES.all? { |place| (place.word.chars - letters).empty? }
      end

      def initialize(alphabet, part: 1)
        @alphabet = alphabet
        @specs = PARTS.fetch(part)
      end

      # A different hiding place per level, shortest word first.
      def build
        return [] unless self.class.supports?(@alphabet)

        places = PLACES.sample(@specs.size).sort_by { |place| place.word.size }
        places.zip(@specs, bonuses(places)).map { |place, spec, bonus| build_level(place, spec, bonus) }
      end

      private

      # One per level, none for the first. Words that are hiding places in this
      # game are left out; without enough picture words some levels get nil.
      def bonuses(places)
        builder = MissingLetters::PuzzleBuilder.new(@alphabet, rounds: places.size - 1, except: places.map(&:word))

        [ nil, *builder.build ]
      end

      # Maps are random; one that breaks a rule is thrown away and drawn again.
      def build_level(place, spec, bonus)
        ATTEMPTS.times do
          level = draw_level(place, spec, bonus)
          return level if level
        end

        raise "Could not draw a #{spec.size}x#{spec.size} map in #{ATTEMPTS} attempts"
      end

      def draw_level(place, spec, bonus)
        size = spec.size
        start = [ size / 2, size - 1 ]
        cells = (0...size).to_a.product((0...size).to_a)

        ice = Array.new(spec.ice) { ice_patch(size) }.flatten(1).uniq - [ start ]
        item_cells = (cells - ice - [ start ]).sample(spec.targets + spec.others)
        drifts = (cells - ice - item_cells - [ start ]).sample(spec.drifts)
        board = Board.new(size, blocked: item_cells + drifts, ice: ice)

        # Every object must have a neighbouring cell Santa can get to.
        routes = board.routes_from(start)
        spots = item_cells.map { |cell| routes.keys & board.neighbours(cell) }
        return if spots.any?(&:empty?)

        # The first `spec.targets` cells hold the clue's kind. `routes` is ordered
        # by distance, so `spots[i].first` is the closest spot.
        hideouts = (0...spec.targets).select { |i| board.path(routes, spots[i].first).size >= spec.min_moves }
        return if hideouts.empty?

        # Checked last: it searches the map from every cell, far slower than the above.
        return unless board.always_returns_to?(start)

        deer = hideouts.sample
        decoys = PLACES - [ place ]
        items = item_cells.each_with_index.map do |cell, i|
          Item.new(place: i < spec.targets ? place : decoys.sample, cell: cell, deer: i == deer)
        end

        Level.new(
          bonus: bonus,
          place: place,
          clue: LetterPuzzle.for(place.word, blanks: spec.blanks),
          size: size,
          start: start,
          items: items,
          drifts: drifts,
          ice: ice,
          hoofprints: spec.hoofprints ? hoofprints(board.path(routes, spots[deer].first), item_cells[deer]) : []
        )
      end

      def ice_patch(size)
        width, height = ICE_PATCHES.sample
        left = rand(size - width + 1)
        top = rand(size - height + 1)

        (left...(left + width)).to_a.product((top...(top + height)).to_a)
      end

      # The last few steps of the way to the deer, each pointing to the next one.
      def hoofprints(path, hideout)
        (path + [ hideout ]).each_cons(2).map do |from, to|
          offset = [ to[0] - from[0], to[1] - from[1] ]
          Hoofprint.new(cell: from, direction: Board::DIRECTIONS.key(offset))
        end.last(HOOFPRINTS)
      end
    end
  end
end

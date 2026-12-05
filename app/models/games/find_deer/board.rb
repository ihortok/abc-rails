module Games
  module FindDeer
    # The square map of one level. Cells are [ x, y ] pairs, [ 0, 0 ] top left.
    # Hiding objects and snowdrifts block Santa; on ice he slides.
    #
    # `destination` must stay in step with the movement in find_deer_controller.js.
    class Board
      DIRECTIONS = { up: [ 0, -1 ], down: [ 0, 1 ], left: [ -1, 0 ], right: [ 1, 0 ] }.freeze

      attr_reader :size

      def initialize(size, blocked:, ice: [])
        @size = size
        @blocked = blocked.to_set
        @ice = ice.to_set
      end

      def free?(cell)
        cell.all? { |coordinate| coordinate.between?(0, size - 1) } && !@blocked.include?(cell)
      end

      # Where Santa comes to rest after one press: the next cell, or further when
      # he keeps sliding over ice. Stays put if the way is blocked.
      def destination(from, direction)
        dx, dy = DIRECTIONS.fetch(direction)
        cell = from

        loop do
          ahead = [ cell[0] + dx, cell[1] + dy ]
          break unless free?(ahead)

          cell = ahead
          break unless @ice.include?(cell)
        end

        cell
      end

      # Breadth-first search over the cells Santa can rest on. Returns
      # { cell => cell he came from } in order of distance from `start`.
      def routes_from(start)
        previous = { start => nil }
        queue = [ start ]

        while (cell = queue.shift)
          DIRECTIONS.each_key do |direction|
            target = destination(cell, direction)
            next if previous.key?(target)

            previous[target] = cell
            queue << target
          end
        end

        previous
      end

      # Cells from `start` (excluded) to `finish`, following `routes_from`.
      def path(routes, finish)
        cells = []
        cell = finish

        while routes[cell]
          cells.unshift(cell)
          cell = routes[cell]
        end

        cells
      end

      # Cells next to `object`, from which one press towards it searches it.
      def neighbours(object)
        DIRECTIONS.values.map { |dx, dy| [ object[0] + dx, object[1] + dy ] }.select { |cell| free?(cell) }
      end

      # True when ice can never strand Santa: he can get back to `start` from
      # every cell he can reach.
      def always_returns_to?(start)
        routes_from(start).keys.all? { |cell| routes_from(cell).key?(start) }
      end
    end
  end
end

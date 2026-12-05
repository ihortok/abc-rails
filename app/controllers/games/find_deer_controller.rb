module Games
  class FindDeerController < BaseController
    def show
      @levels = Games::FindDeer::LevelBuilder.new(alphabet).build
    end
  end
end

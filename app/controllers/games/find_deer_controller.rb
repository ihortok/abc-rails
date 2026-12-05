module Games
  class FindDeerController < BaseController
    # Without a known ?part= the page asks which part to play.
    def show
      @available = Games::FindDeer::LevelBuilder.supports?(alphabet)
      @part = Games::FindDeer::LevelBuilder::PARTS.keys.find { |part| part.to_s == params[:part] }
      @levels = Games::FindDeer::LevelBuilder.new(alphabet, part: @part).build if @part
    end
  end
end

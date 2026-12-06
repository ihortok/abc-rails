module Games
  class SantaPostController < BaseController
    # Without a known ?part= the page asks which part to play.
    def show
      @available = Games::SantaPost::RoundBuilder.supports?(alphabet)
      @part = Games::SantaPost::RoundBuilder::PARTS.keys.find { |part| part.to_s == params[:part] }
      @streets = Games::SantaPost::RoundBuilder.new(alphabet, part: @part).build if @part
    end
  end
end

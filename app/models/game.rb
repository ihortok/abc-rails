# Registry of the letter games. To add a game: add its route, controller, view
# and Stimulus controller, then register it in `Game.all`.
#
# `logic` is the game's PORO and must respond to `supports?(alphabet)`.
class Game < Data.define(:key, :title, :description, :image, :path_helper, :logic)
  def self.all
    [
      new(
        key: :missing_letters,
        title: "Допиши слово",
        description: "Допоможи ельфові дописати пропущені літери в слові.",
        image: "christmas/elf.png",
        path_helper: :alphabet_games_missing_letters_path,
        logic: Games::MissingLetters::PuzzleBuilder
      ),
      new(
        key: :find_deer,
        title: "Знайди оленятко",
        description: "Санта загубив оленятко. Відгадай підказку та знайди його!",
        image: "christmas/deer.png",
        path_helper: :alphabet_games_find_deer_path,
        logic: Games::FindDeer::LevelBuilder
      ),
      new(
        key: :santa_post,
        title: "Пошта Санти",
        description: "Прочитай, що в подарунку, і віднеси його в потрібний будиночок!",
        image: "christmas/santa_post/sleigh.svg",
        path_helper: :alphabet_games_santa_post_path,
        logic: Games::SantaPost::RoundBuilder
      )
    ]
  end

  def self.available_for(alphabet)
    all.select { |game| game.logic.supports?(alphabet) }
  end
end

module Games
  # Splits a Ukrainian word into syllables the way first graders read them:
  # every vowel closes a syllable, and the consonants between two vowels start
  # the next one ("ра-ке-та", "я-блу-ко", "о-стрів"). A sonorant before another
  # consonant stays behind ("лам-па", "я-лин-ка").
  module Syllables
    VOWELS = "аеєиіїоуюя".freeze
    SONORANTS = "вйлмнр".freeze

    # Keeps the case of `text`. A word with one vowel stays whole.
    def self.split(text)
      chars = text.downcase.chars
      vowels = chars.each_index.select { |i| VOWELS.include?(chars[i]) }

      cuts = vowels.each_cons(2).map do |left, right|
        consonants = right - left - 1
        consonants >= 2 && SONORANTS.include?(chars[left + 1]) ? left + 2 : left + 1
      end

      [ 0, *cuts, text.size ].each_cons(2).map { |from, to| text[from...to] }
    end
  end
end

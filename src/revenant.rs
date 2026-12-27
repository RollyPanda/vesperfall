//! The Unquiet Echo reads the last six actions of a fallen hero. Keep the
//! translated attacks in the arena so the living hero can change weapons.
use crate::types::Pattern;

pub struct Revenant {
    patterns: [[Pattern; 7]; 2],
    period: usize,
    pub pace: f32,
}

impl Revenant {
    /// Three bits per action, oldest in the low bits. Weapon, count and
    /// actions may come from an imported save, so handle unknown values.
    pub fn new(weapon: u32, moves: u32, count: u32) -> Self {
        use Pattern::*;
        let weapon = if weapon <= 2 { weapon as usize } else { 0 };
        let (moves, count) = if count == 0 {
            // No attack recorded. Start with a rush, slash, crush and art.
            (6 | (1 << 6) | (3 << 9), 4)
        } else {
            (moves, count.min(6) as usize)
        };
        let mut patterns = [[Slash; 7]; 2];
        let mut lights = 0;
        for i in 0..count {
            let action = (moves >> (3 * i)) & 7;
            lights = if action == 0 { lights + 1 } else { 0 };
            let (first, second) = match action {
                // The player's third light hit is a finisher. Make that
                // beat recognizable even for a recording of six lights.
                0 if lights % 3 == 0 => [(Riposte, Cleave), (Fan, Orbs), (Crush, Nova)][weapon],
                1 => (Crush, Cleave),
                2 => (Nova, Rain),
                3 => [(Cleave, Nova), (Fan, Orbs), (Crush, Nova)][weapon],
                4 => (Riposte, Riposte),
                5 => (Orbs, Spiral),
                6 => (Rush, Rush),
                _ => (Slash, [Riposte, Fan, Crush][weapon]),
            };
            patterns[0][i] = first;
            patterns[1][count - i - 1] = second;
        }
        // Give even a hero who only walked or guarded a signature finisher.
        patterns[0][count] = [Riposte, Rush, Nova][weapon];
        patterns[1][count] = [Cleave, Rain, Spiral][weapon];
        Self {
            patterns,
            period: count + 1,
            pace: [4.1, 3.8, 3.5][weapon],
        }
    }

    pub fn pattern(&self, sequence: usize, enraged: bool) -> Pattern {
        self.patterns[enraged as usize][sequence % self.period]
    }
}

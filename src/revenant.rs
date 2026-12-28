//! The Unquiet Echo reads the last six actions of a fallen hero. Keep the
//! translated attacks in the arena so the living hero can change classes.
use crate::{orders::Role, types::Pattern};

pub struct Revenant {
    patterns: [[Pattern; 7]; 2],
    period: usize,
    pub pace: f32,
    pub ranged: bool,
}

type Beat = (Pattern, Pattern);

struct Style {
    // One phase pair per recorded input. The three low bits encode
    // strike, heavy, leap, weapon art, parry, echo, dodge and class power.
    moves: [Beat; 8],
    third: Beat,
    finish: Beat,
    pace: f32,
}

fn style(role: Role, w: usize) -> Style {
    use Pattern::*;
    match role {
        Role::Warrior => Style {
            moves: [
                (Slash, [Riposte, Fan, Crush][w]),
                (Crush, Cleave),
                (Nova, Rain),
                [(Cleave, Nova), (Fan, Orbs), (Crush, Nova)][w],
                (Riposte, Riposte),
                (Orbs, Spiral),
                (Rush, Rush),
                (Cleave, Nova),
            ],
            third: [(Riposte, Cleave), (Fan, Orbs), (Crush, Nova)][w],
            finish: [(Riposte, Cleave), (Rush, Rain), (Nova, Spiral)][w],
            pace: [4.1, 3.8, 3.5][w],
        },
        Role::Paladin => Style {
            moves: [
                (Crush, Cleave),
                (Nova, Nova),
                (Nova, Rain),
                (Rush, Siphon),
                (Riposte, Crush),
                (Siphon, Rain),
                (Rush, Rush),
                (Siphon, Nova),
            ],
            third: (Cleave, Nova),
            finish: (Siphon, Nova),
            pace: [3.4, 3.55, 3.2][w],
        },
        Role::Archer => Style {
            moves: [
                (Arrow, Fan),
                (Fan, Rain),
                (Rain, Rain),
                (Fan, Orbs),
                (Arrow, Orbs),
                (Orbs, Spiral),
                (Arrow, Fan),
                (Fan, Spiral),
            ],
            third: (Fan, Orbs),
            finish: (Rain, Spiral),
            pace: [4.25, 4.55, 3.95][w],
        },
        Role::Assassin => Style {
            moves: [
                (Riposte, Riposte),
                (Cleave, Riposte),
                (Rush, Nova),
                (Rush, Fan),
                (Riposte, Rush),
                (Fan, Orbs),
                (Rush, Rush),
                (Fan, Riposte),
            ],
            third: (Fan, Rush),
            finish: (Rush, Riposte),
            pace: [4.75, 4.95, 4.6][w],
        },
        Role::Lancer => Style {
            moves: [
                (Slash, Riposte),
                (Rush, Cleave),
                (Rush, Rain),
                (Arrow, Fan),
                (Riposte, Rush),
                (Orbs, Rain),
                (Rush, Rush),
                (Cleave, Fan),
            ],
            third: (Cleave, Rush),
            finish: (Cleave, Rush),
            pace: [4.05, 4.25, 3.85][w],
        },
    }
}

impl Revenant {
    pub fn new(weapon: u32, moves: u32, count: u32) -> Self {
        Self::for_role(weapon, moves, count, 0)
    }

    /// Three bits per action, oldest in the low bits. A legacy save
    /// without a class always uses the original Warrior duel.
    pub fn for_role(weapon: u32, moves: u32, count: u32, role: u32) -> Self {
        let role = Role::from_code(role);
        let style = style(role, if weapon <= 2 { weapon as usize } else { 0 });
        let (moves, count) = if count == 0 {
            (6 | (1 << 6) | (3 << 9), 4)
        } else {
            (moves, count.min(6) as usize)
        };
        let mut patterns = [[Pattern::Slash; 7]; 2];
        let mut lights = 0;
        for i in 0..count {
            let action = ((moves >> (3 * i)) & 7) as usize;
            lights = if action == 0 { lights + 1 } else { 0 };
            let (first, second) = if lights != 0 && lights % 3 == 0 {
                style.third
            } else {
                style.moves[action]
            };
            patterns[0][i] = first;
            patterns[1][count - i - 1] = second;
        }
        patterns[0][count] = style.finish.0;
        patterns[1][count] = style.finish.1;
        Self {
            patterns,
            period: count + 1,
            pace: style.pace,
            ranged: role == Role::Archer,
        }
    }

    pub fn pattern(&self, sequence: usize, enraged: bool) -> Pattern {
        self.patterns[enraged as usize][sequence % self.period]
    }
}

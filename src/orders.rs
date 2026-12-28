//! Role-specific handling. The three gear forms share the same progression,
//! but the grip, recovery, reach and actual delivery belong to the class.
use crate::{sim::Sim, types::*};
use std::f32::consts::PI;

#[derive(Copy, Clone, PartialEq, Eq)]
pub enum Role {
    Warrior,
    Paladin,
    Archer,
    Assassin,
    Lancer,
}

pub struct Handling {
    pub light: f32,
    pub draw: f32,
    pub release: f32,
    pub art: f32,
    pub lunge: f32,
    pub reach: f32,
    pub arc: f32,
    pub damage: f32,
    pub poise: f32,
}

impl Role {
    pub fn from_code(id: u32) -> Self {
        match id {
            1 => Role::Paladin,
            2 => Role::Archer,
            3 => Role::Assassin,
            4 => Role::Lancer,
            _ => Role::Warrior,
        }
    }

    pub fn handling(self, w: usize) -> Handling {
        use Role::*;
        let mut kit = Handling {
            light: [0.413, 0.349, 0.565][w],
            draw: [0.74, 0.59, 0.91][w],
            release: [0.62, 0.52, 0.8][w],
            art: [0.69, 0.54, 0.9][w],
            lunge: 0.74,
            reach: [2.68, 3.46, 3.02][w],
            arc: [0.86, 0.44, 0.98][w],
            damage: [1., 0.83, 1.47][w],
            poise: [15., 11., 24.][w],
        };
        match self {
            Warrior => {}
            Paladin => {
                kit.light = [0.51, 0.43, 0.63][w];
                kit.draw += 0.09;
                kit.release += 0.08;
                kit.art = 0.8;
                kit.lunge = 0.60;
                kit.reach = [2.52, 2.87, 2.66][w];
                kit.arc = [0.84, 0.59, 0.9][w];
                kit.damage = [1.08, 0.93, 1.43][w];
                kit.poise = [21., 17., 30.][w];
            }
            Archer => {
                kit.light = [0.475, 0.395, 0.585][w];
                kit.draw = [0.83, 0.69, 0.94][w];
                kit.release = [0.52, 0.43, 0.62][w];
                kit.art = 0.64;
                kit.lunge = 0.;
                kit.reach = 0.;
                kit.arc = 0.;
                kit.damage = [0.76, 0.64, 0.97][w];
                kit.poise = [6., 5., 8.][w];
            }
            Assassin => {
                kit.light = [0.30, 0.253, 0.37][w];
                kit.draw = [0.54, 0.49, 0.64][w];
                kit.release = [0.48, 0.40, 0.57][w];
                kit.art = 0.52;
                kit.lunge = 0.8;
                kit.reach = [1.82, 2.16, 1.96][w];
                kit.arc = [0.8, 0.53, 0.78][w];
                kit.damage = [0.68, 0.57, 0.85][w];
                kit.poise = [8., 6., 12.][w];
            }
            Lancer => {
                kit.light = [0.48, 0.41, 0.565][w];
                kit.art = 0.71;
                kit.lunge = 0.22;
                kit.reach = [4.1, 4.55, 3.9][w];
                kit.arc = [0.24, 0.20, 0.28][w];
                kit.damage = [1.01, 0.87, 1.26][w];
                kit.poise = [13., 11., 21.][w];
            }
        }
        kit
    }
}

impl Sim {
    pub fn role(&self) -> Role {
        Role::from_code(self.stats[ROLE] as u32)
    }

    pub fn shrouded(&self) -> bool {
        self.hero.power_time > 0. && self.role() == Role::Assassin
    }

    pub fn activate_power(&mut self, dir: V) {
        let role = self.role();
        self.hero.b.dir = dir;
        self.hero.b.play(Act::Echo, 0.34, 3);
        self.hero.b.vel = V::ZERO;
        self.hero.power_cd = 16.;
        self.hero.power_time = match role {
            Role::Assassin | Role::Paladin => 5.,
            _ => 6.,
        };
        if role == Role::Warrior {
            self.hero.restore(&self.stats, 30.);
        }
        self.player_fx(Fx::Skill, 3., self.stats[ROLE]);
    }

    pub fn attack_rate(&self) -> f32 {
        let quick = self.hero.power_time > 0. && self.role() == Role::Archer;
        scale(self.stats[HASTE]) * if quick { 1.45 } else { 1. }
    }

    // Called after the common combo/charge adjustments so no role loses
    // the existing third-hit, riposte or forged-weapon benefits.
    pub fn specialize(&self, h: &mut Hit, heavy: bool) {
        let charged = heavy && self.hero.charge > 0.94;
        match self.role() {
            Role::Warrior => {
                if charged {
                    h.poise *= 1.35;
                }
            }
            Role::Paladin => {
                if heavy {
                    h.poise *= 1.24;
                }
            }
            Role::Archer => {
                // An arrow has a real travel time. A swing event with zero
                // arc/range animates the release without applying melee harm.
                h.range = 0.;
                h.arc = 0.;
                h.payload = if charged {
                    Payload::Pierce
                } else {
                    Payload::Arrow
                };
                if heavy {
                    h.damage *= 1. + self.hero.charge * 0.37;
                }
            }
            Role::Assassin => {
                if heavy {
                    h.damage *= 1.18;
                }
            }
            Role::Lancer => {
                if heavy {
                    h.range += 1.6;
                    h.arc = 0.17;
                } else if h.combo == 2 {
                    h.arc = 0.39;
                }
                if self.hero.power_time > 0. {
                    h.range += 1.4;
                    h.poise *= 2.;
                }
            }
        }
    }

    pub fn order_art(&mut self, h: &mut Hit) {
        let alternate = self.perk(25);
        let attack = self.stats[DAMAGE];
        h.style = 4;
        h.p = self.confine(h.p, HERO_RADIUS);
        match (self.role(), alternate) {
            (Role::Paladin, false) => {
                // Stop at the first solid foe on the swept shield path. Aim
                // never rotates, even if the target sidesteps out of the way.
                let mut length = self.art_reach(h.p, h.dir, 3., HERO_RADIUS);
                for f in &self.foes {
                    if !f.alive() {
                        continue;
                    }
                    let offset = f.b.p - h.p;
                    let along = offset.dot(h.dir);
                    let radius =
                        (f.radius + HERO_RADIUS).powi(2) - offset.dot(h.dir.side()).powi(2);
                    if along > 0. && radius > 0. {
                        length = length.min((along - radius.sqrt()).max(0.));
                    }
                }
                let start = h.p;
                h.p = self.confine(start + h.dir * length, HERO_RADIUS);
                self.hero.b.p = h.p;
                self.hero.b.vel = V::ZERO;
                if length > 0.1 {
                    self.fx(Fx::Chain, 0, start, h.p, 0., 0., 0.);
                }
                h.range = 2.9;
                h.arc = 0.93;
                h.damage = attack * 2.03;
                h.push = 14.;
                h.poise = 94.;
            }
            (Role::Paladin, true) => {
                h.range = 3.0;
                h.arc = 0.92;
                h.damage = attack * 1.21;
                h.poise = 44.;
                let d = self.art_reach(h.p, h.dir, 3., 0.1);
                let center = h.p + h.dir * d;
                let first = self.zones.len();
                self.zone(Area::Shards, 0, center, 2.74, attack * 1.25, 0.67);
                // Arm the healing pulse only on a contested field. The
                // delayed blast may kill its victim before the heal lands.
                let contested = self.foes.iter().any(|f| {
                    f.alive()
                        && (f.enemy() || f.kind == DUMMY)
                        && (f.b.p - center).len() <= 2.74 + f.radius
                        && !self.intercept(center, f.b.p, 0.)
                });
                if contested {
                    self.zone(Area::Mend, 0, center, 2.74, 12., 0.73);
                }
                for zone in &mut self.zones[first..] {
                    zone.strict_cover = true;
                }
            }
            (Role::Archer, false) => {
                h.payload = Payload::Scatter;
                h.damage = attack * 1.95;
                h.poise = 34.;
            }
            (Role::Archer, true) => {
                h.payload = Payload::Pinion;
                h.damage = attack * 1.55;
                h.poise = 41.;
            }
            (Role::Assassin, false) => {
                let start = h.p;
                let length = self.art_reach(start, h.dir, 4., HERO_RADIUS);
                let end = self.confine(start + h.dir * length, HERO_RADIUS);
                self.hero.b.p = end;
                self.hero.b.vel = V::ZERO;
                if length > 0.1 {
                    self.fx(Fx::Chain, 0, start, end, 0., 0., 0.);
                }
                h.p = (start + end) * 0.5;
                h.range = length * 0.5 + 1.;
                h.arc = PI;
                h.payload = Payload::Crossing;
                h.damage = attack * 2.16;
                h.poise = 37.;
                h.push = 2.;
            }
            (Role::Assassin, true) => {
                h.payload = Payload::Venom;
                h.range = 0.;
                h.arc = 0.;
                h.damage = attack * 1.43;
                h.poise = 16.;
            }
            (Role::Lancer, false) => {
                h.payload = Payload::Javelin;
                h.range = 0.;
                h.arc = 0.;
                h.damage = attack * 2.56;
                h.poise = 57.;
            }
            (Role::Lancer, true) => {
                h.range = 5.24;
                h.arc = 1.41;
                h.damage = attack * 1.92;
                h.poise = 69.;
                h.push = -12.;
            }
            (Role::Warrior, _) => unreachable!(),
        }
    }
}

impl Sim {
    pub fn deliver(&mut self, h: Hit, ghost: bool) {
        let (kind, speed, rays, spread) = match h.payload {
            Payload::Melee | Payload::Crossing => {
                self.strike(h, ghost);
                return;
            }
            Payload::Arrow => (Bolt::PlayerArrow, 25., 1, 0.),
            Payload::Pierce => (Bolt::Pierce, 32., 1, 0.),
            Payload::Scatter => (Bolt::PlayerArrow, 24., 5, 0.24),
            Payload::Pinion => (Bolt::Pierce, 34., 1, 0.),
            Payload::Venom => (Bolt::PlayerArrow, 21., 3, 0.28),
            Payload::Javelin => (Bolt::Javelin, 28., 1, 0.),
        };
        let first = self.shots.len();
        // The central ray has priority if the pool is nearly full. A replay
        // only sends the central arrow and cannot grant focus or backfill
        // class-specific debuffs for the player.
        let count = if ghost { 1 } else { rays };
        for &i in &[0., -1., 1., -2., 2.][..count] {
            let direction = h.dir.rot(i * spread);
            self.shoot(kind, 0, h.p, direction, h.damage, speed);
        }
        if let Some(start) = self.shots.get(first) {
            let volley = if count > 1 { start.id } else { 0 };
            for shot in &mut self.shots[first..] {
                shot.volley = volley;
                shot.impact = Some(Impact {
                    payload: h.payload,
                    style: if ghost { 3 } else { h.style },
                    combo: h.combo,
                    poise: h.poise,
                });
                if h.payload == Payload::Venom {
                    shot.life = 0.62;
                }
            }
        }
    }

    pub fn projectile_contact(&mut self, index: usize, shot: Shot) {
        let Some(hit) = shot.impact else {
            // Perk effects, reflected shots and magical waves.
            self.damage_foe(index, shot.power, 28., shot.dir, 2., 3);
            return;
        };
        let mut damage = shot.power;
        let distance = shot.age * shot.speed;
        if self.role() == Role::Archer && distance > 7. {
            damage *= 1.30;
            if self.perk(22) && distance > 9. {
                damage *= 1.28;
            }
        }
        if !self.damage_foe(index, damage, hit.poise, shot.dir, 2., hit.style) || hit.style == 3 {
            return;
        }
        // One chain/charge refund per arrow even if it pierces several
        // enemies. A fan is one attack and shares its touched-target mask.
        if shot.touched == 0 {
            self.reward_contact(hit.style, hit.combo, 1);
        }
        match hit.payload {
            Payload::Pinion => {
                self.mark(index);
                self.foes[index].slow = 3.3;
            }
            Payload::Venom => self.foes[index].burn = 3.25,
            Payload::Javelin => self.foes[index].slow = 3.65,
            _ => {}
        }
    }

    pub fn mark(&mut self, index: usize) {
        let f = &mut self.foes[index];
        f.mark = 6.;
        let p = f.b.p;
        self.fx(Fx::Mark, index + 1, p, V::ZERO, 0., 0., 0.);
    }

    pub fn reward_contact(&mut self, style: u8, combo: u8, count: usize) {
        self.focus(
            match style {
                0 => 8.,
                1 => 16.,
                _ => 12.,
            } + (count.min(4) as f32 - 1.) * 3.,
        );
        if self.perk(0) && style == 0 && combo == 2 {
            self.hero.restore(&self.stats, 12.);
        }
        if self.perk(21) && style == 1 {
            self.hero.restore(&self.stats, 18.);
        }
    }
}

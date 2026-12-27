use crate::{sim::Sim, types::*};
use std::f32::consts::PI;

pub struct Hero {
    pub b: Body,
    pub stamina: f32,
    pub focus: f32,
    pub flasks: u32,
    pub invul: f32,
    pub guard_lock: f32,
    pub regen_delay: f32,
    pub leap_cd: f32,
    pub skill_cd: f32,
    pub roll_cd: f32,
    pub dodge_bank: f32,
    pub counter: f32,
    pub spent: bool,
    pub charge: f32,
    pub combo: u8,
    pub flow: f32,
    pub streak: u32,
    pub streak_timer: f32,
    pub buffered: u32,
    pub queue_time: f32,
    pub evade: f32,
    pub last_buttons: u32,
    pub leap_start: V,
    pub leap_end: V,
    pub wind: V,
    pub art: bool,
    pub riposte: bool,
}
impl Hero {
    pub fn new(z: f32) -> Self {
        Self {
            b: Body::new(v(0., z), 100.),
            stamina: 100.,
            focus: 50.,
            flasks: 2,
            invul: 0.,
            guard_lock: 0.,
            regen_delay: 0.,
            leap_cd: 0.,
            skill_cd: 0.,
            roll_cd: 0.,
            dodge_bank: 0.,
            counter: 0.,
            spent: false,
            charge: 0.,
            combo: 0,
            flow: 0.,
            streak: 0,
            streak_timer: 0.,
            buffered: 0,
            queue_time: 0.,
            evade: 0.,
            last_buttons: 0,
            leap_start: V::ZERO,
            leap_end: V::ZERO,
            wind: V::NORTH,
            art: false,
            riposte: false,
        }
    }
    pub fn buffer(&mut self, input: Input) {
        let new = input.buttons
            & !self.last_buttons
            & (LIGHT | HEAVY | DODGE | LEAP | ECHO | DRINK | SKILL | GUARD);
        if new != 0 {
            self.buffered = new;
            self.queue_time = 0.19;
        }
        self.last_buttons = input.buttons;
    }
    pub fn restore(&mut self, stats: &[f32; 19], amount: f32) {
        self.stamina = (self.stamina + amount).min(stats[STAMINA]);
    }
    fn spend(&mut self, amount: f32) {
        self.stamina = (self.stamina - amount).max(0.);
        self.regen_delay = 0.39;
    }
    fn cd(&mut self) {
        for a in [
            &mut self.invul,
            &mut self.guard_lock,
            &mut self.regen_delay,
            &mut self.leap_cd,
            &mut self.skill_cd,
            &mut self.roll_cd,
            &mut self.dodge_bank,
            &mut self.counter,
            &mut self.flow,
            &mut self.streak_timer,
            &mut self.queue_time,
            &mut self.evade,
        ] {
            dec(a)
        }
        if self.streak_timer == 0. {
            self.streak = 0;
        }
        if self.flow == 0. {
            self.combo = 0;
        }
        if self.queue_time == 0. {
            self.buffered = 0;
        }
    }
}
impl Sim {
    pub fn hurt(
        &mut self,
        origin: usize,
        base: f32,
        dir: V,
        unblockable: bool,
        projectile: bool,
    ) -> bool {
        if self.hero.b.hp <= 0. {
            return false;
        }
        if self.hero.invul > 0. {
            if self.hero.b.anim.act == Act::Dodge && self.hero.evade == 0. {
                self.hero.evade = 0.5;
                self.focus(12.);
                self.player_fx(Fx::Evade, 0., 0.);
                if self.perk(15) {
                    self.hero.counter = 1.2;
                    self.zone(Area::Echo, 0, self.hero.b.p, 3.1, self.stats[DAMAGE], 0.16);
                }
            }
            return false;
        }
        let guard =
            self.hero.b.anim.act == Act::Guard && self.hero.b.dir.dot(dir) < 0.22 && !unblockable;
        if guard
            && self.hero.b.anim.elapsed < 0.195 + self.stats[PARRY] * 0.001
            && self.hero.guard_lock <= 0.
        {
            self.hero.b.play(Act::Parry, 0.27, 0);
            self.hero.guard_lock = 0.42;
            self.hero.invul = 0.44;
            self.hero.counter = 1.55;
            self.hero.restore(&self.stats, 20.);
            self.focus(26.);
            if self.perk(3) {
                self.heal(4.);
            }
            if self.perk(14) {
                for f in &mut self.foes {
                    if (f.b.p - self.hero.b.p).len() < 8. {
                        f.slow = 3.2;
                    }
                }
            }
            self.fx(Fx::Parry, origin, self.hero.b.p, dir, 0., 0., 0.);
            self.freeze = 0.072;
            if !projectile && origin > 0 && origin <= self.foes.len() {
                self.damage_foe(origin - 1, self.stats[DAMAGE] * 0.55, 68., -dir, 3.2, 5);
            }
            if self.perk(9) {
                self.zone(
                    Area::Echo,
                    0,
                    self.hero.b.p,
                    4.,
                    self.stats[DAMAGE] * 1.35,
                    0.1,
                );
            }
            return true;
        }
        let mut dmg = base * scale(-self.stats[ARMOR]);
        if guard {
            let cost = base * 1.48 + 4.;
            if self.hero.stamina >= cost {
                self.hero.spend(cost);
                self.hero.b.push += dir * 2.6;
                self.hero.invul = 0.19;
                self.fx(Fx::Block, origin, self.hero.b.p, dir, cost, 0., 0.);
                self.focus(5.);
                return false;
            }
            self.hero.spend(cost);
            self.hero.guard_lock = 1.3;
            self.hero.b.play(Act::Stagger, 0.68, 0);
            self.player_fx(Fx::Break, 0., 0.);
            dmg *= 0.65;
        }
        dmg = dmg.round().max(1.);
        let h = &mut self.hero;
        h.b.hp = (h.b.hp - dmg).max(0.);
        h.b.flash = 1.;
        h.invul = 0.48;
        h.b.push += dir * if unblockable { 6.2 } else { 3.7 };
        h.streak = 0;
        h.streak_timer = 0.;
        if matches!(
            h.b.anim.act,
            Act::Idle | Act::Sprint | Act::Drink | Act::Charge
        ) {
            h.b.play(Act::Stagger, 0.23, 0);
        }
        self.freeze = 0.035;
        self.fx(
            Fx::Hurt,
            origin,
            self.hero.b.p,
            dir,
            dmg,
            unblockable as u8 as f32,
            0.,
        );
        if origin > 0 && origin <= self.foes.len() && self.stats[THORNS] > 0. {
            self.damage_foe(
                origin - 1,
                base * self.stats[THORNS] * 0.01,
                12.,
                -dir,
                1.5,
                5,
            );
        }
        if self.hero.b.hp <= 0. {
            if self.perk(8) && !self.hero.spent {
                self.hero.spent = true;
                self.hero.b.hp = 1.;
                self.hero.invul = 2.2;
                self.player_fx(Fx::Endure, 0., 0.);
            } else {
                self.hero.b.play(Act::Die, 1.2, 0);
                self.hero.b.height = 0.;
                self.player_fx(Fx::Kill, 0., 0.);
            }
        }
        false
    }
    fn target(&self, input: Input, r: f32) -> Option<usize> {
        let p = self.hero.b.p;
        if let Some(f) = self.foes.get(input.lock.wrapping_sub(1)) {
            if f.alive() && (f.b.p - p).len() <= r + f.radius && !self.intercept(p, f.b.p, -0.05) {
                return Some(input.lock - 1);
            }
        }
        self.nearest(p, input.aim, r, LIMIT)
    }
    fn aim(&self, input: Input, r: f32) -> V {
        if let Some(i) = self.target(input, r) {
            return (self.foes[i].b.p - self.hero.b.p).norm();
        }
        if input.aim.sq() > 0.1 {
            input.aim.norm()
        } else {
            self.hero.b.dir
        }
    }
    fn mastery_aim(&self, input: Input, weapon: usize) -> V {
        if weapon == 0 && input.lock == 0 && input.dir.sq() > 0.05 {
            input.dir.norm()
        } else {
            self.aim(input, [6., 11.5, 9.][weapon])
        }
    }
    fn begin(&mut self, input: Input) {
        let active = input.buttons | self.hero.buffered;
        let b = self.hero.b;
        let w = self.stats[0] as usize;
        let rate = scale(self.stats[HASTE]);
        let dt = 1. / rate;
        let cost = 23. * scale(-self.stats[DODGE_DISCOUNT]);
        let dodge = active & DODGE != 0 && self.hero.roll_cd == 0.;
        let guard = active & GUARD != 0;
        let open = matches!(b.anim.act, Act::Idle | Act::Sprint | Act::Guard);
        let cancel = match b.anim.act {
            Act::Light => b.anim.phase() > 0.46,
            Act::Heavy => b.anim.phase() > 0.61,
            Act::Charge => true,
            Act::Parry => b.anim.phase() > 0.2,
            Act::Drink => b.anim.phase() > 0.72,
            _ => false,
        };
        if !(open || cancel) {
            return;
        }
        if dodge && self.hero.stamina >= cost {
            let d = if input.dir.sq() > 0.05 {
                input.dir.norm()
            } else if input.lock != 0 {
                -b.dir
            } else {
                input.aim.norm()
            };
            self.hero.b.dir = d;
            self.hero.wind = d;
            self.hero.b.play(Act::Dodge, 0.48, 0);
            self.hero.b.vel = V::ZERO;
            self.hero.invul = 0.34;
            self.hero.spend(cost);
            if self.perk(23) && self.hero.dodge_bank == 0. {
                self.hero.roll_cd = 0.47;
                self.hero.dodge_bank = 2.4;
            } else {
                self.hero.roll_cd = 0.69;
            }
            self.player_fx(Fx::Dodge, 0., 0.);
            if self.perk(10) {
                let dir = self.aim(input, 15.);
                self.shoot(Bolt::Needle, 0, b.p, dir, self.stats[DAMAGE] * 0.9, 15.);
            }
        } else if guard && self.hero.stamina >= 2. && b.anim.act != Act::Parry {
            if b.anim.act != Act::Guard {
                self.hero.b.play(Act::Guard, 0., 0);
                self.hero.b.dir = self.aim(input, 7.);
            }
        } else if !open && b.anim.act != Act::Parry {
            return;
        } else if active & ECHO != 0 && self.hero.focus >= 99.99 && self.ghost.is_none() {
            self.hero.focus = 0.;
            self.hero.b.play(Act::Echo, 0.45, 0);
            self.hero.invul = 0.56;
            if self.perk(6) {
                self.hero.stamina = self.stats[STAMINA];
            }
            self.call_ghost(input);
        } else if active & LEAP != 0 && self.hero.leap_cd <= 0. && self.hero.stamina >= 18. {
            let target = self.target(input, 9.);
            let d = self.aim(input, 9.);
            let gap = target
                .map(|i| (self.foes[i].b.p - b.p).len() - self.foes[i].radius - 0.75)
                .unwrap_or(5.8)
                .clamp(0., 7.9);
            self.hero.leap_start = b.p;
            self.hero.leap_end = self.confine(
                self.maze.landing(b.p, b.p + d * gap, HERO_RADIUS),
                HERO_RADIUS,
            );
            self.hero.b.dir = d;
            self.hero.b.vel = V::ZERO;
            self.hero.b.play(Act::Leap, 0.79, 0);
            self.hero.leap_cd = 6.2;
            self.hero.spend(18.);
            self.hero.invul = 0.64;
            self.player_fx(Fx::Skill, 1., 0.);
        } else if active & DRINK != 0 && self.hero.flasks > 0 && b.hp < b.max {
            self.hero.b.play(Act::Drink, 0.73, 0);
        } else if active & SKILL != 0 && self.hero.skill_cd == 0. && self.hero.stamina >= 20. {
            self.hero.b.dir = if self.perk(25) {
                self.mastery_aim(input, w)
            } else {
                self.aim(input, 8.)
            };
            self.hero.b.play(Act::Heavy, [0.69, 0.54, 0.9][w] * dt, 2);
            self.hero.b.vel = V::ZERO;
            self.hero.art = true;
            self.hero.riposte = false;
            self.hero.skill_cd = [7.5, 6.5, 8.][w];
            self.hero.spend(20.);
            self.hero.invul = 0.35;
            self.player_fx(Fx::Skill, 2., w as f32);
        } else if active & HEAVY != 0 && self.hero.stamina >= 16. {
            self.hero.charge = 0.;
            self.hero.b.dir = self.aim(input, 6.2);
            self.hero.b.play(Act::Charge, [0.74, 0.59, 0.91][w] * dt, 0);
            self.hero.art = false;
        } else if active & LIGHT != 0 {
            let c = self.hero.combo;
            self.hero.b.dir = self.aim(input, 5.);
            self.hero.art = false;
            self.hero.riposte = self.hero.counter > 0.;
            let duration = [0.413, 0.349, 0.565][w] * [1., 0.92, 1.27][c as usize] * dt;
            self.hero.b.play(Act::Light, duration, c);
            self.hero.b.vel = V::ZERO;
            self.hero.combo = (c + 1) % 3;
            self.hero.flow = duration + 0.65;
        } else {
            if b.anim.act == Act::Guard && !guard {
                self.hero.guard_lock = self.hero.guard_lock.max(0.18);
                self.hero.b.play(Act::Idle, 0., 0);
            }
            if self.hero.buffered & (SKILL | ECHO | DRINK | LEAP | DODGE | HEAVY) != 0 {
                let reason = if self.hero.buffered & ECHO != 0 {
                    1.
                } else if self.hero.buffered & DRINK != 0 {
                    2.
                } else if self.hero.buffered & SKILL != 0 && self.hero.skill_cd > 0.
                    || self.hero.buffered & LEAP != 0 && self.hero.leap_cd > 0.
                {
                    3.
                } else {
                    0.
                };
                self.player_fx(Fx::Empty, reason, 0.);
            }
        }
        self.hero.buffered = 0;
    }
    pub fn update_player(&mut self, input: Input) {
        self.hero.cd();
        let w = self.stats[0] as usize;
        let prev = self.hero.b.anim;
        if prev.done() && prev.act != Act::Charge {
            self.hero.b.play(Act::Idle, 0., 0);
            self.hero.b.height = 0.;
        }
        self.begin(input);
        let a = self.hero.b.anim;
        let t = a.phase();
        let speed = self.stats[SPEED];
        let move_dir = input.dir;
        if self.hero.regen_delay <= 0.
            && !matches!(a.act, Act::Charge | Act::Dodge | Act::Leap | Act::Sprint)
        {
            let rate = if a.act == Act::Guard { 0.42 } else { 1. };
            self.hero
                .restore(&self.stats, self.stats[REGEN] * rate * DT);
        }
        match a.act {
            Act::Idle | Act::Sprint => {
                let sprint = input.pressed(SPRINT) && move_dir.sq() > 0.1 && self.hero.stamina > 1.;
                if sprint {
                    self.hero.spend(9. * DT);
                }
                if sprint != (a.act == Act::Sprint) {
                    self.hero
                        .b
                        .play(if sprint { Act::Sprint } else { Act::Idle }, 0., 0);
                }
                self.hero
                    .b
                    .accelerate(move_dir * (speed * if sprint { 1.55 } else { 1. }), 18.);
                let face = if input.lock != 0 {
                    self.aim(input, 30.)
                } else if move_dir.sq() > 0.1 {
                    move_dir
                } else {
                    self.hero.b.dir
                };
                self.hero.b.turn(face, 16.);
            }
            Act::Guard => {
                self.hero.b.turn(self.aim(input, 7.), 17.);
                self.hero.b.accelerate(move_dir * (speed * 0.58), 15.);
            }
            Act::Dodge => {
                self.hero.b.p += self.hero.wind * (DT * (12.2 * (1. - t * t) + 1.5));
            }
            Act::Leap => {
                let u = (t / 0.78).min(1.);
                self.hero.b.p = self.hero.leap_start
                    + (self.hero.leap_end - self.hero.leap_start) * (u * u * (3. - 2. * u));
                self.hero.b.height = 1.94 * (PI * u).sin().max(0.);
                if a.crosses(0.78) {
                    let damage = self.stats[DAMAGE] * 1.88 * scale(self.stats[LEAP_BONUS]);
                    let h = Hit {
                        p: self.hero.b.p,
                        dir: self.hero.b.dir,
                        range: 3.85,
                        arc: PI,
                        damage,
                        poise: 57.,
                        push: 6.,
                        style: 2,
                        combo: 0,
                        strict_cover: false,
                    };
                    self.record(h);
                    if self.perk(5) {
                        self.zone(Area::Echo, 0, h.p, 4.2, h.damage * 0.68, 0.6);
                    }
                }
            }
            Act::Charge => {
                self.hero.charge = t;
                self.hero.b.turn(self.aim(input, 6.), 9.);
                self.hero.b.accelerate(move_dir * (speed * 0.5), 16.);
                if !input.pressed(HEAVY) || a.elapsed >= a.duration + 0.48 {
                    let len = [0.62, 0.52, 0.8][w] / scale(self.stats[HASTE]);
                    self.hero
                        .b
                        .play(Act::Heavy, len, if t > 0.94 { 2 } else { 1 });
                    self.hero.riposte = self.hero.counter > 0.;
                    self.hero.spend(16.);
                    self.hero.b.vel = V::ZERO;
                }
            }
            Act::Light | Act::Heavy => {
                let heavy = a.act == Act::Heavy;
                // Alternate arts hold their ground during windup. Starstep
                // commits to the chosen direction even if the key is released.
                if self.hero.art && self.perk(25) && a.elapsed < a.duration * 0.4 {
                    if w != 0 && t < 0.36 {
                        let facing = self.mastery_aim(input, w);
                        self.hero.b.turn(facing, 5.);
                    }
                    return;
                }
                if t < 0.36 {
                    let art = self.hero.art;
                    let max = if art { 8.0 } else { 5.4 };
                    self.hero
                        .b
                        .turn(self.aim(input, max), if art { 5. } else { 11. });
                    let range = if art {
                        [2.2, 4.6, 1.7][w]
                    } else if heavy {
                        1.65
                    } else {
                        1.04
                    };
                    let near = self
                        .target(input, max)
                        .map(|i| {
                            let f = &self.foes[i];
                            ((f.b.p - self.hero.b.p).len() - f.radius - 0.83).clamp(0., 1.)
                        })
                        .unwrap_or(1.);
                    self.hero.b.p += self.hero.b.dir * (range * near * DT / (a.duration * 0.36));
                }
                self.hero
                    .b
                    .accelerate(move_dir * (speed * if heavy { 0.21 } else { 0.44 }), 12.);
                if a.crosses(0.4) {
                    self.weapon_hit(w, heavy, a.combo);
                }
            }
            Act::Drink => {
                self.hero.b.accelerate(move_dir * (speed * 0.44), 18.);
                if a.crosses(0.58) && self.hero.flasks > 0 {
                    self.hero.flasks -= 1;
                    self.heal(self.stats[FLASK]);
                }
            }
            _ => self.hero.b.accelerate(V::ZERO, 15.),
        }
    }
    fn weapon_hit(&mut self, w: usize, heavy: bool, c: u8) {
        let b = self.hero.b;
        let charged = self.hero.charge;
        let art = self.hero.art;
        let mut h = Hit {
            p: b.p,
            dir: b.dir,
            range: [2.68, 3.46, 3.02][w],
            arc: [1.26, 0.75, 1.41][w],
            damage: self.stats[DAMAGE] * [1., 0.83, 1.47][w],
            poise: [15., 11., 24.][w],
            push: 1.5,
            style: 0,
            combo: c,
            strict_cover: false,
        };
        if art && self.perk(25) {
            self.mastery_art(w, &mut h);
        } else if art {
            h.style = 4;
            h.damage = self.stats[DAMAGE] * [2.2, 2.18, 2.9][w];
            h.range = [4.1, 4.8, 3.8][w];
            h.arc = [PI, 0.72, 1.93][w];
            h.push = [4., 3., 9.][w];
            h.poise = [28., 30., 93.][w];
            if w == 0 {
                self.zone(Area::Echo, 0, h.p, 4.1, h.damage * 0.52, 0.29);
            }
        } else if heavy {
            h.style = 1;
            h.damage *= 1.52 + charged * 1.46;
            h.range += 0.5;
            h.arc += 0.33;
            h.poise *= 2.1 + charged * 1.34;
            h.push = 4. + charged * 3.;
            if self.perk(1) && charged > 0.94 {
                self.shoot(Bolt::Wave, 0, b.p, b.dir, self.stats[DAMAGE] * 1.18, 18.);
            }
        } else if c == 2 {
            h.damage *= 1.64;
            h.range += 0.24;
            h.poise *= 1.65;
            h.arc += 0.52;
            h.push = 4.1;
            if self.perk(11) {
                self.shoot(Bolt::Wave, 0, b.p, b.dir, self.stats[DAMAGE] * 1.25, 20.);
            }
        }
        if self.hero.riposte {
            self.hero.counter = 0.;
            h.damage *= 1.82;
            h.push += 1.2;
            h.poise += 22.;
            self.player_fx(Fx::Rebound, 0., 0.);
        }
        self.record(h);
    }
    fn record(&mut self, h: Hit) {
        self.fx(
            Fx::Swing,
            0,
            h.p,
            h.dir,
            h.range,
            h.arc,
            (h.style * 4 + h.combo) as f32,
        );
        self.strike(h, false);
        if self.history.len() == 6 {
            self.history.remove(0);
        }
        self.history.push(h);
    }
    fn call_ghost(&mut self, input: Input) {
        let n = if self.perk(7) { 6 } else { 4 };
        let dir = self.aim(input, 13.);
        let pos = self.confine(self.hero.b.p + dir.side() * 1.36, 0.25);
        let base = Hit {
            p: pos,
            dir,
            range: 3.,
            arc: 1.75,
            damage: self.stats[DAMAGE] * 1.25,
            poise: 20.,
            push: 1.2,
            style: 0,
            combo: 0,
            strict_cover: false,
        };
        let mut b = Body::new(pos, 1.);
        b.dir = dir;
        b.play(Act::Echo, 0.31, 0);
        self.replay.clear();
        if self.history.is_empty() {
            self.replay.resize(n, base);
        } else {
            let len = self.history.len();
            for k in 0..n {
                let idx = if len >= n { len - n + k } else { k % len };
                self.replay.push(self.history[idx]);
            }
        }
        self.ghost = Some(Ghost {
            b,
            hit: base,
            life: 0.,
            index: 0,
            count: n,
        });
        self.player_fx(Fx::Echo, n as f32, 0.);
    }
    pub fn update_ghost(&mut self) {
        let Some(mut g) = self.ghost else { return };
        g.life += DT;
        g.b.tick();
        if g.b.anim.done() {
            if g.index >= g.count {
                self.ghost = None;
                return;
            }
            g.hit = self.replay[g.index];
            g.index += 1;
            let h = &mut g.hit;
            h.damage *= 0.86 * scale(self.stats[ECHO_BONUS]);
            h.push *= 0.35;
            let target = self
                .nearest(g.b.p, g.b.dir, 30., LIMIT)
                .or_else(|| self.nearest(self.hero.b.p, V::ZERO, 30., LIMIT));
            if let Some(i) = target {
                let p = self.foes[i].b.p;
                let dir = (p - g.b.p).norm();
                g.b.dir = dir;
                h.p = self.confine(p - dir * (1.45 + self.foes[i].radius), 0.22);
                h.dir = (p - h.p).norm();
            } else {
                h.p = self.confine(self.hero.b.p + self.hero.b.dir.side() * 1.5, 0.22);
                h.dir = self.hero.b.dir;
            }
            g.b.play(
                if h.style == 0 { Act::Light } else { Act::Heavy },
                0.45,
                h.combo,
            );
        }
        let a = g.b.anim;
        if a.act != Act::Echo {
            let target = g.hit.p;
            g.b.p += (target - g.b.p) * (DT * 20.);
            g.b.dir = g.hit.dir;
            if a.crosses(0.4) {
                let mut h = g.hit;
                h.p = g.b.p;
                self.fx(
                    Fx::Swing,
                    99,
                    h.p,
                    h.dir,
                    h.range,
                    h.arc,
                    (h.style * 4 + h.combo) as f32,
                );
                self.strike(h, true);
                if self.perk(17) {
                    self.shoot(Bolt::Wave, 0, h.p, h.dir, self.stats[DAMAGE] * 0.76, 16.);
                }
            }
        }
        self.ghost = Some(g);
    }
}

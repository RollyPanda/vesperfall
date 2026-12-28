use crate::{sim::Sim, types::*};
use std::f32::consts::{PI, TAU};

impl Sim {
    pub fn spawn(&mut self, kind: usize, p: V, hp: f32, damage: f32, elite: bool) -> usize {
        if self.foes.len() >= LIMIT {
            return 0;
        }
        // Health, hit power, pace, radius and guard. Boss patterns use the same
        // movement/collision path as the ordinary combatants.
        let (vital, power, pace, radius, guard) = match kind {
            GUARDIAN => (68., 13., 2.55, 0.45, 62.),
            HOUND => (42., 10., 4.5, 0.43, 36.),
            ARCHER => (52., 12., 2.68, 0.43, 42.),
            MAUL => (148., 23., 2.15, 0.64, 98.),
            SEER => (66., 14., 2.62, 0.46, 54.),
            DUELIST => (94., 15., 3.41, 0.46, 65.),
            ABBOT => (1110., 21., 3.01, 0.83, 268.),
            WIDOW => (1490., 17., 3.55, 0.69, 250.),
            REGENT => (2210., 24., 3.95, 0.84, 320.),
            URN => (1., 0., 0., 0.42, 1.),
            DUMMY => (180., 0., 0., 0.44, 70.),
            BEACON => (58., 0., 0., 0.55, 70.),
            REVENANT => (510., 15., self.revenant.pace, 0.46, 155.),
            _ => return 0,
        };
        let pos = self.confine(p, radius);
        let mut b = Body::new(pos, vital * hp * if elite { 1.65 } else { 1. });
        b.dir = (self.hero.b.p - b.p).norm();
        let poise = guard * if elite { 1.3 } else { 1. };
        let side = if self.random() > 0.5 { 1. } else { -1. };
        let cd = 0.3 + self.random() * 0.7;
        let sequence = if kind >= ABBOT {
            0
        } else {
            (self.random() * 3.) as u32
        };
        let f = Foe {
            b,
            kind,
            elite,
            radius,
            power: power * damage * if elite { 1.24 } else { 1. },
            pace: pace * if elite { 1.12 } else { 1. },
            poise,
            poise_max: poise,
            cd,
            sequence,
            enraged: false,
            pattern: Pattern::Slash,
            range: 0.,
            arc: 0.,
            target: b.p,
            side,
            burn: 0.,
            burn_clock: 0.,
            slow: 0.,
            mark: 0.,
            flank: 0.,
            rethink: 0.,
        };
        self.foes.push(f);
        self.foes.len()
    }
    fn pick_pattern(&self, f: Foe, d: f32) -> Pattern {
        use Pattern::*;
        let k = f.sequence as usize;
        if f.enraged {
            if f.kind == ABBOT {
                return [Rush, Crush, Nova, Rain, Slash, Summon, Cleave][k % 7];
            }
            if f.kind == WIDOW {
                return [Spiral, Rain, Siphon, Fan, Nova, Summon, Orbs][k % 7];
            }
            if f.kind == REGENT {
                return [
                    Rush, Riposte, Spiral, Rain, Cleave, Crush, Riposte, Summon, Nova,
                ][k % 9];
            }
        }
        match f.kind {
            HOUND => Rush,
            ARCHER => {
                if f.elite && k % 2 == 0 {
                    Fan
                } else {
                    Arrow
                }
            }
            MAUL => {
                if k % 3 == 0 {
                    Nova
                } else {
                    Crush
                }
            }
            SEER => {
                if k % 2 == 0 {
                    Orbs
                } else {
                    Rain
                }
            }
            DUELIST => {
                if k % 3 == 0 || d > 5. {
                    Rush
                } else {
                    Riposte
                }
            }
            ABBOT => [Crush, Fan, Rush, Nova, Slash, Rain][k % 6],
            WIDOW => [Orbs, Rain, Fan, Siphon, Summon, Spiral][k % 6],
            REGENT => [Rush, Cleave, Orbs, Riposte, Rain, Crush, Spiral][k % 7],
            REVENANT => self.revenant.pattern(k, f.enraged),
            _ => {
                if f.elite && k % 3 == 2 {
                    Rush
                } else {
                    Slash
                }
            }
        }
    }
    // Trigger distance, warning duration, hit distance and half angle in radians.
    fn spec(f: Foe, pat: Pattern) -> (f32, f32, f32, f32) {
        use Pattern::*;
        let big = if f.boss() { 0.88 } else { 0. };
        match pat {
            Slash => (2.44 + big, 0.68, 2.9 + big, 1.19),
            Rush => {
                if f.kind == HOUND {
                    (6., 0.6, 6.75, 0.78)
                } else {
                    (9.4, 0.82, 10.1, 1.04 + big * 0.37)
                }
            }
            Arrow => (15., 0.82, 19., 0.1),
            Crush => (3.4 + big, 1.06, 4. + big, 1.25),
            Orbs => (15., 0.92, 18., 0.6),
            Riposte => (3.2 + big, 0.47, 3.55 + big, 1.66),
            Nova => (4.25 + big, 1.12, 4.7 + big, PI),
            Rain => (18., 0.83, 2.45, PI),
            Fan => (14., 0.81, 14., 0.71),
            Summon => (25., 1.23, 2., PI),
            Spiral => (16., 1.11, 14., PI),
            Cleave => (4.35, 0.89, 4.94, 2.29),
            Siphon => (14., 1.25, 3.28, PI),
        }
    }
    fn steer(&self, f: Foe, desired: V) -> V {
        // Steer around actual column circles, retaining the side until clear.
        let p = f.b.p;
        if let Some(d) = self.maze.steer(p, self.hero.b.p, f.radius) {
            return d;
        }
        let mut d = desired;
        for o in &self.objects {
            let diff = o.p - p;
            let pad = o.r + f.radius + 0.33;
            let ahead = diff.dot(d);
            if ahead > 0. && ahead < pad + 1.85 && diff.side().dot(d).abs() < pad {
                let side = if f.flank == 0. { f.side } else { f.flank };
                d = (diff.norm().side() * side
                    + diff.norm() * ((diff.len() - pad) * 0.7).clamp(-0.8, 0.7))
                .norm();
            }
        }
        d
    }
    pub fn update_foe(&mut self, i: usize) {
        let mut f = self.foes[i];
        if !f.alive() {
            self.foes[i].b.tick();
            return;
        }
        if f.burn > 0. {
            dec(&mut f.burn);
            dec(&mut f.burn_clock);
            if f.burn_clock <= 0. {
                f.burn_clock = 0.5;
                self.foes[i] = f;
                self.damage_foe(i, self.stats[DAMAGE] * 0.22, 2., V::ZERO, 0., 5);
                f = self.foes[i];
                if !f.alive() {
                    return;
                }
            }
        }
        dec(&mut f.slow);
        dec(&mut f.mark);
        dec(&mut f.cd);
        dec(&mut f.rethink);
        f.b.tick();
        if !f.enemy() {
            if f.b.anim.act == Act::Stagger && f.b.anim.done() {
                f.b.play(Act::Idle, 0., 0);
                f.poise = f.poise_max;
            }
            self.foes[i] = f;
            return;
        }
        let delta = self.hero.b.p - f.b.p;
        let d = delta.len();
        let dir = delta.norm();
        let haste = (if f.enraged { 1.19 } else { 1. })
            * (if f.slow > 0. { 0.68 } else { 1. })
            * self.speed;
        let a = f.b.anim;
        let attack = self.pick_pattern(f, d);
        // A long retreat invites a gap closer. Keep the recorded blow for
        // when the Echo reaches melee distance.
        let pursue = f.kind == REVENANT
            && d > 6.
            && matches!(
                attack,
                Pattern::Slash
                    | Pattern::Crush
                    | Pattern::Riposte
                    | Pattern::Cleave
                    | Pattern::Nova
            );
        let pat = if pursue { Pattern::Rush } else { attack };
        let (trigger, wind, range, arc) = Self::spec(f, pat);
        if f.boss() && !f.enraged && f.b.hp <= f.b.max * 0.5 {
            f.enraged = true;
            f.sequence = 0;
            f.b.play(Act::Echo, 1.03, 0);
            f.poise = f.poise_max;
            f.b.vel = V::ZERO;
            self.fx(Fx::Phase, i + 1, f.b.p, dir, 0., 0., 0.);
            self.zone(Area::Quake, i + 1, f.b.p, 5.6, f.power, 1.03);
            if f.kind == REVENANT {
                // The quake pushes players out. Mark the cardinal points
                // before it detonates so an angled roll reaches safety.
                let axis = if d < 0.001 { V::NORTH } else { dir };
                for k in 0..4 {
                    let offset = axis.rot(PI * 0.5 * k as f32) * 6.25;
                    self.zone(Area::Smite, i + 1, f.b.p + offset, 1.7, f.power, 1.85);
                }
            }
            self.foes[i] = f;
            return;
        }
        match a.act {
            Act::Idle => {
                f.b.turn(dir, 9.);
                let ranged = matches!(f.kind, ARCHER | SEER | WIDOW)
                    || (f.kind == REVENANT && self.revenant.ranged);
                let blocked = self.intercept(f.b.p, self.hero.b.p, 0.04);
                let start = d <= trigger
                    && f.cd == 0.
                    && self.pressure == 0.
                    && (!blocked || pat == Pattern::Rain);
                if start {
                    f.b.dir = dir;
                    f.range = range;
                    f.arc = arc;
                    f.target = self.hero.b.p;
                    f.pattern = pat;
                    f.b.vel = V::ZERO;
                    f.b.play(
                        Act::Windup,
                        (wind / haste).max(0.37),
                        (f.sequence % 3) as u8,
                    );
                    if !pursue {
                        f.sequence += 1;
                    }
                    f.side *= -1.;
                    self.pressure = if f.boss() { 0.4 } else { 0.29 };
                    self.fx(
                        Fx::Wind,
                        i + 1,
                        f.b.p,
                        f.b.dir,
                        pat as u8 as f32,
                        f.b.anim.duration,
                        range,
                    );
                    if pat == Pattern::Rain {
                        let n = if f.boss() {
                            if f.enraged {
                                6
                            } else {
                                4
                            }
                        } else {
                            2
                        };
                        let a0 = self.random() * TAU;
                        for j in 0..n {
                            let p = if j == 0 {
                                f.target
                            } else if j == 1 {
                                f.target + self.hero.b.vel * 0.52
                            } else {
                                f.target
                                    + V::NORTH.rot(a0 + TAU * ((j - 2) as f32 / (n - 2) as f32))
                                        * 3.6
                            };
                            self.zone(
                                Area::Smite,
                                i + 1,
                                p,
                                if f.boss() { 2.3 } else { 1.88 },
                                f.power,
                                wind / haste + 0.16 + j as f32 * 0.14,
                            );
                        }
                    } else if pat == Pattern::Siphon {
                        self.zone(
                            Area::Rift,
                            i + 1,
                            f.target,
                            3.28,
                            f.power * 1.28,
                            wind / haste + 0.15,
                        );
                    }
                } else {
                    if f.rethink <= 0. {
                        f.rethink = 1.6 + self.random() * 0.6;
                        if blocked {
                            f.flank = if f.flank != 0. { -f.flank } else { f.side };
                        } else {
                            f.flank = 0.;
                        }
                    }
                    let retreat = if f.boss() { 5.2 } else { 5.8 };
                    let (goal, pace) = if ranged && !blocked && d < trigger - 0.4 {
                        let toward = if d < retreat {
                            -0.86
                        } else if d > 10. {
                            0.67
                        } else {
                            0.
                        };
                        ((dir * toward + dir.side() * (f.side * 0.57)).norm(), 0.73)
                    } else if !ranged && d < trigger * 0.72 && d < 3.6 && !blocked {
                        (dir.side() * f.side, 0.49)
                    } else {
                        (
                            (dir + dir.side() * (f.side * (d * 0.022).min(0.36))).norm(),
                            1.,
                        )
                    };
                    let motion = self.steer(f, goal);
                    f.b.accelerate(motion * (pace * haste * f.pace), 7.);
                }
            }
            Act::Windup => {
                if a.phase() < 0.54
                    && !matches!(f.pattern, Pattern::Rush | Pattern::Rain | Pattern::Siphon)
                {
                    f.b.turn(dir, 3.8);
                }
                if a.done() {
                    let cast = matches!(
                        f.pattern,
                        Pattern::Arrow
                            | Pattern::Orbs
                            | Pattern::Fan
                            | Pattern::Rain
                            | Pattern::Summon
                            | Pattern::Spiral
                            | Pattern::Siphon
                    );
                    let duration = if f.pattern == Pattern::Rush {
                        0.39
                    } else if f.pattern == Pattern::Riposte {
                        0.56
                    } else {
                        0.43
                    };
                    f.b.play(
                        if cast { Act::Cast } else { Act::Attack },
                        duration,
                        a.combo,
                    );
                }
            }
            Act::Attack | Act::Cast => {
                if a.crosses(0.15) {
                    self.foes[i] = f;
                    self.enemy_attack(i, f);
                    f = self.foes[i];
                    if !f.alive() || f.b.anim.act == Act::Stagger {
                        return;
                    }
                }
                if f.pattern == Pattern::Rush && a.phase() < 0.84 {
                    let p = f.b.p;
                    let before = (p - self.hero.b.p).len();
                    let distance = (f.range - 0.63) * DT / (a.duration * 0.84);
                    f.b.p = self.confine(p + f.b.dir * distance, f.radius);
                    if (f.b.p - p).len() < distance * 0.28 {
                        f.b.anim.elapsed = a.duration;
                    }
                    if before < f.arc + 0.38 {
                        f.b.anim.elapsed = a.duration;
                        self.foes[i] = f;
                        self.hurt(i + 1, f.power, f.b.dir, false, false);
                        f = self.foes[i];
                        if !f.alive() || f.b.anim.act == Act::Stagger {
                            return;
                        }
                    }
                }
                if a.done() || f.b.anim.done() {
                    let len = match f.pattern {
                        Pattern::Nova | Pattern::Crush | Pattern::Cleave => 0.88,
                        Pattern::Rush => 0.65,
                        _ => 0.53,
                    };
                    // Echoes chain their next attack sooner. The windup and
                    // parry windows stay readable even with a fast weapon.
                    let pause = if f.kind == REVENANT { len * 0.48 } else { len };
                    f.b.play(Act::Recover, pause / haste, 0);
                }
            }
            Act::Recover | Act::Stagger | Act::Echo if a.done() => {
                if a.act == Act::Stagger {
                    f.poise = f.poise_max;
                }
                f.b.play(Act::Idle, 0., 0);
                let delay = match f.kind {
                    ARCHER => 1.3,
                    SEER => 1.34,
                    HOUND => 1.03,
                    MAUL => 0.91,
                    ABBOT..=REGENT => 0.14,
                    REVENANT => 0.055,
                    DUELIST => 0.41,
                    _ => 0.78,
                };
                let variance = if f.kind == REVENANT { 0.09 } else { 0.41 };
                f.cd = (delay + self.random() * variance) / haste;
            }
            _ => {}
        }
        self.foes[i] = f;
    }
    fn enemy_attack(&mut self, i: usize, f: Foe) {
        use Pattern::*;
        let p = f.b.p;
        let d = f.b.dir;
        let origin = i + 1;
        self.fx(
            Fx::Strike,
            origin,
            p,
            d,
            f.pattern as u8 as f32,
            f.range,
            f.arc,
        );
        let power = f.power;
        match f.pattern {
            Arrow => self.shoot(Bolt::Arrow, origin, p, d, power, 13.7),
            Fan | Orbs | Spiral => {
                let (n, spread, speed, kind) = match f.pattern {
                    Fan => (if f.boss() { 7 } else { 3 }, f.arc, 11.8, Bolt::Flame),
                    Orbs => (
                        if f.enraged { 5 } else { 3 },
                        0.56,
                        8.2,
                        if f.boss() { Bolt::Comet } else { Bolt::Orb },
                    ),
                    _ => (if f.enraged { 20 } else { 14 }, PI, 9.8, Bolt::Flame),
                };
                for k in 0..n {
                    let offset = if f.pattern == Spiral {
                        TAU * k as f32 / n as f32
                    } else {
                        (k as f32 / (n - 1) as f32 - 0.5) * spread * 2.
                    };
                    self.shoot(kind, origin, p, d.rot(offset), power, speed);
                }
            }
            Summon => {
                let active = self.foes.iter().filter(|x| x.alive() && x.enemy()).count();
                if active < 5 {
                    for side in [-1., 1.] {
                        let p = p + d.side() * (3.1 * side);
                        let kind = match f.kind {
                            WIDOW => HOUND,
                            ABBOT => GUARDIAN,
                            _ => {
                                if side < 0. {
                                    DUELIST
                                } else {
                                    ARCHER
                                }
                            }
                        };
                        let id = self.spawn(kind, p, 0.82, f.power / 21., false);
                        if id > 0 {
                            self.fx(Fx::Spawn, id, p, V::ZERO, kind as f32, 0., 0.);
                        }
                    }
                }
            }
            Rain | Siphon | Rush => {}
            Slash | Nova | Riposte | Crush | Cleave => {
                if f.pattern == Nova && f.enraged {
                    for i in 0..8 {
                        self.shoot(
                            Bolt::Flame,
                            origin,
                            p,
                            d.rot(PI * 0.25 * i as f32),
                            power * 0.8,
                            8.7,
                        );
                    }
                }
                let diff = self.hero.b.p - p;
                if diff.len() < f.range + HERO_RADIUS
                    && diff.norm().dot(d) >= f.arc.cos()
                    && !self.intercept(p, self.hero.b.p, -0.1)
                {
                    self.hurt(
                        origin,
                        power * (if f.pattern == Crush { 1.15 } else { 1. }),
                        diff.norm(),
                        f.pattern == Nova || f.pattern == Cleave,
                        false,
                    );
                }
            }
        }
    }
}

use crate::orders::Role;
use crate::player::Hero;
use crate::types::*;
use std::f32::consts::PI;

pub struct Sim {
    pub time: f32,
    pub bounds: V,
    pub seed: u32,
    pub next_id: u32,
    pub stats: [f32; STAT_COUNT],
    pub perks: u32,
    pub hero: Hero,
    pub foes: Vec<Foe>,
    pub maze: crate::maze::Labyrinth,
    pub revenant: crate::revenant::Revenant,
    pub objects: Vec<Obstacle>,
    pub shots: Vec<Shot>,
    pub zones: Vec<Zone>,
    pub events: Vec<Event>,
    pub ghost: Option<Ghost>,
    pub history: Vec<Hit>,
    pub replay: Vec<Hit>,
    pub start_lock: f32,
    pub freeze: f32,
    pub pressure: f32,
    pub speed: f32,
}
impl Sim {
    pub fn new(seed: u32, rx: f32, rz: f32, z: f32) -> Self {
        Self {
            time: 0.,
            bounds: v(rx, rz),
            seed: seed.max(1),
            next_id: 0,
            stats: DEFAULT_STATS,
            perks: 0,
            hero: Hero::new(z),
            foes: Vec::with_capacity(LIMIT),
            maze: crate::maze::Labyrinth::new(),
            revenant: crate::revenant::Revenant::new(0, 0, 0),
            objects: Vec::new(),
            shots: Vec::with_capacity(64),
            zones: Vec::with_capacity(40),
            events: Vec::with_capacity(128),
            ghost: None,
            history: Vec::with_capacity(8),
            replay: Vec::with_capacity(8),
            start_lock: 0.,
            freeze: 0.,
            pressure: 0.,
            speed: 1.,
        }
    }
    pub fn perk(&self, bit: u32) -> bool {
        self.perks & (1 << bit) != 0
    }
    pub fn random(&mut self) -> f32 {
        let mut x = self.seed;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        self.seed = x;
        (x >> 8) as f32 * (1. / 16777216.)
    }
    #[allow(clippy::too_many_arguments)] // Fixed-width WebAssembly event record.
    pub fn fx(&mut self, ty: Fx, id: usize, pos: V, dir: V, a: f32, b: f32, c: f32) {
        if self.events.len() < 512 {
            self.events.push(Event {
                ty,
                id,
                pos,
                dir,
                a,
                b,
                c,
            });
        }
    }
    pub fn player_fx(&mut self, ty: Fx, a: f32, b: f32) {
        self.fx(ty, 0, self.hero.b.p, self.hero.b.dir, a, b, 0.);
    }
    pub fn step(&mut self, input: Input) {
        if self.hero.b.hp <= 0. {
            self.hero.b.tick();
            self.hero.b.p = self.confine(self.hero.b.p, HERO_RADIUS);
            return;
        }
        self.hero.buffer(input);
        if self.freeze > 0. {
            dec(&mut self.freeze);
            return;
        }
        self.time += DT;
        dec(&mut self.pressure);
        dec(&mut self.start_lock);
        self.hero.b.tick();
        self.update_player(input);
        self.update_ghost();
        if self.start_lock <= 0. {
            for i in 0..self.foes.len() {
                self.update_foe(i);
            }
        }
        // The entry grace only delays enemies. Fired arrows, fields and
        // aftershocks must run on the same timeline as the caster.
        self.update_shots();
        self.update_zones();
        self.resolve();
    }
    pub fn confine(&self, p: V, r: f32) -> V {
        let b = self.bounds - v(r, r);
        let mut q = self
            .maze
            .resolve(v(p.x.clamp(-b.x, b.x), p.z.clamp(-b.z, b.z)), r);
        for o in &self.objects {
            let diff = q - o.p;
            if diff.sq() < (r + o.r) * (r + o.r) {
                let d = if diff.sq() < 0.00001 {
                    V::NORTH
                } else {
                    diff.norm()
                };
                q = o.p + d * (r + o.r);
            }
        }
        v(q.x.clamp(-b.x, b.x), q.z.clamp(-b.z, b.z))
    }
    pub fn intercept(&self, a: V, b: V, r: f32) -> bool {
        let d = b - a;
        self.maze.cast(a, b, r)
            || self.objects.iter().any(|o| {
                let t = ((o.p - a).dot(d) / d.sq().max(0.00001)).clamp(0., 1.);
                (a + d * t - o.p).sq() < (o.r + r).powi(2)
            })
    }
    fn resolve(&mut self) {
        let phase = self.hero.b.height > 0.65
            || (self.hero.b.anim.act == Act::Dodge && (self.perk(4) || self.shrouded()));
        let mut p = self.hero.b.p;
        let n = self.foes.len();
        for i in 0..n {
            let f = self.foes[i];
            if !f.alive() {
                self.foes[i].b.p = self.confine(f.b.p, f.radius);
                continue;
            }
            let mut q = f.b.p;
            if !phase {
                let overlap = q - p;
                let r = f.radius + HERO_RADIUS;
                if overlap.sq() < r * r {
                    let push = if overlap.sq() > 0.000001 {
                        overlap.norm() * (r - overlap.len())
                    } else {
                        V::NORTH * r
                    };
                    let mass = if !f.enemy() {
                        1.
                    } else if f.boss() || f.kind == MAUL {
                        0.78
                    } else {
                        0.48
                    };
                    p += -push * mass;
                    q += push * (1. - mass);
                }
            }
            if f.enemy() {
                for (j, other) in self.foes.iter().enumerate() {
                    if i == j || !other.alive() {
                        continue;
                    }
                    let diff = q - other.b.p;
                    let r = other.radius + f.radius + 0.06;
                    if diff.sq() < r * r {
                        let d = if diff.sq() < 0.00001 {
                            f.b.dir
                        } else {
                            diff.norm()
                        };
                        q += d * ((r - diff.len()) * if f.boss() { 0.2 } else { 0.6 });
                    }
                }
            }
            self.foes[i].b.p = self.confine(q, f.radius);
        }
        self.hero.b.p = self.confine(p, HERO_RADIUS);
    }
    pub fn nearest(&self, p: V, d: V, r: f32, exclude: usize) -> Option<usize> {
        let mut best = f32::INFINITY;
        let mut target = None;
        for (i, f) in self.foes.iter().enumerate() {
            if !f.alive() || i == exclude {
                continue;
            }
            let diff = f.b.p - p;
            let dist = diff.len();
            if dist > r + f.radius {
                continue;
            }
            let bias = if f.kind == URN { 3.2 } else { 0. };
            let score = dist + (1. - diff.norm().dot(d)) * 2.9 + bias;
            if score < best && !self.intercept(p, f.b.p, -0.08) {
                best = score;
                target = Some(i)
            }
        }
        target
    }
    pub fn heal(&mut self, amount: f32) {
        let b = &mut self.hero.b;
        if b.hp <= 0. || b.hp >= b.max {
            return;
        }
        let add = amount.min(b.max - b.hp);
        b.hp += add;
        if add > 1.2 {
            self.player_fx(Fx::Heal, add, 0.);
        }
    }
    pub fn focus(&mut self, amount: f32) {
        let mult = if self.perk(19) && self.hero.b.hp < self.hero.b.max * 0.5 {
            1.8
        } else {
            1.
        };
        self.hero.focus = (self.hero.focus + amount * scale(self.stats[FOCUS]) * mult).min(100.);
    }
    pub fn damage_foe(
        &mut self,
        i: usize,
        mut dmg: f32,
        poise: f32,
        dir: V,
        push: f32,
        style: u8,
    ) -> bool {
        let mut f = self.foes[i];
        if !f.alive() {
            return false;
        }
        if f.b.anim.act == Act::Stagger {
            dmg *= if self.perk(2) { 1.55 } else { 1.24 };
        }
        if f.boss() && f.b.anim.act == Act::Echo {
            dmg *= 0.15;
        }
        if f.mark > 0. {
            dmg *= 1.3;
        }
        let crit = style != 5 && style != 6 && self.random() * 100. < self.stats[CRIT];
        if crit {
            dmg *= self.stats[CRIT_DAMAGE] * 0.01;
        }
        if f.enemy()
            && self
                .foes
                .iter()
                .any(|ward| ward.kind == BEACON && ward.alive())
        {
            dmg *= 0.55;
        }
        dmg = dmg.round().max(1.);
        if f.kind != DUMMY {
            f.b.hp = (f.b.hp - dmg).max(0.);
        }
        f.b.flash = 1.;
        self.fx(
            Fx::Damage,
            i + 1,
            f.b.p,
            dir,
            dmg,
            style as f32,
            crit as u8 as f32,
        );
        if f.kind != URN && style != 5 {
            self.heal(dmg * self.stats[STEAL] * 0.01);
            self.hero.streak += 1;
            self.hero.streak_timer = 2.8;
            if self.perk(12) && self.hero.streak % 3 == 0 && style != 6 {
                if let Some(j) = self.nearest(f.b.p, V::ZERO, 6.5, i) {
                    self.fx(Fx::Chain, j + 1, f.b.p, self.foes[j].b.p, 0., 0., 0.);
                    self.damage_foe(j, self.stats[DAMAGE] * 1.1, 15., dir, 1., 6);
                }
            }
        }
        if !f.alive() {
            f.b.vel = V::ZERO;
            f.b.push = dir * push;
            f.b.play(Act::Die, 1., 0);
            self.fx(
                Fx::Kill,
                i + 1,
                f.b.p,
                dir,
                f.kind as f32,
                f.elite as u8 as f32,
                style as f32,
            );
            if f.enemy() {
                self.focus(6.);
                if self.perk(16) {
                    self.heal(3.);
                }
                if self.perk(24) {
                    self.zone(Area::Shards, 0, f.b.p, 3.4, self.stats[DAMAGE] * 1.35, 0.38);
                }
            }
            if f.kind == URN {
                self.zone(Area::Shards, 0, f.b.p, 3.7, self.stats[DAMAGE] * 2.2, 0.28);
            }
            if f.kind == BEACON {
                self.heal(14.);
                self.focus(30.);
            }
        } else if f.enemy() || f.kind == DUMMY {
            if !matches!(f.b.anim.act, Act::Stagger | Act::Echo) {
                f.poise = (f.poise - poise * scale(self.stats[STAGGER])).max(0.);
                if f.poise <= 0. {
                    f.b.play(Act::Stagger, if f.boss() { 1.32 } else { 1.18 }, 0);
                    f.b.vel = V::ZERO;
                    f.cd = 0.5;
                    self.fx(Fx::Shatter, i + 1, f.b.p, dir, 0., 0., 0.);
                    self.focus(9.);
                }
            }
            if !f.boss() && f.kind != DUMMY {
                f.b.push += dir * (push * if f.kind == MAUL { 0.45 } else { 1. });
            }
            if self.perk(13) && (style == 1 || style == 2) {
                f.burn = 3.25;
            }
            if self.perk(20) && style == 2 {
                f.slow = 3.;
            }
        }
        self.foes[i] = f;
        true
    }
    pub fn strike(&mut self, h: Hit, ghost: bool) -> usize {
        let mut count = 0;
        let clearance = if h.strict_cover { 0. } else { -0.12 };
        for i in 0..self.foes.len() {
            let f = self.foes[i];
            if !f.alive() {
                continue;
            }
            let diff = f.b.p - h.p;
            let dist = diff.len();
            if dist > h.range + f.radius {
                continue;
            }
            if h.payload == Payload::Crossing {
                if diff.dot(h.dir.side()).abs() > 0.92 + f.radius {
                    continue;
                }
            } else if dist > 0.001
                && h.dir.dot(diff.norm()) < (h.arc + (f.radius / dist).min(0.6)).min(PI).cos()
            {
                continue;
            }
            if self.intercept(h.p, f.b.p, clearance) {
                continue;
            }
            let style = if ghost { 3 } else { h.style };
            let mut mult = if self.perk(22) && dist > 2.9 {
                1.28
            } else {
                1.
            };
            if !ghost {
                match self.role() {
                    Role::Assassin if h.style != 2 && diff.norm().dot(f.b.dir) > 0.35 => {
                        mult *= 1.65
                    }
                    Role::Lancer if h.style <= 1 && dist > 2.8 => mult *= 1.4,
                    _ => {}
                }
            }
            if self.damage_foe(i, h.damage * mult, h.poise, diff.norm(), h.push, style) {
                count += 1;
                if h.style == 4 && self.role() == Role::Warrior && self.stats[0] == 1. {
                    self.mark(i);
                }
                if !ghost && self.role() == Role::Assassin && style == 1 && h.combo == 2 {
                    self.foes[i].burn = 3.25;
                }
            }
        }
        if count > 0 && !ghost {
            self.freeze = if h.style == 0 { 0.024 } else { 0.048 };
            self.reward_contact(h.style, h.combo, count);
        }
        count
    }
    pub fn shoot(&mut self, kind: Bolt, origin: usize, pos: V, dir: V, power: f32, speed: f32) {
        if self.shots.len() >= 128 {
            return;
        }
        let (size, life) = match kind {
            Bolt::Wave => (0.85, 0.58),
            Bolt::Needle => (0.24, 1.4),
            Bolt::Arrow => (0.18, 3.),
            Bolt::Orb => (0.32, 3.5),
            Bolt::Comet => (0.43, 4.),
            Bolt::PlayerArrow => (0.13, 1.05),
            Bolt::Pierce => (0.20, 1.12),
            Bolt::Javelin => (0.25, 0.91),
            _ => (0.27, 3.8),
        };
        self.next_id += 1;
        self.shots.push(Shot {
            id: self.next_id,
            kind,
            origin,
            pos,
            dir,
            speed,
            age: 0.,
            life,
            size,
            power,
            touched: 0,
            volley: 0,
            impact: None,
        });
        self.fx(Fx::Shot, origin, pos, dir, kind as u8 as f32, 0., 0.);
    }
    fn update_shots(&mut self) {
        for idx in (0..self.shots.len()).rev() {
            let mut s = self.shots[idx];
            s.age += DT;
            // Only hostile comets curve. Even a dodge needle keeps its
            // launch direction when a foe crosses the edge of the shot.
            if s.kind == Bolt::Comet && s.age < 1.4 {
                s.dir = s.dir.toward((self.hero.b.p - s.pos).norm(), 0.028);
            }
            let start = s.pos;
            s.pos += s.dir * (DT * s.speed);
            // Sweep thin cover along the whole step. A charged projectile
            // can travel much farther than its radius between snapshots.
            let mut spent = s.age >= s.life
                || self.intercept(start, s.pos, s.size * 0.7)
                || s.pos.x.abs() > self.bounds.x + 0.5
                || s.pos.z.abs() > self.bounds.z + 0.5;
            if !spent && s.friendly() {
                for j in 0..self.foes.len() {
                    let f = self.foes[j];
                    if !f.alive() || s.touched & (1 << j) != 0 {
                        continue;
                    }
                    let radius = s.size + f.radius + if s.impact.is_some() { 0. } else { 0.12 };
                    if (f.b.p - s.pos).sq() < radius * radius && !self.intercept(s.pos, f.b.p, 0.) {
                        self.projectile_contact(j, s);
                        s.touched |= 1 << j;
                        if !matches!(s.kind, Bolt::Wave | Bolt::Pierce | Bolt::Javelin) {
                            spent = true;
                            break;
                        }
                    }
                }
                // Each volley has one damage budget per foe, including any piercing paths.
                // Propagate only fresh contacts, including to waves already
                // advanced in this tick. Shot order changes on swap_remove.
                if s.volley != 0 && s.touched != self.shots[idx].touched {
                    for other in &mut self.shots {
                        if other.volley == s.volley {
                            other.touched |= s.touched;
                        }
                    }
                }
            } else if !spent && (s.pos - self.hero.b.p).sq() < (HERO_RADIUS + s.size).powi(2) {
                let parried = self.hurt(s.origin, s.power, s.dir, false, true);
                if parried {
                    // Return fire along the shield facing. The shooter
                    // may have sidestepped or died since firing.
                    let dir = self.hero.b.dir;
                    self.shoot(Bolt::Reflected, 0, s.pos, dir, s.power * 2.8, 22.);
                }
                spent = true;
            }
            if spent {
                self.shots.swap_remove(idx);
                self.fx(
                    Fx::Burst,
                    s.origin,
                    s.pos,
                    s.dir,
                    0.48,
                    s.kind as u8 as f32,
                    1.,
                );
            } else {
                self.shots[idx] = s;
            }
        }
    }
    pub fn zone(&mut self, kind: Area, origin: usize, pos: V, radius: f32, power: f32, delay: f32) {
        if self.zones.len() >= 100 {
            return;
        }
        self.next_id += 1;
        self.zones.push(Zone {
            id: self.next_id,
            kind,
            origin,
            pos,
            radius,
            power,
            delay,
            timer: delay,
            strict_cover: false,
        });
    }
    fn update_zones(&mut self) {
        for i in (0..self.zones.len()).rev() {
            self.zones[i].timer -= DT;
            if self.zones[i].timer > 0. {
                continue;
            }
            let a = self.zones.swap_remove(i);
            let d = self.hero.b.p - a.pos;
            self.fx(
                Fx::Burst,
                a.origin,
                a.pos,
                V::ZERO,
                a.radius,
                a.kind as u8 as f32,
                0.,
            );
            match a.kind {
                Area::Echo | Area::Shards => {
                    self.strike(
                        Hit {
                            p: a.pos,
                            dir: V::NORTH,
                            range: a.radius,
                            arc: PI,
                            damage: a.power,
                            poise: 28.,
                            push: 3.,
                            style: 3,
                            combo: 0,
                            strict_cover: a.strict_cover,
                            payload: Payload::Melee,
                        },
                        true,
                    );
                }
                Area::Mend => {
                    if d.len() < a.radius
                        && (!a.strict_cover || !self.intercept(a.pos, self.hero.b.p, 0.))
                    {
                        self.heal(a.power);
                    }
                }
                _ => {
                    if d.len() < a.radius + 0.18 {
                        self.hurt(a.origin, a.power, d.norm(), true, false);
                    }
                }
            }
        }
    }
}

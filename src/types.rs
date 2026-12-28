use std::ops::{Add, AddAssign, Mul, Neg, Sub};

pub const DT: f32 = 1.0 / 90.0;
pub const LIMIT: usize = 40;
pub const HERO_RADIUS: f32 = 0.40;

#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct V {
    pub x: f32,
    pub z: f32,
}
pub const fn v(x: f32, z: f32) -> V {
    V { x, z }
}
impl V {
    pub const ZERO: Self = v(0., 0.);
    pub const NORTH: Self = v(0., -1.);
    pub fn sq(self) -> f32 {
        self.dot(self)
    }
    pub fn len(self) -> f32 {
        self.sq().sqrt()
    }
    pub fn norm(self) -> Self {
        self * (1. / self.len().max(0.00001))
    }
    pub fn dot(self, b: Self) -> f32 {
        self.x * b.x + self.z * b.z
    }
    pub fn side(self) -> Self {
        v(-self.z, self.x)
    }
    pub fn rot(self, a: f32) -> Self {
        let (s, c) = a.sin_cos();
        self * c + self.side() * s
    }
    pub fn toward(self, d: Self, t: f32) -> Self {
        (self * (1. - t) + d * t).norm()
    }
    pub fn near_angle(self, d: Self) -> f32 {
        self.side().dot(d).atan2(self.dot(d))
    }
}
impl Add for V {
    type Output = Self;
    fn add(self, b: Self) -> Self {
        v(self.x + b.x, self.z + b.z)
    }
}
impl AddAssign for V {
    fn add_assign(&mut self, b: Self) {
        *self = *self + b;
    }
}
impl Sub for V {
    type Output = Self;
    fn sub(self, b: Self) -> Self {
        v(self.x - b.x, self.z - b.z)
    }
}
impl Mul<f32> for V {
    type Output = Self;
    fn mul(self, t: f32) -> Self {
        v(self.x * t, self.z * t)
    }
}
impl Neg for V {
    type Output = Self;
    fn neg(self) -> Self {
        self * (-1.)
    }
}
pub fn dec(a: &mut f32) {
    *a = (*a - DT).max(0.);
}
pub fn scale(x: f32) -> f32 {
    1. + x * 0.01
}

#[derive(Default, Clone, Copy)]
pub struct Input {
    pub dir: V,
    pub aim: V,
    pub buttons: u32,
    pub camera: V,
}
impl Input {
    pub fn pressed(self, mask: u32) -> bool {
        self.buttons & mask != 0
    }
}
pub const LIGHT: u32 = 1;
pub const HEAVY: u32 = 2;
pub const GUARD: u32 = 4;
pub const DODGE: u32 = 8;
pub const LEAP: u32 = 16;
pub const ECHO: u32 = 32;
pub const DRINK: u32 = 64;
pub const SPRINT: u32 = 128;
pub const SKILL: u32 = 256;
pub const POWER: u32 = 512;

#[derive(Debug, Default, Copy, Clone, PartialEq, Eq)]
#[repr(u8)]
pub enum Act {
    #[default]
    Idle,
    Light,
    Heavy,
    Charge,
    Guard,
    Parry,
    Dodge,
    Leap,
    Echo,
    Stagger,
    Die,
    Windup,
    Attack,
    Recover,
    Cast,
    Drink,
    Sprint,
}
#[derive(Default, Debug, Clone, Copy)]
pub struct Move {
    pub act: Act,
    pub elapsed: f32,
    pub duration: f32,
    pub combo: u8,
}
impl Move {
    pub fn new(act: Act, duration: f32, combo: u8) -> Self {
        Self {
            act,
            elapsed: 0.,
            duration,
            combo,
        }
    }
    pub fn phase(self) -> f32 {
        if self.duration <= 0. {
            0.
        } else {
            (self.elapsed / self.duration).min(1.)
        }
    }
    pub fn done(self) -> bool {
        self.duration > 0. && self.elapsed >= self.duration
    }
    pub fn crosses(self, phase: f32) -> bool {
        let t = self.duration * phase;
        self.elapsed >= t && self.elapsed - DT < t
    }
}

#[derive(Clone, Copy)]
pub struct Body {
    pub p: V,
    pub dir: V,
    pub vel: V,
    pub push: V,
    pub height: f32,
    pub hp: f32,
    pub max: f32,
    pub flash: f32,
    pub anim: Move,
}
impl Body {
    pub fn new(p: V, hp: f32) -> Self {
        Self {
            p,
            dir: V::NORTH,
            vel: V::ZERO,
            push: V::ZERO,
            height: 0.,
            hp,
            max: hp,
            flash: 0.,
            anim: Move::default(),
        }
    }
    pub fn play(&mut self, a: Act, d: f32, c: u8) {
        self.anim = Move::new(a, d, c);
    }
    pub fn tick(&mut self) {
        self.anim.elapsed += DT;
        self.p += self.push * DT;
        self.push = self.push * (1. - DT * 10.);
        self.flash = (self.flash - DT * 6.).max(0.);
    }
    pub fn turn(&mut self, d: V, r: f32) {
        if d.sq() > 0.01 {
            self.dir = self.dir.rot(self.dir.near_angle(d).clamp(-r * DT, r * DT));
        }
    }
    pub fn accelerate(&mut self, d: V, c: f32) {
        self.vel += (d - self.vel) * (c * DT).min(1.);
        self.p += self.vel * DT;
    }
}
pub const GUARDIAN: usize = 1;
pub const HOUND: usize = 2;
pub const ARCHER: usize = 3;
pub const MAUL: usize = 4;
pub const SEER: usize = 5;
pub const DUELIST: usize = 6;
pub const ABBOT: usize = 7;
pub const WIDOW: usize = 8;
pub const REGENT: usize = 9;
pub const URN: usize = 10;
pub const DUMMY: usize = 11;
pub const BEACON: usize = 12;
pub const REVENANT: usize = 13;

#[derive(Clone, Copy, Default, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum Pattern {
    #[default]
    Slash,
    Rush,
    Arrow,
    Crush,
    Orbs,
    Riposte,
    Nova,
    Rain,
    Fan,
    Summon,
    Spiral,
    Cleave,
    Siphon,
}

#[derive(Clone, Copy)]
pub struct Foe {
    pub b: Body,
    pub kind: usize,
    pub elite: bool,
    pub radius: f32,
    pub power: f32,
    pub pace: f32,
    pub poise: f32,
    pub poise_max: f32,
    pub cd: f32,
    pub sequence: u32,
    pub enraged: bool,
    pub pattern: Pattern,
    pub range: f32,
    pub arc: f32,
    pub target: V,
    pub side: f32,
    pub burn: f32,
    pub burn_clock: f32,
    pub slow: f32,
    pub mark: f32,
    pub flank: f32,
    pub rethink: f32,
}
impl Foe {
    pub fn alive(&self) -> bool {
        self.b.hp > 0.
    }
    pub fn boss(&self) -> bool {
        matches!(self.kind, ABBOT..=REGENT | REVENANT)
    }
    pub fn enemy(&self) -> bool {
        self.kind < URN || self.kind == REVENANT
    }
}

#[derive(Clone, Copy)]
pub struct Obstacle {
    pub p: V,
    pub r: f32,
}
#[derive(Debug, Clone, Copy)]
pub struct Hit {
    pub p: V,
    pub dir: V,
    pub range: f32,
    pub arc: f32,
    pub damage: f32,
    pub poise: f32,
    pub push: f32,
    pub style: u8,
    pub combo: u8,
    pub strict_cover: bool,
    pub payload: Payload,
}
// An Echo retains the original delivery method independently of the player's
// current charge, power and equipment. Radial zone impacts are plain strikes.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Payload {
    Melee,
    Crossing,
    Arrow,
    Pierce,
    Scatter,
    Pinion,
    Venom,
    Javelin,
}
#[derive(Clone, Copy)]
pub struct Ghost {
    pub b: Body,
    pub hit: Hit,
    pub life: f32,
    pub index: usize,
    pub count: usize,
}
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[repr(u8)]
pub enum Bolt {
    Arrow,
    Orb,
    Wave,
    Needle,
    Reflected,
    Flame,
    Comet,
    PlayerArrow,
    Pierce,
    Javelin,
}
#[derive(Clone, Copy)]
pub struct Impact {
    pub payload: Payload,
    pub style: u8,
    pub combo: u8,
    pub poise: f32,
}
#[derive(Clone, Copy)]
pub struct Shot {
    pub id: u32,
    pub kind: Bolt,
    pub origin: usize,
    pub pos: V,
    pub dir: V,
    pub speed: f32,
    pub age: f32,
    pub life: f32,
    pub size: f32,
    pub power: f32,
    pub touched: u64,
    // Zero for independent shots. Internal state, never part of the wire snapshot.
    pub volley: u32,
    pub impact: Option<Impact>,
}
impl Shot {
    pub fn friendly(&self) -> bool {
        matches!(
            self.kind,
            Bolt::Wave
                | Bolt::Needle
                | Bolt::Reflected
                | Bolt::PlayerArrow
                | Bolt::Pierce
                | Bolt::Javelin
        )
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[repr(u8)]
pub enum Area {
    Smite,
    Quake,
    Echo,
    Shards,
    Mend,
    Rot,
    Rift,
}
#[derive(Clone, Copy)]
pub struct Zone {
    pub id: u32,
    pub kind: Area,
    pub origin: usize,
    pub pos: V,
    pub radius: f32,
    pub power: f32,
    pub delay: f32,
    pub timer: f32,
    pub strict_cover: bool,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[repr(u8)]
pub enum Fx {
    Swing,
    Damage,
    Kill,
    Hurt,
    Block,
    Parry,
    Dodge,
    Heal,
    Shatter,
    Wind,
    Strike,
    Shot,
    Burst,
    Echo,
    Endure,
    Break,
    Phase,
    Chain,
    Skill,
    Empty,
    Rebound,
    Evade,
    Spawn,
    Mark,
}
#[derive(Clone, Copy)]
pub struct Event {
    pub ty: Fx,
    pub pos: V,
    pub dir: V,
    pub id: usize,
    pub a: f32,
    pub b: f32,
    pub c: f32,
}

pub const DAMAGE: usize = 2;
pub const ARMOR: usize = 3;
pub const HASTE: usize = 4;
pub const CRIT: usize = 5;
pub const CRIT_DAMAGE: usize = 6;
pub const STAMINA: usize = 7;
pub const REGEN: usize = 8;
pub const SPEED: usize = 9;
pub const STAGGER: usize = 10;
pub const DODGE_DISCOUNT: usize = 11;
pub const PARRY: usize = 12;
pub const LEAP_BONUS: usize = 13;
pub const ECHO_BONUS: usize = 14;
pub const FOCUS: usize = 15;
pub const FLASK: usize = 16;
pub const STEAL: usize = 17;
pub const THORNS: usize = 18;
pub const ROLE: usize = 19;
pub const STAT_COUNT: usize = ROLE + 1;
pub const DEFAULT_STATS: [f32; STAT_COUNT] = [
    0., 100., 22., 0., 0., 6., 160., 100., 22., 6., 0., 0., 0., 0., 0., 0., 40., 0., 0., 0.,
];

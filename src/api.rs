//! WebAssembly boundary. One borrowed arena per browser instance, one contiguous
//! f32 snapshot read by JS immediately after snapshot(). Never retain a pointer
//! across a subsequent call into WebAssembly.
use crate::{sim::Sim, types::*};
use std::cell::RefCell;

thread_local! {
    static GAME:RefCell<Sim>=RefCell::new(Sim::new(1,13.,15.,10.));
    static SNAPSHOT:RefCell<Vec<f32>>=RefCell::new(Vec::with_capacity(8192));
}
fn game<T>(f: impl FnOnce(&mut Sim) -> T) -> T {
    GAME.with(|g| f(&mut g.borrow_mut()))
}
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
pub extern "C" fn reset(seed: u32, rx: f32, rz: f32, z: f32, pace: f32) {
    game(|g| {
        *g = Sim::new(seed, rx.max(4.), rz.max(4.), z);
        g.speed = pace.clamp(0.5, 2.);
    });
}
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
pub extern "C" fn stat(id: usize, value: f32) {
    game(|g| {
        if id < g.stats.len() && value.is_finite() {
            g.stats[id] = value;
        }
    });
}
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
pub extern "C" fn vitals(mask: u32, hp: f32, energy: f32, flasks: u32) {
    game(|g| {
        g.perks = mask;
        let h = &mut g.hero;
        h.b.max = g.stats[1];
        h.b.hp = hp.clamp(0., h.b.max);
        h.stamina = g.stats[STAMINA];
        h.focus = energy.clamp(0., 100.);
        h.flasks = flasks;
    });
}
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
pub extern "C" fn pillar(x: f32, z: f32, r: f32) {
    game(|g| g.objects.push(Obstacle { p: v(x, z), r }));
}
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
pub extern "C" fn wall(x: f32, z: f32, hx: f32, hz: f32) {
    game(|g| {
        g.maze.walls.push(crate::maze::Wall {
            p: v(x, z),
            half: v(hx, hz),
        })
    });
}
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
pub extern "C" fn revenant(weapon: u32, moves: u32, count: u32, role: u32) {
    game(|g| g.revenant = crate::revenant::Revenant::for_role(weapon, moves, count, role));
}
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
pub extern "C" fn spawn(kind: usize, x: f32, z: f32, hp: f32, power: f32, elite: u32) -> usize {
    game(|g| g.spawn(kind, v(x, z), hp, power, elite != 0))
}
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
pub extern "C" fn hazard(kind: u32, x: f32, z: f32, r: f32, power: f32, delay: f32) {
    game(|g| {
        g.zone(
            match kind {
                1 => Area::Mend,
                2 => Area::Rift,
                _ => Area::Rot,
            },
            0,
            v(x, z),
            r,
            power,
            delay.max(DT),
        )
    });
}
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
pub extern "C" fn control(id: u32, a: f32, b: f32) {
    game(|g| match id {
        0 => {
            g.hero.b.p = g.confine(v(a, b), HERO_RADIUS);
            g.hero.b.vel = V::ZERO;
        }
        1 => {
            g.heal(a);
            g.focus(b);
        }
        2 => g.start_lock = a,
        5 => g.maze.route(),
        3 => {
            g.shots.clear();
            g.zones.clear();
            g.ghost = None;
            g.hero.invul = 1.;
        }
        4 => {
            g.hero.leap_cd = 0.;
            g.hero.skill_cd = 0.;
            g.hero.power_cd = 0.;
            g.hero.stamina = g.stats[STAMINA];
        }
        _ => {}
    });
}
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
pub extern "C" fn step(
    mx: f32,
    mz: f32,
    dx: f32,
    dz: f32,
    buttons: u32,
    camera_x: f32,
    camera_z: f32,
) {
    let mut dir = v(mx, mz);
    if dir.sq() > 1. {
        dir = dir.norm();
    }
    let mut aim = v(dx, dz);
    if !aim.sq().is_finite() || aim.sq() < 0.001 {
        aim = V::NORTH;
    }
    let mut camera = v(camera_x, camera_z);
    if !camera.sq().is_finite() || camera.sq() < 0.001 {
        camera = aim;
    }
    game(|g| {
        g.step(Input {
            dir,
            aim: aim.norm(),
            buttons,
            camera: camera.norm(),
        })
    });
}
fn push_body(out: &mut Vec<f32>, b: Body) {
    let a = b.anim;
    out.extend_from_slice(&[
        b.p.x,
        b.p.z,
        b.height,
        b.dir.x,
        b.dir.z,
        b.hp,
        b.max,
        b.vel.x,
        b.vel.z,
        b.flash,
        a.act as u8 as f32,
        if a.act == Act::Guard {
            (a.elapsed / 0.16).min(1.)
        } else {
            a.phase()
        },
        a.combo as f32,
        a.elapsed,
    ]);
}
#[cfg_attr(target_arch = "wasm32", unsafe(no_mangle))]
pub extern "C" fn snapshot() -> *const f32 {
    SNAPSHOT.with(|buf| {
        let mut out = buf.borrow_mut();
        out.clear();
        game(|g| {
            let h = &g.hero;
            out.extend_from_slice(&[
                0.,
                g.time,
                g.foes.len() as f32,
                g.shots.len() as f32,
                g.zones.len() as f32,
                g.events.len() as f32,
                g.ghost.is_some() as u8 as f32,
                g.freeze,
                h.stamina,
                h.focus,
                h.flasks as f32,
                h.invul,
                h.leap_cd,
                h.skill_cd,
                h.roll_cd,
                h.counter,
                h.charge,
                h.streak as f32,
                h.streak_timer,
                g.history.len() as f32,
                h.guard_lock,
                g.start_lock,
                h.power_cd,
                h.power_time,
            ]);
            push_body(&mut out, h.b);
            if let Some(ghost) = g.ghost {
                push_body(&mut out, ghost.b);
            }
            for f in &g.foes {
                push_body(&mut out, f.b);
                out.extend_from_slice(&[
                    f.kind as f32,
                    f.elite as u8 as f32,
                    f.radius,
                    f.poise,
                    f.poise_max,
                    f.enraged as u8 as f32,
                    f.pattern as u8 as f32,
                    f.range,
                    f.arc,
                    f.target.x,
                    f.target.z,
                    f.burn,
                    f.slow,
                    f.mark,
                ]);
            }
            for s in &g.shots {
                out.extend_from_slice(&[
                    s.id as f32,
                    s.kind as u8 as f32,
                    s.pos.x,
                    s.pos.z,
                    s.dir.x,
                    s.dir.z,
                    s.size,
                    s.age,
                    s.speed,
                ]);
            }
            for a in &g.zones {
                out.extend_from_slice(&[
                    a.id as f32,
                    a.kind as u8 as f32,
                    a.pos.x,
                    a.pos.z,
                    a.radius,
                    a.timer,
                    a.delay,
                ]);
            }
            for e in g.events.drain(..) {
                out.extend_from_slice(&[
                    e.ty as u8 as f32,
                    e.id as f32,
                    e.pos.x,
                    e.pos.z,
                    e.dir.x,
                    e.dir.z,
                    e.a,
                    e.b,
                    e.c,
                ]);
            }
        });
        let len = out.len();
        out[0] = len as f32;
        out.as_ptr()
    })
}

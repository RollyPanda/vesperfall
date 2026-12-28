//! Optional mastery arts. The ordinary attack still owns timing, resource
//! costs, cancellation and the one melee hit that Echo will remember.
use crate::{sim::Sim, types::*};
use std::f32::consts::PI;

impl Sim {
    /// Distance to the first solid along a unit ray, with the requested
    /// clearance. Sweep the entire path, even if the landing point is clear.
    pub(super) fn art_reach(&self, start: V, dir: V, range: f32, radius: f32) -> f32 {
        let mut reach = range;
        for (x, d, bound) in [
            (start.x, dir.x, self.bounds.x),
            (start.z, dir.z, self.bounds.z),
        ] {
            if d.abs() > 1e-6 {
                reach = reach.min((bound - radius - d.signum() * x) / d.abs());
            }
        }
        // A knight resting against a wall must still be able to move away.
        // Leave a tiny tolerance for single-precision contact positions.
        let pad = (radius - 0.001).max(0.);
        if !self.maze.walls.is_empty() {
            let end = self.maze.landing(start, start + dir * reach, radius);
            reach = (end - start).len();
        }
        for o in &self.objects {
            let delta = o.p - start;
            let along = delta.dot(dir);
            let chord_sq = (o.r + pad).powi(2) - delta.dot(dir.side()).powi(2);
            if along > 0. && chord_sq > 0. {
                reach = reach.min(along - chord_sq.sqrt());
            }
        }
        reach.max(0.)
    }

    pub fn mastery_art(&mut self, weapon: usize, h: &mut Hit) {
        h.style = 4;
        h.strict_cover = true;
        h.p = self.confine(h.p, HERO_RADIUS);
        h.dir = h.dir.norm();
        if h.dir.sq() < 0.99 {
            h.dir = V::NORTH;
        }
        let first_zone = self.zones.len();
        match weapon {
            0 => self.starstep(h),
            1 => self.prism_fan(h),
            _ => self.faultline(h),
        }
        // Capture cover rules on the cast. Neither unrelated effects nor
        // later equipment changes should alter a delayed hit or its replay.
        for zone in &mut self.zones[first_zone..] {
            zone.strict_cover = true;
        }
    }

    fn starstep(&mut self, h: &mut Hit) {
        let start = h.p;
        let reach = self.art_reach(start, h.dir, 4.8, HERO_RADIUS);
        let end = self.confine(start + h.dir * reach, HERO_RADIUS);
        self.hero.b.p = end;
        self.hero.b.vel = V::ZERO;
        if reach > 0.1 {
            self.fx(Fx::Chain, 0, start, end, 0., 0., 0.);
        }
        self.zone(Area::Echo, 0, start, 2.65, self.stats[DAMAGE] * 1.16, 0.39);
        // Center the sweep on the traversed segment. A clipped step cannot
        // extend the slash through cover. Keep a close cut when cornered.
        h.p = (start + end) * 0.5;
        h.payload = Payload::Crossing;
        h.range = (reach * 0.5 + 1.1).max(2.);
        h.arc = PI;
        h.damage = self.stats[DAMAGE] * 2.08;
        h.poise = 30.;
        h.push = 3.;
    }

    fn prism_fan(&mut self, h: &mut Hit) {
        h.range = 3.35;
        h.arc = 0.88;
        h.damage = self.stats[DAMAGE] * 0.95;
        h.poise = 10.;
        h.push = 2.;
        let first = self.shots.len();
        // Keep the aimed wave if the projectile pool is nearly full.
        for i in [0, -1, 1, -2, 2] {
            let dir = h.dir.rot(i as f32 * 0.24);
            self.shoot(Bolt::Wave, 0, h.p, dir, self.stats[DAMAGE] * 0.96, 20.);
        }
        // The first wave's unique ID groups only this cast's shots, even
        // when the projectile pool fills halfway through.
        if let Some(wave) = self.shots.get(first) {
            let volley = wave.id;
            for shot in &mut self.shots[first..] {
                shot.volley = volley;
                shot.size = 0.48;
            }
        }
    }

    fn faultline(&mut self, h: &mut Hit) {
        h.range = 3.15;
        h.arc = 1.06;
        h.damage = self.stats[DAMAGE] * 1.75;
        h.poise = 56.;
        h.push = 4.;
        let reach = self.art_reach(h.p, h.dir, 8.4, 0.15);
        for (i, distance) in [1.8, 4., 6.2, 8.4].into_iter().enumerate() {
            if distance > reach {
                break;
            }
            self.zone(
                Area::Shards,
                0,
                h.p + h.dir * distance,
                1.36,
                self.stats[DAMAGE] * 0.76,
                0.17 + i as f32 * 0.16,
            );
        }
    }
}

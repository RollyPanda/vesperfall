//! Obstacle queries and routing for the optional Hollow Ways. The navigation
//! table is built once at room creation. No path searches occur in the hot loop.
use crate::types::*;

#[derive(Clone, Copy, Debug)]
pub struct Wall {
    pub p: V,
    pub half: V,
}
impl Wall {
    pub fn push(&self, p: V, r: f32) -> V {
        let d = p - self.p;
        let radius = self.half + v(r, r);
        let x = radius.x - d.x.abs();
        let z = radius.z - d.z.abs();
        if x <= 0. || z <= 0. {
            p
        } else if x < z {
            v(p.x + d.x.signum() * x, p.z)
        } else {
            v(p.x, p.z + d.z.signum() * z)
        }
    }
    // Interval of a segment contained in the expanded wall. Parallel components
    // use an open interval so a character may slide along a face.
    pub fn cast(&self, a: V, b: V, r: f32) -> Option<f32> {
        let origin = a - self.p;
        let delta = b - a;
        let mut near = 0.0f32;
        let mut far = 1.0f32;
        for (x, d, s) in [
            (origin.x, delta.x, self.half.x + r),
            (origin.z, delta.z, self.half.z + r),
        ] {
            if d.abs() < 0.000001 {
                if x.abs() >= s {
                    return None;
                }
            } else {
                let l = (-s - x) / d;
                let h = (s - x) / d;
                near = near.max(l.min(h));
                far = far.min(l.max(h));
                if far <= near {
                    return None;
                }
            }
        }
        Some(near)
    }
}
pub struct Labyrinth {
    pub walls: Vec<Wall>,
    next: [[u8; 25]; 25],
}
fn center(i: usize) -> V {
    v((i % 5) as f32 * 9. - 18., (i / 5) as f32 * 10. - 20.)
}
fn which(p: V) -> usize {
    ((p.x + 22.5) / 9.).clamp(0., 4.) as usize + 5 * ((p.z + 25.) / 10.).clamp(0., 4.) as usize
}
impl Labyrinth {
    pub fn new() -> Self {
        Self {
            walls: Vec::new(),
            next: [[255; 25]; 25],
        }
    }
    pub fn cast(&self, a: V, b: V, r: f32) -> bool {
        self.walls.iter().any(|w| w.cast(a, b, r).is_some())
    }
    pub fn landing(&self, a: V, b: V, r: f32) -> V {
        let k = self
            .walls
            .iter()
            .filter_map(|w| w.cast(a, b, r - 0.001))
            .fold(1., f32::min);
        a + (b - a) * k
    }
    pub fn resolve(&self, mut p: V, r: f32) -> V {
        if !self.walls.is_empty() {
            for _ in 0..3 {
                let old = p;
                for w in &self.walls {
                    p = w.push(p, r)
                }
                if p == old {
                    break;
                }
            }
        }
        p
    }
    pub fn route(&mut self) {
        for dest in 0..25 {
            let mut queue = [0usize; 25];
            queue[0] = dest;
            let (mut head, mut tail) = (0, 1);
            self.next[dest][dest] = dest as u8;
            while head < tail {
                let src = queue[head];
                head += 1;
                for j in [src.wrapping_sub(1), src + 1, src.wrapping_sub(5), src + 5] {
                    if j >= 25 || self.next[dest][j] != 255 {
                        continue;
                    }
                    if (center(src) - center(j)).len() > 10.1
                        || self.cast(center(src), center(j), 0.9)
                    {
                        continue;
                    }
                    self.next[dest][j] = src as u8;
                    queue[tail] = j;
                    tail += 1;
                }
            }
        }
    }
    pub fn steer(&self, p: V, target: V, r: f32) -> Option<V> {
        if self.walls.is_empty() || !self.cast(p, target, r - 0.005) {
            return None;
        }
        let (a, b) = (which(p), which(target));
        let next = self.next[b][a] as usize;
        if next >= 25 || a == b {
            return None;
        }
        let waypoint = if self.cast(p, center(next), r - 0.005) {
            center(a)
        } else {
            center(next)
        };
        Some((waypoint - p).norm())
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn wall_blocks_sweeps_and_keeps_tangents() {
        let w = Wall {
            p: v(0., 0.),
            half: v(5., 0.4),
        };
        let mut maze = Labyrinth::new();
        maze.walls.push(w);
        assert!(!maze.cast(v(-6., 5.), v(-6., -6.), 0.4));
        assert!(maze.cast(v(0., 5.), v(0., -6.), 0.4));
        assert_eq!(w.push(v(1., 0.7), 0.4), v(1., 0.8));
        assert!((maze.landing(v(0., 2.), v(0., -2.), 0.4).z - 0.8).abs() < 0.002);
        assert_eq!(maze.landing(v(0., 0.8), v(2., 1.), 0.4), v(2., 1.));
    }
    #[test]
    fn enemies_route_around_a_sealed_edge() {
        let mut maze = Labyrinth::new();
        maze.walls.push(Wall {
            p: v(0., 5.),
            half: v(4.78, 0.4),
        });
        maze.route();
        let dir = maze.steer(center(17), center(12), 0.4).unwrap();
        assert!(dir.x.abs() > 0.99);
        assert!(maze.steer(center(12), center(7), 0.4).is_none());
    }
}

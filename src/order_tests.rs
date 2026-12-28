//! Tests drive the same fixed timestep and inputs as the browser. No
//! privileged target IDs exist on the player input path.
use super::*;
use crate::maze::Wall;

const EAST: V = v(1., 0.);

fn class(role: usize, form: usize) -> Sim {
    let mut g = arena();
    g.stats[ROLE] = role as f32;
    g.stats[0] = form as f32;
    g
}

fn settle(g: &mut Sim) {
    rest(g);
    until(g, 0, |s| s.shots.is_empty() && s.zones.is_empty());
}

fn hold(buttons: u32, aim: V) -> Input {
    Input {
        aim,
        camera: V::NORTH,
        ..input(buttons)
    }
}

fn deal(g: &Sim) -> f32 {
    events(g, Fx::Damage)
        .filter(|e| e.b != 5.)
        .map(|e| e.a)
        .sum()
}

fn press(g: &mut Sim, buttons: u32) {
    g.step(input(buttons));
    settle(g);
}

fn charge(g: &mut Sim) {
    until(g, HEAVY, |s| s.hero.charge == 1.);
    settle(g);
}

#[test]
fn every_weapon_respects_manual_aim_even_at_contact() {
    for role in 0..5 {
        for form in 0..3 {
            for buttons in [LIGHT, HEAVY] {
                let mut g = class(role, form);
                // One behind at body contact, another in melee range, both
                // outside the manual arc. There is no auto-turn or backhit.
                g.spawn(DUMMY, -V::NORTH * 0.84, 1., 1., false);
                g.spawn(DUMMY, -EAST * 2., 1., 1., false);
                press(&mut g, buttons);
                assert_eq!(count(&g, Fx::Damage), 0, "role {role} form {form}");
                assert_eq!(g.history.len(), 1);
                assert_eq!(g.history[0].dir, V::NORTH);
                let p = g.hero.b.p;
                g.spawn(DUMMY, p + V::NORTH * 1.65, 1., 1., false);
                press(&mut g, buttons);
                assert_eq!(count(&g, Fx::Damage), 1);
                assert_eq!(events(&g, Fx::Damage).next().unwrap().id, 3);
            }
        }
    }
}

#[test]
fn light_and_art_taps_commit_but_draws_track_the_release_line() {
    for role in 0..5 {
        let mut g = class(role, 1);
        g.spawn(DUMMY, V::NORTH * 1.6, 1., 1., false);
        g.step(hold(LIGHT, EAST));
        settle(&mut g);
        assert_eq!(g.history[0].dir, EAST);
        g.step(hold(HEAVY, V::NORTH));
        for _ in 0..12 {
            g.step(hold(HEAVY, -EAST));
        }
        g.step(hold(0, EAST));
        settle(&mut g);
        assert_eq!(g.history[1].dir, EAST);
        g.step(hold(SKILL, -EAST));
        settle(&mut g);
        assert_eq!(g.history[2].dir, -EAST);
    }
}

#[test]
fn hit_stop_does_not_redirect_a_queued_attack() {
    let mut g = class(0, 0);
    g.freeze = 0.04;
    g.step(hold(LIGHT, -EAST));
    until(&mut g, 0, |s| !s.history.is_empty());
    settle(&mut g);
    assert_eq!(g.history[0].dir, -EAST);
    g.freeze = 0.04;
    g.step(Input {
        camera: EAST,
        ..input(LEAP)
    });
    until(&mut g, 0, |s| s.history.len() == 2);
    settle(&mut g);
    assert_eq!(g.history[1].dir, EAST);
}

#[test]
fn skyfall_flies_camera_forward_until_solid_cover() {
    for obstacle in 0..4 {
        let mut g = class(1, 0);
        let target = match obstacle {
            0 => 5.8,
            1 => {
                g.objects.push(Obstacle {
                    p: EAST * 3.,
                    r: 0.6,
                });
                2.0
            }
            2 => {
                g.maze.walls.push(Wall {
                    p: EAST * 3.,
                    half: v(0.06, 5.),
                });
                2.54
            }
            _ => {
                g.bounds.x = 4.;
                3.6
            }
        };
        // A nearer enemy under the attack cursor cannot bend or shorten
        // the camera-directed leap. Nor does an enemy in the flight path.
        g.spawn(DUMMY, V::NORTH * 1.5, 1., 1., false);
        if obstacle == 0 {
            g.spawn(DUMMY, EAST * 2.7, 1., 1., false);
        }
        g.step(Input {
            dir: -EAST,
            camera: EAST,
            ..input(LEAP)
        });
        settle(&mut g);
        assert!(
            (g.hero.b.p - EAST * target).len() < 0.002,
            "obstacle {obstacle}"
        );
        assert_eq!(g.history[0].dir, EAST);
        assert_eq!(g.hero.b.height, 0.);
    }
}

#[test]
fn skyfall_landing_cannot_clip_through_thin_cover() {
    let mut g = class(4, 1);
    g.maze.walls.push(Wall {
        p: V::NORTH * 3.,
        half: v(5., 0.04),
    });
    g.spawn(DUMMY, V::NORTH * 4., 1., 1., false);
    g.perks = 1 << 5;
    press(&mut g, LEAP);
    assert_eq!(count(&g, Fx::Burst), 1);
    assert_eq!(count(&g, Fx::Damage), 0);
}

#[test]
fn an_echo_repeats_the_summon_heading_without_seeking() {
    for role in [0, 2, 3, 4] {
        let mut g = class(role, 0);
        press(&mut g, LIGHT);
        let p = g.hero.b.p;
        g.spawn(DUMMY, p + V::NORTH * 1.9, 1., 1., false);
        g.spawn(DUMMY, p + EAST * 1.95, 1., 1., false);
        g.hero.focus = 100.;
        g.step(hold(ECHO, EAST));
        until(&mut g, 0, |s| s.ghost.is_none() && s.shots.is_empty());
        assert_eq!(count(&g, Fx::Damage), 4, "role {role}");
        assert!(events(&g, Fx::Damage).all(|e| e.id == 2));
        assert!(events(&g, Fx::Swing)
            .filter(|e| e.id == 99)
            .all(|e| e.dir == EAST));
        assert_eq!(g.hero.focus, 0.);
    }
}

#[test]
fn archer_releases_a_real_nonseeking_arrow_during_entry_grace() {
    let mut g = class(2, 0);
    g.start_lock = 2.;
    g.spawn(DUMMY, -EAST * 1.5, 1., 1., false);
    g.spawn(DUMMY, V::NORTH * 9., 1., 1., false);
    g.step(input(LIGHT));
    until(&mut g, 0, |s| !s.history.is_empty());
    assert_eq!(count(&g, Fx::Damage), 0);
    assert_eq!(g.shots.len(), 1);
    assert_eq!(g.shots[0].kind, Bolt::PlayerArrow);
    assert_eq!(g.shots[0].dir, V::NORTH);
    assert!(g.shots[0].pos.z < 0.);
    g.foes[1].b.p.x = 2.;
    drive(&mut g, hold(0, -EAST), |s| s.shots.is_empty());
    assert!(g.start_lock > 0.);
    assert_eq!(count(&g, Fx::Damage), 0);
}

#[test]
fn a_full_draw_pierces_rows_and_refunds_stamina_once_per_release() {
    let mut g = class(2, 2);
    g.stats[REGEN] = 0.;
    g.perks = 1 << 21;
    g.hero.stamina = 35.;
    g.hero.focus = 0.;
    for d in [3., 5., 8., 11.] {
        g.spawn(DUMMY, V::NORTH * d, 1., 1., false);
    }
    press(&mut g, LIGHT);
    assert_eq!(count(&g, Fx::Damage), 1);
    assert_eq!(g.hero.focus, 8.);
    g.events.clear();
    charge(&mut g);
    let damage: Vec<_> = events(&g, Fx::Damage).map(|e| e.a).collect();
    assert_eq!(damage.len(), 4);
    assert_eq!(damage[0], damage[1]);
    assert!(damage[2] >= damage[1] * 1.28);
    assert_eq!(damage[2], damage[3]);
    assert_eq!(g.hero.focus, 24.);
    assert_eq!(g.hero.stamina, 37.);
}

#[test]
fn volleys_are_one_hit_per_target_and_fire_the_center_first() {
    for (role, alternate, shots) in [(2, false, 5), (3, true, 3)] {
        let mut g = class(role, 0);
        g.perks = u32::from(alternate) << 25;
        g.spawn(DUMMY, V::NORTH * 1.1, 1., 1., false);
        press(&mut g, SKILL);
        assert_eq!(count(&g, Fx::Shot), shots);
        assert_eq!(events(&g, Fx::Shot).next().unwrap().dir, V::NORTH);
        assert_eq!(events(&g, Fx::Damage).filter(|e| e.b == 4.).count(), 1);
        assert_eq!(g.foes[0].burn > 0., role == 3);
    }
}

#[test]
fn pinion_marks_but_scattershot_does_not() {
    let mut g = class(2, 1);
    g.spawn(DUMMY, V::NORTH * 4., 1., 1., false);
    press(&mut g, SKILL);
    assert_eq!(count(&g, Fx::Mark), 0);
    assert_eq!(g.foes[0].slow, 0.);
    g.perks = 1 << 25;
    g.hero.skill_cd = 0.;
    press(&mut g, SKILL);
    assert_eq!(count(&g, Fx::Mark), 1);
    assert!(g.foes[0].slow > 2. && g.foes[0].mark > 5.);
}

#[test]
fn assassin_backstabs_and_charged_heavies_reward_positioning_and_commitment() {
    for role in [0, 3] {
        let strike = |face| {
            let mut g = class(role, 0);
            g.spawn(DUMMY, V::NORTH * 2., 1., 1., false);
            g.foes[0].b.dir = face;
            press(&mut g, LIGHT);
            deal(&g)
        };
        let front = strike(-V::NORTH);
        let rear = strike(V::NORTH);
        assert_eq!(rear > front * 1.55, role == 3);
        let mut g = class(role, 0);
        g.spawn(DUMMY, V::NORTH * 2., 1., 1., false);
        charge(&mut g);
        assert_eq!(g.foes[0].burn > 0., role == 3);
    }
}

#[test]
fn lance_tips_reward_spacing_and_a_hook_pulls_inward() {
    let thrust = |distance, powered| {
        let mut g = class(4, 0);
        if powered {
            press(&mut g, POWER);
        }
        g.spawn(DUMMY, V::NORTH * distance, 1., 1., false);
        press(&mut g, LIGHT);
        (deal(&g), g.foes[0].poise_max - g.foes[0].poise)
    };
    let (close, poise) = thrust(2.1, false);
    let (tip, _) = thrust(3.6, false);
    assert!(tip > 1.35 * close);
    assert_eq!(thrust(5.8, false).0, 0.);
    let (far, strong) = thrust(5.8, true);
    assert_eq!((far, strong), (tip, poise * 2.));
    let mut g = class(4, 1);
    g.perks = 1 << 25;
    g.spawn(GUARDIAN, V::NORTH * 4.4, 2., 1., false);
    g.step(input(SKILL));
    until(&mut g, 0, |s| count(s, Fx::Damage) > 0);
    assert!(g.foes[0].b.push.z > 0.);
}

#[test]
fn every_class_art_obeys_cover_and_resource_costs() {
    for role in 1..5 {
        for alternate in [false, true] {
            for pillar in [false, true] {
                let mut g = class(role, 1);
                g.stats[REGEN] = 0.;
                g.hero.stamina = 19.;
                g.perks = u32::from(alternate) << 25;
                if pillar {
                    g.objects.push(Obstacle {
                        p: V::NORTH * 2.,
                        r: 0.55,
                    });
                } else {
                    g.maze.walls.push(Wall {
                        p: V::NORTH * 2.,
                        half: v(7., 0.04),
                    });
                }
                g.spawn(DUMMY, V::NORTH * 3., 1., 1., false);
                press(&mut g, SKILL);
                assert_eq!(g.hero.skill_cd, 0.);
                assert_eq!(count(&g, Fx::Skill), 0);
                g.hero.stamina = 20.;
                g.step(input(SKILL));
                assert_eq!(g.hero.skill_cd, 7.5);
                assert_eq!(g.hero.stamina, 0.);
                settle(&mut g);
                assert!(g.hero.b.p.z >= -1.57);
                assert_eq!(
                    count(&g, Fx::Damage),
                    0,
                    "role {role}, alternate {alternate}, pillar {pillar}"
                );
                assert_eq!(count(&g, Fx::Skill), 1);
                assert_eq!(g.history.len(), 1);
            }
        }
    }
}

#[test]
fn powers_have_a_separate_clock_and_require_a_fresh_press() {
    for role in 0..5 {
        let mut g = class(role, 0);
        g.hero.stamina = 0.;
        g.stats[REGEN] = 0.;
        g.hero.focus = 0.;
        g.step(hold(POWER, EAST));
        assert_eq!(
            g.hero.power_time,
            if [1, 3].contains(&role) { 5. } else { 6. }
        );
        assert_eq!(g.hero.power_cd, 16.);
        assert_eq!(g.hero.focus, 0.);
        assert_eq!(g.hero.stamina, if role == 0 { 30. } else { 0. });
        assert_eq!(g.hero.skill_cd, 0.);
        assert_eq!(g.hero.b.anim.combo, 3);
        assert_eq!(g.hero.b.dir, EAST);
        let event = events(&g, Fx::Skill).next().unwrap();
        assert_eq!((event.a, event.b), (3., role as f32));
        for _ in 0..1500 {
            g.step(input(POWER));
        }
        assert_eq!(g.hero.power_cd, 0.);
        assert_eq!(g.hero.power_time, 0.);
        assert_eq!(count(&g, Fx::Skill), 1);
        g.step(input(0));
        g.step(input(POWER));
        assert_eq!(count(&g, Fx::Skill), 2);
    }
}

#[test]
fn warriors_gain_stamina_and_power_when_using_warcry() {
    for form in 0..3 {
        let strike = |buff| {
            let mut g = class(0, form);
            g.hero.stamina = 73.;
            if buff {
                g.step(input(POWER));
                assert_eq!(g.hero.stamina, 100.);
                rest(&mut g);
            }
            charge(&mut g);
            g.history[0]
        };
        let (normal, empowered) = (strike(false), strike(true));
        assert!((empowered.damage - 1.25 * normal.damage).abs() < 0.001);
        let shatter = [15., 11., 24.][form] * 3.44 * 1.35;
        assert!((normal.poise - shatter).abs() < 0.001);
    }
}

#[test]
fn a_paladin_heals_on_parries_and_pays_less_for_blocks() {
    let cost = |role, empowered| {
        let mut g = class(role, 0);
        if empowered {
            press(&mut g, POWER);
        }
        g.hero.b.hp = 70.;
        g.step(input(GUARD));
        assert!(g.hurt(0, 20., -V::NORTH, false, false));
        assert_eq!(g.hero.b.hp, if role == 1 { 74. } else { 70. });
        for _ in 0..90 {
            g.step(input(GUARD));
        }
        assert!(!g.hurt(0, 20., -V::NORTH, false, false));
        assert_eq!(count(&g, Fx::Block), 1);
        100. - g.hero.stamina
    };
    assert!((cost(1, false) - cost(0, false) * 0.7).abs() < 0.001);
    assert_eq!(cost(1, true), 0.);
    let mut g = class(1, 1);
    press(&mut g, POWER);
    g.hurt(0, 20., -V::NORTH, false, true);
    assert_eq!(g.hero.b.hp, 91.);
    for (incoming, unblockable) in [(V::NORTH, false), (-V::NORTH, true)] {
        let mut g = class(1, 1);
        press(&mut g, POWER);
        g.hurt(0, 20., incoming, unblockable, true);
        assert_eq!(g.hero.b.hp, 80.);
    }
}

#[test]
fn paladin_rush_stops_at_an_opponent_and_a_holy_field_requires_positioning() {
    let mut g = class(1, 0);
    g.spawn(DUMMY, V::NORTH * 1.8, 1., 1., false);
    press(&mut g, SKILL);
    assert!(g.hero.b.p.z < 0. && g.hero.b.p.z > -1.);
    assert_eq!(count(&g, Fx::Damage), 1);
    for stay in [false, true] {
        let mut g = class(1, 0);
        g.perks = 1 << 25;
        g.hero.b.hp = 50.;
        g.spawn(DUMMY, V::NORTH * 3.2, 1., 1., false);
        g.step(input(SKILL));
        until(&mut g, 0, |s| !s.zones.is_empty());
        assert_eq!(g.zones.len(), 2);
        if stay {
            g.hero.b.p = V::NORTH * 1.9
        }
        settle(&mut g);
        assert_eq!(count(&g, Fx::Damage), 2);
        assert_eq!(g.hero.b.hp, if stay { 62. } else { 50. });
    }
}

#[test]
fn assassins_shroud_allows_free_phasing_rolls_then_wears_off() {
    let mut g = class(3, 0);
    g.spawn(DUMMY, V::NORTH * 1.95, 1., 1., false);
    g.hero.stamina = 0.;
    g.stats[REGEN] = 0.;
    press(&mut g, POWER);
    press(&mut g, DODGE);
    assert!(g.hero.b.p.z < -1.95);
    assert_eq!(g.hero.stamina, 0.);
    until(&mut g, 0, |s| s.hero.power_time == 0.);
    press(&mut g, DODGE);
    assert_eq!(count(&g, Fx::Dodge), 1);
}

#[test]
fn javelins_slow_enemies_beyond_the_first_row() {
    let mut g = class(4, 1);
    for dist in [3., 9., 11.] {
        g.spawn(DUMMY, V::NORTH * dist, 1., 1., false);
    }
    press(&mut g, SKILL);
    assert_eq!(count(&g, Fx::Damage), 3);
    assert_eq!(count(&g, Fx::Shot), 1);
    assert!(g.foes.iter().all(|f| f.slow > 2.7));
}

#[test]
fn archer_draw_and_attack_speed_increase_only_during_quickdraw() {
    for form in 0..3 {
        for buttons in [LIGHT, HEAVY] {
            let mut g = class(2, form);
            g.step(input(buttons));
            let duration = g.hero.b.anim.duration;
            settle(&mut g);
            until(&mut g, 0, |s| s.hero.flow == 0.);
            press(&mut g, POWER);
            g.step(input(buttons));
            assert!((g.hero.b.anim.duration * 1.45 - duration).abs() < 0.001);
            until(&mut g, 0, |s| s.hero.power_time == 0.);
            g.step(input(buttons));
            assert_eq!(g.hero.b.anim.duration, duration);
        }
    }
}

#[test]
fn every_animated_attack_resolves_once_across_haste_ranks() {
    for role in 0..5 {
        for form in 0..3 {
            for haste in 0..=46 {
                for powered in [false, true] {
                    for buttons in [LIGHT, HEAVY, SKILL] {
                        let mut g = class(role, form);
                        g.stats[HASTE] = haste as f32;
                        if powered {
                            g.hero.power_time = 6.;
                        }
                        press(&mut g, buttons);
                        assert_eq!(g.history.len(),1,"class {role} form {form} haste {haste} powered {powered} buttons {buttons}");
                    }
                }
            }
        }
    }
}

#[test]
fn empty_fields_and_barrels_cannot_farm_paladin_healing() {
    for barrel in [false, true] {
        let mut g = class(1, 0);
        g.perks = 1 << 25;
        g.hero.b.hp = 51.;
        if barrel {
            g.spawn(URN, V::NORTH * 3.2, 1., 1., false);
        }
        g.step(input(SKILL));
        until(&mut g, 0, |s| !s.zones.is_empty());
        g.hero.b.p = V::NORTH * 2.1;
        settle(&mut g);
        assert_eq!(g.hero.b.hp, 51.);
    }
}

#[test]
fn dodge_needle_follows_the_cursor_and_not_the_roll_or_a_nearby_foe() {
    let mut g = arena();
    g.perks = 1 << 10;
    g.spawn(DUMMY, v(4., -2.), 1., 1., false);
    g.step(Input {
        dir: V::NORTH,
        ..hold(DODGE, EAST)
    });
    assert_eq!(g.shots[0].kind, Bolt::Needle);
    assert_eq!(g.shots[0].dir, EAST);
    settle(&mut g);
    assert_eq!(count(&g, Fx::Damage), 0);
    assert!(g.hero.b.p.z < -2.);
}

#[test]
fn a_parry_aimed_diagonally_redirects_the_shot_away_from_the_archer() {
    let mut g = opponent(ARCHER, 6.);
    g.foes[0].cd = 5.;
    let aim = v(0.7, -0.7).norm();
    g.shoot(Bolt::Arrow, 1, V::NORTH * 1.1, -V::NORTH, 20., 12.);
    drive(&mut g, hold(GUARD, aim), |s| count(s, Fx::Parry) == 1);
    assert!(g.shots[0].dir.dot(aim) > 0.999);
    settle(&mut g);
    assert_eq!(count(&g, Fx::Damage), 0);
}

#[test]
fn a_rivals_class_and_power_survive_a_change_of_hero() {
    use crate::revenant::Revenant;
    use Pattern::*;
    // A light strike, class power, then a weapon art.
    let moves = (7 << 3) | (3 << 6);
    let signatures = [
        (Slash, Cleave, Nova, Riposte),
        (Crush, Siphon, Siphon, Siphon),
        (Arrow, Fan, Orbs, Rain),
        (Riposte, Fan, Fan, Rush),
        (Slash, Cleave, Fan, Cleave),
    ];
    for (role, (strike, power, reversed_art, finish)) in signatures.into_iter().enumerate() {
        let echo = Revenant::for_role(0, moves, 3, role as u32);
        assert_eq!(echo.pattern(0, false), strike);
        assert_eq!(echo.pattern(1, false), power);
        assert_eq!(echo.pattern(3, false), finish);
        assert_eq!(echo.pattern(4, false), strike);
        assert_eq!(echo.pattern(0, true), reversed_art);
        assert_eq!(echo.ranged, role == 2);
    }
    for role in [0, 5, u32::MAX] {
        let legacy = Revenant::new(0, moves, 3);
        let fallback = Revenant::for_role(3, moves, 3, role);
        for phase in [false, true] {
            for i in 0..12 {
                assert_eq!(legacy.pattern(i, phase), fallback.pattern(i, phase));
            }
        }
    }
}

#[test]
fn an_archer_echo_draws_and_fires_instead_of_rushing_a_distant_hero() {
    let mut g = class(1, 0);
    g.revenant = crate::revenant::Revenant::for_role(1, 0, 1, 2);
    g.spawn(REVENANT, V::NORTH * 10., 1., 1., false);
    until(&mut g, 0, |s| count(s, Fx::Wind) == 1);
    assert_eq!(g.foes[0].pattern, Pattern::Arrow);
    assert!(g.shots.is_empty());
    until(&mut g, 0, |s| !s.shots.is_empty());
    assert_eq!(g.shots[0].kind, Bolt::Arrow);
    assert!(g.foes[0].b.p.len() > 8.);
    until(&mut g, 0, |s| count(s, Fx::Hurt) > 0);
}

#[test]
fn penumbral_edge_rewards_long_bow_shots_but_not_short_shots_or_thrown_weapons() {
    fn sample(role: usize, range: f32, enhanced: bool) -> f32 {
        let mut g = class(role, 0);
        if enhanced {
            g.perks = 1 << 22;
        }
        g.spawn(DUMMY, V::NORTH * range, 1., 1., false);
        press(&mut g, if role == 2 { LIGHT } else { SKILL });
        deal(&g)
    }
    for (role, range) in [(2, 6.), (4, 10.)] {
        let base = sample(role, range, false);
        assert!(base > 0.);
        assert_eq!(sample(role, range, true), base);
    }
    let distant = sample(2, 11., false);
    assert!(distant > 0.);
    assert!(sample(2, 11., true) > distant * 1.20);
}

#[test]
fn a_tapped_leap_after_a_class_power_keeps_its_original_camera_heading() {
    for role in 0..5 {
        for delay in 0..=33 {
            let mut g = class(role, 0);
            if delay > 0 {
                g.step(hold(POWER, -EAST));
                for _ in 1..delay {
                    g.step(input(0));
                }
            }
            g.step(Input {
                camera: EAST,
                aim: V::NORTH,
                ..input(if delay == 0 { POWER | LEAP } else { LEAP })
            });
            for _ in 0..130 {
                g.step(Input {
                    camera: -EAST,
                    ..input(0)
                });
            }
            assert!(g.hero.power_cd > 10.);
            assert!(g.hero.leap_cd > 3., "role {role}, delay {delay}");
            assert!(
                (g.hero.b.p - EAST * 5.8).len() < 0.01,
                "role {role}, delay {delay}"
            );
            assert_eq!(g.hero.buffered, 0);
        }
    }
}

// Drive the same fixed-step simulation as WebAssembly. Wait for animation or
// combat events instead of depending on a particular weapon's frame count.
use crate::{sim::Sim, types::*};

fn arena() -> Sim {
    let mut g = Sim::new(42, 13., 15., 0.);
    g.stats[CRIT] = 0.;
    g
}

fn opponent(kind: usize, distance: f32) -> Sim {
    let mut g = arena();
    assert_eq!(g.spawn(kind, V::NORTH * distance, 1., 1., false), 1);
    g
}

fn input(buttons: u32) -> Input {
    Input {
        aim: V::NORTH,
        buttons,
        ..Default::default()
    }
}

#[track_caller]
fn until(g: &mut Sim, buttons: u32, condition: impl Fn(&Sim) -> bool) {
    drive(g, input(buttons), condition)
}

#[track_caller]
fn drive(g: &mut Sim, controls: Input, condition: impl Fn(&Sim) -> bool) {
    for _ in 0..900 {
        if condition(g) {
            return;
        }
        g.step(controls);
    }
    panic!(
        "Timed out at {:.2}s, hero {:?}, first foe {:?}",
        g.time,
        g.hero.b.anim,
        g.foes.first().map(|f| f.b.anim)
    );
}

#[track_caller]
fn rest(g: &mut Sim) {
    until(g, 0, |s| s.hero.b.anim.act == Act::Idle && s.freeze == 0.);
}

fn events(g: &Sim, ty: Fx) -> impl Iterator<Item = &Event> {
    g.events.iter().filter(move |e| e.ty == ty)
}

fn count(g: &Sim, ty: Fx) -> usize {
    events(g, ty).count()
}

#[test]
fn light_strike_lands_and_a_dodge_tapped_during_hit_stop_survives_release() {
    let mut g = opponent(GUARDIAN, 2.);
    g.step(input(LIGHT));
    until(&mut g, 0, |s| s.freeze > 0.);
    assert!(g.foes[0].b.hp < g.foes[0].b.max);
    let frozen = (g.time, g.hero.b.anim.elapsed, g.foes[0].cd);
    g.step(input(DODGE));
    until(&mut g, 0, |s| s.freeze == 0.);
    assert_eq!((g.time, g.hero.b.anim.elapsed, g.foes[0].cd), frozen);
    until(&mut g, 0, |s| s.hero.b.anim.act == Act::Dodge);
    assert_eq!(g.hero.buffered, 0);
    assert_eq!(count(&g, Fx::Swing), 1);
    assert_eq!(count(&g, Fx::Dodge), 1);
}

#[test]
fn a_tap_early_in_a_leap_expires_before_landing() {
    let mut g = arena();
    g.step(input(LEAP));
    g.step(input(DODGE));
    rest(&mut g);
    assert_eq!(count(&g, Fx::Dodge), 0);
    assert_eq!(g.hero.buffered, 0);
    assert_eq!(g.hero.b.height, 0.);
    g.step(input(LEAP));
    assert_eq!(count(&g, Fx::Empty), 1);
    assert_eq!(count(&g, Fx::Skill), 1);
}

#[test]
fn each_weapon_lands_a_three_hit_combo_with_one_finisher() {
    for weapon in 0..3 {
        for haste in [0., 14., 46.] {
            let mut g = opponent(DUMMY, 2.);
            g.stats[0] = weapon as f32;
            g.stats[HASTE] = haste;
            g.stats[REGEN] = 0.;
            g.hero.stamina = 30.;
            g.hero.focus = 0.;
            g.perks = (1 << 0) | (1 << 11);
            until(&mut g, LIGHT, |s| s.history.len() == 3);
            rest(&mut g);
            assert_eq!(
                g.history.iter().map(|h| h.combo).collect::<Vec<_>>(),
                [0, 1, 2]
            );
            assert!(g.history[2].damage > g.history[0].damage);
            assert!(g.hero.stamina > 30. && g.hero.focus > 0.);
            assert_eq!(count(&g, Fx::Swing), 3);
            assert_eq!(count(&g, Fx::Shot), 1);
            assert_eq!(events(&g, Fx::Damage).filter(|e| e.b == 0.).count(), 3);
        }
    }
}

#[test]
fn charging_buffs_a_heavy_and_unlocks_a_wave_but_can_be_cancelled() {
    let mut g = arena();
    g.perks = 1 << 1;
    g.step(input(HEAVY));
    g.step(input(GUARD));
    assert_eq!(g.hero.b.anim.act, Act::Guard);
    assert!(g.history.is_empty());
    assert_eq!(g.hero.stamina, g.stats[STAMINA]);
    rest(&mut g);
    g.step(input(HEAVY));
    rest(&mut g);
    assert_eq!(count(&g, Fx::Shot), 0);
    until(&mut g, HEAVY, |s| s.hero.charge == 1.);
    rest(&mut g);
    assert_eq!(g.history.len(), 2);
    assert!(g.history[1].damage > g.history[0].damage);
    assert!(g.history[1].poise > g.history[0].poise);
    assert_eq!(count(&g, Fx::Shot), 1);
}

#[test]
fn weapon_arts_repeat_mark_or_break_posture() {
    for weapon in 0..3 {
        let mut g = opponent(DUMMY, 2.);
        g.stats[0] = weapon as f32;
        g.step(input(SKILL));
        rest(&mut g);
        assert!(g.hero.skill_cd > 0.);
        assert_eq!(count(&g, Fx::Swing), 1);
        match weapon {
            0 => {
                until(&mut g, 0, |s| s.zones.is_empty());
                assert_eq!(count(&g, Fx::Damage), 2);
            }
            1 => {
                let hit = |s: &mut Sim| {
                    s.damage_foe(0, 10., 0., V::NORTH, 0., 0);
                    s.events.last().unwrap().a
                };
                assert!(g.foes[0].mark > 0.);
                let marked = hit(&mut g);
                until(&mut g, 0, |s| s.foes[0].mark == 0.);
                assert!(marked > hit(&mut g));
            }
            _ => {
                assert_eq!(g.foes[0].b.anim.act, Act::Stagger);
                until(&mut g, 0, |s| s.foes[0].b.anim.act == Act::Idle);
                assert_eq!(g.foes[0].poise, g.foes[0].poise_max);
            }
        }
    }
}

#[test]
fn interrupted_drink_preserves_the_flask_and_healing_is_capped() {
    let mut g = arena();
    g.hero.b.hp -= 1.;
    let stock = g.hero.flasks;
    g.step(input(DRINK));
    assert_eq!(g.hero.b.anim.act, Act::Drink);
    g.hurt(0, 1., V::NORTH, false, false);
    rest(&mut g);
    assert_eq!(g.hero.flasks, stock);
    assert_eq!(count(&g, Fx::Heal), 0);
    g.step(input(DRINK));
    rest(&mut g);
    assert_eq!(g.hero.b.hp, g.hero.b.max);
    assert_eq!(g.hero.flasks, stock - 1);
    g.step(input(DRINK));
    assert_eq!(g.hero.b.anim.act, Act::Idle);
}

#[test]
fn parrying_a_live_slash_breaks_poise_and_readies_one_riposte() {
    let mut g = opponent(GUARDIAN, 2.);
    g.foes[0].cd = 0.;
    g.foes[0].poise = 1.;
    g.hero.b.hp -= 10.;
    g.hero.focus = 0.;
    g.perks = (1 << 3) | (1 << 9) | (1 << 14);
    let hp = g.hero.b.hp;
    until(&mut g, 0, |s| s.foes[0].b.anim.act == Act::Attack);
    until(&mut g, GUARD, |s| s.hero.b.anim.act == Act::Parry);
    assert!(g.hero.b.hp > hp && g.hero.focus > 0.);
    assert_eq!(g.foes[0].b.anim.act, Act::Stagger);
    assert!(g.foes[0].slow > 0. && g.hero.counter > 0.);
    assert!(g.zones.iter().any(|a| a.kind == Area::Echo));
    until(&mut g, LIGHT, |s| s.history.len() == 2);
    assert_eq!(g.hero.counter, 0.);
    assert_eq!(count(&g, Fx::Rebound), 1);
    assert_eq!(count(&g, Fx::Hurt), 0);
}

#[test]
fn an_old_guard_spends_stamina_and_an_exhausted_one_breaks() {
    for exhausted in [false, true] {
        let mut g = arena();
        until(&mut g, GUARD, |s| s.hero.b.anim.elapsed > 0.5);
        if exhausted {
            g.hero.stamina = 2.;
        }
        let before = g.hero.stamina;
        assert!(!g.hurt(0, 10., -V::NORTH, false, false));
        assert!(g.hero.stamina < before);
        assert_eq!(g.hero.b.hp < g.hero.b.max, exhausted);
        assert_eq!(g.hero.b.anim.act == Act::Stagger, exhausted);
        assert_eq!(count(&g, if exhausted { Fx::Break } else { Fx::Block }), 1);
    }
}

#[test]
fn rear_attacks_and_unblockable_attacks_bypass_a_fresh_guard() {
    for (dir, unblockable) in [(V::NORTH, false), (-V::NORTH, true)] {
        let mut g = arena();
        g.step(input(GUARD));
        assert!(!g.hurt(0, 10., dir, unblockable, false));
        assert!(g.hero.b.hp < g.hero.b.max);
        assert_eq!(count(&g, Fx::Block), 0);
    }
}

#[test]
fn dodging_overlapping_hazards_awards_only_one_evade() {
    let mut g = arena();
    g.perks = (1 << 10) | (1 << 15);
    for _ in 0..3 {
        g.zone(Area::Rot, 0, V::ZERO, 2., 10., DT);
    }
    g.step(input(DODGE));
    assert_eq!(g.hero.b.hp, g.hero.b.max);
    assert_eq!(count(&g, Fx::Evade), 1);
    assert!(g.hero.counter > 0.);
    assert_eq!(g.shots[0].kind, Bolt::Needle);
    assert_eq!(g.zones.len(), 1);
    assert_eq!(g.zones[0].kind, Area::Echo);
}

#[test]
fn last_vow_saves_once_then_death_prevents_healing_and_input() {
    let mut g = arena();
    g.perks = 1 << 8;
    let lethal = g.hero.b.max * 2.;
    g.hurt(0, lethal, V::NORTH, true, false);
    assert_eq!(g.hero.b.hp, 1.);
    assert!(g.hero.spent && g.hero.invul > 0.);
    until(&mut g, 0, |s| s.hero.invul == 0.);
    g.hurt(0, lethal, V::NORTH, true, false);
    g.heal(lethal);
    g.step(input(LIGHT | DRINK));
    assert_eq!(g.hero.b.hp, 0.);
    assert_eq!(g.hero.b.anim.act, Act::Die);
    assert_eq!(count(&g, Fx::Endure), 1);
    assert_eq!(count(&g, Fx::Kill), 1);
}

#[test]
fn parrying_an_archers_arrow_sends_it_back_to_the_shooter() {
    let mut g = opponent(ARCHER, 5.);
    g.foes[0].cd = 0.;
    until(&mut g, 0, |s| s.shots.iter().any(|b| b.pos.len() < 1.4));
    assert_eq!(g.shots[0].kind, Bolt::Arrow);
    until(&mut g, GUARD, |s| count(s, Fx::Parry) == 1);
    assert_eq!(g.shots.len(), 1);
    assert_eq!(g.shots[0].kind, Bolt::Reflected);
    assert_eq!(g.foes[0].b.hp, g.foes[0].b.max);
    until(&mut g, 0, |s| s.shots.is_empty());
    assert!(g.foes[0].b.hp < g.foes[0].b.max);
    assert_eq!(g.hero.b.hp, g.hero.b.max);
    assert_eq!(count(&g, Fx::Damage), 1);
}

#[test]
fn a_wave_hits_each_target_once_even_at_the_last_spawn_slot() {
    let mut g = opponent(DUMMY, 2.);
    for _ in 2..LIMIT {
        g.spawn(DUMMY, v(10., 10.), 1., 1., false);
    }
    assert_eq!(g.spawn(DUMMY, v(0., -5.), 1., 1., false), LIMIT);
    assert_eq!(g.spawn(DUMMY, V::ZERO, 1., 1., false), 0);
    g.shoot(Bolt::Wave, 0, V::ZERO, V::NORTH, 20., 18.);
    until(&mut g, 0, |s| s.shots.is_empty());
    let ids: Vec<_> = events(&g, Fx::Damage).map(|e| e.id).collect();
    assert_eq!(ids, [1, LIMIT]);
}

#[test]
fn a_pillar_blocks_targeting_weapon_contact_and_both_projectile_directions() {
    let mut g = opponent(DUMMY, 3.);
    let p = g.foes[0].b.p;
    g.objects.push(Obstacle {
        p: p * 0.5,
        r: 0.55,
    });
    assert_eq!(g.nearest(V::ZERO, V::NORTH, 5., LIMIT), None);
    g.shoot(Bolt::Arrow, 1, p, -V::NORTH, 10., 14.);
    g.shoot(Bolt::Wave, 0, V::ZERO, V::NORTH, 10., 18.);
    g.step(input(LIGHT));
    rest(&mut g);
    assert!(g.shots.is_empty());
    assert_eq!(count(&g, Fx::Damage), 0);
    assert_eq!(count(&g, Fx::Hurt), 0);
    let swing = g.history[0];
    g.objects.clear();
    assert_eq!(g.strike(swing, false), 1);
}

#[test]
fn an_aimed_light_swing_rejects_targets_behind_and_out_of_reach() {
    let mut g = opponent(DUMMY, 2.);
    let target = g.spawn(DUMMY, v(0., 2.), 1., 1., false);
    g.spawn(DUMMY, v(0., 10.), 1., 1., false);
    drive(
        &mut g,
        Input {
            aim: -V::NORTH,
            ..input(LIGHT)
        },
        |s| !s.history.is_empty(),
    );
    assert_eq!(count(&g, Fx::Damage), 1);
    assert!(g
        .events
        .iter()
        .any(|e| e.ty == Fx::Damage && e.id == target));
}

#[test]
fn opponents_stagger_their_telegraphs_and_respect_the_room_delay() {
    let mut g = opponent(GUARDIAN, 2.);
    g.spawn(GUARDIAN, v(0., 2.), 1., 1., false);
    for f in &mut g.foes {
        f.cd = 0.;
    }
    g.start_lock = 0.5;
    g.step(input(0));
    assert_eq!(count(&g, Fx::Wind), 0);
    until(&mut g, 0, |s| s.start_lock == 0.);
    assert_eq!(count(&g, Fx::Wind), 1);
    assert!(g.pressure > 0.);
    until(&mut g, 0, |s| count(s, Fx::Wind) == 2);
    assert!(g.time > 0.5);
    assert_ne!(g.events[0].id, g.events[1].id);
}

#[test]
fn a_guardian_detours_around_a_column_before_attacking() {
    let mut g = opponent(GUARDIAN, 7.);
    g.objects.push(Obstacle {
        p: v(0., -3.5),
        r: 1.,
    });
    let f = g.foes[0];
    assert!(g.intercept(f.b.p, V::ZERO, 0.));
    until(&mut g, 0, |s| {
        let f = s.foes[0];
        assert!((f.b.p - s.objects[0].p).len() >= f.radius + 1. - 0.001);
        f.b.anim.act == Act::Windup
    });
    assert!(!g.intercept(g.foes[0].b.p, g.hero.b.p, 0.));
    until(&mut g, 0, |s| count(s, Fx::Strike) > 0);
    assert!(g.hero.b.hp < g.hero.b.max);
}

#[test]
fn a_hound_commits_to_its_line_so_a_sidestep_avoids_the_rush() {
    for sidestep in [false, true] {
        let mut g = opponent(HOUND, 4.);
        g.foes[0].cd = 0.;
        g.step(input(0));
        let f = g.foes[0];
        assert_eq!(f.pattern, Pattern::Rush);
        let dir = if sidestep { f.b.dir.side() } else { V::ZERO };
        drive(&mut g, Input { dir, ..input(0) }, |s| {
            s.foes[0].b.anim.act == Act::Recover
        });
        assert_eq!(g.hero.b.hp == g.hero.b.max, sidestep);
        assert_eq!(count(&g, Fx::Hurt), usize::from(!sidestep));
    }
}

#[test]
fn rain_targets_the_warning_location_even_after_the_player_moves() {
    let mut g = opponent(SEER, 8.);
    g.foes[0].cd = 0.;
    g.foes[0].sequence = 1;
    g.step(input(0));
    assert_eq!(g.foes[0].pattern, Pattern::Rain);
    assert!(g
        .zones
        .iter()
        .any(|z| z.kind == Area::Smite && z.pos == V::ZERO));
    let warnings = g.zones.len();
    drive(
        &mut g,
        Input {
            dir: v(1., 0.),
            ..input(0)
        },
        |s| s.zones.is_empty(),
    );
    assert_eq!(count(&g, Fx::Burst), warnings);
    assert_eq!(g.hero.b.hp, g.hero.b.max);
}

#[test]
fn each_boss_interrupts_its_attack_for_one_half_health_quake() {
    for kind in [ABBOT, WIDOW, REGENT, REVENANT] {
        let mut g = opponent(kind, 2.);
        g.foes[0].cd = 0.;
        g.step(input(0));
        assert_eq!(g.foes[0].b.anim.act, Act::Windup);
        let hp = g.foes[0].b.max;
        g.damage_foe(0, hp * 0.51, 0., V::NORTH, 0., 0);
        g.step(input(0));
        assert!(g.foes[0].enraged);
        assert_eq!(g.foes[0].b.anim.act, Act::Echo);
        assert!(g.zones.iter().any(|z| z.kind == Area::Quake));
        until(&mut g, 0, |s| s.foes[0].b.anim.act == Act::Windup);
        assert_eq!(count(&g, Fx::Phase), 1);
        assert_eq!(count(&g, Fx::Strike), 0);
        assert_eq!(count(&g, Fx::Hurt), 1);
    }
}

#[test]
fn revenant_remembers_six_actions_and_reverses_them_at_half_health() {
    use crate::revenant::Revenant;
    use Pattern::*;
    // Light, heavy, leap, weapon art, parry and Echo.
    let moves = (1 << 3) | (2 << 6) | (3 << 9) | (4 << 12) | (5 << 15);
    let spear = Revenant::new(1, moves, 6);
    let first = [Slash, Crush, Nova, Fan, Riposte, Orbs, Rush];
    let second = [Spiral, Riposte, Orbs, Rain, Cleave, Fan, Rain];
    for i in 0..28 {
        assert_eq!(spear.pattern(i, false), first[i % 7]);
        assert_eq!(spear.pattern(i, true), second[i % 7]);
    }
}

#[test]
fn revenant_weapon_changes_the_duel_and_missing_records_get_a_playable_sequence() {
    use crate::revenant::Revenant;
    use Pattern::*;
    for (weapon, art, signature) in [(0, Cleave, Riposte), (1, Fan, Rush), (2, Crush, Nova)] {
        let echo = Revenant::new(weapon, 3 | (6 << 3), 2);
        assert_eq!(echo.pattern(0, false), art);
        assert_eq!(echo.pattern(1, false), Rush);
        assert_eq!(echo.pattern(2, false), signature);
        assert_eq!(echo.pattern(3, false), art);
        let chain = Revenant::new(weapon, 0, 6);
        assert_eq!(
            chain.pattern(2, false),
            [Riposte, Fan, Crush][weapon as usize]
        );
        assert_eq!(chain.pattern(5, false), chain.pattern(2, false));
        let fallback = Revenant::new(weapon, u32::MAX, 0);
        assert_eq!(fallback.pattern(0, false), Rush);
        assert_eq!(fallback.pattern(3, false), art);
    }
    let invalid = Revenant::new(u32::MAX, u32::MAX, u32::MAX);
    for i in 0..6 {
        assert_eq!(invalid.pattern(i, false), Cleave); // 7 is Warcry.
    }
    assert_eq!(invalid.pattern(6, false), Riposte);
}

#[test]
fn revenant_closes_a_long_gap_before_using_the_recorded_attack() {
    let mut g = arena();
    g.revenant = crate::revenant::Revenant::new(0, 1, 1);
    g.hero.b.p = v(0., 12.);
    g.spawn(REVENANT, v(0., -12.), 1., 1., false);
    let f = g.foes[0];
    assert!(f.enemy() && f.boss());
    assert_eq!(f.b.hp, 510.);
    until(&mut g, 0, |s| count(s, Fx::Wind) == 1);
    assert_eq!(g.foes[0].pattern, Pattern::Rush);
    assert_eq!(g.foes[0].sequence, 0);
    until(&mut g, 0, |s| count(s, Fx::Wind) == 2);
    assert_eq!(g.foes[0].pattern, Pattern::Crush);
    assert_eq!(g.foes[0].sequence, 1);
    assert!(g.hero.b.hp < g.hero.b.max);
}

#[test]
fn revenant_warns_of_two_waves_and_opens_phase_two_with_the_latest_action() {
    let mut g = arena();
    g.revenant = crate::revenant::Revenant::new(0, 5 << 3, 2);
    g.spawn(REVENANT, v(0., -2.), 1., 1., false);
    g.foes[0].cd = 0.;
    g.step(input(0));
    assert_eq!(g.foes[0].pattern, Pattern::Slash);
    g.damage_foe(0, 260., 0., V::NORTH, 0., 0);
    g.step(input(0));
    let zones = &g.zones;
    assert_eq!(zones.len(), 5);
    assert_eq!(zones[0].kind, Area::Quake);
    for zone in &zones[1..] {
        assert_eq!(zone.kind, Area::Smite);
        assert!(zone.delay > zones[0].delay + 0.6);
        assert!(((zone.pos - g.foes[0].b.p).len() - 6.25).abs() < 0.001);
    }
    until(&mut g, 0, |s| count(s, Fx::Wind) == 2);
    assert_eq!(g.foes[0].pattern, Pattern::Spiral);
    until(&mut g, 0, |s| count(s, Fx::Strike) == 1);
    assert_eq!(g.foes.len(), 1);
    assert_eq!(count(&g, Fx::Spawn), 0);
    assert_eq!(count(&g, Fx::Phase), 1);
    assert_eq!(count(&g, Fx::Shot), 20);
}

#[test]
fn fresh_gear_duels_finish_and_reward_using_more_than_light_attacks() {
    fn duel(weapon: u32, foe: u32, moves: u32, len: u32, active: bool) -> bool {
        let mut g = arena();
        g.hero.b.p = v(0., 8.);
        g.stats[0] = weapon as f32;
        g.hero.flasks = 1;
        g.revenant = crate::revenant::Revenant::new(foe, moves, len);
        g.spawn(REVENANT, v(0., -4.), 1.3, 1.05, false);
        for _ in 0..2700 {
            let f = g.foes[0];
            let h = &g.hero;
            if !f.alive() || h.b.hp <= 0. {
                break;
            }
            let delta = f.b.p - h.b.p;
            let dist = delta.len();
            let buttons = if active && h.focus >= 100. && g.ghost.is_none() {
                ECHO
            } else if active && h.flasks > 0 && h.b.hp < 50. {
                DRINK
            } else if active && h.leap_cd == 0. && h.stamina >= 18. && dist < 8. {
                LEAP
            } else if active && h.skill_cd == 0. && h.stamina >= 20. && dist < 3. {
                SKILL
            } else if dist < 3. {
                LIGHT
            } else {
                0
            };
            g.step(Input {
                dir: if dist > 1.7 { delta.norm() } else { V::ZERO },
                aim: delta.norm(),
                buttons,
                camera: delta.norm(),
            });
        }
        assert_eq!(count(&g, Fx::Kill), 1, "duel timed out for {moves:o}");
        assert_eq!(g.foes.len(), 1);
        assert_eq!(count(&g, Fx::Phase), 1);
        assert!(count(&g, Fx::Wind) >= 2);
        g.hero.b.hp > 0.
    }
    let mut wins = [0, 0];
    // Three bits per digit. The mixed history is art, Echo, then leap.
    for (moves, len) in [
        (0o253, 3),
        (0, 6),
        (0o111111, 6),
        (0o666666, 6),
        (0o444444, 6),
        (0, 0),
    ] {
        for active in [false, true] {
            for weapon in 0..3 {
                for foe in 0..3 {
                    wins[active as usize] += usize::from(duel(weapon, foe, moves, len, active));
                }
            }
        }
    }
    assert!(wins[1] > wins[0], "light and mixed wins {wins:?}");
}

#[test]
fn summoned_hounds_have_distinct_live_actor_ids() {
    let mut g = opponent(WIDOW, 8.);
    g.foes[0].sequence = 4;
    g.foes[0].cd = 0.;
    until(&mut g, 0, |s| count(s, Fx::Spawn) > 0);
    assert_eq!(g.foes[0].pattern, Pattern::Summon);
    let ids: Vec<_> = events(&g, Fx::Spawn).map(|e| e.id).collect();
    assert_eq!(ids, [2, 3]);
    for id in ids {
        let f = g.foes[id - 1];
        assert!(f.alive() && f.kind == HOUND);
    }
}

#[test]
fn echo_spends_full_focus_and_replays_only_the_latest_attacks_in_order() {
    for n in [4, 6] {
        let mut g = opponent(DUMMY, 2.);
        g.perks = (1 << 6) | (1 << 17);
        if n == 6 {
            g.perks |= 1 << 7;
        }
        // Avoid incidental focus awards from a posture break.
        g.foes[0].poise = 1000.;
        for action in [LIGHT, LIGHT, HEAVY, LIGHT, SKILL, HEAVY, LIGHT] {
            g.step(input(action));
            rest(&mut g);
        }
        let moves: Vec<_> = events(&g, Fx::Swing).map(|e| e.c).collect();
        assert_eq!(moves.len(), 7);
        assert_eq!(g.history.len(), 6);
        g.events.clear();
        g.hero.stamina = 0.;
        g.hero.focus = 100.;
        g.step(input(ECHO));
        assert_eq!(g.hero.focus, 0.);
        assert_eq!(g.hero.stamina, g.stats[STAMINA]);
        assert_eq!(g.ghost.unwrap().count, n);
        until(&mut g, 0, |s| s.ghost.is_none());
        let replay: Vec<_> = events(&g, Fx::Swing)
            .filter(|e| e.id == 99)
            .map(|e| e.c)
            .collect();
        assert_eq!(replay, moves[moves.len() - n..]);
        assert_eq!(count(&g, Fx::Shot), n);
        assert!(count(&g, Fx::Damage) >= n);
        assert_eq!(g.hero.focus, 0.);
    }
}

#[test]
fn echo_has_a_fallback_without_history_and_cannot_stack() {
    let mut g = opponent(DUMMY, 2.);
    g.hero.focus = 90.;
    g.step(input(ECHO));
    assert!(g.ghost.is_none());
    assert_eq!(g.hero.focus, 90.);
    g.step(input(0));
    g.focus(100.);
    g.step(input(ECHO));
    rest(&mut g);
    assert!(g.ghost.is_some());
    g.focus(100.);
    g.step(input(ECHO));
    assert_eq!(g.hero.focus, 100.);
    until(&mut g, 0, |s| s.ghost.is_none());
    assert_eq!(count(&g, Fx::Echo), 1);
    assert_eq!(count(&g, Fx::Damage), 4);
    assert!(g.history.is_empty());
}

#[test]
fn a_leap_ignites_and_slows_then_strikes_again_without_refreshing_the_burn() {
    let mut g = opponent(DUMMY, 7.);
    g.perks = (1 << 5) | (1 << 13) | (1 << 20);
    g.step(input(LEAP));
    until(&mut g, 0, |s| s.hero.b.height > 0.);
    assert_eq!(count(&g, Fx::Damage), 0);
    until(&mut g, 0, |s| !s.history.is_empty());
    assert!(g.hero.b.p.z < -4.);
    let f = g.foes[0];
    assert!(f.burn > 0. && f.slow > 0.);
    assert_eq!(g.zones[0].kind, Area::Echo);
    until(&mut g, 0, |s| s.zones.is_empty());
    assert!(g.foes[0].burn < f.burn);
    assert_eq!(g.hero.streak, 2);
    until(&mut g, 0, |s| s.foes[0].burn == 0. && s.foes[0].slow == 0.);
    let hits = |style| events(&g, Fx::Damage).filter(|e| e.b == style).count();
    assert_eq!(hits(2.), 1); // landing
    assert_eq!(hits(3.), 1); // aftershock
    assert!(hits(5.) > 1); // periodic fire
}

#[test]
fn slowing_an_enemy_prolongs_its_warning() {
    let warning = |slow| {
        let mut g = opponent(MAUL, 2.);
        g.foes[0].slow = slow;
        g.foes[0].cd = 0.;
        g.step(input(0));
        assert_eq!(g.foes[0].b.anim.act, Act::Windup);
        g.foes[0].b.anim.duration
    };
    assert!(warning(2.) > warning(0.));
}

#[test]
fn breaking_a_ward_removes_protection_and_rewards_only_once() {
    let mut g = opponent(MAUL, 4.);
    g.spawn(BEACON, v(3., 0.), 1., 1., false);
    g.hero.focus = 0.;
    g.hero.b.hp = 50.;
    let before = g.foes[0].b.hp;
    g.damage_foe(0, 20., 0., V::ZERO, 0., 0);
    let protected = g.foes[0].b.hp;
    let lethal = g.foes[1].b.max * 2.;
    assert!(g.damage_foe(1, lethal, 0., V::ZERO, 0., 0));
    assert!(!g.damage_foe(1, lethal, 0., V::ZERO, 0., 0));
    assert!(g.hero.b.hp > 50. && g.hero.focus > 0.);
    assert_eq!(count(&g, Fx::Kill), 1);
    g.damage_foe(0, 20., 0., V::ZERO, 0., 0);
    assert!(before - protected < protected - g.foes[0].b.hp);
}

#[test]
fn an_urn_chain_reaction_spares_the_hero_and_cannot_repeat_a_kill() {
    let mut g = opponent(URN, 1.);
    g.spawn(URN, v(0., -3.), 1., 1., false);
    g.spawn(MAUL, v(0., -5.), 1., 1., false);
    g.damage_foe(0, 10., 0., V::NORTH, 0., 0);
    assert_eq!(count(&g, Fx::Kill), 1);
    until(&mut g, 0, |s| s.zones.is_empty());
    assert_eq!(count(&g, Fx::Kill), 2);
    assert_eq!(count(&g, Fx::Burst), 2);
    assert!(g.foes[2].b.hp < g.foes[2].b.max);
    assert_eq!(g.hero.b.hp, g.hero.b.max);
}

#[test]
fn movement_dodges_and_knockback_stay_inside_the_arena() {
    let mut g = arena();
    let dir = v(1., -1.).norm();
    let max = g.bounds - v(HERO_RADIUS, HERO_RADIUS);
    for tick in 0..360 {
        if tick == 260 {
            g.hurt(0, 5., dir, true, false);
        }
        let buttons = match tick {
            180 => DODGE,
            300 => LEAP,
            _ => SPRINT,
        };
        g.step(Input {
            dir,
            aim: dir,
            ..input(buttons)
        });
        let p = g.hero.b.p;
        assert!(
            p.x.abs() <= max.x && p.z.abs() <= max.z,
            "escaped at tick {tick}: {p:?}"
        );
    }
    assert_eq!(g.hero.b.p, v(max.x, -max.z));
    assert_eq!(count(&g, Fx::Hurt), 1);
    assert_eq!(count(&g, Fx::Dodge), 1);
    assert_eq!(count(&g, Fx::Skill), 1);
}

#[test]
fn a_phasing_roll_passes_through_an_actor_but_not_a_pillar() {
    for (phase, wall) in [(false, false), (true, false), (true, true)] {
        let mut g = opponent(DUMMY, 2.);
        if phase {
            g.perks = 1 << 4;
        }
        if wall {
            g.objects.push(Obstacle {
                p: v(0., -4.),
                r: 0.6,
            });
        }
        g.step(input(DODGE));
        rest(&mut g);
        assert_eq!(g.hero.b.p.z < g.foes[0].b.p.z, phase);
        if wall {
            assert!(g.hero.b.p.z >= -4. + 0.6 + HERO_RADIUS - 0.001);
        }
    }
}

#[test]
fn lethal_knockback_keeps_both_bodies_in_bounds() {
    let mut g = opponent(GUARDIAN, 100.);
    let f = g.foes[0];
    g.damage_foe(0, 2. * f.b.max, 0., V::NORTH, 6., 0);
    g.step(input(0));
    assert!(g.foes[0].b.p.z.abs() <= g.bounds.z - f.radius);
    let edge = g.bounds.x - HERO_RADIUS;
    g.hero.b.p = v(edge, 0.);
    g.hurt(0, g.hero.b.max * 2., v(1., 0.), true, false);
    g.step(input(0));
    assert!(
        g.hero.b.p.x <= edge,
        "corpse at {:?}, max x {edge}",
        g.hero.b.p
    );
}

#[test]
fn echo_remains_in_the_arena_even_after_all_targets_die() {
    let mut g = opponent(GUARDIAN, 2.);
    g.hero.b.p.x = g.bounds.x - HERO_RADIUS;
    g.hero.focus = 100.;
    g.step(input(ECHO));
    g.damage_foe(0, 2. * g.foes[0].b.max, 0., V::NORTH, 0., 0);
    until(&mut g, 0, |s| {
        let Some(ghost) = s.ghost else { return true };
        let p = ghost.b.p;
        assert!(
            p.x.abs() <= s.bounds.x && p.z.abs() <= s.bounds.z,
            "ghost escaped to {p:?}"
        );
        false
    });
}

#[test]
fn repeatedly_raising_guard_cannot_refresh_the_parry_window() {
    let mut g = arena();
    g.step(input(GUARD));
    g.step(input(0));
    g.step(input(GUARD));
    assert_eq!(g.hero.b.anim.act, Act::Guard);
    assert!(g.hero.guard_lock > 0.);
    assert!(!g.hurt(0, 10., -V::NORTH, false, false));
    assert_eq!(count(&g, Fx::Block), 1);
}

#[test]
fn critical_life_steal_scales_with_damage_but_thorns_cannot_heal_or_crit() {
    let mut g = opponent(MAUL, 3.);
    g.hero.b.hp = 40.;
    g.stats[CRIT] = 100.;
    g.stats[CRIT_DAMAGE] = 200.;
    g.stats[STEAL] = 10.;
    g.stats[THORNS] = 50.;
    g.stats[ARMOR] = 20.;
    g.damage_foe(0, 20., 0., V::NORTH, 0., 0);
    assert_eq!(g.hero.b.hp, 44.);
    g.hurt(1, 20., -V::NORTH, false, false);
    assert_eq!(g.hero.b.hp, 28.);
    let hits: Vec<_> = events(&g, Fx::Damage).map(|e| (e.a, e.c)).collect();
    assert_eq!(hits, [(40., 1.), (10., 0.)]);
    assert_eq!(g.hero.streak, 0);
}

#[test]
fn the_third_hit_chains_once_to_another_target_and_can_trigger_a_kill() {
    let mut g = opponent(DUMMY, 2.);
    g.spawn(HOUND, v(2., -2.), 1., 1., false);
    g.foes[1].b.hp = 1.;
    g.hero.b.hp = 50.;
    g.perks = (1 << 12) | (1 << 16) | (1 << 24);
    for _ in 0..2 {
        g.damage_foe(0, 1., 0., V::NORTH, 0., 0);
    }
    assert_eq!(count(&g, Fx::Chain), 0);
    g.damage_foe(0, 1., 0., V::NORTH, 0., 0);
    assert_eq!(events(&g, Fx::Chain).map(|e| e.id).collect::<Vec<_>>(), [2]);
    assert!(!g.foes[1].alive());
    assert!(g.hero.b.hp > 50.);
    assert_eq!(g.zones.len(), 1);
    assert_eq!(g.zones[0].kind, Area::Shards);
}

#[test]
fn a_duelists_interrupted_windup_never_lands() {
    let mut g = opponent(DUELIST, 2.);
    g.foes[0].cd = 0.;
    g.step(input(0));
    assert_eq!(g.foes[0].b.anim.act, Act::Windup);
    g.damage_foe(0, 1., g.foes[0].poise_max, V::NORTH, 0., 0);
    assert_eq!(g.foes[0].b.anim.act, Act::Stagger);
    until(&mut g, 0, |s| s.foes[0].b.anim.act == Act::Idle);
    assert_eq!(count(&g, Fx::Strike), 0);
    assert_eq!(g.foes[0].poise, g.foes[0].poise_max);
    assert_eq!(g.hero.b.hp, g.hero.b.max);
}

fn mastery(weapon: usize) -> Sim {
    let mut g = arena();
    g.stats[0] = weapon as f32;
    g.perks = 1 << 25;
    g
}

fn finish_art(g: &mut Sim) {
    rest(g);
    until(g, 0, |s| s.shots.is_empty() && s.zones.is_empty());
}

#[test]
fn starstep_steers_through_threats_then_detonates_at_departure() {
    for heading in [v(1., 0.), V::NORTH] {
        let mut g = mastery(0);
        g.spawn(DUMMY, V::NORTH * 1.5, 1., 1., false);
        let side = v(1., 0.);
        g.spawn(DUMMY, side * 1.5, 1., 1., false);
        g.step(Input {
            dir: -heading,
            aim: heading,
            ..input(SKILL)
        });
        // Movement never overrides the manually chosen heading.
        until(&mut g, 0, |s| !s.history.is_empty());
        let end = heading * 4.8;
        assert!((g.hero.b.p - end).len() < 1e-4);
        assert_eq!(g.history[0].p, end * 0.5);
        assert_eq!(g.zones.len(), 1);
        assert_eq!(g.zones[0].pos, V::ZERO);
        assert_eq!(g.zones[0].delay, 0.39);
        let target = if heading == side { 2 } else { 1 };
        assert!(events(&g, Fx::Damage).any(|e| e.id == target && e.b == 4.));
        assert_eq!(events(&g, Fx::Damage).filter(|e| e.b == 3.).count(), 0);
        finish_art(&mut g);
        assert_eq!(events(&g, Fx::Damage).filter(|e| e.b == 3.).count(), 2);
        assert_eq!(count(&g, Fx::Swing), 1);
        assert_eq!(count(&g, Fx::Chain), 1);
    }
}

#[test]
fn starstep_clips_the_entire_path_and_can_leave_cover() {
    let mut g = mastery(0);
    // Off-center pillar whose far face is well short of the blink endpoint.
    let column = Obstacle {
        p: v(0.68, -2.3),
        r: 0.53,
    };
    g.objects.push(column);
    g.step(input(SKILL));
    rest(&mut g);
    assert!(g.hero.b.p.z > -2.3);
    assert!(((g.hero.b.p - column.p).len() - column.r - HERO_RADIUS).abs() < 0.002);
    g.hero.skill_cd = 0.;
    g.step(Input {
        aim: -V::NORTH,
        ..input(SKILL)
    });
    rest(&mut g);
    assert!(g.hero.b.p.z > 2.6);

    for i in 0..72 {
        let mut g = mastery(0);
        let dir = V::NORTH.rot(i as f32 * std::f32::consts::TAU / 72.);
        let p = v(dir.x * 11., dir.z * 13.);
        g.hero.b.p = p;
        g.step(Input {
            aim: dir,
            ..input(SKILL)
        });
        rest(&mut g);
        let end = g.hero.b.p;
        assert!(end.x.abs() <= g.bounds.x - HERO_RADIUS && end.z.abs() <= g.bounds.z - HERO_RADIUS);
        assert!((end - p).dot(dir.side()).abs() < 0.001);
        assert!((end - p).len() <= 4.801);
    }
}

#[test]
fn prism_fan_pierces_rows_without_a_fivefold_point_blank_hit() {
    let mut g = mastery(1);
    for p in [
        V::NORTH,
        V::NORTH * 6.,
        V::NORTH * 10.75,
        V::NORTH.rot(-0.48) * 8.,
        V::NORTH.rot(0.48) * 8.,
    ] {
        g.spawn(DUMMY, p, 1., 1., false);
    }
    g.step(input(SKILL));
    until(&mut g, 0, |s| !s.history.is_empty());
    assert_eq!(g.hero.b.p, V::ZERO);
    assert_eq!(g.shots.len(), 5);
    assert!(g
        .shots
        .iter()
        .all(|s| s.kind == Bolt::Wave && s.volley == g.shots[0].id));
    assert!(g.foes[0].mark > 5.9);
    finish_art(&mut g);
    assert_eq!(count(&g, Fx::Shot), 5);
    for id in 1..=5 {
        assert_eq!(
            events(&g, Fx::Damage)
                .filter(|e| e.id == id && e.b == 3.)
                .count(),
            1
        );
    }
    assert_eq!(count(&g, Fx::Damage), 6);
    assert_eq!(count(&g, Fx::Mark), 1);
    let close: f32 = events(&g, Fx::Damage)
        .filter(|e| e.id == 1)
        .map(|e| e.a)
        .sum();
    assert_eq!(close, 48., "comparable to a 2.18x Star Needle");
}

#[test]
fn filling_the_projectile_pool_does_not_reclassify_earlier_waves() {
    for count in [126, 127, 128] {
        let mut g = mastery(1);
        g.start_lock = 3.;
        for _ in 0..count {
            g.shoot(Bolt::Wave, 0, V::ZERO, V::NORTH, 6., 12.)
        }
        g.step(input(SKILL));
        until(&mut g, 0, |s| !s.history.is_empty());
        assert_eq!(g.shots.len(), 128);
        assert!(g.shots[..count]
            .iter()
            .all(|s| s.volley == 0 && s.size == 0.85));
        assert!(g.shots[count..]
            .iter()
            .all(|s| s.volley != 0 && s.size == 0.48));
        if count < 128 {
            assert_eq!(g.shots[count].dir, V::NORTH);
        }
    }
}

#[test]
fn faultline_places_four_timed_bursts_and_breaks_posture_along_the_line() {
    let mut g = mastery(2);
    for d in [2.9, 8.4] {
        g.spawn(DUMMY, V::NORTH * d, 1., 1., false);
    }
    g.step(input(SKILL));
    until(&mut g, 0, |s| !s.history.is_empty());
    assert_eq!(g.hero.b.p, V::ZERO);
    assert_eq!(g.zones.len(), 4);
    assert_eq!(count(&g, Fx::Damage), 1);
    assert_eq!(g.foes[0].poise, 14.);
    for (i, z) in g.zones.iter().enumerate() {
        assert_eq!(z.kind, Area::Shards);
        assert_eq!(z.pos, V::NORTH * [1.8, 4., 6.2, 8.4][i]);
        assert!((z.delay - [0.17, 0.33, 0.49, 0.65][i]).abs() < 1e-5);
    }
    finish_art(&mut g);
    assert_eq!(count(&g, Fx::Burst), 4);
    assert_eq!(count(&g, Fx::Shatter), 1);
    assert_eq!(events(&g, Fx::Damage).filter(|e| e.id == 1).count(), 3);
    assert_eq!(events(&g, Fx::Damage).filter(|e| e.id == 2).count(), 1);
}

#[test]
fn mastery_arts_and_delayed_hits_stop_at_walls_and_pillars() {
    use crate::maze::Wall;
    for weapon in 0..3 {
        for pillar in [true, false] {
            let mut g = mastery(weapon);
            if pillar {
                g.objects.push(Obstacle {
                    p: v(0., -2.4),
                    r: 0.25,
                });
            } else {
                g.maze.walls.push(Wall {
                    p: v(0., -2.4),
                    half: v(8., 0.06),
                });
            }
            g.spawn(DUMMY, V::NORTH * 3.15, 1., 1., false);
            g.step(input(SKILL));
            until(&mut g, 0, |s| !s.history.is_empty());
            if weapon == 2 {
                assert_eq!(g.zones.len(), 1)
            }
            // Changing loadout after impact cannot let the delayed attack
            // inherit the standard sword's more forgiving edge tolerance.
            g.perks = 0;
            finish_art(&mut g);
            assert!(g.hero.b.p.z > -2.4 + HERO_RADIUS);
            assert_eq!(count(&g, Fx::Damage), 0, "weapon {weapon}, pillar {pillar}");
            assert_eq!(count(&g, Fx::Mark), 0);
        }
    }
    let mut g = mastery(2);
    g.hero.b.p = v(0., -10.);
    g.step(input(SKILL));
    until(&mut g, 0, |s| !s.history.is_empty());
    assert_eq!(g.zones.len(), 2);
    assert!(g.zones.iter().all(|z| z.pos.z.abs() < g.bounds.z));
}

#[test]
fn mastery_arts_obey_existing_cost_timing_and_replay_rules() {
    for weapon in 0..3 {
        for haste in [0., 14., 32., 46.] {
            let mut g = mastery(weapon);
            g.stats[HASTE] = haste;
            g.hero.stamina = 19.;
            g.stats[REGEN] = 0.;
            g.step(input(SKILL));
            assert_eq!(g.hero.skill_cd, 0.);
            assert_eq!(count(&g, Fx::Skill), 0);
            g.step(input(0));
            g.hero.stamina = 100.;
            g.step(input(SKILL));
            assert_eq!(g.hero.skill_cd, [7.5, 6.5, 8.][weapon]);
            assert_eq!(g.hero.b.anim.act, Act::Heavy);
            for _ in 0..140 {
                g.step(input(SKILL));
            }
            assert_eq!(count(&g, Fx::Skill), 1);
            assert_eq!(g.hero.stamina, 80.);
            assert_eq!(g.history.len(), 1);
            assert_eq!(g.history[0].style, 4);
            assert_eq!(g.history[0].combo, 2);
            assert!(g.shots.is_empty() && g.zones.is_empty());
            g.events.clear();
            g.hero.focus = 100.;
            g.perks |= (1 << 7) | (1 << 17);
            g.step(input(ECHO));
            until(&mut g, 0, |s| s.ghost.is_none());
            assert_eq!(count(&g, Fx::Swing), 6);
            assert!(events(&g, Fx::Swing).all(|e| e.id == 99 && e.c == 18.));
            // Twin Moons waves still fire once per replayed swing. The
            // alternate art's travel, fields and volley do not repeat.
            assert_eq!(count(&g, Fx::Shot), 6);
            assert!(g.zones.is_empty());
            assert_eq!(g.history.len(), 1);
        }
    }
}

#[test]
fn mastery_windups_match_base_arts_across_attack_speeds() {
    for weapon in 0..3 {
        for haste in 0..=46 {
            let impact = |mastered: bool| {
                let mut g = mastery(weapon);
                if !mastered {
                    g.perks = 0;
                }
                g.stats[HASTE] = haste as f32;
                until(&mut g, SKILL, |s| !s.history.is_empty());
                let t = g.time;
                rest(&mut g);
                assert_eq!(g.history.len(), 1);
                (t, g.time)
            };
            assert_eq!(impact(true), impact(false), "weapon {weapon} haste {haste}");
        }
    }
}

#[test]
fn holding_the_art_button_recasts_once_per_cooldown() {
    for weapon in 0..3 {
        let mut g = mastery(weapon);
        g.stats[REGEN] = 0.;
        g.hero.stamina = 100.;
        let mut previous = None;
        for cast in 1..=3 {
            until(&mut g, SKILL, |s| s.history.len() == cast);
            assert_eq!(count(&g, Fx::Skill), cast);
            assert_eq!(g.hero.stamina, 100. - cast as f32 * 20.);
            if let Some(t) = previous {
                let elapsed: f32 = g.time - t;
                assert!((elapsed - [7.5, 6.5, 8.][weapon]).abs() < 2. * DT);
            }
            previous = Some(g.time);
        }
        finish_art(&mut g);
        assert_eq!(count(&g, Fx::Swing), 3);
        assert_eq!(count(&g, Fx::Shot), [0, 15, 0][weapon]);
        assert_eq!(count(&g, Fx::Burst), [3, 15, 12][weapon]);
    }
}

#[path = "order_tests.rs"]
mod orders;

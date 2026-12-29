# Moonlit lighting

The goal for 1.3 was a darker dungeon where a player can still pick out the head of a spear, a moving enemy and the next attack. In a chamber, open **Esc → Options → Graphics → Preview in chamber**. The camera and fight stay fixed while you change the light.

**Classic** keeps the earlier light positions, neutral reflections and color treatment. It shares the new geometry, materials and combat effects. For an exact 1.2 reference, use the earlier [tagged page](https://github.com/RollyPanda/vesperfall/blob/v1.2.0/dist/Vesperfall.html).

## How the image is built

| Technique | Why use it here | What to look for |
| --- | --- | --- |
| Three-point lighting | A directional key casts shadows. A broad sky fill keeps dark armor legible. Light from the opposite side outlines the figure. A small lantern follows the camera side of the hero. | Turn around in the cloister and watch the shield and cape separate from the stone. |
| Physically based textures | A shared tile stores hammered slopes, polish and weave. The shader samples it in the character’s original pose so the surface moves with the armor. The stone and bronze have their own relief, oxidation and roughness. | Inspect a blade and a cloak in Character, then look at the damp floor in the garden. |
| Image-based lighting | The game builds an HDR panorama for each setting and filters the reflections by roughness. The images are generated locally. | Polished metal picks up bright windows. Weathered surfaces give a broader, dimmer reflection. |
| Procedural scattering | Separate seeded placement keeps clusters by walls and columns and leaves room for the central dial, relics and gates. | Revisit a room with different detail settings. The main clusters stay in place. |
| Volumetric lighting | The renderer samples the air along each camera ray. Scene depth ends the ray, and the key light’s shadow map blocks samples behind objects. The floor uses the same projected pattern. | Toggle Light shafts under an arcade or in front of a rose window. |
| Digital set extension | Geometry beyond the play area gives the openings depth as the camera moves. | Look through the gates for bells, waterfalls, furnaces and an orrery. These are distant scenery. |
| Effects simulation | Cosmetic particles respond to gravity, wind and landing impulses without consuming the randomness used by combat. | Watch sparks bounce after a parry, leaves scatter on landing and embers rise in the forge. |
| Day-for-night relighting | The existing architecture gets cooler directional light, less sky fill and region-specific fog. Warm braziers help mark the edges of the arena. | Compare the blue cloister with the orange forge. Both keep a visible route to the gates. |
| Cinematic color grading | A split tone shapes shadows and midtones before ACES filmic tone mapping. Intense emissive colors are protected. The health warning is added after the grade and the interface is drawn separately. | Brightness changes the world while the interface retains its colors. |

## Detail and accessibility

| Setting | World rendering |
| --- | --- |
| High | Up to four multisamples, 2048² directional shadow map and 12 volume samples at the scene resolution. |
| Balanced | Adaptive scene resolution, 1536² shadow map and seven volume samples at half width and height. |
| Performance | Detailed models and the light rig with no shadow map, HDR environment or post-processing passes. |
| Compatibility graphics | Separate low-poly canvas renderer with the same Rust simulation and character saves. |

The HDR passes require floating-point color targets. On devices without them the detailed renderer still uses the light rig. **Light shafts** appears when available with Moonlit. **Brightness** runs from 0.7× to 1.5×. **Ambient motion** and the system reduced-motion preference turn off the new particle field and stop the drift in the shafts. Essential combat indicators remain active.

The preview redraws just the lighting and current scene. It never advances Rust time, enemy behavior or the equipment state. Lighting settings are optional in the existing save format. Older saves start with Moonlit, 1× brightness and shafts enabled where supported.

## Verification

Run `npm run build` and `node tools/build.mjs --test` first. See the [full check list](../README.md#verify) for browser setup.

- `node tests/lighting-menu.mjs` exercises the actual menu, slider limits, small windows, save reload and simulated WebGL loss. It compares the encounter before and after the preview.
- `node tests/shaft-occlusion.mjs` isolates a shaft in a black room. A foreground wall and a separate off-camera ceiling must each block it. Removing the ceiling must restore the original illumination.
- `node tests/lighting.mjs --gallery` renders each precinct, the crypt and the Hollow Ways. It checks luminance, exposure, quality changes, shared textures and disposal. The additional `-vista` images use a raised inspection camera.
- `node tests/postfx.mjs` records fixed views and a theoretical upper bound on post-process texture lookups. These counts do not measure frame rate.
- `npm test` includes material lifetime, particle motion, terrain spacing, image-based lighting, projection and save validation cases.

These checks run in Chromium on Linux using software WebGL or with WebGL disabled. Native frame rate and macOS launcher behavior still need a test on a physical Mac.

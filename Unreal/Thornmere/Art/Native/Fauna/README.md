# Native fauna asset pack

All geometry and motion here is original Thornmere work. The eight browser-era
skull and torso profiles authored in Blender are reused from
`Content/Valley/blenderFauna23.js`; all limbs, organic connections, ears, tails,
horns, hooves/paws, the horse, rigging, bone weights, and animation clips are
original to this native pipeline. No downloaded animal model or animation
was added. The user's attached bunny GLB was inspected only for metadata:
it is a single unrigged mesh with no animation or embedded licence metadata
and is not distributed or used by this pack.

## Assets

Nine quadrupeds: Deer, Boar, Wolf, Hare, Cow, Sheep, Pig, Goat, Horse.

- Each animal: `Animal_<Species>.fbx`, **20-bone** articulated skeletal mesh.
- Each species' five animation FBXs: `Animal_<Species>_Idle.fbx`,
  `_Walk.fbx`, `_Run.fbx`, `_Graze.fbx`, `_Fall.fbx`.
- Body bob, authored in-place foot contact/swing trajectory, two-link knee/hock
  IK, neck and head counter-motion, ears/tails, grazing and fall positions
  are baked into the animation exports. Root translation remains stationary.
- Native skin geometry has **2,888–3,776 triangles** per species; no imported
  high-poly textures or skeletal-animation dependencies.
- Authored locomotion speeds and animation duration are recorded in
  `manifest.json` in centimetres per second.

## Unreal import

The project-native importer consumes `manifest.json`. Import the nine skeletal
mesh FBXs into `/Game/Native/Fauna` with mesh animation import disabled and
create `Animal_<Species>_Skeleton` with each mesh. Import each animation-only
FBX against its matching skeleton with mesh import disabled. Keep asset names
exactly as listed in the manifest. The FBXs are metric, authored +X forward
and Z up; all animation and mesh files share identical export axis settings.

The native `ATMNativeFauna` actor loads these exact paths, uses
`UTMNativeMotionInstance` to blend clips, owns deterministic movement and
grounding via the terrain actor's static height/water queries, and reduces
evaluation cadence for distant animals. Call `Initialize(FName, int32, FVector)`
after spawning. `SetFallen(true)` plays the non-looping fall. These are
native visual/ambient animals; this actor alone does not create harvest
rewards or combat damage.

## Deterministic coat variation

Each of the nine species has its original Blender material palette plus one
authored alternate body/undercoat palette. The world seed and spawn origin
select the coat independently of behavior RNG. Both looks reuse the same
mesh, skin weights and animation clips (18 potential species/coat combinations
from nine skeletal meshes). Native slot overrides preserve eye, horn, hoof,
mane, inner-ear and other details; the importer generates a skeletal-compatible
`/Game/Native/Materials/M_ThornmereFaunaCoat` material with a vector `Color`
parameter. Shared per-colour dynamic instances are created only during
initialization; no recolouring or allocation occurs during movement/tick.
Missing coat assets retain the original palette.

## Regenerate and validate

From the project directory, using Blender 4.x:

```sh
blender -b -t 4 -P Art/Native/Fauna/BuildNativeFauna.py
blender -b -t 4 -P Art/Native/Fauna/ValidateNativeFauna.py
```

The validator actually imports all 54 FBXs into Blender and checks matching
bone hierarchy, vertex skin weights, triangle counts, non-static animation
poses, finite evaluated positions and stationary root motion. The 54-export
round-trip passed with Blender 4.3.2. Native Unreal import/build/playtesting
requires the user's Unreal Engine editor and remains a separate check.

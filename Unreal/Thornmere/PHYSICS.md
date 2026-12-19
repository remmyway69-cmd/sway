# Thornmere — scalable physics architecture (V14 implementation + roadmap, not a benchmark)

**V14 status:** a bounded 80-projectile pool with fixed 60 Hz swept collision, orientation-aware static geometry and motor sliding, local formation steering, material-specific cosmetic debris collisions, rubble, and separate co-op motion transport are implemented. Campaign/economy remains 20 Hz; hero motor remains at 120 Hz. General-purpose rigid-body joints, cloth/soft-body solvers, volumetric fluids, 1,000 simultaneous fully active dynamic bodies, and dedicated-server hosting remain future milestones. Tests exercise 1,000 spatial proxies and a full siege; they do not establish a 60 FPS GPU benchmark.

## 1. Scope and performance
Target current custom browser engine (JavaScript, WebGL2; Canvas/software fallback). Optional native Unreal 5.9/Chaos C++ integration is a separate port, not part of V13. Target 60 FPS at 1920×1080 on a GTX 1050-class desktop with 8 GB RAM, maximum 1,000 active collision proxies: up to 800 soldiers/NPCs, 120 loose rigid bodies, 80 projectiles. Static building/terrain colliders, sleeping objects, distant formation simulation, and visual-only particles are separate. Use measured device tiers; this is an acceptance target, not measured or guaranteed performance.

V13 already uses a 20 Hz campaign/combat simulation, variable-frame local movement and procedural animations, selective collisions, effects and host-controlled gameplay. Proposed physics service below replaces/centralizes these paths incrementally. It does not assert that V13 has a general rigid/soft/fluid solver.

## 2. Architecture and simulation loop

```text
Player input / NPC intentions / network commands
                 |
                 v
        Host/server validation + command queue
                 |
                 v
        Authoritative fixed 60 Hz physics clock
                 |
         +-------+-------------------------------+
         | ECS/data-oriented body registry       |
         | static terrain heightfield + grid     |
         | dynamic spatial hash / active islands |
         +-------+-------------------------------+
                 |
          Swept broad phase --> narrow phase --> contacts/TOI
                 |
         Joint/contact solver (island iterations)
                 |
     Gameplay events: hit, fall, collapse, splash, arrive
                 |
         Health / resource / destruction state (20 Hz)
                 |
       Snapshot ring + interpolation / prediction
                 |
        WebGL2 instance batches + visual effects + spatial audio
```

Host/server schedules simulation by monotonic elapsed clock. Clamp elapsed to 100 ms, cap to 4 physics substeps per rendered frame; if overloaded, drop wall-clock backlog, record telemetry, and reduce non-authoritative visual quality rather than enlarging timestep. At each 1/60 s step: consume ordered validated inputs; wake relevant bodies and update kinematic movement; integrate velocities using semi-implicit Euler and gravity; compute swept candidates with layer filtering; resolve static contacts, impulses, friction, penetration bias and joints with bounded iterations, using continuous collision detection (CCD) for high-speed arrows and debris; integrate transforms; update sleeping/islands and queue deduplicated events. Process campaign/resource state every third tick; pause only at tick boundary; speed multipliers advance more ticks subject to performance caps. Interpolate between two consecutive completed snapshots using accumulator alpha, never between authoritative and arbitrary client positions. One-way gameplay event IDs prevent duplicated damage or audio on reconciliation.

| Body class | Collision representation | Simulation |
|---|---|---|
| Lords, NPCs and troops | swept capsule, slope and step limit | kinematic motor with acceleration, ground snap, slope friction and separation; far units use aggregate formation movement |
| Buildings and defenses | heightfield footprint, rotated OBBs, authored compound shapes | static; construction stages update collider and nav occupancy; active only after material/support checks |
| Crates, shattered timber and rocks | convex box/hull | rigid body with mass, inertia, friction, restitution, sleeping; cap debris lifetime |
| Arrow/bolt | swept sphere/segment | ballistic gravity/drag, time-of-impact hit; owner/team/cooldown filters; host resolves damage |
| Banners, ropes and cloth | constrained point chains | position-based dynamics (PBD), 4–6 iterations nearby, wind-driven visual shader further away; gameplay colliders stay simple |
| Streams, ponds and rain | terrain water surface/height field | buoyancy/drag for important objects, shallow ripple tiles for visible water, GPU/visual particles for rain; not full volumetric fluid |
| Grass, sparks, dust, smoke | visual particles and vertex animation | GPU or pooled batched effects; no individual collision unless a gameplay effect is separately modeled |

Building destruction: health and load-bearing state trigger authored stages, remove affected colliders/nav obstacles atomically at tick boundary, spawn a limited number of physical chunks around important impacts, render remaining rubble as static instanced meshes. Physics does not decide resource refunds. Impacts choose audio based on material pair and relative speed.

## 3. Optimization and budget
60 FPS = 16.67 ms frame budget. Starting allocation: main-thread input/gameplay 2 ms, physics worker 4 ms wall time (overlap with main thread if platform allows), render preparation 2 ms, GPU 7 ms, compositing/headroom 2–3 ms. Track wall-time critical path, not summed overlapping worker and GPU timings. Maximum solver contact pairs 6,000/tick and six iterations for nearby islands; never silently discard gameplay-critical contacts. Defer decorative contacts and use conservative blocking if a crowded gameplay island exceeds budget. Spatial hash cell size tuned around 1–2× typical body diameter; terrain queries via precomputed heightfield and static grid; fast projectiles query swept AABB. Sleeping bodies removed from dynamic broad phase. Use collision layer masks; group army formations and separate nearest neighbors only rather than testing all pairs. Low-tier optional 30 FPS visual rendering with same authoritative simulation; degrade shadows, grass density, debris, cloth, water, and particle count before reducing logic quality.

LOD uses distance, visibility and gameplay relevance. Nearby individual NPCs fully updated; mid-distance 20 Hz steering/interpolated animation; remote formations and NPC travel via strategic route state. No gameplay teleport through static blockers. Use authored obstacle/road graph and nav invalidation on build/rotate/destroy. Profile 1,000 active objects in representative siege, town crowd, weather, and destruction scenarios; accept only after p95 frame time ≤16.67 ms over 10 minutes on target PC. Include bottleneck traces, 1% low FPS, memory, contact count, timestep cap and reconciliation failures. Stress 2,000 mostly dormant objects, burst destruction, and high latency.

## 4. Rendering and animation
Physics publishes immutable previous/current positions, rotations and event IDs; renderer uses interpolated transforms, instanced meshes, static chunks and distance-based LOD. Keep shader deformation for grass and tree canopies separate from trunk collision. Root-motion-aware animation derives stride from resolved displacement to avoid foot sliding; IK projects feet onto heightfield. Weapon collision follows bounded attack phase, not animation frame rate. Effects derive from authoritative impacts but cosmetic dust, ripples and cloth use local seeds. Audio uses material impact pairs, foot surface, force-dependent gain, spatial position, occlusion/voice cap. Pool particle buffers and use GPU billboard/instanced batches. Camera collision uses sphere sweep and smoothing against static geometry. WebGL context loss restores render resources from CPU-side asset handles, not game state.

## 5. Memory and threading
Use preallocated structure-of-arrays typed arrays for position, velocity, rotation, angular velocity, inverse mass, radius, group/layer, flags, generation and body ID. Reserve 2,048 body slots; free list + generation counters prevent stale handle reuse. Contact pool sized 6,000; broadphase buckets and ring of command/event records reused. Allocate no objects in the inner loop. Budget 4 MiB for body/contact/broadphase tables, 8 MiB for snapshots/staging, 16 MiB for cached collision tiles, 4 MiB for queues and scratch; validate under load. Terrain chunks stream with LRU and active radius. Memory caps are initial design budgets, not current measured footprint. Worker uses transferable double-buffer snapshots; SharedArrayBuffer only when cross-origin isolation is available. Fallback main-thread fixed-step with tighter visual budgets. Avoid retaining old scene buffers; release GL resources and decoded textures on chunk eviction/context loss. Audio cap 32 simultaneous nearby emitters.

## 6. Multiplayer safety
Clock, positions, inventory, damage, ownership and collisions are authoritative on host or dedicated server. Clients submit intentions only with bounded finite fields, sequence, tick, sender, ownership and cooldown; validate costs, placement, distances, movement, combat team, command rates and permission before mutation. Snapshot at 10–20 Hz with interpolation buffer; local lord prediction and correction, remote interpolation, explicit sequence and state acknowledgements. Reconcile against server ties, not floating-point lockstep across browsers. Host migration requires authenticated signed state and consensus policy. For competitive play, an independent authoritative service, authenticated sessions, server-owned progression and replay/audit logs are required. V13's direct peer host can be modified: it cannot guarantee cheat-free PvP. Save checksums detect corruption only, not malicious edits.

## 7. Platform integration
- Windows 10/11, Chromium/Firefox, WebGL2: start with 1080p, resolution scaling 70–100%, texture/geometry quality tiers; profile GTX 1050 and RX 460 specifically. Integrated GPUs and software fallback require lower effects and camera geometry budgets. DirectX 12 is not a browser API requirement.
- Browser tab background: timers may be throttled; pause local simulation on visibility loss or keep dedicated server running. Don't advance combat based on elapsed wall-clock after wake. WebRTC requires network-compatible peers or TURN.
- macOS/Linux: feature-detect WebGL2, worker, audio and timer support; do not assume identical GPU or floating-point timing.
- Unreal native option: physics adapter in C++ backed by Chaos rigid bodies, CharacterMovement, Chaos Geometry Collections for destruction, Niagara for cosmetic particles, heightfield Landscape collisions, cloth and water components. Keep gameplay authority and collision tags independent of the renderer, use replication and dedicated server with fixed physics tick/substepping. Use Mass or instanced crowd LOD where appropriate. UE 5.9 compatibility must be built/tested with the user's actual engine installation.
- Regression tests: build/rotate/remove collision atomicity, tunneling, slope/jump/grounding, contact energy stability, sleep/wake, pool exhaustion, event deduplication, pause/resume, save restore, invalid network orders and packet fuzzing.

## 8. Implementation order
1. Instrument existing V13 and record representative performance; implement fixed-step body registry, terrain/OBB sweeps, collision layers and projectile CCD.
2. Integrate root-motion-aware locomotion, ray/sphere sweeps, nav occupancy and formation LOD.
3. Add bounded rigid bodies, destruction stages and material-paired audio; test pool caps.
4. Add cosmetic PBD cloth, local water/ripples and GPU particles. Tune quality tiers.
5. Move authoritative simulation to a server for competitive play, add client reconciliation and automated abuse tests. Benchmark at 1080p before advertising minimum requirements.

BANGALORE RAID: 3D ASSETS
39 models, 22 December 2026

WHAT IS HERE
  models      39 GLB files in six folders. Textures are inside each file.
  pictures    The same 39 as transparent PNGs, 512 x 512, for cards and menus.
              The keyboard was added later. It has a picture but no model.
  models.csv  Triangles, size, dimensions and animations for each model.

SCALE
  Y is up and the front faces +Z. The raider, vehicles, stall and tree use
  1 unit = 1 metre. Collectable objects are oversized on purpose, about
  1 unit tall, so they read from above.

THE LOOK
  Shading is painted into the texture and the materials are unlit, so the
  models look the same in any engine and need no lights.
  The ink outline is part of the mesh. Keep the materials one-sided, or the
  outline will cover the model.
  If colours bleed, set the texture filter to Nearest and turn off mipmaps.

ANIMATIONS
  raider: Idle, Walk, Run, Cheer. Auto and bus: Drive.
  Bosses, checkpoints, tree and filter coffee: Idle.
  These move separate parts. There is no skeleton, so the raider needs a
  rig before you can retarget other animations to her.

IMPORTING
  Unreal: drag the GLB into the Content Browser.
  Unity: install the glTFast package, then drop the GLB in.
  Blender: File, Import, glTF 2.0.
  Web: GLTFLoader in three.js.

CHECKED
  All 39 files pass the Khronos glTF validator with no errors, and all were
  viewed in three.js. Not tried yet: Unreal or Unity.

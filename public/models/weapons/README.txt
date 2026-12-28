Optional licensed weapon models

Add local GLB files here and register them in manifest.json.
Example key and value inside models:
"bf4/ace-23": {"format":"glb","url":"/models/weapons/bf4/ace-23.glb"}

GLB is the only supported format. Compress models with Meshopt before adding
them, for example:
npx @gltf-transform/cli optimize source.glb ace-23.glb --compress meshopt --texture-compress webp
Uncompressed GLB files also work. Draco and KTX2 are not supported.

Each key uses the game and weapon ID from the archived dataset. Package only
models you are authorized to distribute. The included viewer starts with a
labeled generic illustration and archived damage, fire rate and velocity.

# Visual references (not operating instructions)

The production meshes are ours. These references cover the exterior shape and how parts visually mate; no vendor CAD is embedded or redistributed.

- [KSB Etanorm](https://www.ksb.com/en-us/lc/products/pump/dry-installed-pump/etanorm-etanorm-myflow-etanorm-pro/e04b): horizontal end-suction pump, casing on a base, flow entering axially and leaving above; compare the coupling guard, motor and pump silhouette as distinct parts.
- [Bell & Gossett WU](https://www.xylem.com/siteassets/brand/bell-amp-gossett/resources/submittal/c-131d.pdf#page=2): real exchanger head/flange/shell proportions and directional connections. HX-04 is not a replica of this model.
- [Poly Haven Modular Industrial Pipes 01](https://polyhaven.com/id/a/modular_industrial_pipes_01): CC0 Blender/glTF reference for elbow radii, shoulders, plate flanges and seams. A candidate if we need reusable prefabs; current pipes are generated in game from shared nozzle coordinates and do not embed this kit.

`ports.json` is the source of truth for eight equipment flanges. `face` is the gasket plane in game world coordinates; `out` is its normal pointing away from the machine, not necessarily flow direction. Edit routes in `src/piping.mjs`. Then rerender the meshes and run the tests:

```sh
blender -b --python-exit-code 1 -P art/hx04.py
blender -b --python-exit-code 1 -P art/field-machinery.py
npm test
npm run build
```

- [DCI tanks and vessels](https://www.dciinc.com/products/tanks-vessels/) and [WIKA BNA](https://www.wika.com/en-en/bna.WIKA): tank manway/vent details and an external level chamber connected at both ends.
- [Siemens SIMATIC HMI](https://www.siemens.com/en-us/products/simatic-hmi/panels/) and [Rittal HMI enclosures](https://www.rittal.com/us-en_US/products/PG20231215SCH101/PG20240213SCH002): distinguish the screen, enclosure, and mounted controls.

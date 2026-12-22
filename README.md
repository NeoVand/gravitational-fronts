# Gravitational fronts

[Interactive site](https://neovand.github.io/gravitational-fronts/) for [Absorption of impulsive gravitational fronts by matter and by black holes](https://arxiv.org/abs/2612.16383) by Mostafa ‘Neo’ Mohsenvand.

Drag the point along the absorption curve to change the duration of a gravitational pulse. The readout compares the energy a Schwarzschild black hole absorbs during a distant, ultrarelativistic flyby with the leading slow-tide prediction.

The curve reproduces Figure 2b. Each row of [crossover.js](crossover.js) gives the dimensionless parameter x_c and the ratio of equations (6.5) and (6.6). The values come from the paper’s [numerical programs and transmission grids](https://github.com/NeoVand/gravitational-camera/tree/main/letters/code). The display interpolates linearly in log x_c from 0.001 to 3. The animated mesh illustrates the pulse schematically.

Serve this directory with any static HTTP server, for example `python3 -m http.server 8000`, and open [localhost:8000](http://localhost:8000). The site uses native JavaScript modules, Canvas and MathML. The licenses for the two self-hosted typefaces are in [fonts](fonts/).

# Gravitational fronts

[Interactive companion](https://neovand.github.io/gravitational-fronts/) to [Absorption of impulsive gravitational fronts by matter and by black holes](https://arxiv.org/abs/2612.16383) by Mostafa ‘Neo’ Mohsenvand.

## Wave scattering

Change the angular mode or carrier frequency to solve the odd-parity Regge–Wheeler equation for a Schwarzschild black hole. Both views sample the same time-dependent solution. The field combines the master variable with the equatorial angular factor cos(ℓφ). The radial plot shows the signed waveform and the potential scaled to unit height. The distance coordinate in both views is the tortoise radius.

[solver.js](solver.js) evolves a Gaussian packet of width 12 M in geometrized units. It uses a second-order characteristic scheme in u = t − r* and v = t + r* with spacing 0.16 M. The incoming data on u = −960 M are exp(−v²/(2σ²)) cos(ω₀v). The other initial edge carries no outgoing radiation. A web worker integrates the grid after each parameter change and sends the visible time slices to the player. Playback and scrubbing only interpolate between those slices.

The displayed percentages integrate energy across the two future null boundaries at u = 200 M and v = 400 M. The discrete flux includes the potential term at finite radius. These boundaries approximate the horizon and future null infinity. The calculation treats a linear perturbation with a fixed background.

## Comparing responses

The comparison uses the paper’s impulsive fronts, each composed of many wave modes. The uniform sphere uses its analytic moment ratio. The Schwarzschild ratios use the moments behind Table 2 in [r22_output.txt](https://github.com/NeoVand/gravitational-camera/blob/main/letters/code/r22_output.txt). An ideal reflecting wall would not model the matter in this test.

The separate flyby curve reproduces Figure 2b. Each row of [crossover.js](crossover.js) gives the dimensionless parameter x_c and the ratio of equations (6.5) and (6.6). The display interpolates linearly in log x_c from 0.001 to 3.

## Running and checking the site

Serve this directory with a static HTTP server such as `python3 -m http.server 8000` and open [localhost:8000](http://localhost:8000). The site uses native JavaScript modules, Canvas and MathML. The font licenses are in [fonts](fonts/).

Run `node --test solver.test.mjs` with Node 22.7 or later. The tests check energy conservation, time sampling and convergence against independent frequency-domain predictions. The predictions integrate the [paper’s transmission grids](https://github.com/NeoVand/gravitational-camera/tree/main/letters/code) over the incident energy spectrum ω² |Ψ̃(ω)|². Using only the carrier frequency would miss the finite bandwidth of the pulse.

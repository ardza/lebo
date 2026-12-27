# lebo

**Bad Company**: a phone game about running a Wild West gang. You give the orders; the crew do the work.

- `index.html`, `style.css`, `js/main.js`: screens, saving, flow of a job
- `js/job.js`: rules, crew, events and all the writing (no graphics)
- `js/stage.js`, `js/models.js`: the 3D train, camp and portraits. `js/sound.js`: synthesised sound
- `vendor/`, `fonts/`: three.js 0.170 (MIT) and Sancreek / Saira Condensed (OFL)

No build step: serve the folder and open it. `node tools/sim.mjs` checks the balance over thousands of jobs; `node tools/check.cjs <folder>` plays the game in a browser and saves screenshots.

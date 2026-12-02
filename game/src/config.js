// Every tunable number of Senja Circuit lives here: the world, the track outline, the car roster
// and the race rules. Other modules import from this file and never hard-code a magic number.

export const GAME_NAME = 'SENJA CIRCUIT';
export const TRACK_NAME = 'Karang Senja Coast';

export const WORLD = { width: 3200, height: 2200 };

export const LAPS = 3;
export const SIM_DT = 1 / 120;
export const COUNTDOWN_SECONDS = 3;
export const KMH_PER_UNIT = 0.5;

// Track geometry (world units). The road is asphalt, then a red-white kerb, then sand run-off,
// then a tyre wall that stops the car.
export const ROAD_HALF = 70;
export const KERB_HALF = 84;
export const WALL_HALF = 128;
export const SAMPLE_STEP = 6;

// Closed loop, run counter-clockwise on screen: beach straight east, sweeper north, chicane west
// along the cliffs, then a long hairpin spur through the dunes and back to the start line.
export const TRACK_POINTS = [
  [900, 1810], [1400, 1830], [2050, 1820], [2600, 1730], [2900, 1500],
  [2960, 1130], [2800, 800], [2500, 620], [2200, 520], [2000, 440],
  [1800, 480], [1600, 390], [1250, 330], [900, 300], [560, 380],
  [380, 620], [370, 800], [470, 960], [750, 1000], [1200, 990],
  [1650, 960], [1940, 1000], [2110, 1120], [2110, 1250], [1940, 1370], [1600, 1405],
  [1100, 1400], [700, 1400], [480, 1500], [440, 1640], [520, 1780],
];

// Car roster. `top` is the speed cap (units/s), `accel` the launch push, `grip` the sideways
// friction limit, `turn` the tightest turning radius at crawl speed, `brake` the stopping force.
export const CAR_MODELS = [
  { id: 'ember', name: 'EMBER', shape: 'wedge', color: '#ff3b30', accent: '#ffd23f', top: 575, accel: 560, grip: 1180, turn: 150, brake: 1500, blurb: 'Balanced all-rounder' },
  { id: 'tidal', name: 'TIDAL', shape: 'needle', color: '#19c3ff', accent: '#ffffff', top: 610, accel: 520, grip: 1030, turn: 140, brake: 1400, blurb: 'Fast but twitchy' },
  { id: 'bruiser', name: 'BRUISER', shape: 'wide', color: '#ffb300', accent: '#1c1c28', top: 545, accel: 640, grip: 1320, turn: 165, brake: 1650, blurb: 'Grippy and punchy' },
  { id: 'mint', name: 'MINT', shape: 'hatch', color: '#2ee59d', accent: '#0b3d2e', top: 560, accel: 560, grip: 1150, turn: 150, brake: 1450, blurb: 'Rival' },
  { id: 'orchid', name: 'ORCHID', shape: 'needle', color: '#c45bff', accent: '#ffe6ff', top: 590, accel: 530, grip: 1070, turn: 145, brake: 1420, blurb: 'Rival' },
  { id: 'coal', name: 'COAL', shape: 'wide', color: '#e8e8f0', accent: '#2a2a35', top: 540, accel: 620, grip: 1290, turn: 165, brake: 1600, blurb: 'Rival' },
];

// Menu cards offer the first three models; rivals drive every other model.
export const PLAYER_CHOICES = [0, 1, 2];

// Rubber banding keeps the field tight: leaders ease off, stragglers get a gentle tow.
export const RUBBER = { range: 1500, slow: 0.06, tow: 0.07 };

export const GRID_SLOT_FOR_PLAYER = 3;

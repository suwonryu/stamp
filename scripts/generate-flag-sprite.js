#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const ROOT_DIR = path.resolve(__dirname, "..");
const RAW_FLAGS_DIR = path.join(ROOT_DIR, "src", "assets", "flags", "raw");
const SPRITE_DIR = path.join(ROOT_DIR, "src", "assets", "flags", "sprite");
const SPRITE_FILE = path.join(SPRITE_DIR, "flags-sprite@2x.png");
const MAP_FILE = path.join(SPRITE_DIR, "flags-sprite-map.json");
const DATA_FILE = path.join(ROOT_DIR, "src", "data.json");

const CELL_WIDTH = 440;
const CELL_HEIGHT = 280;
const DISPLAY_WIDTH = 220;
const DISPLAY_HEIGHT = 140;
const COLUMNS = 15;
const VALID_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".svg", ".webp"]);

const toFlagId = (input) => {
  const withoutExtension = input.replace(/\.[^.]+$/, "");
  return withoutExtension
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .toLowerCase();
};

const listRawFlagFiles = () => {
  const entries = fs.readdirSync(RAW_FLAGS_DIR, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((name) => VALID_EXTENSIONS.has(path.extname(name).toLowerCase()))
    .sort((a, b) => a.localeCompare(b, "en"));
};

const assertNoIdCollisions = (files) => {
  const seen = new Map();

  for (const file of files) {
    const flagId = toFlagId(file);
    if (!flagId) {
      throw new Error(`Invalid empty flag id generated from file: ${file}`);
    }

    const previous = seen.get(flagId);
    if (previous) {
      throw new Error(
        `Flag ID collision detected for id "${flagId}": ${previous} vs ${file}`,
      );
    }

    seen.set(flagId, file);
  }
};

const rewriteDataToIds = () => {
  const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  const nextData = data.map((country) => {
    const current = country.국기;
    if (typeof current !== "string") return country;

    return {
      ...country,
      국기: toFlagId(current),
    };
  });

  fs.writeFileSync(DATA_FILE, `${JSON.stringify(nextData, null, 2)}\n`, "utf8");
};

const getDataFlagIds = () => {
  const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  const uniqueIds = new Set();

  for (const country of data) {
    if (typeof country.국기 === "string" && country.국기) {
      uniqueIds.add(country.국기);
    }
  }

  return Array.from(uniqueIds).sort((a, b) => a.localeCompare(b, "en"));
};

const validateDataIds = (flagMap) => {
  const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  const missingIds = [];

  for (const country of data) {
    const flagId = country.국기;
    if (typeof flagId !== "string" || !flagMap[flagId]) {
      missingIds.push(`${country.국가}: ${flagId}`);
    }
  }

  if (missingIds.length > 0) {
    const lines = missingIds.slice(0, 20).join("\n");
    throw new Error(
      `data.json contains unmapped flag IDs (${missingIds.length})\n${lines}`,
    );
  }
};

const buildSprite = async (flagEntries) => {
  const rows = Math.ceil(flagEntries.length / COLUMNS);
  const spriteWidth = COLUMNS * CELL_WIDTH;
  const spriteHeight = rows * CELL_HEIGHT;

  const composites = [];
  const flags = {};

  for (const [index, entry] of flagEntries.entries()) {
    const { flagId, file } = entry;
    const column = index % COLUMNS;
    const row = Math.floor(index / COLUMNS);
    const x = column * CELL_WIDTH;
    const y = row * CELL_HEIGHT;

    const inputPath = path.join(RAW_FLAGS_DIR, file);
    const resizedBuffer = await sharp(inputPath)
      .resize(CELL_WIDTH, CELL_HEIGHT, {
        fit: "contain",
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .png()
      .toBuffer();

    composites.push({
      input: resizedBuffer,
      left: x,
      top: y,
    });

    flags[flagId] = {
      x,
      y,
      width: CELL_WIDTH,
      height: CELL_HEIGHT,
      sourceFile: file,
    };
  }

  fs.mkdirSync(SPRITE_DIR, { recursive: true });

  await sharp({
    create: {
      width: spriteWidth,
      height: spriteHeight,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(composites)
    .png()
    .toFile(SPRITE_FILE);

  const map = {
    meta: {
      cellWidth: CELL_WIDTH,
      cellHeight: CELL_HEIGHT,
      displayWidth: DISPLAY_WIDTH,
      displayHeight: DISPLAY_HEIGHT,
      columns: COLUMNS,
      rows,
      spriteWidth,
      spriteHeight,
    },
    flags,
  };

  fs.writeFileSync(MAP_FILE, `${JSON.stringify(map, null, 2)}\n`, "utf8");
  return map;
};

const main = async () => {
  if (!fs.existsSync(RAW_FLAGS_DIR)) {
    throw new Error(`Raw flags directory not found: ${RAW_FLAGS_DIR}`);
  }

  const files = listRawFlagFiles();
  if (files.length === 0) {
    throw new Error(`No flag image files found in ${RAW_FLAGS_DIR}`);
  }

  assertNoIdCollisions(files);

  if (process.argv.includes("--rewrite-data")) {
    rewriteDataToIds();
  }

  const dataFlagIds = getDataFlagIds();
  const fileById = new Map(files.map((file) => [toFlagId(file), file]));
  const dataFlagIdSet = new Set(dataFlagIds);
  const missingFiles = dataFlagIds.filter((flagId) => !fileById.has(flagId));

  if (missingFiles.length > 0) {
    const lines = missingFiles.slice(0, 20).join("\n");
    throw new Error(
      `Missing raw flag files for IDs in data.json (${missingFiles.length})\n${lines}`,
    );
  }

  const unusedFiles = files.filter((file) => !dataFlagIdSet.has(toFlagId(file)));
  if (unusedFiles.length > 0) {
    console.warn(
      `Skipping ${unusedFiles.length} unused raw flag files not referenced by data.json.`,
    );
  }

  const flagEntries = dataFlagIds.map((flagId) => ({
    flagId,
    file: fileById.get(flagId),
  }));

  const map = await buildSprite(flagEntries);
  validateDataIds(map.flags);

  console.log(
    `Generated ${path.relative(ROOT_DIR, SPRITE_FILE)} and ${path.relative(
      ROOT_DIR,
      MAP_FILE,
    )} with ${Object.keys(map.flags).length} flags.`,
  );
};

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});

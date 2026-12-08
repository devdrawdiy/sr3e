export const hooks = Object.freeze({
  init: "init",
  setup: "setup",
  ready: "ready",
  preCreateActor: "preCreateActor",
  preCreateItem: "preCreateItem",
  createActor: "createActor",
  createItem: "createItem",
} as const);

export const configkeys = Object.freeze({
  sr3e: "sr3e",
} as const);

export const typekeys = Object.freeze({
  character: "character",
  broadcaster: "broadcaster",
  gamemasterscreen: "gamemasterscreen",
  mechanical: "mechanical",
  metatype: "metatype",
  skill: "skill",
  weapon: "weapon",
  ammunition: "ammunition",
  wearable: "wearable",
  transaction: "transaction",
  magic: "magic",
  spell: "spell",
  focus: "focus",
  gadget: "gadget",
  medical: "medical",
  vehiclecontrolrig: "vehiclecontrolrig",
  cyberdeck: "cyberdeck",
  matrixprogram: "matrixprogram",
  adeptpower: "adeptpower",
  augmentation: "augmentation",
} as const);

export const flags = Object.freeze({
  hasAwakened: "hasAwakened"
} as const );

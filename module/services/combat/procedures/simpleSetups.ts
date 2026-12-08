import { augmentedRating } from "../../attributes/augmentedRating";
import { availablePoolDice } from "./availablePoolDice";
import { resolveLinkedSkill } from "./resolveLinkedSkill";
import type { DefenseHint, ContestExport, RollState } from "../engine/types";
import type { Modifier } from "../modifierList";
import type { VehicleSpeedAdjustmentDirection } from "../vehicleSpeedAdjustment";
import { tnModifiers as scanTnModifiers } from "../tnModifiers";

export type ProcedureSetup = {
    kind: string;
    title: string;
    rollState: RollState;
    lockPriority: "simple" | "advanced";
    selfPublish: boolean;
    openRoll?: boolean;
    openTest?: boolean;
    initialPoolKey?: string;
    poolOptions?: PoolOption[];
    // Caps a pool's offered dice below its raw actor stat for this specific
    // roll (e.g. Control Pool capped at the acting skill's rating while
    // jacked into a vehicle) — keyed by dicePools key, consumed by the
    // composer's pool-selection flow instead of the raw available value.
    poolAvailableOverrides?: Record<string, number>;
    forceControl?: ForceControl;
    damageLevelControl?: DamageLevelControl;
    // The linked skill's attribute key, for the composer to compute
    // skill-to-attribute defaulting reactively when the player selects
    // Defaulting — null/absent when the roll has no defaultable linked skill.
    defaultingAttributeKey?: string | null;
    // The linked skill's own id, excluded from the composer's
    // defaulting-candidate picker (can't default a skill to itself).
    defaultingExcludeSkillId?: string | null;
    // True when the item itself is configured to always be a defaulting
    // action (weapon.system.isDefaulting) — e.g. wielding an Assault Rifle
    // with the Guns skill because that's what linkedSkillId points at.
    // Pre-selects Defaulting mode in the composer; the player can still
    // override.
    itemDefaultsOnRoll?: boolean;
    // The item's own linkedSkillId ("skillId" or "skillId::specIndex"),
    // pre-selected in the composer's defaulting-candidate picker when
    // itemDefaultsOnRoll is true.
    defaultingPreselectedSkillId?: string | null;
    extraOptions?: Record<string, unknown>;
    exportFn: () => ContestExport;
    defenseHint: DefenseHint | null;
    commitFn: (roll: unknown, actor: unknown) => Promise<void>;
    // Carried onto the posted chat message's RerollFlag so a later karma
    // reroll/bought success (which happens well after commitFn already
    // ran once against the original roll) can apply just its marginal
    // extra successes to the vehicle's speed instead of leaving it stuck
    // at the pre-Karma-spend value. See buildAccelerateBrakeSetup and
    // orchestration/rerollHandler.ts's reapplyVehicleSpeedAdjustment.
    vehicleSpeedAdjustment?: VehicleSpeedAdjustment;
};

export type VehicleSpeedAdjustment = {
    vehicleUuid: string;
    direction: VehicleSpeedAdjustmentDirection;
    accel: number;
    // How many successes have already had their speed change applied —
    // a reroll/bought success only needs to apply (new total - this).
    appliedSuccesses: number;
    maxSpeed: number;
};

export type ForceControl = {
    value: number;
    min: number;
    max: number;
};

export type DamageLevelControl = {
    value: string;
    options: Array<{ value: string; label: string }>;
};

export type PoolOption = {
    key: string;
    label: string;
    available: number;
    source: "actor" | "item";
    itemId?: string;
};

type SkillItem = { id: string; type: string; system: Record<string, unknown> };
type ActorWithItems = {
    system: Record<string, unknown>;
    items: { get?: (id: string) => SkillItem | undefined; contents?: SkillItem[] };
};

export function buildSkillSetup(
    actor: ActorWithItems,
    skillId: string,
    specIndex?: number | null,
    title?: string,
    targetNumber?: number,
): ProcedureSetup {
    const linkedSkillId = specIndex != null ? `${skillId}::${specIndex}` : skillId;
    const resolved = resolveLinkedSkill(actor, linkedSkillId);

    const dice = resolved?.dice ?? 0;
    // Flat, symmetric TN — matches buildAttributeSetup. A skill challenge
    // shouldn't be measured against each side's own linked-attribute
    // rating, since the two sides would then be rolling against different
    // TNs entirely; this is also used for plain (non-challenge) skill
    // clicks, which have no separate code path to special-case.
    // Callers driving a test against an external target (e.g. a vehicle's
    // Handling) may override this via targetNumber.
    const tn = targetNumber ?? 4;

    const mods: Modifier[] = [];
    if (specIndex != null && resolved && !resolved.specHasOwnValue) {
        mods.push({ name: "defaulting-spec", value: 2, poolCap: Math.floor(dice / 2) });
    }
    mods.push(...scanTnModifiers(actor, "skill", skillId));

    const rollState: RollState = { dice, poolDice: 0, karmaDice: 0, targetNumber: tn, modifiers: mods };

    const baseSkillName = resolved?.skill.name ?? undefined;
    const skillTitle = title ?? baseSkillName ?? "Skill Roll";
    return {
        kind: "skill",
        title: skillTitle,
        rollState,
        lockPriority: "simple",
        selfPublish: true,
        // Defaulting only applies when rolling the base skill directly — a
        // specialization roll is already the most specific rating available
        // (like an attribute, nothing to fall back further from), so it
        // never offers Defaulting mode.
        defaultingAttributeKey: specIndex == null ? (resolved?.linkedAttribute ?? null) : null,
        defaultingExcludeSkillId: skillId,
        defenseHint: { type: "skill", key: skillId, tnMod: 0, tnLabel: "Skill" },
        exportFn: () => ({
            familyKey: "skill",
            weaponId: null,
            weaponName: skillTitle,
            plan: null,
            damage: null,
            tnBase: tn,
            tnMods: [],
            // skillName carries the BASE skill's own display name (not the
            // specialization-qualified title) — a challenge's defender is a
            // different actor with their own skill item ids, so the only way
            // to find "the same skill" on their sheet is by name.
            next: { kind: "skill-response", ui: { label: "Respond" }, args: { skillId, skillName: baseSkillName } },
        }),
        commitFn: async () => {},
    };
}

export function buildAttributeSetup(
    actor: ActorWithItems,
    attributeKey: string,
    title?: string,
): ProcedureSetup {
    const dice = augmentedRating(actor, attributeKey);

    const mods = scanTnModifiers(actor, "attribute", attributeKey);
    const rollState: RollState = { dice, poolDice: 0, karmaDice: 0, targetNumber: 4, modifiers: mods };

    const attrTitle = title ?? attributeKey;
    return {
        kind: "attribute",
        title: attrTitle,
        rollState,
        lockPriority: "simple",
        selfPublish: true,
        defenseHint: { type: "attribute", key: attributeKey, tnMod: 0, tnLabel: attributeKey },
        exportFn: () => ({
            familyKey: "attribute",
            weaponId: null,
            weaponName: attrTitle,
            plan: null,
            damage: null,
            tnBase: 4,
            tnMods: [],
            next: { kind: "attribute-response", ui: { label: "Respond" }, args: { attributeKey } },
        }),
        commitFn: async () => {},
    };
}

export function buildDicePoolSetup(
    actor: ActorWithItems,
    poolKey: string,
    title: string,
): ProcedureSetup {
    const dice = availablePoolDice(actor, poolKey);
    const rollState: RollState = { dice, poolDice: 0, karmaDice: 0, targetNumber: 4, modifiers: [] };

    return {
        kind: "attribute",
        title,
        rollState,
        lockPriority: "simple",
        selfPublish: true,
        openRoll: true,
        openTest: true,
        defenseHint: null,
        exportFn: () => ({
            familyKey: "pool",
            weaponId: null,
            weaponName: "",
            plan: null,
            damage: null,
            tnBase: 4,
            tnMods: [],
            next: { kind: "none", ui: {}, args: {} },
        }),
        commitFn: async () => {},
    };
}

type CyberdeckItemLike = {
    system: { persona?: Record<string, number> };
};

// Persona stats (Bod/Evasion/Sensor/Masking) live on the jacked-in cyberdeck
// item, not the actor — unlike buildAttributeSetup, dice come from the
// deck's own schema. Uses a real, adjustable Target Number (not the open-
// roll shape buildDicePoolSetup uses) since Matrix Programs apply as TN
// modifiers — RollComposerComponent hides the whole TN/TN-Modifiers section
// whenever openTest is set, which would make those modifiers unreachable.
export function buildCyberdeckStatSetup(
    deckItem: CyberdeckItemLike,
    statKey: string,
    title: string,
): ProcedureSetup {
    const dice = Number(deckItem.system?.persona?.[statKey] ?? 0);
    const rollState: RollState = { dice, poolDice: 0, karmaDice: 0, targetNumber: 4, modifiers: [] };

    return {
        kind: "attribute",
        title,
        rollState,
        lockPriority: "simple",
        selfPublish: true,
        defenseHint: null,
        exportFn: () => ({
            familyKey: "cyberdeck",
            weaponId: null,
            weaponName: "",
            plan: null,
            damage: null,
            tnBase: 4,
            tnMods: [],
            next: { kind: "none", ui: {}, args: {} },
        }),
        commitFn: async () => {},
    };
}

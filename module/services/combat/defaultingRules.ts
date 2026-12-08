import { augmentedRating } from "../attributes/augmentedRating";
import type { Modifier } from "./modifierList";
import { sumMods } from "./modifierList";
import { resolveSubSchema, type SkillSystem } from "./procedures/resolveLinkedSkill";

export type DefaultingMode = "attribute" | "skill" | "specialization" | "none";

export type DefaultingResult = {
    mode: DefaultingMode;
    dice: number;
    mods: Modifier[];
};

export function computeDefaulting(
    skill: { system: Record<string, unknown> } | null,
    specIndex: number | null,
    linkedAttributeKey: string | null,
    caller: { system: Record<string, unknown> },
    baseTN: number,
    nonDefaultingMods: Modifier[],
): DefaultingResult {
    const none: DefaultingResult = { mode: "none", dice: 0, mods: [] };

    const preTN = baseTN + sumMods(nonDefaultingMods);
    if (preTN >= 8) return none;

    if (skill === null) {
        if (linkedAttributeKey === null) return none;
        const dice = augmentedRating(caller, linkedAttributeKey);
        return {
            mode: "attribute",
            dice,
            mods: [
                { name: "defaulting-attribute", value: 4, forbidPool: true },
            ],
        };
    }

    // Skill ratings live nested under activeSkill/knowledgeSkill/languageSkill
    // depending on skillType, not as a flat .value on the item's system —
    // resolveSubSchema is the one place that navigates this correctly.
    const ss = resolveSubSchema(skill.system as SkillSystem);

    if (specIndex !== null && ss.specializations?.[specIndex] !== undefined) {
        const baseRating = ss.value ?? 0;
        const specRating = ss.specializations[specIndex].value ?? 0;
        const cap = Math.floor(baseRating / 2);
        return {
            mode: "specialization",
            dice: specRating,
            mods: [
                { name: "defaulting-spec", value: 3, poolCap: cap },
            ],
        };
    }

    const rating = ss.value ?? 0;
    const cap = Math.floor(rating / 2);
    return {
        mode: "skill",
        dice: rating,
        mods: [
            { name: "defaulting-skill", value: 2, poolCap: cap },
        ],
    };

    // TODO: open test defaulting — TN modifier becomes pool subtraction, not TN add.
    // Rulebook source not yet confirmed. Do not implement until verified.
}

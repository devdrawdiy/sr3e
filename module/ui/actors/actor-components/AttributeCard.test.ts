// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import AttributeCard from "./AttributeCard.svelte";

function getProperty(obj: unknown, path: string): unknown {
    return path.split(".").reduce<unknown>((acc, key) => (acc as Record<string, unknown> | undefined)?.[key], obj);
}

(globalThis as Record<string, unknown>).foundry = { utils: { getProperty } };
(globalThis as Record<string, unknown>).CONFIG = { SR3E: {} };

let nextId = 0;

function actor(flags: Record<string, unknown> = {}, body = 3) {
    return {
        uuid: `Actor.a${nextId++}`,
        id: "a1",
        documentName: "Actor",
        system: {
            attributes: {
                body: { value: body, mod: 2 },
                essence: { value: 6, mod: -2 },
                magic: { value: 6 },
            },
            creation: { attributePoints: 0 },
        },
        items: [],
        getFlag: (_scope: string, key: string) => flags[key],
        update: vi.fn().mockResolvedValue(undefined),
    };
}

describe("AttributeCard", () => {
    afterEach(cleanup);

    it("displays SimpleStat total, including ActiveEffect modifier", () => {
        render(AttributeCard, {
            props: {
                actor: actor() as never,
                attributeKey: "essence",
                label: "Essence",
            },
        });

        expect(screen.getByText("4.0")).toBeTruthy();
    });

    it("treats Magic as a rollable attribute", () => {
        render(AttributeCard, {
            props: {
                actor: actor() as never,
                attributeKey: "magic",
                label: "Magic",
            },
        });

        expect(screen.getByRole("button", { name: /magic/i })).toBeTruthy();
    });

    it.each([
        { body: 3, metatypeModifier: -1, text: "3(-1)", deficient: false },
        { body: 0, metatypeModifier: 5, text: "0(5)", deficient: true },
        { body: 1, metatypeModifier: 5, text: "1(5)", deficient: false },
        { body: 1, metatypeModifier: -1, text: "1(-1)", deficient: true },
    ])("shows $text during creation", ({ body, metatypeModifier, text, deficient }) => {
        render(AttributeCard, {
            props: { actor: actor({ isCharacterCreation: true }, body) as never, attributeKey: "body", label: "Body", metatypeModifier },
        });

        expect(screen.getByText(text).classList.contains("attribute-value--deficient")).toBe(deficient);
    });

    it.each([
        { stage: "after creation", flags: { isCharacterCreation: false } },
        { stage: "once attributes are locked", flags: { isCharacterCreation: true, metatypeModifiersApplied: true } },
    ])("shows the augmented value in the parenthesis $stage", ({ flags }) => {
        render(AttributeCard, {
            props: { actor: actor(flags) as never, attributeKey: "body", label: "Body", metatypeModifier: 5 },
        });

        expect(screen.getByText("3(5)")).toBeTruthy();
    });
});

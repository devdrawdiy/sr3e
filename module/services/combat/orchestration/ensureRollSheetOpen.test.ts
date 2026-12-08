import { describe, expect, it, vi } from "vitest";
import { ensureRollSheetOpen } from "./ensureRollSheetOpen";

describe("ensureRollSheetOpen", () => {
    it("renders a closed sheet", () => {
        const render = vi.fn();
        ensureRollSheetOpen({ sheet: { rendered: false, render } });
        expect(render).toHaveBeenCalledWith(true);
    });

    it("leaves an open sheet alone", () => {
        const render = vi.fn();
        ensureRollSheetOpen({ sheet: { rendered: true, render } });
        expect(render).not.toHaveBeenCalled();
    });

    it.each([true, false])("delegates to openForRoll when the sheet cannot host rolls (rendered: %s)", (rendered) => {
        const render = vi.fn();
        const openForRoll = vi.fn();
        ensureRollSheetOpen({ sheet: { rendered, render, openForRoll } });
        expect(openForRoll).toHaveBeenCalledOnce();
        expect(render).not.toHaveBeenCalled();
    });

    it("ignores actors without a sheet", () => {
        expect(() => ensureRollSheetOpen({})).not.toThrow();
    });
});

import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp } from "./support.jsx";

vi.mock("../src/api.js", () => ({ request: vi.fn() }));
import { request } from "../src/api.js";

beforeEach(() => {
    request.mockReset();
    request.mockResolvedValue({ grams: 116667, percentages: [] });
});

describe("Calculator page", () => {
    it("opens from the Calculator menu and calculates without saving", async () => {
        renderApp("/");
        fireEvent.click(screen.getByRole("link", { name: "Calculator" }));
        expect(await screen.findByRole("heading", { name: "Calculator" })).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText("Weight in kg"), { target: { value: "100" } });
        fireEvent.change(screen.getByLabelText("Reps"), { target: { value: "5" } });
        fireEvent.click(screen.getByRole("button", { name: "Calculate" }));
        expect(await screen.findByText("116.7 kg")).toBeInTheDocument();
        expect(request).toHaveBeenCalledWith("GET", "/one-rep-max?grams=100000&reps=5");
        expect(request).toHaveBeenCalledTimes(1);
    });
});

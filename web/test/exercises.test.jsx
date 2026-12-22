import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderApp } from "./support.jsx";

vi.mock("../src/api.js", () => ({ request: vi.fn() }));
import { request } from "../src/api.js";

const exercise = { id: 1, name: "Squat", group: "legs", targetReps: 8, archived: false };

beforeEach(() => {
    request.mockReset();
    request.mockImplementation(async (method) => (method === "GET" ? [] : exercise));
});

function fillExercise(name = "Squat") {
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: name } });
    fireEvent.click(screen.getByRole("radio", { name: "Legs" }));
    fireEvent.change(screen.getByLabelText("Target reps"), { target: { value: "8" } });
}

describe("Exercises page", () => {
    it("opens from the Exercises menu link", async () => {
        renderApp("/");
        fireEvent.click(screen.getByRole("link", { name: "Exercises" }));
        expect(await screen.findByRole("heading", { name: "Exercises" })).toBeInTheDocument();
    });

    it("shows the empty state", async () => {
        renderApp("/exercises");
        expect(await screen.findByText("No exercises yet")).toBeInTheDocument();
    });

    it("shows the add form controls", async () => {
        renderApp("/exercises");
        await screen.findByText("No exercises yet");
        expect(screen.getByLabelText("Name")).toBeInTheDocument();
        expect(screen.getByLabelText("Target reps")).toBeInTheDocument();
        for (const group of ["Legs", "Back", "Chest", "Arms", "Core"]) {
            expect(screen.getByRole("radio", { name: group })).toBeInTheDocument();
        }
        expect(screen.getByRole("button", { name: "Add exercise" })).toBeInTheDocument();
    });

    it("adds an exercise and loads it again after a page reload", async () => {
        let saved = [];
        request.mockImplementation(async (method, path, body) => {
            if (method === "POST") {
                saved = [{ ...exercise, name: body.name, group: body.group, targetReps: body.targetReps }];
                return saved[0];
            }
            return saved;
        });
        const { unmount } = renderApp("/exercises");
        await screen.findByText("No exercises yet");
        fillExercise();
        fireEvent.click(screen.getByRole("button", { name: "Add exercise" }));
        expect(await screen.findByText("Squat")).toBeInTheDocument();
        expect(screen.getAllByText("Legs")).toHaveLength(2);
        expect(screen.getByText("8")).toBeInTheDocument();

        unmount();
        renderApp("/exercises");
        expect(await screen.findByText("Squat")).toBeInTheDocument();
        expect(screen.getAllByText("Legs")).toHaveLength(2);
        expect(screen.getByText("8")).toBeInTheDocument();
        expect(request).toHaveBeenCalledWith("GET", "/exercises");
    });

    it("keeps values when the API rejects a duplicate name", async () => {
        request.mockImplementation(async (method) => {
            if (method === "POST") throw new Error("Name already in use");
            return [];
        });
        renderApp("/exercises");
        await screen.findByText("No exercises yet");
        fillExercise("squat");
        fireEvent.click(screen.getByRole("button", { name: "Add exercise" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("Name already in use");
        await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue("squat"));
        expect(screen.getByLabelText("Target reps")).toHaveValue("8");
        expect(screen.getByRole("radio", { name: "Legs" })).toBeChecked();
    });
});

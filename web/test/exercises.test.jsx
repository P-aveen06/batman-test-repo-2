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

    it("links to the CSV download", async () => {
        renderApp("/exercises");
        expect(await screen.findByRole("link", { name: "Download CSV" })).toHaveAttribute("href", "/api/exercises.csv");
    });

    it("shows the empty state", async () => {
        renderApp("/exercises");
        expect(await screen.findByText("No exercises yet")).toBeInTheDocument();
    });

    it("shows group filter controls with All groups selected initially", async () => {
        renderApp("/exercises");
        await screen.findByText("No exercises yet");
        expect(screen.getByText("Show")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "All groups" })).toHaveAttribute("aria-pressed", "true");
        for (const group of ["legs", "back", "chest", "arms", "core"]) {
            expect(screen.getByRole("button", { name: `Only ${group}` })).toHaveAttribute("aria-pressed", "false");
        }
    });

    it("filters by a selected group, updates the URL, and retains it after reload", async () => {
        const exercises = [exercise, { ...exercise, id: 2, name: "Row", group: "back" }];
        request.mockImplementation(async (method) => method === "GET" ? exercises : exercise);
        const { unmount } = renderApp("/exercises");
        expect(await screen.findByText("Row")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Only legs" }));
        expect(screen.getByText("Squat")).toBeInTheDocument();
        expect(screen.queryByText("Row")).not.toBeInTheDocument();
        expect(window.location.pathname + window.location.search).toBe("/exercises?group=legs");
        unmount();
        renderApp("/exercises?group=legs");
        expect(await screen.findByText("Squat")).toBeInTheDocument();
        expect(screen.queryByText("Row")).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Only legs" })).toHaveAttribute("aria-pressed", "true");
    });

    it("reads a group from the address and defaults unknown groups to All groups", async () => {
        const exercises = [exercise, { ...exercise, id: 2, name: "Row", group: "back" }];
        request.mockImplementation(async (method) => method === "GET" ? exercises : exercise);
        const { unmount } = renderApp("/exercises?group=legs");
        expect(await screen.findByText("Squat")).toBeInTheDocument();
        expect(screen.queryByText("Row")).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Only legs" })).toHaveAttribute("aria-pressed", "true");
        unmount();
        renderApp("/exercises?group=unknown");
        expect(await screen.findByText("Row")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "All groups" })).toHaveAttribute("aria-pressed", "true");
    });

    it("shows a group-specific empty state", async () => {
        renderApp("/exercises");
        await screen.findByText("No exercises yet");
        fireEvent.click(screen.getByRole("button", { name: "Only core" }));
        expect(await screen.findByText("No exercises in this group")).toBeInTheDocument();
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

    it("edits, archives, shows archived exercises, and restores them", async () => {
        let saved = [];
        request.mockImplementation(async (method, path, body) => {
            if (method === "GET") return path.includes("archived=true") ? saved.filter((item) => item.archived) : saved.filter((item) => !item.archived);
            if (method === "POST") {
                saved = [{ ...exercise, ...body }];
                return saved[0];
            }
            if (method === "PATCH") {
                saved = saved.map((item) => item.id === Number(path.split("/").pop()) ? { ...item, ...body } : item);
                return saved[0];
            }
            return [];
        });
        renderApp("/exercises");
        await screen.findByText("No exercises yet");
        fillExercise();
        fireEvent.click(screen.getByRole("button", { name: "Add exercise" }));
        expect(await screen.findByRole("button", { name: "Edit Squat" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Archive Squat" })).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Edit Squat" }));
        expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument();
        expect(screen.getByLabelText("Name")).toHaveValue("Squat");
        fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
        expect(screen.getByRole("button", { name: "Add exercise" })).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Edit Squat" }));
        fireEvent.change(screen.getByLabelText("Target reps"), { target: { value: "10" } });
        fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
        expect(await screen.findByText("10")).toBeInTheDocument();
        expect(request).toHaveBeenCalledWith("PATCH", "/exercises/1", { name: "Squat", group: "legs", targetReps: 10 });

        fireEvent.click(screen.getByRole("button", { name: "Archive Squat" }));
        expect(await screen.findByText("No exercises yet")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Show archived" }));
        expect(await screen.findByRole("button", { name: "Restore Squat" })).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Restore Squat" }));
        expect(await screen.findByRole("button", { name: "Archive Squat" })).toBeInTheDocument();
        expect(request).toHaveBeenCalledWith("PATCH", "/exercises/1", { archived: false });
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

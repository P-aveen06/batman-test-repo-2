import { useCallback, useState } from "react";
import { useSearchParams } from "react-router";
import { request } from "../../api.js";
import ChoiceField from "../../components/ChoiceField.jsx";
import DataTable from "../../components/DataTable.jsx";
import Field from "../../components/Field.jsx";
import Form from "../../components/Form.jsx";
import Notice from "../../components/Notice.jsx";
import { useLoad } from "../../hooks/use-load.js";

const groups = ["legs", "back", "chest", "arms", "core"];
const groupLabels = { legs: "Legs", back: "Back", chest: "Chest", arms: "Arms", core: "Core" };
const initialValues = { name: "", group: "", targetReps: "" };

function ExercisesPage() {
    const [editing, setEditing] = useState(null);
    const [showArchived, setShowArchived] = useState(false);
    const [searchParams, setSearchParams] = useSearchParams();
    const requestedGroup = searchParams.get("group");
    const selectedGroup = groups.includes(requestedGroup) ? requestedGroup : "";

    function selectGroup(group) {
        const nextParams = new URLSearchParams(searchParams);
        if (group) nextParams.set("group", group);
        else nextParams.delete("group");
        setSearchParams(nextParams);
    }
    const loadExercises = useCallback(() => request("GET", `/exercises${showArchived ? "?archived=true" : ""}`), [showArchived]);
    const { data, error, loading, reload } = useLoad(loadExercises, [showArchived]);
    const visibleExercises = data ?? [];
    const filteredExercises = selectedGroup ? visibleExercises.filter((exercise) => exercise.group === selectedGroup) : visibleExercises;
    let emptyText = "No exercises yet";
    if (showArchived) emptyText = "No archived exercises";
    if (selectedGroup) emptyText = "No exercises in this group";

    async function saveExercise(values) {
        const body = { name: values.name, group: values.group, targetReps: Number(values.targetReps) };
        if (editing) {
            await request("PATCH", `/exercises/${editing.id}`, body);
            setEditing(null);
        } else {
            await request("POST", "/exercises", body);
        }
        reload();
    }

    async function setArchived(exercise, archived) {
        await request("PATCH", `/exercises/${exercise.id}`, { archived });
        if (!archived) setShowArchived(false);
        reload();
    }

    return (
        <section>
            <h1>Exercises</h1>
            <a href="/api/exercises.csv">Download CSV</a>
            <Notice>{error?.message}</Notice>
            {loading ? <p>Loading exercises</p> : null}
            <div role="group" aria-label="Show">
                <span>Show</span>{" "}
                <button type="button" aria-pressed={!selectedGroup} onClick={() => selectGroup("")}>All groups</button>{" "}
                {groups.map((group) => (
                    <button key={group} type="button" aria-pressed={selectedGroup === group} onClick={() => selectGroup(group)}>
                        Only {groupLabels[group].toLowerCase()}
                    </button>
                ))}
            </div>
            <DataTable
                columns={[
                    { header: "Name", render: (exercise) => exercise.name },
                    { header: "Group", render: (exercise) => groupLabels[exercise.group] },
                    { header: "Target reps", render: (exercise) => exercise.targetReps },
                    { header: "Actions", render: (exercise) => exercise.archived
                        ? <button type="button" className="button secondary" onClick={() => setArchived(exercise, false)}>Restore {exercise.name}</button>
                        : <><button type="button" className="button secondary" onClick={() => setEditing(exercise)}>Edit {exercise.name}</button>{" "}<button type="button" className="button danger" onClick={() => setArchived(exercise, true)}>Archive {exercise.name}</button></> },
                ]}
                rows={filteredExercises}
                emptyText={emptyText}
            />
            <button type="button" className="button secondary" onClick={() => setShowArchived((current) => !current)}>
                {showArchived ? "Hide archived" : "Show archived"}
            </button>
            <Form key={editing?.id ?? "new"} initialValues={editing ? { name: editing.name, group: editing.group, targetReps: String(editing.targetReps) } : initialValues} submitLabel={editing ? "Save changes" : "Add exercise"} onSubmit={saveExercise} onCancel={editing ? () => setEditing(null) : undefined}>
                <Field label="Name" name="name" />
                <ChoiceField
                    label="Group"
                    name="group"
                    choices={groups.map((group) => ({ value: group, label: groupLabels[group] }))}
                />
                <Field label="Target reps" name="targetReps" inputMode="numeric" />
            </Form>
        </section>
    );
}

export default {
    menu: { label: "Exercises", to: "/exercises", order: 10 },
    routes: [{ path: "/exercises", element: <ExercisesPage /> }],
};

export { ExercisesPage };

import { useState, type FormEvent } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import CustomAlert from "@/components/Alert";
import { ApiError } from "@/lib/apiClient";
import { useSaveSession, type SessionWindow } from "../hooks/useSessions";
import type { Session } from "../utils/types";

/**
 * @brief Convert an ISO timestamp to the local "YYYY-MM-DDTHH:mm" value a datetime-local input uses.
 * @param iso ISO datetime string.
 * @return the same instant in local time, to the minute.
 */
function toLocalInput(iso: string): string {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/**
 * @brief Form for creating a manual session, or moving an existing one.
 * @param session the session to edit, or null to create a new one.
 * @param onSaved called with the saved session.
 * @param onCancel called when the form is dismissed.
 * @return tsx element of SessionForm component
 */
function SessionForm({
  session,
  onSaved,
  onCancel,
}: {
  session: Session | null;
  onSaved: (session: Session) => void;
  onCancel: () => void;
}) {
  const initialStart = session ? toLocalInput(session.start_time) : "";
  const initialEnd = session ? toLocalInput(session.end_time) : "";
  const [start, setStart] = useState(initialStart);
  const [end, setEnd] = useState(initialEnd);
  const [error, setError] = useState<string | null>(null);
  const saveSession = useSaveSession();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    // Only send the times that changed: the inputs drop seconds, so resending an
    // untouched time would silently move it.
    const payload: SessionWindow = {};
    if (start !== initialStart) payload.start_time = new Date(start).toISOString();
    if (end !== initialEnd) payload.end_time = new Date(end).toISOString();

    setError(null);
    try {
      onSaved(await saveSession.mutateAsync({ sessionId: session?.id ?? null, payload }));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "An unknown error occurred. Please try again.",
      );
    }
  };

  return (
    <div className="p-4 space-y-6 bg-card w-96 border rounded-md animate-in zoom-in-75 duration-300 slide-in-from-left-10">
      {error && <CustomAlert destructive title={error} />}
      <form onSubmit={handleSubmit}>
        <FieldGroup>
          <FieldSet>
            <FieldLegend>{session ? "Edit session" : "New manual session"}</FieldLegend>
            <Field>
              <FieldLabel htmlFor="session-start">Start (local time)</FieldLabel>
              <Input
                id="session-start"
                type="datetime-local"
                required
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="session-end">End (local time)</FieldLabel>
              <Input
                id="session-end"
                type="datetime-local"
                required
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
            </Field>
          </FieldSet>
          <Field orientation="horizontal">
            <Button type="submit" disabled={saveSession.isPending}>
              {session ? "Save" : "Create"}
              {saveSession.isPending && (
                <LoaderCircle aria-hidden="true" className="animate-spin" />
              )}
            </Button>
            <Button
              variant="outline"
              type="button"
              onClick={onCancel}
              disabled={saveSession.isPending}
            >
              Cancel
            </Button>
          </Field>
        </FieldGroup>
      </form>
    </div>
  );
}

export default SessionForm;

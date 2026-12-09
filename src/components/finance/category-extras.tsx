"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { BellRing, CalendarClock, NotebookPen } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/shared/form-field";
import { createFinanceCategoryReminderAction, saveFinanceCategoryNotesAction, type FinanceFormState } from "@/lib/actions/finance";

type CategoryReminder = { id: string; title: string; description: string | null; remind_at: string; priority: string | null };
export function CategoryExtras({ categoryId, notes, reminders }: { categoryId: string; notes: string; reminders: CategoryReminder[] }) {
  const router = useRouter();
  const [noteState, noteAction, savingNotes] = useActionState<FinanceFormState, FormData>(saveFinanceCategoryNotesAction.bind(null, categoryId), {});
  const [reminderState, reminderAction, savingReminder] = useActionState<FinanceFormState, FormData>(createFinanceCategoryReminderAction.bind(null, categoryId), {});
  React.useEffect(() => { if (!noteState.data || savingNotes) return; toast.success("Category notes saved."); router.refresh(); }, [noteState.data, savingNotes, router]);
  React.useEffect(() => { if (!reminderState.data || savingReminder) return; toast.success("Reminder added. It will appear in notifications when due."); router.refresh(); }, [reminderState.data, savingReminder, router]);
  return <div id="category-extras" className="grid scroll-mt-24 gap-4 lg:grid-cols-2">
    <Card className="border-sky-500/20 bg-gradient-to-br from-sky-500/[0.07] via-card to-card">
      <CardHeader><CardTitle className="flex items-center gap-2 text-base"><NotebookPen className="size-4 text-sky-500" />Category notes</CardTitle><CardDescription>Keep context and useful details with this category.</CardDescription></CardHeader>
      <CardContent><form action={noteAction} className="flex flex-col gap-3">
        <Textarea name="notes" defaultValue={notes} maxLength={5000} rows={5} placeholder="Add notes for this category…" aria-label="Category notes" />
        {noteState.error ? <p className="text-sm text-destructive">{noteState.error}</p> : null}
        <div className="flex justify-end"><Button type="submit" size="sm" disabled={savingNotes}>{savingNotes ? "Saving…" : "Save notes"}</Button></div>
      </form></CardContent>
    </Card>
    <Card className="border-violet-500/20 bg-gradient-to-br from-violet-500/[0.07] via-card to-card">
      <CardHeader><CardTitle className="flex items-center gap-2 text-base"><BellRing className="size-4 text-violet-500" />Upcoming due & reminders</CardTitle><CardDescription>Get an in-app and push notification at the time you choose.</CardDescription></CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">{reminders.length === 0 ? <p className="text-sm text-muted-foreground">No upcoming reminders for this category.</p> : reminders.map((reminder) =>
          <div key={reminder.id} className="flex items-start gap-3 rounded-lg border bg-background/70 p-3">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-violet-500" /><div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{reminder.title}</p>{reminder.description ? <p className="mt-0.5 text-xs text-muted-foreground">{reminder.description}</p> : null}
              <p className="mt-1 text-xs text-muted-foreground">{new Date(reminder.remind_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</p>
            </div>
          </div>)}</div>
        <form action={reminderAction} className="grid gap-3 border-t pt-4">
          <FormField label="Reminder" htmlFor="finance-reminder-title" error={reminderState.error}><Input id="finance-reminder-title" name="title" required maxLength={120} placeholder="e.g. Pay electricity bill" /></FormField>
          <FormField label="Due date and time" htmlFor="finance-reminder-date"><Input id="finance-reminder-date" name="remind_at" type="datetime-local" required /></FormField>
          <FormField label="Notes" htmlFor="finance-reminder-notes"><Textarea id="finance-reminder-notes" name="description" rows={2} maxLength={1000} placeholder="Optional details" /></FormField>
          <div className="flex justify-end"><Button type="submit" size="sm" disabled={savingReminder}><BellRing className="mr-2 size-4" />{savingReminder ? "Adding…" : "Add reminder"}</Button></div>
        </form>
      </CardContent>
    </Card>
  </div>;
}

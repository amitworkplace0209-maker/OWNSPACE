"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { BellRing, CalendarClock, NotebookPen } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/shared/form-field";
import { createFinanceCategoryReminderAction, saveFinanceCategoryNotesAction, type FinanceFormState } from "@/lib/actions/finance";

type CategoryReminder = { id: string; title: string; description: string | null; remind_at: string; priority: string | null };
export function CategoryExtras({ categoryId, notes, reminders }: { categoryId: string; notes: string; reminders: CategoryReminder[] }) {
  const router = useRouter();
  const [noteOpen, setNoteOpen] = React.useState(false);
  const [reminderMode, setReminderMode] = React.useState<"reminder" | "due" | null>(null);
  const [noteState, noteAction, savingNotes] = useActionState<FinanceFormState, FormData>(saveFinanceCategoryNotesAction.bind(null, categoryId), {});
  const [reminderState, reminderAction, savingReminder] = useActionState<FinanceFormState, FormData>(createFinanceCategoryReminderAction.bind(null, categoryId), {});
  React.useEffect(() => { if (!noteState.data || savingNotes) return; window.queueMicrotask(() => setNoteOpen(false)); toast.success("Category notes saved."); router.refresh(); }, [noteState.data, savingNotes, router]);
  React.useEffect(() => { if (!reminderState.data || savingReminder) return; window.queueMicrotask(() => setReminderMode(null)); toast.success("Reminder added. It will appear in notifications when due."); router.refresh(); }, [reminderState.data, savingReminder, router]);
  return <section id="category-extras" className="scroll-mt-24 flex flex-col gap-3">
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" onClick={() => setNoteOpen(true)}><NotebookPen className="text-sky-500" />Add note</Button>
      <Button variant="outline" onClick={() => setReminderMode("reminder")}><BellRing className="text-violet-500" />Reminder</Button>
      <Button variant="outline" onClick={() => setReminderMode("due")}><CalendarClock className="text-amber-500" />Due</Button>
    </div>

    <div className="grid gap-3 lg:grid-cols-2">
      <Card className="border-sky-500/20 bg-gradient-to-br from-sky-500/[0.07] via-card to-card">
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><NotebookPen className="size-4 text-sky-500" />Category notes</CardTitle><CardDescription>Saved context and details for this category.</CardDescription></CardHeader>
        <CardContent><p className="whitespace-pre-wrap text-sm text-muted-foreground">{notes.trim() || "No notes yet. Select Add note to write one."}</p></CardContent>
      </Card>
      <Card className="border-violet-500/20 bg-gradient-to-br from-violet-500/[0.07] via-card to-card">
        <CardHeader><CardTitle className="flex items-center gap-2 text-base"><BellRing className="size-4 text-violet-500" />Upcoming due &amp; reminders</CardTitle><CardDescription>Each item appears here with its date and details.</CardDescription></CardHeader>
        <CardContent className="flex flex-col gap-2">{reminders.length === 0 ? <p className="text-sm text-muted-foreground">Nothing upcoming for this category.</p> : reminders.map((reminder) =>
          <div key={reminder.id} className="flex items-start gap-3 rounded-xl border bg-background/70 p-3">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-violet-500" /><div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{reminder.title}</p>{reminder.description ? <p className="mt-0.5 text-xs text-muted-foreground">{reminder.description}</p> : null}
              <p className="mt-1 text-xs text-muted-foreground">{new Date(reminder.remind_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</p>
            </div>
          </div>)}</CardContent>
      </Card>
    </div>

    <Dialog open={noteOpen} onOpenChange={setNoteOpen}><DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>Add category note</DialogTitle><DialogDescription>Keep a note with this category. It stays here until you edit it.</DialogDescription></DialogHeader>
      <form action={noteAction} className="flex flex-col gap-3"><Textarea name="notes" defaultValue={notes} maxLength={5000} rows={6} placeholder="Add notes for this category…" aria-label="Category notes" />{noteState.error ? <p className="text-sm text-destructive">{noteState.error}</p> : null}<div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setNoteOpen(false)}>Cancel</Button><Button type="submit" disabled={savingNotes}>{savingNotes ? "Saving…" : "Save note"}</Button></div></form>
    </DialogContent></Dialog>
    <Dialog open={reminderMode!==null} onOpenChange={open=>!open&&setReminderMode(null)}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>{reminderMode==="due"?"Add due date":"Add reminder"}</DialogTitle><DialogDescription>{reminderMode==="due"?"Record when this category payment or return is due.":"Choose when Ownspece should remind you."}</DialogDescription></DialogHeader>
      <form action={reminderAction} className="grid gap-3"><FormField label={reminderMode==="due"?"What is due?":"Reminder"} htmlFor="finance-reminder-title" error={reminderState.error}><Input id="finance-reminder-title" name="title" required maxLength={120} defaultValue={reminderMode==="due"?"Payment due":""} placeholder={reminderMode==="due"?"e.g. Electricity bill due":"e.g. Check incoming payment"} /></FormField><FormField label={reminderMode==="due"?"Due date and time":"Reminder date and time"} htmlFor="finance-reminder-date"><Input id="finance-reminder-date" name="remind_at" type="datetime-local" required /></FormField><FormField label="Details" htmlFor="finance-reminder-notes"><Textarea id="finance-reminder-notes" name="description" rows={3} maxLength={1000} placeholder="Who, why, or any extra detail" /></FormField><div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setReminderMode(null)}>Cancel</Button><Button type="submit" disabled={savingReminder}><BellRing />{savingReminder ? "Saving…" : reminderMode==="due"?"Save due":"Save reminder"}</Button></div></form>
    </DialogContent></Dialog>
  </section>;
}

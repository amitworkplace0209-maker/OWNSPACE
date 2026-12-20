"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellRing, ChevronLeft, ChevronRight, Eye, EyeOff, NotebookPen, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CategoryBoard } from "@/components/finance/category-board";
import { CategoryFormDialog } from "@/components/finance/category-dialogs";
import { FinanceExportButtons } from "@/components/finance/finance-xlsx";
import { monthLabel, shiftMonth } from "@/lib/finance-logic";
import type { LedgerEntry } from "@/lib/finance-logic";
import type { CategoryBoardEntry } from "@/types";
import { cn } from "cn";

export function FinanceHome({
  month,
  entries,
  categories,
  readOnly = false,
}: {
  month: string;
  entries: CategoryBoardEntry[];
  categories: LedgerEntry[];
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [creating, setCreating] = React.useState(false);
  const [quickAction, setQuickAction] = React.useState<"notes" | "reminder" | null>(null);
  const [categoryId, setCategoryId] = React.useState("");
  const [showAmounts, setShowAmounts] = React.useState(false);

  function continueToCategory() {
    if (!categoryId || !quickAction) return;
    router.push(`/finance/category/${categoryId}?month=${month}#category-extras`);
    setQuickAction(null);
  }

  return (
    <div className="flex flex-col gap-5">
      <Card className="relative overflow-hidden border-primary/15 bg-gradient-to-br from-primary/[0.07] via-card to-card shadow-sm">
        <span aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-full bg-sky-500/10 blur-3xl motion-safe:animate-pulse" />
        <CardContent className="relative flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium tracking-wide text-primary uppercase">Category accounts</p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight">Your money, organized by category</h2>
            <p className="mt-1 text-sm text-muted-foreground">Open any card for its own monthly and yearly plus/minus history.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border bg-background/80 p-1">
              <Button variant="ghost" size="icon-sm" aria-label="Previous month" onClick={() => router.push(`/finance?month=${shiftMonth(month, -1)}`)}><ChevronLeft /></Button>
              <span className="min-w-24 text-center text-sm font-medium">{monthLabel(month)}</span>
              <Button variant="ghost" size="icon-sm" aria-label="Next month" onClick={() => router.push(`/finance?month=${shiftMonth(month, 1)}`)}><ChevronRight /></Button>
            </div>
            <FinanceExportButtons entries={categories} month={month} />
            <Button variant="outline" size="sm" onClick={() => setShowAmounts((shown) => !shown)} aria-pressed={showAmounts}>
              {showAmounts ? <EyeOff /> : <Eye />}{showAmounts ? "Hide amounts" : "Show amounts"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        {!readOnly ? <>
          <Button onClick={() => setCreating(true)}><Plus />Add category</Button>
          <Button variant="outline" onClick={() => { setCategoryId(""); setQuickAction("reminder"); }}><BellRing />Add reminder</Button>
          <Button variant="outline" onClick={() => { setCategoryId(""); setQuickAction("notes"); }}><NotebookPen />Add notes</Button>
        </> : null}
        <Button variant="outline" className={cn("sm:ml-auto")} render={<Link href={`/finance?month=${month}&view=workspace`} />}>Open ledger</Button>
      </div>

      {entries.length ? (
        <CategoryBoard entries={entries} month={month} showFigures={showAmounts} readOnly={readOnly} onCreate={() => setCreating(true)} />
      ) : (
        <Card className="border-dashed bg-muted/10">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Plus className="size-5" /></span>
            <div><CardTitle className="text-base">Create your first category</CardTitle><CardDescription className="mt-1">Every category gets its own dashboard, notes, reminders and monthly/yearly totals.</CardDescription></div>
            {!readOnly ? <Button onClick={() => setCreating(true)}><Plus />Add category</Button> : null}
          </CardContent>
        </Card>
      )}

      <CategoryFormDialog key="new-category" open={creating} onOpenChange={setCreating} existingNames={entries.map((entry) => entry.name)} />

      <Dialog open={quickAction !== null} onOpenChange={(open) => !open && setQuickAction(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{quickAction === "reminder" ? "Add a category reminder" : "Add category notes"}</DialogTitle>
            <DialogDescription>Choose which category to open. Its own notes and reminder controls will be ready there.</DialogDescription>
          </DialogHeader>
          <label className="grid gap-2 text-sm font-medium">
            Category
            <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)} className="h-10 rounded-xl border border-input bg-background px-3 font-normal">
              <option value="">Choose a category</option>
              {entries.map((entry) => <option value={entry.id} key={entry.id}>{entry.name}</option>)}
            </select>
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setQuickAction(null)}>Cancel</Button>
            <Button disabled={!categoryId} onClick={continueToCategory}>{quickAction === "reminder" ? "Continue to reminder" : "Continue to notes"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

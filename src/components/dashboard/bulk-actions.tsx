"use client";

import { Pencil, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import { MultiCombobox } from "@/components/dashboard/client-form-drawer";
import { drawerFooterActionClassName, drawerFooterClassName } from "@/components/dashboard/drawer-footer-action";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetClose, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import type { BulkResult, RecordId } from "@/lib/bulk";

// ---------------------------------------------------------------------------
// Bulk actions — select rows in a dashboard table, then edit or delete them
// ---------------------------------------------------------------------------
//
// Works like the list view of Payload's admin: Edit asks which fields to
// change, then sets those on every selected record and leaves the rest alone.

// Only rows that are on screen count as selected: a row hidden by a search or
// filter is never changed, and one that was deleted drops out by itself.
function useRowSelection<T extends { id: RecordId }>(visibleRows: T[]) {
  const [ids, setIds] = useState<ReadonlySet<RecordId>>(new Set());
  const selectedRows = visibleRows.filter((row) => ids.has(row.id));
  const allSelected = visibleRows.length > 0 && selectedRows.length === visibleRows.length;

  return {
    selectedRows,
    allSelected,
    isSelected: (id: RecordId) => ids.has(id),
    toggle: (id: RecordId) => {
      const next = new Set(ids);
      if (!next.delete(id)) next.add(id);
      setIds(next);
    },
    toggleAll: () => setIds(new Set(allSelected ? [] : visibleRows.map((row) => row.id))),
    select: (next: RecordId[]) => setIds(new Set(next)),
  };
}

type Option = { value: string | number; label: string };

type BulkField = { key: string; label: string; hint?: string } & (
  | { type: "select"; options: Option[] }
  // Replaces the whole list; empty clears it.
  | { type: "multi"; options: Option[] }
  | { type: "date"; required?: boolean }
  | { type: "number"; min?: number; max?: number }
  | { type: "textarea" }
);

type FieldValue = string | number | (string | number)[] | null;

const emptyValue = (field: BulkField): FieldValue => (field.type === "multi" ? [] : field.type === "select" ? null : "");

// What's sent to the server: an empty input clears the field.
const toSavedValue = (field: BulkField, value: FieldValue): FieldValue => {
  if (value === "") return null;
  return field.type === "number" ? Number(value) : value;
};

function BulkFieldInput({
  field,
  value,
  onChange,
}: {
  field: BulkField;
  value: FieldValue;
  onChange: (value: FieldValue) => void;
}) {
  const t = useTranslations("Table.bulk");
  const id = `bulk-${field.key}`;

  switch (field.type) {
    case "select":
      return (
        <Select<string | number> value={value as string | number | null} onValueChange={(next) => onChange(next)}>
          <SelectTrigger id={id}>
            <SelectValue>
              {(current: string | number | null) =>
                field.options.find((option) => option.value === current)?.label ?? t("selectValue")
              }
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {field.options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    case "multi":
      return (
        <MultiCombobox
          id={id}
          items={field.options}
          value={value as (string | number)[]}
          onChange={onChange}
          placeholder={t("selectValue")}
          emptyText={t("noResults")}
        />
      );
    case "textarea":
      return <Textarea id={id} rows={4} value={value as string} onChange={(event) => onChange(event.target.value)} />;
    case "date":
      return (
        <Input
          id={id}
          type="date"
          required={field.required}
          value={value as string}
          onChange={(event) => onChange(event.target.value)}
        />
      );
    case "number":
      return (
        <Input
          id={id}
          type="number"
          step="any"
          min={field.min}
          max={field.max}
          value={value as string}
          onChange={(event) => onChange(event.target.value)}
        />
      );
  }
}

// Mounted only while the drawer is open, so it starts empty every time.
function BulkEditForm({
  fields,
  saving,
  onSave,
}: {
  fields: BulkField[];
  saving: boolean;
  onSave: (changes: Record<string, FieldValue>) => void;
}) {
  const t = useTranslations("Table.bulk");
  const tCommon = useTranslations("Common");
  const [keys, setKeys] = useState<string[]>([]);
  const [values, setValues] = useState<Record<string, FieldValue>>({});

  const chosen = keys.flatMap((key) => fields.find((field) => field.key === key) ?? []);
  const valueOf = (field: BulkField) => values[field.key] ?? emptyValue(field);
  const canSave = chosen.length > 0 && chosen.every((field) => field.type !== "select" || valueOf(field) !== null);

  return (
    <>
      <form
        id="form-bulk-edit"
        className="no-scrollbar flex min-h-0 flex-1 flex-col gap-6 overflow-auto p-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (!canSave || saving) return;
          onSave(Object.fromEntries(chosen.map((field) => [field.key, toSavedValue(field, valueOf(field))])));
        }}
      >
        <Field>
          <FieldLabel htmlFor="bulk-fields">{t("fields")}</FieldLabel>
          <MultiCombobox
            id="bulk-fields"
            items={fields.map((field) => ({ value: field.key, label: field.label }))}
            value={keys}
            onChange={(next) => setKeys(next.map(String))}
            placeholder={t("selectFields")}
            emptyText={t("noResults")}
          />
          <FieldDescription>{t("fieldsHint")}</FieldDescription>
        </Field>
        {chosen.map((field) => (
          <Field key={field.key}>
            <FieldLabel htmlFor={`bulk-${field.key}`}>{field.label}</FieldLabel>
            <BulkFieldInput
              field={field}
              value={valueOf(field)}
              onChange={(value) => setValues((current) => ({ ...current, [field.key]: value }))}
            />
            {field.hint ? <FieldDescription>{field.hint}</FieldDescription> : null}
          </Field>
        ))}
      </form>
      <SheetFooter className={drawerFooterClassName}>
        <Button
          size="lg"
          className={drawerFooterActionClassName}
          type="submit"
          form="form-bulk-edit"
          disabled={!canSave}
          loading={saving}
          loadingText={tCommon("saving")}
        >
          {t("save")}
        </Button>
      </SheetFooter>
    </>
  );
}

// Names shown in the delete dialog and in error messages.
const MAX_NAMES = 5;

type SelectedRow = { id: RecordId; name: string };

// The bar that replaces the count while rows are selected.
function BulkActions({
  rows,
  itemsLabel,
  fields = [],
  editFailedHint,
  deleteFailedHint,
  onEdit,
  onDelete,
  onSelect,
  children,
}: {
  rows: SelectedRow[];
  // "3 clients"
  itemsLabel: (count: number) => string;
  fields?: BulkField[];
  // Why some records can't be changed or deleted.
  editFailedHint?: string;
  deleteFailedHint?: string;
  // Without it there's no Edit button; the same goes for Delete.
  onEdit?: (ids: RecordId[], changes: Record<string, unknown>) => Promise<BulkResult>;
  onDelete?: (ids: RecordId[]) => Promise<BulkResult>;
  // Replaces the selection: none, or the records that failed.
  onSelect: (ids: RecordId[]) => void;
  // More buttons, before Edit and Delete.
  children?: React.ReactNode;
}) {
  const t = useTranslations("Table.bulk");
  const tCommon = useTranslations("Common");
  const router = useRouter();
  const [open, setOpen] = useState<"edit" | "delete" | null>(null);
  const [pending, setPending] = useState(false);

  const namesOf = (list: SelectedRow[]) => {
    const names = list.slice(0, MAX_NAMES).map((row) => row.name).join(", ");
    return list.length > MAX_NAMES ? t("andMore", { names, count: list.length - MAX_NAMES }) : names;
  };
  const openPanel = (panel: "edit" | "delete") => {
    // A message about the last change would cover the drawer's Save button.
    toast.dismiss();
    setOpen(panel);
  };
  const close = () => {
    if (!pending) setOpen(null);
  };

  const run = async (kind: "edit" | "delete", action: () => Promise<BulkResult>) => {
    setPending(true);
    const result = await action().catch((): BulkResult => ({ success: false, error: t("error") }));
    setPending(false);
    if (!result.success) {
      toast.error(result.error);
      return;
    }

    const failed = rows.filter((row) => result.failedIds.includes(row.id));
    const doneCount = rows.length - failed.length;
    if (doneCount > 0) {
      toast.success(t(kind === "edit" ? "updated" : "deleted", { items: itemsLabel(doneCount) }));
    }
    if (failed.length > 0) {
      toast.error(t(kind === "edit" ? "updateFailed" : "deleteFailed", { items: itemsLabel(failed.length) }), {
        description: [`${namesOf(failed)}.`, kind === "edit" ? editFailedHint : deleteFailedHint]
          .filter(Boolean)
          .join(" "),
        duration: 10_000,
      });
    }
    setOpen(null);
    onSelect(failed.map((row) => row.id));
    router.refresh();
  };

  const ids = rows.map((row) => row.id);

  return (
    <>
      <div className="flex min-w-0 items-center gap-1" role="toolbar" aria-label={t("toolbar")}>
        <span className="mr-2 text-[15px] font-semibold whitespace-nowrap" aria-live="polite">
          {t("selected", { count: rows.length })}
        </span>
        {children}
        {onEdit ? (
          <Button variant="outline" size="sm" className="h-8 rounded-md px-2.5" onClick={() => openPanel("edit")}>
            <Pencil className="mr-1 size-3.5" />
            {t("edit")}
          </Button>
        ) : null}
        {onDelete ? (
          <Button
            variant="outline"
            size="sm"
            className="text-destructive hover:text-destructive h-8 rounded-md px-2.5"
            onClick={() => openPanel("delete")}
          >
            <Trash2 className="mr-1 size-3.5" />
            {t("delete")}
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("clear")}
          title={t("clear")}
          className="text-muted-foreground size-8 rounded-md"
          onClick={() => onSelect([])}
        >
          <X className="size-3.5" />
        </Button>
      </div>

      <Sheet open={open === "edit"} onOpenChange={close}>
        <SheetContent showCloseButton={false} aria-describedby={undefined}>
          <SheetHeader className="flex-row items-center justify-between border-b">
            <SheetTitle className="text-lg">{t("editTitle", { items: itemsLabel(rows.length) })}</SheetTitle>
            <SheetClose render={<Button size="icon" variant="secondary" aria-label={t("close")} />}>
              <X />
            </SheetClose>
          </SheetHeader>
          <BulkEditForm
            fields={fields}
            saving={pending}
            onSave={(changes) => onEdit && run("edit", () => onEdit(ids, changes))}
          />
        </SheetContent>
      </Sheet>

      <Dialog open={open === "delete"} onOpenChange={close}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{t("deleteTitle", { items: itemsLabel(rows.length) })}</DialogTitle>
            <DialogDescription>
              {namesOf(rows)}. {t("deleteBody")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={pending} onClick={close}>
              {t("cancel")}
            </Button>
            <Button
              variant="destructive"
              loading={pending}
              loadingText={t("deleting")}
              onClick={() => onDelete && run("delete", () => onDelete(ids))}
            >
              {t("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export { BulkActions, useRowSelection };
export type { BulkField };

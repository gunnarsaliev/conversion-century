"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, CalendarRange, Flag, Layers3, Repeat, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { createTask, updateTask } from "@/app/[locale]/(frontend)/dashboard/tasks/actions";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { taskFormSchema, type TaskFormValues } from "@/lib/task-form-schema";
import type { TaskFormOptions } from "@/lib/tasks";

import {
  buildCreateIssueValues,
  ISSUE_FREQUENCY_OPTIONS,
  ISSUE_PRIORITY_OPTIONS,
  ISSUE_STATUS_OPTIONS,
} from "./issue-core";

// ---------------------------------------------------------------------------
// Create / edit issue sheet — saves a Tasks record
// ---------------------------------------------------------------------------
//
// Validated with the same zod schema as the Server Actions. Every field but
// the recurring rule is required; a recurring task needs an accepted offer.

type CreateIssueSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  options: TaskFormOptions;
  // Edit mode when given; create mode otherwise.
  issue?: { id: number; values: TaskFormValues };
  // Prefills for create mode.
  defaults?: Partial<TaskFormValues>;
};

type Option = { value: string; label: string };

const iconClassName =
  "text-muted-foreground pointer-events-none absolute top-1/2 left-3 z-10 size-4 -translate-y-1/2";

export function CreateIssueSheet(props: CreateIssueSheetProps) {
  const { open, onOpenChange, options, issue, defaults } = props;
  const t = useTranslations("Tasks");
  const tCommon = useTranslations("Common");
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const isEdit = Boolean(issue);

  const initialValues = useMemo(
    () => issue?.values ?? buildCreateIssueValues(defaults),
    [issue, defaults],
  );

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { isSubmitting },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema(t)),
    defaultValues: initialValues,
  });

  useEffect(() => {
    if (open) reset(initialValues);
  }, [initialValues, open, reset]);

  const frequency = useWatch({ control, name: "frequency" });
  const clientId = useWatch({ control, name: "clientId" });

  const clientItems: Option[] = options.clients.map((c) => ({ value: String(c.id), label: c.name }));
  const userItems: Option[] = options.users.map((u) => ({ value: String(u.id), label: u.name }));
  // The selected client's offers first.
  const offerItems: Option[] = [...options.offers]
    .sort((a, b) => Number(b.clientId === clientId) - Number(a.clientId === clientId))
    .map((o) => ({ value: String(o.id), label: o.label }));

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) setServerError(null);
    onOpenChange(nextOpen);
  };

  const onSubmit = async (values: TaskFormValues) => {
    setServerError(null);
    const result = issue ? await updateTask(issue.id, values) : await createTask(values);
    if (!result.success) {
      setServerError(result.error);
      return;
    }
    handleOpenChange(false);
    router.refresh();
  };

  // A select bound to a numeric id (0 / null = nothing chosen).
  const idSelect = (
    name: "clientId" | "assigneeId" | "offerId",
    label: string,
    items: Option[],
    Icon: typeof Building2,
    description?: string,
  ) => (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={`issue-${name}`}>{label}</FieldLabel>
          <FieldContent>
            <div className="relative">
              <Icon className={iconClassName} />
              <Select
                value={field.value ? String(field.value) : null}
                onValueChange={(value) =>
                  field.onChange(value ? Number(value) : name === "offerId" ? null : 0)
                }
              >
                <SelectTrigger id={`issue-${name}`} className="w-full pl-9" aria-invalid={fieldState.invalid}>
                  <SelectValue>
                    {(value: string | null) =>
                      items.find((item) => item.value === value)?.label ??
                      (value ? `#${value}` : t("form.selectPlaceholder"))
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {items.length === 0 ? (
                      <p className="text-muted-foreground px-2 py-1.5 text-sm">{t("form.noResults")}</p>
                    ) : (
                      items.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))
                    )}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            {description ? <FieldDescription>{description}</FieldDescription> : null}
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </FieldContent>
        </Field>
      )}
    />
  );

  // A select over a fixed option list, labelled from messages.
  const enumSelect = (
    name: "priority" | "status",
    label: string,
    values: readonly string[],
    Icon: typeof Flag,
  ) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <Field>
          <FieldLabel htmlFor={`issue-${name}`}>{label}</FieldLabel>
          <FieldContent>
            <div className="relative">
              <Icon className={iconClassName} />
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id={`issue-${name}`} className="w-full pl-9">
                  <SelectValue>{(value: string) => t(`${name}.${value}`)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {values.map((value) => (
                      <SelectItem key={value} value={value}>
                        {t(`${name}.${value}`)}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </FieldContent>
        </Field>
      )}
    />
  );

  const dateField = (name: "dueDate" | "repeatUntil", label: string, description?: string) => (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={`issue-${name}`}>{label}</FieldLabel>
          <FieldContent>
            <div className="relative">
              <CalendarRange className={iconClassName} />
              <Input
                {...field}
                id={`issue-${name}`}
                type="date"
                className="pl-9"
                aria-invalid={fieldState.invalid}
              />
            </div>
            {description ? <FieldDescription>{description}</FieldDescription> : null}
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </FieldContent>
        </Field>
      )}
    />
  );

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent className="flex w-full flex-col sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>{isEdit ? t("form.editTitle") : t("form.newTitle")}</SheetTitle>
          <SheetDescription>{t("form.sheetDescription")}</SheetDescription>
        </SheetHeader>

        <form
          id="create-issue-sheet-form"
          className="flex-1 overflow-y-auto px-4 pr-5"
          onSubmit={handleSubmit(onSubmit)}
        >
          <FieldGroup>
            <Controller
              name="name"
              control={control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="issue-name">{t("fields.name")}</FieldLabel>
                  <FieldContent>
                    <Input
                      {...field}
                      id="issue-name"
                      aria-invalid={fieldState.invalid}
                      placeholder={t("form.namePlaceholder")}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </FieldContent>
                </Field>
              )}
            />

            <Controller
              name="description"
              control={control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="issue-description">{t("fields.description")}</FieldLabel>
                  <FieldContent>
                    <Textarea
                      {...field}
                      id="issue-description"
                      aria-invalid={fieldState.invalid}
                      placeholder={t("form.descriptionPlaceholder")}
                      className="min-h-28 resize-none"
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </FieldContent>
                </Field>
              )}
            />

            {idSelect("clientId", t("fields.group"), clientItems, Building2)}

            <FieldGroup className="gap-4 md:grid md:grid-cols-2">
              {enumSelect("status", t("fields.status"), ISSUE_STATUS_OPTIONS, Layers3)}
              {enumSelect("priority", t("fields.priority"), ISSUE_PRIORITY_OPTIONS, Flag)}
            </FieldGroup>

            <FieldGroup className="gap-4 md:grid md:grid-cols-2">
              {dateField("dueDate", t("fields.dueDate"))}
              {idSelect("assigneeId", t("fields.assignee"), userItems, UserRound)}
            </FieldGroup>

            <FieldSet>
              <FieldLegend>{t("form.sectionRecurring")}</FieldLegend>
              <FieldDescription>{t("form.recurringHint")}</FieldDescription>
              <FieldGroup>
                <Controller
                  name="frequency"
                  control={control}
                  render={({ field }) => (
                    <Field>
                      <FieldLabel htmlFor="issue-frequency">{t("fields.frequency")}</FieldLabel>
                      <FieldContent>
                        <div className="relative">
                          <Repeat className={iconClassName} />
                          <Select
                            value={field.value}
                            onValueChange={(value) => {
                              field.onChange(value);
                              if (value === "none") {
                                setValue("offerId", null);
                                setValue("repeatUntil", "");
                              }
                            }}
                          >
                            <SelectTrigger id="issue-frequency" className="w-full pl-9">
                              <SelectValue>{(value: string) => t(`frequency.${value}`)}</SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              <SelectGroup>
                                {ISSUE_FREQUENCY_OPTIONS.map((value) => (
                                  <SelectItem key={value} value={value}>
                                    {t(`frequency.${value}`)}
                                  </SelectItem>
                                ))}
                              </SelectGroup>
                            </SelectContent>
                          </Select>
                        </div>
                      </FieldContent>
                    </Field>
                  )}
                />
                {frequency !== "none" && (
                  <FieldGroup className="gap-4 md:grid md:grid-cols-2">
                    {idSelect("offerId", t("fields.offer"), offerItems, Layers3, t("form.offerHint"))}
                    {dateField("repeatUntil", t("fields.repeatUntil"), t("form.repeatUntilHint"))}
                  </FieldGroup>
                )}
              </FieldGroup>
            </FieldSet>

            {serverError ? <p className="text-destructive text-sm">{serverError}</p> : null}
          </FieldGroup>
        </form>

        <SheetFooter className="gap-2">
          <SheetClose render={<Button variant="outline" type="button" />}>{tCommon("cancel")}</SheetClose>
          <Button
            form="create-issue-sheet-form"
            type="submit"
            loading={isSubmitting}
            loadingText={isEdit ? tCommon("saving") : t("form.creating")}
          >
            {isEdit ? t("form.save") : t("form.create")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

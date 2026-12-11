"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2, Upload, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import * as React from "react";
import { type Control, Controller, type FieldPath, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { updateTeamMember } from "@/app/[locale]/(frontend)/dashboard/team/actions";
import { drawerFooterActionClassName, drawerFooterClassName } from "@/components/dashboard/drawer-footer-action";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetClose, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { MEDIA_UPLOAD_MAX_BYTES } from "@/lib/media-upload";
import {
  MEMBER_LOCALES,
  MEMBER_ROLES,
  MEMBER_STATUSES,
  teamMemberFormSchema,
  type TeamMemberFormValues,
} from "@/lib/team-member-form";

// ---------------------------------------------------------------------------
// Team member form (drawer) — edit only, admins only
// ---------------------------------------------------------------------------
//
// Everything the person can change under Settings, plus what only admins
// manage: email, role, status and the author page. Job title, bio and author
// page description are edited in both languages of the website. New members
// are added via /admin, since that means setting a password; documents are
// managed there too.

type TeamMemberFormDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member: {
    id: number;
    name: string;
    avatarUrl?: string | null;
    // Admins can't change their own role or status.
    isSelf: boolean;
    editValues: TeamMemberFormValues | null;
  };
};

function TextField({
  control,
  name,
  label,
  hint,
  type = "text",
  rows,
  placeholder,
}: {
  control: Control<TeamMemberFormValues>;
  name: FieldPath<TeamMemberFormValues>;
  label: string;
  hint?: string;
  type?: "text" | "email" | "date";
  // Multi-line when set.
  rows?: number;
  placeholder?: string;
}) {
  const id = `member-${name.replaceAll(".", "-")}`;
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => {
        const props = { ...field, value: field.value as string, id, placeholder, "aria-invalid": fieldState.invalid };
        return (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            {rows ? <Textarea {...props} rows={rows} /> : <Input {...props} type={type} />}
            {hint ? <FieldDescription>{hint}</FieldDescription> : null}
            {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
          </Field>
        );
      }}
    />
  );
}

function SelectField({
  control,
  name,
  label,
  hint,
  options,
  disabled,
}: {
  control: Control<TeamMemberFormValues>;
  name: "role" | "status";
  label: string;
  hint?: string;
  options: { value: string; label: string }[];
  disabled: boolean;
}) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <Field>
          <FieldLabel htmlFor={`member-${name}`}>{label}</FieldLabel>
          <Select value={field.value} onValueChange={field.onChange} disabled={disabled}>
            <SelectTrigger id={`member-${name}`}>
              <SelectValue>
                {(value: string) => options.find((option) => option.value === value)?.label}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {hint ? <FieldDescription>{hint}</FieldDescription> : null}
        </Field>
      )}
    />
  );
}

// Mounted only while the drawer is open, so it always starts from what's saved.
function TeamMemberForm({
  member,
  values,
  onSaved,
}: {
  member: TeamMemberFormDrawerProps["member"];
  values: TeamMemberFormValues;
  onSaved: () => void;
}) {
  const t = useTranslations("Team");
  const tCommon = useTranslations("Common");
  const router = useRouter();
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [language, setLanguage] = React.useState<(typeof MEMBER_LOCALES)[number]>("en");
  // undefined = unchanged, null = removed.
  const [avatar, setAvatar] = React.useState<File | null | undefined>(undefined);
  const [preview, setPreview] = React.useState(member.avatarUrl ?? null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(
    () => () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<TeamMemberFormValues>({
    resolver: zodResolver(teamMemberFormSchema(t)),
    defaultValues: values,
  });
  const status = useWatch({ control, name: "status" });

  const pickPhoto = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Let the same file be picked again after removing it.
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > MEDIA_UPLOAD_MAX_BYTES) {
      setServerError(t("errors.photo"));
      return;
    }
    setServerError(null);
    setAvatar(file);
    setPreview(URL.createObjectURL(file));
  };

  const onSubmit = async (next: TeamMemberFormValues) => {
    setServerError(null);
    const result = await updateTeamMember(member.id, next, avatar).catch(() => ({
      success: false as const,
      error: t("errors.update"),
    }));
    if (!result.success) {
      setServerError(result.error);
      return;
    }
    toast.success(t("form.saved"));
    onSaved();
    router.refresh();
  };

  return (
    <>
      <form
        id="form-team-member"
        noValidate
        onSubmit={handleSubmit(onSubmit, (errors) => {
          // Show the language tab that holds the first mistake.
          const invalid = MEMBER_LOCALES.find((locale) => errors.content?.[locale]);
          if (invalid) setLanguage(invalid);
        })}
        className="no-scrollbar flex min-h-0 flex-1 flex-col gap-8 overflow-auto p-5"
      >
        <FieldSet>
          <FieldLegend>{t("form.photo")}</FieldLegend>
          <div className="flex items-center gap-4">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- can be a blob: URL, which next/image cannot render.
              <img src={preview} alt="" className="size-16 shrink-0 rounded-full object-cover" />
            ) : (
              <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-muted font-medium text-muted-foreground">
                {member.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg"
                  aria-label={t("form.photo")}
                  onChange={pickPhoto}
                  className="hidden"
                />
                <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                  <Upload aria-hidden="true" />
                  {t("form.upload")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={!preview}
                  onClick={() => {
                    setAvatar(member.avatarUrl ? null : undefined);
                    setPreview(null);
                  }}
                >
                  <Trash2 aria-hidden="true" />
                  {t("form.remove")}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">{t("form.photoHint")}</p>
            </div>
          </div>
        </FieldSet>

        <FieldSet>
          <FieldLegend>{t("form.personal")}</FieldLegend>
          <FieldGroup>
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <TextField
                control={control}
                name="firstName"
                label={t("form.firstName")}
                placeholder={t("form.firstNamePlaceholder")}
              />
              <TextField
                control={control}
                name="lastName"
                label={t("form.lastName")}
                placeholder={t("form.lastNamePlaceholder")}
              />
            </div>
            <TextField
              control={control}
              name="email"
              type="email"
              label={t("form.email")}
              hint={t("form.emailHint")}
            />
          </FieldGroup>
        </FieldSet>

        <FieldSet>
          <FieldLegend>{t("form.public")}</FieldLegend>
          <FieldDescription>{t("form.publicHint")}</FieldDescription>
          <Tabs value={language} onValueChange={(next) => setLanguage(next as typeof language)}>
            <TabsList className="w-full">
              {MEMBER_LOCALES.map((locale) => (
                <TabsTrigger key={locale} value={locale}>
                  {t(`form.${locale}`)}
                </TabsTrigger>
              ))}
            </TabsList>
            {MEMBER_LOCALES.map((locale) => (
              <TabsContent key={locale} value={locale} className="pt-4">
                <FieldGroup>
                  <TextField
                    control={control}
                    name={`content.${locale}.jobTitle`}
                    label={t("form.jobTitle")}
                    placeholder={t("form.jobTitlePlaceholder")}
                  />
                  <TextField
                    control={control}
                    name={`content.${locale}.about`}
                    label={t("form.about")}
                    placeholder={t("form.aboutPlaceholder")}
                    rows={5}
                  />
                  <TextField
                    control={control}
                    name={`content.${locale}.metaDescription`}
                    label={t("form.metaDescription")}
                    hint={t("form.metaDescriptionHint")}
                    rows={3}
                  />
                </FieldGroup>
              </TabsContent>
            ))}
          </Tabs>
          <TextField control={control} name="slug" label={t("form.slug")} hint={t("form.slugHint")} />
        </FieldSet>

        <FieldSet>
          <FieldLegend>{t("form.dates")}</FieldLegend>
          <FieldDescription>{t("form.datesHint")}</FieldDescription>
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <TextField control={control} name="birthday" type="date" label={t("form.birthday")} />
            <TextField control={control} name="workBirthday" type="date" label={t("form.workBirthday")} />
          </div>
        </FieldSet>

        <FieldSet>
          <FieldLegend>{t("form.access")}</FieldLegend>
          {member.isSelf ? <FieldDescription>{t("table.editFailedHint")}</FieldDescription> : null}
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <SelectField
              control={control}
              name="role"
              label={t("form.role")}
              options={MEMBER_ROLES.map((role) => ({ value: role, label: t(`roles.${role}`) }))}
              disabled={member.isSelf}
            />
            <SelectField
              control={control}
              name="status"
              label={t("form.status")}
              hint={status === "inactive" ? t("form.inactiveHint") : undefined}
              options={MEMBER_STATUSES.map((value) => ({ value, label: t(`status.${value}`) }))}
              disabled={member.isSelf}
            />
          </div>
        </FieldSet>
      </form>

      {serverError ? (
        <p role="alert" className="border-t px-5 py-3 text-sm text-destructive">
          {serverError}
        </p>
      ) : null}
      <SheetFooter className={drawerFooterClassName}>
        <Button
          size="lg"
          className={drawerFooterActionClassName}
          type="submit"
          form="form-team-member"
          loading={isSubmitting}
          loadingText={tCommon("saving")}
        >
          {t("form.save")}
        </Button>
      </SheetFooter>
    </>
  );
}

const TeamMemberFormDrawer = ({ open, onOpenChange, member }: TeamMemberFormDrawerProps) => {
  const t = useTranslations("Team");

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent showCloseButton={false} aria-describedby={undefined} className="w-full gap-0 sm:max-w-xl!">
        <SheetHeader className="flex-row items-center justify-between border-b">
          <SheetTitle className="text-lg">{t("form.title")}</SheetTitle>
          <SheetClose render={<Button size="icon" variant="secondary" />}>
            <X />
          </SheetClose>
        </SheetHeader>
        {member.editValues ? (
          <TeamMemberForm
            key={member.id}
            member={member}
            values={member.editValues}
            onSaved={() => onOpenChange(false)}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
};

export { TeamMemberFormDrawer };

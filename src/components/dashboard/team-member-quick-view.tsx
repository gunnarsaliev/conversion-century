"use client";

import { Cake, ExternalLink, FileText, Mail, MoreVertical, PartyPopper, Pencil, Trash2, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { deleteTeamMember } from "@/app/[locale]/(frontend)/dashboard/team/actions";
import { TeamMemberFormDrawer } from "@/components/dashboard/team-member-form-drawer";
import {
  TeamMemberStatusBadge,
  type TeamMemberStatus,
} from "@/components/dashboard/team-member-status-badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { drawerFooterActionClassName, drawerFooterClassName } from "@/components/dashboard/drawer-footer-action";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatBirthday, formatWorkStart, getCompletedYears } from "@/lib/celebrations";
import type { TeamMemberActivity } from "@/lib/team-activity";
import type { TeamMemberFormValues } from "@/lib/team-member-form";

// ---------------------------------------------------------------------------
// Team member quick view (drawer)
// ---------------------------------------------------------------------------
//
// Mirrors client-quick-view.tsx's Sheet-based drawer (cover band, overlapping
// avatar, actions menu, name link, meta info) for previewing a team member
// without leaving the list.

const roleBadgeClassName: Record<string, string> = {
  admin: "bg-primary/10 text-primary",
  user: "bg-muted text-muted-foreground",
};

type ClientAvatar = {
  id: string | number;
  companyName: string;
  href: string;
  logoUrl?: string | null;
};

type TeamMemberQuickViewData = {
  id: number;
  name: string;
  jobTitle?: string | null;
  email?: string | null;
  role: string;
  status: TeamMemberStatus;
  about?: string | null;
  birthday?: string | null;
  workBirthday?: string | null;
  avatarUrl?: string | null;
  // Search snippet of their author page.
  metaDescription?: string | null;
  // Public author page; null without a published post.
  authorHref: string | null;
  activity: TeamMemberActivity;
  // Empty for viewers who may not see them.
  documents: { title: string; notes?: string | null; url: string }[];
  managedClients: ClientAvatar[];
  publishingFor: ClientAvatar[];
  copywritingFor: ClientAvatar[];
  isSelf: boolean;
  // Only sent to admins, who may edit.
  editValues: TeamMemberFormValues | null;
};

type TeamMemberQuickViewProps = {
  member: TeamMemberQuickViewData;
  canManage: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

// Longer lists continue on the member's page.
const MAX_VISIBLE = 8;

const Section = ({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) => (
  <section className="mt-6 border-t pt-5">
    <h3 className="mb-2 text-sm font-medium">
      {title}
      {count !== undefined ? <span className="text-muted-foreground font-normal"> ({count})</span> : null}
    </h3>
    {children}
  </section>
);

const ClientGroup = ({
  label,
  clients,
  moreHref,
}: {
  label: string;
  clients: ClientAvatar[];
  moreHref: string;
}) => {
  if (clients.length === 0) return null;
  const overflow = clients.length - MAX_VISIBLE;

  return (
    <div>
      <h4 className="mb-2 text-xs text-muted-foreground">
        {label} ({clients.length})
      </h4>
      <ul className="flex flex-wrap gap-1.5">
        {clients.slice(0, MAX_VISIBLE).map((client) => (
          <li key={client.id} className="max-w-full">
            <Link
              href={client.href}
              className="flex items-center gap-1.5 rounded-full border py-0.5 pr-2.5 pl-0.5 text-xs hover:bg-muted"
            >
              <Avatar className="size-5">
                <AvatarImage src={client.logoUrl ?? undefined} alt="" className="object-contain" />
                <AvatarFallback className="text-[8px]">
                  {client.companyName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <span className="truncate">{client.companyName}</span>
            </Link>
          </li>
        ))}
        {overflow > 0 ? (
          <li>
            <Link href={moreHref} className="flex h-full items-center px-1.5 text-xs text-muted-foreground hover:underline">
              +{overflow}
            </Link>
          </li>
        ) : null}
      </ul>
    </div>
  );
};

const Stat = ({ label, value, detail }: { label: string; value: number; detail?: string }) => (
  <div className="rounded-lg border p-3">
    <dt className="text-xs text-muted-foreground">{label}</dt>
    <dd className="mt-0.5 text-xl font-semibold tabular-nums">{value}</dd>
    {detail ? <dd className="text-xs text-muted-foreground">{detail}</dd> : null}
  </div>
);

const TeamMemberQuickView = ({
  member,
  canManage,
  open,
  onOpenChange,
}: TeamMemberQuickViewProps) => {
  const t = useTranslations("Team");
  const locale = useLocale();
  const router = useRouter();
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [editOpen, setEditOpen] = React.useState(false);

  const handleDelete = async () => {
    if (
      !window.confirm(
        t("confirmDelete", { name: member.name }),
      )
    ) {
      return;
    }

    setIsDeleting(true);
    const result = await deleteTeamMember(member.id);
    setIsDeleting(false);

    if (!result.success) {
      window.alert(result.error);
      return;
    }

    onOpenChange(false);
    router.refresh();
  };

  const { activity } = member;
  const publishedPosts = activity.posts.filter((post) => post.href).length;
  const clientCount = member.managedClients.length + member.publishingFor.length + member.copywritingFor.length;
  const detailsHref = `/dashboard/team/${member.id}`;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="w-full gap-0 sm:max-w-lg!"
      >
        <SheetHeader className="flex-row items-center justify-between border-b">
          <SheetTitle className="text-lg">{t("member")}</SheetTitle>
          <SheetClose render={<Button size="icon" variant="secondary" />}>
            <X />
          </SheetClose>
        </SheetHeader>

        <div className="no-scrollbar min-h-0 flex-1 overflow-auto">
          {/* Cover band */}
          <div className="relative h-24 bg-muted">
            <Image
              src="https://pub-05efc1b2acd64b71beacdf66eed34654.r2.dev/banner-fallback.jpg"
              alt=""
              fill
              sizes="(min-width: 640px) 24rem, 100vw"
              className="object-cover object-top"
            />
          </div>

          <div className="relative px-5 pb-5">
            {/* Avatar — overlapping cover, actions menu top-right */}
            <div className="-mt-10 mb-3 flex items-end justify-between">
              {member.avatarUrl ? (
                <div className="relative size-20 shrink-0 overflow-hidden rounded-full border-4 border-card">
                  <Image
                    src={member.avatarUrl}
                    alt={member.name}
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </div>
              ) : (
                <div className="flex size-20 shrink-0 items-center justify-center rounded-full border-4 border-card bg-muted text-lg font-medium text-muted-foreground">
                  {member.name.slice(0, 2).toUpperCase()}
                </div>
              )}
              {canManage ? (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="outline"
                        size="icon"
                        className="size-8 shrink-0"
                        aria-label={t("actions")}
                      />
                    }
                  >
                    <MoreVertical className="size-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setEditOpen(true)}>
                      <Pencil className="size-3.5" aria-hidden="true" />
                      {t("edit")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      disabled={isDeleting}
                      onClick={handleDelete}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      {isDeleting ? t("deleting") : t("delete")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
            </div>

            {/* Name and role */}
            <div className="space-y-1">
              <Link
                href={detailsHref}
                className="text-xl font-bold hover:underline"
              >
                {member.name}
              </Link>
              <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
                <Badge
                  className={
                    roleBadgeClassName[member.role] ?? roleBadgeClassName.user
                  }
                >
                  {t(`roles.${member.role}`)}
                </Badge>
                <TeamMemberStatusBadge status={member.status} />
                {member.jobTitle && <span>{member.jobTitle}</span>}
              </div>
            </div>

            {/* Meta info */}
            {(member.email || member.birthday || member.workBirthday) && (
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
                {member.email && (
                  <a
                    href={`mailto:${member.email}`}
                    className="flex items-center gap-1.5 hover:text-foreground"
                  >
                    <Mail className="size-3.5" />
                    <span>{member.email}</span>
                  </a>
                )}
                {member.birthday && (
                  <span className="flex items-center gap-1.5">
                    <Cake className="size-3.5" aria-hidden="true" />
                    <span>{formatBirthday(member.birthday, locale)}</span>
                  </span>
                )}
                {member.workBirthday && (
                  <span className="flex items-center gap-1.5">
                    <PartyPopper className="size-3.5" aria-hidden="true" />
                    <span>
                      {t("joined", { date: formatWorkStart(member.workBirthday, locale) })}
                      {getCompletedYears(member.workBirthday) > 0 &&
                        ` · ${t("yearsShort", { count: getCompletedYears(member.workBirthday) })}`}
                    </span>
                  </span>
                )}
              </div>
            )}

            {member.about ? (
              <Section title={t("detail.about")}>
                <p className="text-sm whitespace-pre-line text-foreground/80">{member.about}</p>
              </Section>
            ) : null}

            {member.metaDescription || member.authorHref ? (
              <Section title={t("quickView.authorPage")}>
                {member.metaDescription ? (
                  <p className="text-sm text-foreground/80">{member.metaDescription}</p>
                ) : null}
                {member.authorHref ? (
                  <a
                    href={member.authorHref}
                    target="_blank"
                    rel="noopener"
                    className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
                  >
                    {t("quickView.viewAuthorPage")}
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </a>
                ) : null}
              </Section>
            ) : null}

            <Section title={t("quickView.activity")}>
              <dl className="grid grid-cols-2 gap-2">
                <Stat
                  label={t("quickView.posts")}
                  value={activity.posts.length}
                  detail={t("quickView.postsDetail", {
                    published: publishedPosts,
                    drafts: activity.posts.length - publishedPosts,
                  })}
                />
                <Stat
                  label={t("quickView.tasks")}
                  value={activity.openTasks + activity.doneTasks}
                  detail={t("quickView.tasksDetail", { open: activity.openTasks, done: activity.doneTasks })}
                />
                <Stat
                  label={t("quickView.offers")}
                  value={activity.offers}
                  detail={t("quickView.offersDetail", { accepted: activity.acceptedOffers })}
                />
                <Stat label={t("quickView.comments")} value={activity.comments} detail={t("quickView.commentsDetail")} />
              </dl>
            </Section>

            {activity.posts.length > 0 ? (
              <Section title={t("quickView.posts")} count={activity.posts.length}>
                <ul className="flex flex-col gap-2 text-sm">
                  {activity.posts.slice(0, MAX_VISIBLE).map((post) => (
                    <li key={post.id} className="flex items-center justify-between gap-3">
                      {post.href ? (
                        <a href={post.href} target="_blank" rel="noopener" className="truncate hover:underline">
                          {post.title}
                        </a>
                      ) : (
                        <>
                          <span className="truncate">{post.title}</span>
                          <Badge variant="outline" className="shrink-0 font-normal">
                            {t("quickView.draft")}
                          </Badge>
                        </>
                      )}
                    </li>
                  ))}
                  {activity.posts.length > MAX_VISIBLE ? (
                    <li className="text-xs text-muted-foreground">
                      {t("quickView.more", { count: activity.posts.length - MAX_VISIBLE })}
                    </li>
                  ) : null}
                </ul>
              </Section>
            ) : null}

            {clientCount > 0 ? (
              <Section title={t("table.columns.clients")}>
                <div className="space-y-4">
                  <ClientGroup label={t("clients.managing")} clients={member.managedClients} moreHref={detailsHref} />
                  <ClientGroup label={t("clients.publishing")} clients={member.publishingFor} moreHref={detailsHref} />
                  <ClientGroup label={t("clients.copywriting")} clients={member.copywritingFor} moreHref={detailsHref} />
                </div>
              </Section>
            ) : null}

            {member.documents.length > 0 ? (
              <Section title={t("detail.documents")} count={member.documents.length}>
                <ul className="flex flex-col gap-2 text-sm">
                  {member.documents.map((document) => (
                    <li key={document.url}>
                      <a
                        href={document.url}
                        target="_blank"
                        rel="noopener"
                        className="flex items-start gap-2 hover:underline"
                      >
                        <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="block">{document.title}</span>
                          {document.notes ? (
                            <span className="block text-xs text-muted-foreground">{document.notes}</span>
                          ) : null}
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </Section>
            ) : null}
          </div>
        </div>

        <SheetFooter className={drawerFooterClassName}>
          <Button
            size="lg"
            className={drawerFooterActionClassName}
            nativeButton={false}
            render={<Link href={detailsHref} />}
          >
            {t("viewDetails")}
          </Button>
        </SheetFooter>

        {/* Opened from a plain onClick: nesting a Dialog trigger inside a Menu
            item isn't supported (Base UI's Menu docs, "Open a dialog"). */}
        {canManage ? <TeamMemberFormDrawer member={member} open={editOpen} onOpenChange={setEditOpen} /> : null}
      </SheetContent>
    </Sheet>
  );
};

export { TeamMemberQuickView };
export type { TeamMemberQuickViewData };

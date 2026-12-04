"use client";

import { Check, ChevronDown, Star } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";
import { BsOpenai } from "react-icons/bs";
import { SiGooglegemini } from "react-icons/si";

import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { InputGroupButton } from "@/components/ui/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import {
  AGENT_MODELS,
  type AgentModelId,
  type AgentModelProvider,
  DEFAULT_AGENT_MODEL,
  isAgentModel,
} from "../../../agent/lib/models";

// ---------------------------------------------------------------------------
// Model picker — adapted from shadcn-admin (ai-chat/ai-model-picker.tsx,
// used by ai-chat/composer-1): a provider rail with favorites, a searchable
// model list and stars. Radix → Base UI (`render` instead of `asChild`).
//
// The choice and the favorites are kept per browser (localStorage). The chat
// reads the choice with readAgentModel() when it sends a turn; the agent's
// channel accepts only ids from AGENT_MODELS.
// ---------------------------------------------------------------------------

const MODEL_KEY = "cc-ai-search-model";
const FAVORITES_KEY = "cc-ai-search-model-favorites";
const DEFAULT_FAVORITES: readonly AgentModelId[] = [DEFAULT_AGENT_MODEL];

const providers: { id: AgentModelProvider; label: string; icon: React.ElementType }[] = [
  { id: "openai", label: "OpenAI", icon: BsOpenai },
  { id: "google", label: "Google", icon: SiGooglegemini },
];

const providerFor = (id: AgentModelProvider) => providers.find((provider) => provider.id === id)!;

// --- localStorage-backed stores (shared by every picker on the page) -------

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) =>
    (event.key === MODEL_KEY || event.key === FAVORITES_KEY) && listener();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const readStorage = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeStorage = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode or storage full: not kept.
  }
  notify();
};

export function readAgentModel(): AgentModelId {
  if (typeof window === "undefined") return DEFAULT_AGENT_MODEL;
  const stored = readStorage(MODEL_KEY);
  return isAgentModel(stored) ? stored : DEFAULT_AGENT_MODEL;
}

export function useAgentModel() {
  return React.useSyncExternalStore(subscribe, readAgentModel, () => DEFAULT_AGENT_MODEL);
}

// A string snapshot (stable for useSyncExternalStore), parsed by the hook.
const readFavoritesRaw = () => readStorage(FAVORITES_KEY) ?? JSON.stringify(DEFAULT_FAVORITES);

function useFavorites() {
  const raw = React.useSyncExternalStore(subscribe, readFavoritesRaw, () => JSON.stringify(DEFAULT_FAVORITES));
  return React.useMemo(() => {
    try {
      const value: unknown = JSON.parse(raw);
      return new Set(Array.isArray(value) ? value.filter(isAgentModel) : DEFAULT_FAVORITES);
    } catch {
      return new Set(DEFAULT_FAVORITES);
    }
  }, [raw]);
}

// --- Picker ----------------------------------------------------------------

type ProviderFilter = "favorites" | AgentModelProvider;

export function ModelPicker({
  className,
  disabled,
  align = "end",
}: {
  className?: string;
  disabled?: boolean;
  align?: "start" | "center" | "end";
}) {
  const t = useTranslations("AiSearch.model");
  const value = useAgentModel();
  const favorites = useFavorites();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [providerFilter, setProviderFilter] = React.useState<ProviderFilter>("openai");

  const activeModel = AGENT_MODELS.find((model) => model.id === value) ?? AGENT_MODELS[0];
  const activeProvider = providerFor(activeModel.provider);
  const ActiveProviderIcon = activeProvider.icon;
  const normalizedQuery = query.trim().toLowerCase();
  const isSearching = normalizedQuery.length > 0;

  const visibleModels = AGENT_MODELS.filter((model) => {
    const provider = providerFor(model.provider);
    const matches = `${model.label} ${model.shortName} ${provider.label}`.toLowerCase().includes(normalizedQuery);
    if (!matches) return false;
    if (isSearching) return true;
    if (providerFilter === "favorites") return favorites.has(model.id);
    return model.provider === providerFilter;
  });

  const toggleFavorite = (id: AgentModelId) => {
    const next = new Set(favorites);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    writeStorage(FAVORITES_KEY, JSON.stringify([...next]));
  };

  const selectModel = (id: AgentModelId) => {
    writeStorage(MODEL_KEY, id);
    setOpen(false);
    setQuery("");
  };

  const railButton = (selected: boolean) =>
    cn("text-muted-foreground", selected && "bg-accent text-accent-foreground");

  return (
    <TooltipProvider delay={200}>
      <Popover
        open={open}
        onOpenChange={(nextOpen) => {
          if (disabled) return;
          setOpen(nextOpen);
          if (nextOpen) setProviderFilter(activeProvider.id);
          else setQuery("");
        }}
      >
        <PopoverTrigger
          disabled={disabled}
          render={
            <InputGroupButton
              type="button"
              size="sm"
              aria-label={t("label", { model: activeModel.label })}
              className={cn("h-8 max-w-48 gap-1.5 rounded-lg px-2 text-xs font-normal", className)}
            />
          }
        >
          <ActiveProviderIcon className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{activeModel.shortName}</span>
          <ChevronDown className="text-muted-foreground size-3.5 shrink-0" aria-hidden="true" />
        </PopoverTrigger>

        <PopoverContent
          side="top"
          align={align}
          sideOffset={6}
          className="h-64 w-[19rem] max-w-[calc(100vw-1rem)] gap-0 overflow-hidden rounded-lg p-0 shadow-lg sm:h-[20.5rem] sm:w-[23rem]"
        >
          <div className="flex h-full min-h-0">
            {/* Provider rail */}
            <div className="bg-muted/30 flex w-12 shrink-0 flex-col border-r">
              <div className="flex h-[41px] shrink-0 items-center justify-center border-b">
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("favorites")}
                        aria-pressed={!isSearching && providerFilter === "favorites"}
                        onClick={() => {
                          setQuery("");
                          setProviderFilter("favorites");
                        }}
                        className={cn("size-7", railButton(!isSearching && providerFilter === "favorites"))}
                      />
                    }
                  >
                    <Star
                      className={cn("size-3.5", !isSearching && providerFilter === "favorites" && "fill-current")}
                      aria-hidden="true"
                    />
                  </TooltipTrigger>
                  <TooltipContent side="left">{t("favorites")}</TooltipContent>
                </Tooltip>
              </div>
              <div className="flex flex-col items-center gap-1 p-1.5">
                {providers.map((provider) => {
                  const Icon = provider.icon;
                  const selected = !isSearching && providerFilter === provider.id;
                  return (
                    <Tooltip key={provider.id}>
                      <TooltipTrigger
                        render={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={provider.label}
                            aria-pressed={selected}
                            onClick={() => {
                              setQuery("");
                              setProviderFilter(provider.id);
                            }}
                            className={cn("size-8", railButton(selected))}
                          />
                        }
                      >
                        <Icon className="size-3.5" aria-hidden="true" />
                      </TooltipTrigger>
                      <TooltipContent side="left">{provider.label}</TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            </div>

            {/* Search + list */}
            <Command shouldFilter={false} className="min-w-0 flex-1 rounded-none!">
              <CommandInput
                autoFocus
                value={query}
                onValueChange={setQuery}
                placeholder={t("search")}
                className="h-10 text-sm"
              />
              <CommandList className="max-h-none flex-1 p-2">
                <CommandEmpty className="text-muted-foreground py-10 text-xs">
                  {providerFilter === "favorites" && !isSearching ? t("noFavorites") : t("empty")}
                </CommandEmpty>
                {visibleModels.map((model) => {
                  const provider = providerFor(model.provider);
                  const ProviderIcon = provider.icon;
                  const favorite = favorites.has(model.id);
                  const selected = model.id === activeModel.id;
                  return (
                    <CommandItem
                      key={model.id}
                      value={model.id}
                      onSelect={() => selectModel(model.id)}
                      className={cn(
                        // Our CommandItem appends its own check icon; the
                        // template's layout has one, so hide the extra.
                        "group min-h-13 cursor-pointer gap-3 rounded-md px-2.5 py-2 [&>svg:last-child]:hidden",
                        selected && "bg-accent/60",
                      )}
                    >
                      <div className="min-w-0 flex-1 text-left">
                        <div className="flex min-h-4 items-center gap-2">
                          <span className="truncate text-xs font-medium">{model.label}</span>
                          {"badge" in model ? (
                            <span className="border-border bg-muted text-muted-foreground rounded border px-1 py-0.5 text-[9px] leading-none font-semibold uppercase">
                              {t(`badges.${model.badge}`)}
                            </span>
                          ) : null}
                        </div>
                        <div className="text-muted-foreground mt-0.5 flex h-4 items-center gap-1.5 text-[11px]">
                          <ProviderIcon className="size-3" aria-hidden="true" />
                          <span className="truncate">
                            {provider.label} · {t(`hints.${model.hint}`)}
                          </span>
                        </div>
                      </div>
                      <div className="flex w-12 shrink-0 items-center justify-end gap-0.5">
                        <span className="flex size-5 items-center justify-center">
                          {selected ? <Check className="size-3.5" aria-label={t("selected")} /> : null}
                        </span>
                        <button
                          type="button"
                          aria-label={t(favorite ? "unfavorite" : "favorite", { model: model.label })}
                          onMouseDown={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                          }}
                          onClick={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            toggleFavorite(model.id);
                          }}
                          className={cn(
                            "text-muted-foreground hover:bg-accent hover:text-foreground pointer-events-auto flex size-7 items-center justify-center rounded-md opacity-50 transition-colors group-hover:opacity-100 focus-visible:opacity-100",
                            favorite && "text-foreground opacity-100",
                          )}
                        >
                          <Star
                            className={cn("size-3.5", favorite && "fill-amber-400 text-amber-500")}
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    </CommandItem>
                  );
                })}
              </CommandList>
            </Command>
          </div>
        </PopoverContent>
      </Popover>
    </TooltipProvider>
  );
}

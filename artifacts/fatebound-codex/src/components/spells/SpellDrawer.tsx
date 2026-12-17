import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  BookMarked,
  Pin,
  PinOff,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { HomebrewSpell, Spell5e } from "@shared/schema";
import { sourcebookMatches, sourcebookName } from "@shared/sourcebooks";
import { Sourcebook } from "@/components/Sourcebook";

export interface UnifiedSpell {
  key: string;
  id: number;
  isHomebrew: boolean;
  name: string;
  level: number;
  school: string;
  castingTime: string;
  range: string;
  components: string;
  material: string | null;
  duration: string;
  concentration: boolean;
  ritual: boolean;
  classes: string[];
  description: string;
  higherLevels: string | null;
  source: string;
  page: string | null;
}

const SCHOOLS = [
  "Abjuration",
  "Conjuration",
  "Divination",
  "Enchantment",
  "Evocation",
  "Illusion",
  "Necromancy",
  "Transmutation",
] as const;

const CLASSES = [
  "Artificer",
  "Bard",
  "Cleric",
  "Druid",
  "Paladin",
  "Ranger",
  "Sorcerer",
  "Warlock",
  "Wizard",
] as const;

function levelLabel(level: number): string {
  if (level === 0) return "Cantrip";
  if (level === 1) return "1st";
  if (level === 2) return "2nd";
  if (level === 3) return "3rd";
  return `${level}th`;
}

function levelSchoolHeader(level: number, school: string): string {
  if (level === 0) return `${school} cantrip`;
  return `${levelLabel(level)}-level ${school.toLowerCase()}`;
}

function loadPinned(scope: string): string[] {
  try {
    const raw = localStorage.getItem(`fatebound:pinned-spells:${scope}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function savePinned(scope: string, keys: string[]) {
  try {
    localStorage.setItem(`fatebound:pinned-spells:${scope}`, JSON.stringify(keys));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

interface SpellDrawerProps {
  storageScope: string;
  onClose?: () => void;
  mobile: boolean;
  hideCloseButton?: boolean;
}

export function SpellDrawer({ storageScope, onClose, mobile, hideCloseButton = false }: SpellDrawerProps) {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState<number | "all">("all");
  const [schoolFilter, setSchoolFilter] = useState<string>("all");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [onlyConcentration, setOnlyConcentration] = useState(false);
  const [onlyRitual, setOnlyRitual] = useState(false);
  const [onlyPinned, setOnlyPinned] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string[]>(() => loadPinned(storageScope));
  const [showAddForm, setShowAddForm] = useState(false);
  const [formError, setFormError] = useState("");

  // Homebrew form fields
  const [hbName, setHbName] = useState("");
  const [hbLevel, setHbLevel] = useState(1);
  const [hbSchool, setHbSchool] = useState<string>("Evocation");
  const [hbCastingTime, setHbCastingTime] = useState("1 action");
  const [hbRange, setHbRange] = useState("60 feet");
  const [hbComponents, setHbComponents] = useState("V, S");
  const [hbMaterial, setHbMaterial] = useState("");
  const [hbDuration, setHbDuration] = useState("Instantaneous");
  const [hbConcentration, setHbConcentration] = useState(false);
  const [hbRitual, setHbRitual] = useState(false);
  const [hbClasses, setHbClasses] = useState<string[]>(["Wizard"]);
  const [hbDescription, setHbDescription] = useState("");
  const [hbHigherLevels, setHbHigherLevels] = useState("");

  useEffect(() => {
    setPinned(loadPinned(storageScope));
  }, [storageScope]);

  const { data: stockSpells = [], isLoading: loadingStock, error: stockError } = useQuery<Spell5e[]>({
    queryKey: ["/api/spells/5e"],
    queryFn: async () => {
      const res = await fetch("/api/spells/5e");
      if (!res.ok) throw new Error("Could not load 5e spells.");
      return res.json();
    },
    staleTime: 10 * 60 * 1000,
  });

  const { data: homebrewSpells = [] } = useQuery<HomebrewSpell[]>({
    queryKey: ["/api/spells/homebrew"],
    queryFn: async () => {
      const res = await fetch("/api/spells/homebrew");
      if (!res.ok) return [];
      return res.json();
    },
  });

  const createHomebrew = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/spells/homebrew", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: hbName.trim(),
          level: hbLevel,
          school: hbSchool,
          castingTime: hbCastingTime.trim() || "1 action",
          range: hbRange.trim() || "Self",
          components: hbComponents.trim() || "V, S",
          material: hbMaterial.trim() || null,
          duration: hbDuration.trim() || "Instantaneous",
          concentration: hbConcentration,
          ritual: hbRitual,
          classes: hbClasses,
          description: hbDescription.trim(),
          higherLevels: hbHigherLevels.trim() || null,
          source: "Homebrew",
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || "Could not save homebrew spell.");
      }
      return res.json() as Promise<HomebrewSpell>;
    },
    onSuccess: created => {
      qc.invalidateQueries({ queryKey: ["/api/spells/homebrew"] });
      setHbName("");
      setHbMaterial("");
      setHbDescription("");
      setHbHigherLevels("");
      setFormError("");
      setShowAddForm(false);
      setSelectedKey(`hb:${created.id}`);
    },
    onError: err => {
      setFormError(err instanceof Error ? err.message : "Could not save homebrew spell.");
    },
  });

  const deleteHomebrew = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/spells/homebrew/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Could not delete homebrew spell.");
    },
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: ["/api/spells/homebrew"] });
      if (selectedKey === `hb:${id}`) setSelectedKey(null);
    },
  });

  const allSpells = useMemo<UnifiedSpell[]>(() => {
    const merged: UnifiedSpell[] = [
      ...homebrewSpells.map(s => ({
        key: `hb:${s.id}`,
        id: s.id,
        isHomebrew: true,
        name: s.name,
        level: s.level,
        school: s.school,
        castingTime: s.castingTime,
        range: s.range,
        components: s.components,
        material: s.material ?? null,
        duration: s.duration,
        concentration: s.concentration,
        ritual: s.ritual,
        classes: Array.isArray(s.classes) ? s.classes : [],
        description: s.description,
        higherLevels: s.higherLevels ?? null,
        source: s.source || "Homebrew",
        page: null,
      })),
      ...stockSpells.map(s => ({
        key: `srd:${s.id}`,
        id: s.id,
        isHomebrew: false,
        name: s.name,
        level: s.level,
        school: s.school,
        castingTime: s.castingTime,
        range: s.range,
        components: s.components,
        material: s.material ?? null,
        duration: s.duration,
        concentration: s.concentration,
        ritual: s.ritual,
        classes: Array.isArray(s.classes) ? s.classes : [],
        description: s.description,
        higherLevels: s.higherLevels ?? null,
        source: s.source || "PHB",
        page: s.page ?? null,
      })),
    ];
    merged.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
    return merged;
  }, [stockSpells, homebrewSpells]);

  const availableSources = useMemo(() => {
    const set = new Set<string>();
    for (const s of allSpells) set.add(s.source);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allSpells]);

  const pinnedSet = useMemo(() => new Set(pinned), [pinned]);

  const togglePin = (key: string) => {
    setPinned(prev => {
      const next = prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key];
      savePinned(storageScope, next);
      return next;
    });
  };

  const hasActiveFilters =
    search.trim() !== "" ||
    levelFilter !== "all" ||
    schoolFilter !== "all" ||
    classFilter !== "all" ||
    sourceFilter !== "all" ||
    onlyConcentration ||
    onlyRitual ||
    onlyPinned;

  const clearFilters = () => {
    setSearch("");
    setLevelFilter("all");
    setSchoolFilter("all");
    setClassFilter("all");
    setSourceFilter("all");
    setOnlyConcentration(false);
    setOnlyRitual(false);
    setOnlyPinned(false);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allSpells.filter(s => {
      if (levelFilter !== "all" && s.level !== levelFilter) return false;
      if (schoolFilter !== "all" && s.school.toLowerCase() !== schoolFilter.toLowerCase()) return false;
      if (classFilter !== "all" && !s.classes.some(c => c.toLowerCase() === classFilter.toLowerCase())) return false;
      if (sourceFilter !== "all" && s.source !== sourceFilter) return false;
      if (onlyConcentration && !s.concentration) return false;
      if (onlyRitual && !s.ritual) return false;
      if (onlyPinned && !pinnedSet.has(s.key)) return false;
      if (q) {
        const matchName = s.name.toLowerCase().includes(q);
        const matchDesc = s.description.toLowerCase().includes(q);
        const matchClass = s.classes.some(c => c.toLowerCase().includes(q));
        const matchSchool = s.school.toLowerCase().includes(q);
        const matchSource = sourcebookMatches(s.source, q);
        if (!matchName && !matchDesc && !matchClass && !matchSchool && !matchSource) return false;
      }
      return true;
    });
  }, [allSpells, search, levelFilter, schoolFilter, classFilter, sourceFilter, onlyConcentration, onlyRitual, onlyPinned, pinnedSet]);

  const selectedSpell = useMemo(
    () => (selectedKey ? allSpells.find(s => s.key === selectedKey) ?? null : null),
    [allSpells, selectedKey],
  );

  const handleHomebrewSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!hbName.trim() || !hbDescription.trim()) {
      setFormError("Spell name and description are required.");
      return;
    }
    setFormError("");
    createHomebrew.mutate();
  };

  return (
    <div className={`flex h-full w-full flex-col overflow-hidden bg-card text-foreground ${mobile ? "pb-[env(safe-area-inset-bottom)]" : ""}`}>
      {/* Header */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-gradient-to-br from-secondary/70 to-card px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="grid size-8 shrink-0 place-items-center rounded-lg border border-primary/30 bg-primary/10 text-primary"
          >
            <Sparkles className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-primary">
              Spell Compendium
            </p>
            <h2 className="truncate font-display text-sm font-semibold leading-tight text-foreground">
              Spell List{" "}
              <span className="font-sans text-xs font-normal text-muted-foreground">
                ({filtered.length}/{allSpells.length})
              </span>
            </h2>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setShowAddForm(v => !v);
              setSelectedKey(null);
            }}
            className={`inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium transition-colors ${
              showAddForm
                ? "border-primary bg-primary text-primary-foreground"
                : "border-primary/40 bg-primary/10 text-primary hover:bg-primary/20"
            }`}
            title="Add a custom homebrew spell"
          >
            <Plus className="size-3.5" />
            <span>Homebrew</span>
          </button>
          {!hideCloseButton && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close spell list drawer"
              className="grid size-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </header>

      {/* Add Homebrew Spell Form */}
      {showAddForm && (
        <form
          onSubmit={handleHomebrewSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-auto p-4 space-y-3 text-xs"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold">New Homebrew Spell</h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-muted-foreground hover:text-foreground"
            >
              Cancel
            </button>
          </div>
          {formError && (
            <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-2.5 py-1.5 text-destructive">
              {formError}
            </p>
          )}
          <div className="space-y-1">
            <label className="font-medium text-muted-foreground" htmlFor="hb-spell-name">Spell name</label>
            <input
              id="hb-spell-name"
              required
              value={hbName}
              onChange={e => setHbName(e.target.value)}
              placeholder="e.g. Aether Bolt"
              className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-foreground outline-none focus:border-primary"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="font-medium text-muted-foreground" htmlFor="hb-spell-level">Level</label>
              <select
                id="hb-spell-level"
                value={hbLevel}
                onChange={e => setHbLevel(Number(e.target.value))}
                className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-foreground"
              >
                <option value={0}>Cantrip (0)</option>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(l => (
                  <option key={l} value={l}>{levelLabel(l)} level</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-medium text-muted-foreground" htmlFor="hb-spell-school">School</label>
              <select
                id="hb-spell-school"
                value={hbSchool}
                onChange={e => setHbSchool(e.target.value)}
                className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-foreground"
              >
                {SCHOOLS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="font-medium text-muted-foreground" htmlFor="hb-spell-ct">Casting Time</label>
              <input
                id="hb-spell-ct"
                value={hbCastingTime}
                onChange={e => setHbCastingTime(e.target.value)}
                className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-foreground"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium text-muted-foreground" htmlFor="hb-spell-range">Range</label>
              <input
                id="hb-spell-range"
                value={hbRange}
                onChange={e => setHbRange(e.target.value)}
                className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-foreground"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="font-medium text-muted-foreground" htmlFor="hb-spell-comp">Components</label>
              <input
                id="hb-spell-comp"
                value={hbComponents}
                onChange={e => setHbComponents(e.target.value)}
                placeholder="V, S, M"
                className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-foreground"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium text-muted-foreground" htmlFor="hb-spell-dur">Duration</label>
              <input
                id="hb-spell-dur"
                value={hbDuration}
                onChange={e => setHbDuration(e.target.value)}
                className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-foreground"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="font-medium text-muted-foreground" htmlFor="hb-spell-mat">Material (optional)</label>
            <input
              id="hb-spell-mat"
              value={hbMaterial}
              onChange={e => setHbMaterial(e.target.value)}
              placeholder="e.g. a pinch of silver dust"
              className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-foreground"
            />
          </div>
          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={hbConcentration} onChange={e => setHbConcentration(e.target.checked)} />
              <span>Concentration</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={hbRitual} onChange={e => setHbRitual(e.target.checked)} />
              <span>Ritual</span>
            </label>
          </div>
          <div className="space-y-1">
            <span className="font-medium text-muted-foreground">Classes</span>
            <div className="flex flex-wrap gap-1">
              {CLASSES.map(cls => {
                const active = hbClasses.includes(cls);
                return (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => setHbClasses(prev => active ? prev.filter(c => c !== cls) : [...prev, cls])}
                    className={`rounded-md border px-2 py-0.5 text-[11px] transition-colors ${
                      active
                        ? "border-primary bg-primary/15 text-primary font-medium"
                        : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {cls}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-1">
            <label className="font-medium text-muted-foreground" htmlFor="hb-spell-desc">Description</label>
            <textarea
              id="hb-spell-desc"
              required
              rows={4}
              value={hbDescription}
              onChange={e => setHbDescription(e.target.value)}
              placeholder="Describe the spell's effects..."
              className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-foreground outline-none focus:border-primary"
            />
          </div>
          <div className="space-y-1">
            <label className="font-medium text-muted-foreground" htmlFor="hb-spell-hl">At Higher Levels (optional)</label>
            <textarea
              id="hb-spell-hl"
              rows={2}
              value={hbHigherLevels}
              onChange={e => setHbHigherLevels(e.target.value)}
              placeholder="When you cast this spell using a spell slot of..."
              className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-foreground outline-none focus:border-primary"
            />
          </div>
          <button
            type="submit"
            disabled={createHomebrew.isPending}
            className="w-full rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {createHomebrew.isPending ? "Saving..." : "Save Homebrew Spell"}
          </button>
        </form>
      )}

      {/* Spell Detail View */}
      {!showAddForm && selectedSpell && (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border/70 bg-background/30 px-3 py-2">
            <button
              type="button"
              onClick={() => setSelectedKey(null)}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10"
            >
              <ArrowLeft className="size-3.5" />
              <span>Back to spells</span>
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => togglePin(selectedSpell.key)}
                title={pinnedSet.has(selectedSpell.key) ? "Unpin spell" : "Pin spell for quick access"}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors ${
                  pinnedSet.has(selectedSpell.key)
                    ? "bg-primary/15 text-primary font-medium"
                    : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                }`}
              >
                {pinnedSet.has(selectedSpell.key) ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
                <span>{pinnedSet.has(selectedSpell.key) ? "Pinned" : "Pin"}</span>
              </button>
              {selectedSpell.isHomebrew && (
                <button
                  type="button"
                  onClick={() => deleteHomebrew.mutate(selectedSpell.id)}
                  disabled={deleteHomebrew.isPending}
                  title="Delete homebrew spell"
                  className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
          </div>

          <article className="min-h-0 flex-1 overflow-auto p-4 space-y-4">
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-display text-lg font-semibold leading-snug text-foreground">
                  {selectedSpell.name}
                </h3>
                <span className="shrink-0 rounded border border-border bg-background/70 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                  <Sourcebook source={selectedSpell.source} />
                  {selectedSpell.page ? ` p.${selectedSpell.page}` : ""}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs italic text-muted-foreground">
                <span>{levelSchoolHeader(selectedSpell.level, selectedSpell.school)}</span>
                {selectedSpell.ritual && (
                  <span className="not-italic rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                    Ritual
                  </span>
                )}
                {selectedSpell.concentration && (
                  <span className="not-italic rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                    Concentration
                  </span>
                )}
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-2 rounded-lg border border-border/80 bg-background/40 p-3 text-xs">
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Casting Time</dt>
                <dd className="mt-0.5 font-medium text-foreground">{selectedSpell.castingTime}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Range</dt>
                <dd className="mt-0.5 font-medium text-foreground">{selectedSpell.range}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Components</dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {selectedSpell.components}
                  {selectedSpell.material && (
                    <span className="block text-[11px] font-normal text-muted-foreground">
                      ({selectedSpell.material})
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Duration</dt>
                <dd className="mt-0.5 font-medium text-foreground">{selectedSpell.duration}</dd>
              </div>
            </dl>

            {selectedSpell.classes.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                {selectedSpell.classes.map(cls => (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => {
                      setClassFilter(cls);
                      setSelectedKey(null);
                    }}
                    className="rounded-full border border-border bg-secondary/50 px-2 py-0.5 text-[10px] font-medium text-foreground hover:border-primary/50 hover:text-primary"
                    title={`Filter spell list by ${cls}`}
                  >
                    {cls}
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-2.5 text-[13px] leading-relaxed text-foreground/95">
              {selectedSpell.description.split(/\n{2,}/).map((para, idx) => (
                <p key={idx} className="whitespace-pre-line">{para}</p>
              ))}
            </div>

            {selectedSpell.higherLevels && (
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs leading-relaxed">
                <p className="font-semibold text-primary">At Higher Levels</p>
                <p className="mt-1 text-foreground/90">{selectedSpell.higherLevels}</p>
              </div>
            )}
          </article>
        </div>
      )}

      {/* Search, Filters & Spell List */}
      {!showAddForm && !selectedSpell && (
        <>
          <div className="shrink-0 space-y-2.5 border-b border-border/80 bg-background/25 px-3 py-3">
            {/* Search input */}
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground" />
              <input
                type="search"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search spells, effects, classes, books..."
                aria-label="Search spells"
                className="h-8 w-full rounded-md border border-border bg-background pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear spell search"
                  className="absolute right-1.5 grid size-5 place-items-center rounded text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>

            {/* Level pills */}
            <div className="flex flex-wrap gap-1" role="group" aria-label="Filter by spell level">
              <button
                type="button"
                onClick={() => setLevelFilter("all")}
                className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  levelFilter === "all"
                    ? "bg-primary text-primary-foreground"
                    : "bg-background/70 text-muted-foreground hover:text-foreground border border-border/70"
                }`}
              >
                All
              </button>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(lvl => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevelFilter(levelFilter === lvl ? "all" : lvl)}
                  title={lvl === 0 ? "Cantrips" : `${levelLabel(lvl)}-level spells`}
                  className={`min-w-[24px] rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                    levelFilter === lvl
                      ? "bg-primary text-primary-foreground"
                      : "bg-background/70 text-muted-foreground hover:text-foreground border border-border/70"
                  }`}
                >
                  {lvl === 0 ? "C" : lvl}
                </button>
              ))}
            </div>

            {/* Class, School, Source selects */}
            <div className="grid grid-cols-3 gap-1.5">
              <select
                aria-label="Filter by class"
                value={classFilter}
                onChange={e => setClassFilter(e.target.value)}
                className="h-7 rounded-md border border-border bg-background px-1.5 text-[11px] text-foreground"
              >
                <option value="all">All classes</option>
                {CLASSES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <select
                aria-label="Filter by school"
                value={schoolFilter}
                onChange={e => setSchoolFilter(e.target.value)}
                className="h-7 rounded-md border border-border bg-background px-1.5 text-[11px] text-foreground"
              >
                <option value="all">All schools</option>
                {SCHOOLS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <select
                aria-label="Filter by sourcebook"
                value={sourceFilter}
                onChange={e => setSourceFilter(e.target.value)}
                className="h-7 rounded-md border border-border bg-background px-1.5 text-[11px] text-foreground"
              >
                <option value="all">All books</option>
                {availableSources.map(src => (
                  <option key={src} value={src} title={sourcebookName(src)}>
                    {src}
                  </option>
                ))}
              </select>
            </div>

            {/* Quick toggles */}
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setOnlyConcentration(v => !v)}
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                    onlyConcentration
                      ? "border-amber-500/60 bg-amber-500/15 text-amber-600 dark:text-amber-400"
                      : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Concentration
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyRitual(v => !v)}
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                    onlyRitual
                      ? "border-primary/60 bg-primary/15 text-primary"
                      : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Ritual
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyPinned(v => !v)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                    onlyPinned
                      ? "border-primary/60 bg-primary/15 text-primary"
                      : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Pin className="size-2.5" />
                  <span>Pinned{pinned.length > 0 ? ` (${pinned.length})` : ""}</span>
                </button>
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-[10px] font-medium text-primary hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Results list */}
          <div className="min-h-0 flex-1 overflow-auto">
            {loadingStock && (
              <div role="status" className="p-6 text-center text-xs text-muted-foreground">
                Loading spell compendium...
              </div>
            )}
            {stockError && (
              <div role="alert" className="m-3 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                Could not load the spell compendium. Please retry.
              </div>
            )}
            {!loadingStock && !stockError && filtered.length === 0 && (
              <div className="flex flex-col items-center justify-center gap-2 p-8 text-center text-xs text-muted-foreground">
                <BookMarked className="size-6 text-primary/60" />
                <p>No spells match your current filters.</p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-md border border-primary/40 bg-primary/10 px-2.5 py-1 text-primary hover:bg-primary/20"
                  >
                    Reset filters
                  </button>
                )}
              </div>
            )}
            {!loadingStock && filtered.length > 0 && (
              <ul className="divide-y divide-border/50">
                {filtered.map(spell => {
                  const isPinned = pinnedSet.has(spell.key);
                  return (
                    <li key={spell.key} className="group flex items-stretch hover:bg-accent/35">
                      <button
                        type="button"
                        onClick={() => setSelectedKey(spell.key)}
                        className="flex min-w-0 flex-1 flex-col gap-0.5 px-3.5 py-2.5 text-left outline-none focus-visible:bg-accent/50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[13px] font-medium text-foreground group-hover:text-primary">
                            {spell.name}
                          </span>
                          <div className="flex shrink-0 items-center gap-1">
                            {spell.concentration && (
                              <span
                                title="Concentration"
                                className="rounded bg-amber-500/15 px-1 py-0.2 text-[9px] font-bold text-amber-600 dark:text-amber-400"
                              >
                                C
                              </span>
                            )}
                            {spell.ritual && (
                              <span
                                title="Ritual"
                                className="rounded bg-primary/15 px-1 py-0.2 text-[9px] font-bold text-primary"
                              >
                                R
                              </span>
                            )}
                            <span className="rounded border border-border/70 bg-background/60 px-1 py-0.2 text-[9px] font-medium text-muted-foreground">
                              {spell.source}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                          <span className="truncate">
                            {levelLabel(spell.level)} · {spell.school}
                          </span>
                          <span className="shrink-0 truncate max-w-[140px]">
                            {spell.castingTime}
                          </span>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => togglePin(spell.key)}
                        aria-label={isPinned ? `Unpin ${spell.name}` : `Pin ${spell.name}`}
                        title={isPinned ? "Unpin spell" : "Pin spell"}
                        className={`grid w-9 shrink-0 place-items-center transition-colors ${
                          isPinned
                            ? "text-primary"
                            : "text-muted-foreground/40 opacity-0 group-hover:opacity-100 hover:text-foreground focus-visible:opacity-100"
                        }`}
                      >
                        <Pin className="size-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}

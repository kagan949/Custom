"use client";

import { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudOff,
  CloudUpload,
  Database,
  FileJson,
  HardDrive,
  Info,
  Layers,
  Moon,
  Monitor,
  RefreshCw,
  Save,
  Sun,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/shared/page-header";
import { useConfirm } from "@/components/shared/confirm-dialog";
import { CategoryManagerDialog } from "@/components/forms/category-dialog";
import { useAnalyticsData, useSettings } from "@/hooks/use-data";
import { saveSettings } from "@/lib/repo";
import {
  exportJsonFile,
  exportZipBlob,
  resetAllData,
  restoreBackup,
  summarize,
  validateBackup,
  type BackupPayload,
} from "@/lib/backup";
import {
  deleteCloudBackup,
  downloadCloudBackup,
  fetchCloudStatus,
  uploadCloudBackup,
  type CloudStatus,
} from "@/lib/cloud";
import { useThemeStore, type ThemeMode } from "@/store/theme-store";
import { downloadBlob } from "@/lib/utils";
import { cn } from "@/lib/utils";

export function SettingsView() {
  const settings = useSettings();
  const data = useAnalyticsData();
  const { confirm, dialog } = useConfirm();
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    userName: "",
    dailyTaskTarget: 5,
    dailyMinutesTarget: 60,
    weeklyMinutesTarget: 420,
    yearlyGoalTarget: 12,
    workdayStart: "09:00",
    workdayEnd: "18:00",
    autoCompleteGoals: true,
  });
  const [hydrated, setHydrated] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [cloud, setCloud] = useState<CloudStatus | null>(null);
  const [cloudLoading, setCloudLoading] = useState(true);
  const [importPreview, setImportPreview] = useState<{
    payload: BackupPayload;
    mode: "replace" | "merge";
  } | null>(null);

  useEffect(() => {
    if (hydrated) return;
    setForm({
      userName: settings.userName,
      dailyTaskTarget: settings.dailyTaskTarget,
      dailyMinutesTarget: settings.dailyMinutesTarget,
      weeklyMinutesTarget: settings.weeklyMinutesTarget,
      yearlyGoalTarget: settings.yearlyGoalTarget,
      workdayStart: settings.workdayStart,
      workdayEnd: settings.workdayEnd,
      autoCompleteGoals: settings.autoCompleteGoals,
    });
    setHydrated(true);
  }, [settings, hydrated]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const status = await fetchCloudStatus();
      if (active) {
        setCloud(status);
        setCloudLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function saveProfile() {
    setBusy("profile");
    try {
      await saveSettings({
        userName: form.userName,
        dailyTaskTarget: Number(form.dailyTaskTarget) || 0,
        dailyMinutesTarget: Number(form.dailyMinutesTarget) || 0,
        weeklyMinutesTarget: Number(form.weeklyMinutesTarget) || 0,
        yearlyGoalTarget: Number(form.yearlyGoalTarget) || 0,
        workdayStart: form.workdayStart,
        workdayEnd: form.workdayEnd,
        autoCompleteGoals: form.autoCompleteGoals,
      });
      toast.success("Preferences saved");
    } finally {
      setBusy(null);
    }
  }

  async function handleExportJson() {
    setBusy("json");
    try {
      const { filename, payload } = await exportJsonFile();
      downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), filename);
      toast.success("JSON exported", { description: filename });
    } catch (error) {
      toast.error("Export failed", { description: String(error) });
    } finally {
      setBusy(null);
    }
  }

  async function handleExportZip() {
    setBusy("zip");
    try {
      const { filename, blob } = await exportZipBlob();
      downloadBlob(blob, filename);
      toast.success("Backup archive created", { description: filename });
    } catch (error) {
      toast.error("Backup failed", { description: String(error) });
    } finally {
      setBusy(null);
    }
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const result = validateBackup(parsed);
      if (!result.ok) {
        toast.error("Invalid backup", { description: result.error });
        return;
      }
      setImportPreview({ payload: result.payload, mode: "replace" });
    } catch {
      toast.error("Could not read the file", { description: "Make sure it is a valid JSON export." });
    }
  }

  async function runImport() {
    if (!importPreview) return;
    setBusy("import");
    try {
      await restoreBackup(importPreview.payload, importPreview.mode);
      toast.success(
        importPreview.mode === "replace" ? "Data restored" : "Data merged",
        { description: "Your workspace has been updated." },
      );
      setImportPreview(null);
    } catch (error) {
      toast.error("Import failed", { description: String(error) });
    } finally {
      setBusy(null);
    }
  }

  async function handleCloudUpload() {
    setBusy("cloud-upload");
    try {
      const { payload } = await exportJsonFile();
      const status = await uploadCloudBackup(payload);
      setCloud(status);
      toast.success("Snapshot pushed to Vercel Blob");
    } catch (error) {
      toast.error("Cloud upload failed", {
        description: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleCloudDownload() {
    setBusy("cloud-download");
    try {
      const remote = await downloadCloudBackup<unknown>();
      const result = validateBackup(remote);
      if (!result.ok) {
        toast.error("Cloud snapshot is invalid", { description: result.error });
        return;
      }
      setImportPreview({ payload: result.payload, mode: "replace" });
      toast.info("Cloud snapshot downloaded", { description: "Review and confirm the import below." });
    } catch (error) {
      toast.error("Cloud download failed", {
        description: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setBusy(null);
    }
  }

  const counts = {
    goals: data.goals.length,
    tasks: data.tasks.length,
    sessions: data.sessions.length,
    books: data.books.length,
    topics: data.topics.length,
    achievements: data.achievements.length,
    journal: data.journal.length,
    categories: data.categories.length,
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        description="Preferences, storage and backups. ASCEND stores everything locally in this browser — there are no accounts."
      />

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-7">
          {/* profile */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="size-4 text-accent" /> Profile & targets
              </CardTitle>
              <CardDescription>
                Used for the dashboard greeting and daily/weekly progress targets.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="userName" className="text-[12.5px]">
                    Your name
                  </Label>
                  <Input
                    id="userName"
                    value={form.userName}
                    onChange={(event) => setForm((f) => ({ ...f, userName: event.target.value }))}
                    placeholder="Optional"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="yearlyGoalTarget" className="text-[12.5px]">
                    Yearly goal target
                  </Label>
                  <Input
                    id="yearlyGoalTarget"
                    type="number"
                    min={0}
                    value={form.yearlyGoalTarget}
                    onChange={(event) =>
                      setForm((f) => ({ ...f, yearlyGoalTarget: Number(event.target.value) }))
                    }
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="dailyTaskTarget" className="text-[12.5px]">
                    Daily tasks
                  </Label>
                  <Input
                    id="dailyTaskTarget"
                    type="number"
                    min={0}
                    max={50}
                    value={form.dailyTaskTarget}
                    onChange={(event) =>
                      setForm((f) => ({ ...f, dailyTaskTarget: Number(event.target.value) }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dailyMinutesTarget" className="text-[12.5px]">
                    Daily minutes
                  </Label>
                  <Input
                    id="dailyMinutesTarget"
                    type="number"
                    min={0}
                    step={15}
                    value={form.dailyMinutesTarget}
                    onChange={(event) =>
                      setForm((f) => ({ ...f, dailyMinutesTarget: Number(event.target.value) }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="weeklyMinutesTarget" className="text-[12.5px]">
                    Weekly minutes
                  </Label>
                  <Input
                    id="weeklyMinutesTarget"
                    type="number"
                    min={0}
                    step={30}
                    value={form.weeklyMinutesTarget}
                    onChange={(event) =>
                      setForm((f) => ({ ...f, weeklyMinutesTarget: Number(event.target.value) }))
                    }
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="workdayStart" className="text-[12.5px]">
                    Workday start
                  </Label>
                  <Input
                    id="workdayStart"
                    type="time"
                    value={form.workdayStart}
                    onChange={(event) => setForm((f) => ({ ...f, workdayStart: event.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="workdayEnd" className="text-[12.5px]">
                    Workday end
                  </Label>
                  <Input
                    id="workdayEnd"
                    type="time"
                    value={form.workdayEnd}
                    onChange={(event) => setForm((f) => ({ ...f, workdayEnd: event.target.value }))}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                <div>
                  <p className="text-[12.5px] font-medium">Auto-complete goals</p>
                  <p className="text-[11.5px] text-muted-foreground">
                    Mark a goal complete automatically when progress reaches 100%.
                  </p>
                </div>
                <Switch
                  checked={form.autoCompleteGoals}
                  onCheckedChange={(checked) => setForm((f) => ({ ...f, autoCompleteGoals: checked }))}
                  aria-label="Auto-complete goals"
                />
              </div>

              <Button variant="accent" size="sm" onClick={saveProfile} disabled={busy === "profile"}>
                <Save className="size-3.5" /> Save preferences
              </Button>
            </CardContent>
          </Card>

          {/* appearance */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sun className="size-4 text-accent" /> Appearance
              </CardTitle>
              <CardDescription>Light, dark or follow your system setting.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { value: "light", label: "Light", icon: Sun },
                    { value: "dark", label: "Dark", icon: Moon },
                    { value: "system", label: "System", icon: Monitor },
                  ] as { value: ThemeMode; label: string; icon: typeof Sun }[]
                ).map((option) => {
                  const Icon = option.icon;
                  const active = theme === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setTheme(option.value)}
                      className={cn(
                        "flex flex-col items-center gap-1.5 rounded-lg border px-3 py-3 transition-colors",
                        active
                          ? "border-accent bg-accent-soft/50 text-accent"
                          : "border-border text-muted-foreground hover:bg-secondary/60",
                      )}
                    >
                      <Icon className="size-4" />
                      <span className="text-[12px] font-medium">{option.label}</span>
                    </button>
                  );
                })}
              </div>
              <Separator className="my-3" />
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[12.5px] font-medium">Categories</p>
                  <p className="text-[11.5px] text-muted-foreground">
                    {counts.categories} categories used across goals, tasks and sessions.
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => setCategoryOpen(true)}>
                  <Layers className="size-3.5" /> Manage
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* import / export */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="size-4 text-accent" /> Data & backups
              </CardTitle>
              <CardDescription>
                Your data lives in this browser&apos;s IndexedDB. Export regularly — clearing browser data
                deletes everything.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-4 gap-2 rounded-lg border border-border p-3 text-center">
                {[
                  { label: "Goals", value: counts.goals },
                  { label: "Tasks", value: counts.tasks },
                  { label: "Sessions", value: counts.sessions },
                  { label: "Books", value: counts.books },
                ].map((item) => (
                  <div key={item.label}>
                    <p className="numeric text-[16px] font-semibold leading-none">{item.value}</p>
                    <p className="mt-0.5 text-[10.5px] text-muted-foreground">{item.label}</p>
                  </div>
                ))}
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <Button variant="outline" onClick={handleExportJson} disabled={busy === "json"}>
                  <FileJson className="size-4" /> Export JSON
                </Button>
                <Button variant="outline" onClick={handleExportZip} disabled={busy === "zip"}>
                  <Archive className="size-4" /> Backup ZIP (JSON + CSV)
                </Button>
                <Button variant="outline" onClick={() => fileRef.current?.click()}>
                  <Upload className="size-4" /> Import backup
                </Button>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={handleFile}
              />

              {importPreview && (
                <div className="space-y-2 rounded-lg border border-accent/40 bg-accent-soft/30 p-3">
                  <p className="flex items-center gap-1.5 text-[12.5px] font-medium">
                    <Info className="size-3.5 text-accent" /> Ready to import
                  </p>
                  <p className="text-[11.5px] text-muted-foreground">
                    {summarize(importPreview.payload).goals} goals ·{" "}
                    {summarize(importPreview.payload).tasks} tasks ·{" "}
                    {summarize(importPreview.payload).sessions} sessions ·{" "}
                    {summarize(importPreview.payload).books} books · exported{" "}
                    {format(new Date(importPreview.payload.exportedAt), "MMM d, yyyy HH:mm")}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      value={importPreview.mode}
                      onValueChange={(value) =>
                        setImportPreview((current) =>
                          current ? { ...current, mode: value as "replace" | "merge" } : current,
                        )
                      }
                    >
                      <SelectTrigger size="sm" className="w-[190px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="replace">Replace all data</SelectItem>
                        <SelectItem value="merge">Merge into current data</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button size="sm" variant="accent" onClick={runImport} disabled={busy === "import"}>
                      <CheckCircle2 className="size-3.5" /> Apply import
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setImportPreview(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/[0.04] p-3">
                <AlertTriangle className="size-4 shrink-0 text-destructive" />
                <p className="min-w-0 flex-1 text-[11.5px] text-muted-foreground">
                  Resetting erases every goal, task, session, book, topic, achievement and journal entry
                  stored in this browser.
                </p>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() =>
                    confirm({
                      title: "Reset all data?",
                      description:
                        "This permanently deletes everything stored in this browser. Export a backup first if you might need it.",
                      confirmLabel: "Erase everything",
                      onConfirm: async () => {
                        await resetAllData();
                        toast.success("All data cleared");
                      },
                    })
                  }
                >
                  <Trash2 className="size-3.5" /> Reset data
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4 xl:col-span-5">
          {/* cloud */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Cloud className="size-4 text-accent" /> Cloud backup
                {cloud?.enabled ? (
                  <Badge variant="success">Connected</Badge>
                ) : (
                  <Badge variant="outline">Optional</Badge>
                )}
              </CardTitle>
              <CardDescription>
                Manual snapshots to Vercel Blob so you can move data between devices. IndexedDB stays the
                source of truth.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {cloudLoading ? (
                <p className="text-[12px] text-muted-foreground">Checking availability…</p>
              ) : cloud?.enabled ? (
                <>
                  <div className="flex items-center gap-2 rounded-lg border border-border px-3 py-2">
                    <CloudUpload className="size-4 text-success" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-medium">
                        {cloud.hasData
                          ? `Snapshot · ${(cloud.sizeBytes ?? 0) / 1024 < 1
                              ? "<1 KB"
                              : `${Math.round((cloud.sizeBytes ?? 0) / 1024)} KB`}`
                          : "No snapshot yet"}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {cloud.updatedAt
                          ? `Updated ${format(new Date(cloud.updatedAt), "MMM d, HH:mm")}`
                          : "Push your data to create one"}
                      </p>
                    </div>
                    {cloud.url && (
                      <a
                        href={cloud.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="text-[11px] text-accent hover:underline"
                      >
                        Open
                      </a>
                    )}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Button
                      variant="outline"
                      onClick={handleCloudUpload}
                      disabled={busy === "cloud-upload"}
                    >
                      <CloudUpload className="size-4" /> Push snapshot
                    </Button>
                    <Button
                      variant="outline"
                      onClick={handleCloudDownload}
                      disabled={busy === "cloud-download" || !cloud.hasData}
                    >
                      <CloudDownload className="size-4" /> Pull snapshot
                    </Button>
                    <Button
                      variant="outline"
                      onClick={async () => {
                        await fetchCloudStatus().then(setCloud);
                        toast.success("Status refreshed");
                      }}
                    >
                      <RefreshCw className="size-4" /> Refresh
                    </Button>
                    <Button
                      variant="ghost"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() =>
                        confirm({
                          title: "Delete cloud snapshot?",
                          description: "The copy in Vercel Blob is removed. Local data is untouched.",
                          confirmLabel: "Delete snapshot",
                          onConfirm: async () => {
                            await deleteCloudBackup();
                            setCloud(await fetchCloudStatus());
                            toast.success("Cloud snapshot deleted");
                          },
                        })
                      }
                    >
                      <Trash2 className="size-4" /> Delete snapshot
                    </Button>
                  </div>
                </>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-start gap-2 rounded-lg border border-border bg-secondary/40 px-3 py-2.5">
                    <CloudOff className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <div className="space-y-1 text-[11.5px] leading-relaxed text-muted-foreground">
                      <p>
                        Cloud backup is not configured on this deployment. To enable it, create a Vercel
                        Blob store and set <code className="rounded bg-muted px-1">BLOB_READ_WRITE_TOKEN</code>{" "}
                        in your project environment variables.
                      </p>
                      <p>
                        Everything keeps working without it — use JSON/ZIP export to move your data
                        manually.
                      </p>
                    </div>
                  </div>
                  {cloud?.error && (
                    <p className="text-[11px] text-muted-foreground/80">Status: {cloud.error}</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* storage info */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HardDrive className="size-4 text-accent" /> Where your data lives
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-[12px] leading-relaxed text-muted-foreground">
              <p>
                ASCEND has <span className="font-medium text-foreground">no accounts, no sign-up and no
                email</span>. Goals, tasks, sessions, books, topics, achievements and journal entries are
                stored in your browser&apos;s IndexedDB database on this device.
              </p>
              <div className="rounded-lg border border-warning/35 bg-warning/[0.055] px-3 py-2 text-[11.5px]">
                <p className="flex items-center gap-1.5 font-medium text-warning">
                  <AlertTriangle className="size-3.5" /> Not synced between devices
                </p>
                <p className="mt-0.5">
                  Data does not follow you to another browser, another device or a private window. Use
                  export/import (or the optional cloud snapshot) to move it.
                </p>
              </div>
              <ul className="list-inside list-disc space-y-0.5 text-[11.5px]">
                <li>Clearing site data deletes your workspace.</li>
                <li>Incognito windows keep nothing after closing.</li>
                <li>Export a ZIP backup before big changes.</li>
              </ul>
              <div className="grid grid-cols-2 gap-2 pt-1">
                {[
                  { label: "Topics", value: counts.topics },
                  { label: "Achievements", value: counts.achievements },
                  { label: "Journal", value: counts.journal },
                  { label: "Categories", value: counts.categories },
                ].map((item) => (
                  <div key={item.label} className="rounded-md bg-secondary/60 px-2 py-1.5">
                    <p className="numeric text-[13px] font-semibold leading-none text-foreground">
                      {item.value}
                    </p>
                    <p className="mt-0.5 text-[10.5px]">{item.label}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-secondary/40">
            <CardContent className="px-4 py-3 text-[11.5px] leading-relaxed text-muted-foreground">
              <p className="font-medium text-foreground">About ASCEND</p>
              <p className="mt-0.5">
                A personal planning system for yearly, monthly, weekly and daily goals with focus tracking
                and real analytics. Built with Next.js, TypeScript, Tailwind CSS, shadcn/ui, Recharts,
                Dexie and Zustand.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <CategoryManagerDialog open={categoryOpen} onOpenChange={setCategoryOpen} />
      {dialog}
    </div>
  );
}

"use client";
import { useState } from "react";
import { Plus, Pencil, GripVertical } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/headers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Icon } from "@/components/shared/icon";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { categories as initial } from "@/mocks/categories";
import { raises } from "@/mocks/raises";

export default function AdminCategoriesPage() {
  const [cats, setCats] = useState(initial.map((c) => ({ ...c, enabled: true })));
  const [name, setName] = useState("");
  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories"
        description="Manage discovery categories. Changes are local to this session."
        actions={
          <Dialog>
            <DialogTrigger asChild>
              <Button>
                <Plus /> Add category
              </Button>
            </DialogTrigger>
            <DialogContent title="New category">
              <Input
                placeholder="Category name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-label="Category name"
              />
              <Button
                className="mt-4 w-full"
                disabled={name.trim().length < 3}
                onClick={() => {
                  setCats((c) => [
                    ...c,
                    {
                      id: `cat-${Date.now()}`,
                      name,
                      slug: name.toLowerCase().replace(/\W+/g, "-"),
                      icon: "Shapes",
                      description: "New category",
                      enabled: true,
                    },
                  ]);
                  setName("");
                  toast.success("Category added (simulated)");
                }}
              >
                Create
              </Button>
            </DialogContent>
          </Dialog>
        }
      />
      <ul className="divide-y overflow-hidden rounded-3xl border bg-card">
        {cats.map((c) => (
          <li key={c.id} className="flex items-center gap-4 p-4">
            <GripVertical className="size-4 text-muted-foreground" aria-hidden />
            <span className="flex size-9 items-center justify-center rounded-xl bg-secondary">
              <Icon name={c.icon} className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{c.name}</span>
              <span className="text-xs text-muted-foreground">
                /{c.slug} · {raises.filter((r) => r.categorySlug === c.slug).length} Raises
              </span>
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Edit ${c.name}`}
              onClick={() => toast("Editing is simulated")}
            >
              <Pencil />
            </Button>
            <Switch
              checked={c.enabled}
              onCheckedChange={(v) => {
                setCats((all) => all.map((x) => (x.id === c.id ? { ...x, enabled: v } : x)));
                toast(v ? "Enabled" : "Hidden from discovery");
              }}
              aria-label={`Toggle ${c.name}`}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

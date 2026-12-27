import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { deleteProject, loadProjects, saveProject } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { useLocale } from "@/lib/craftflow/locale";
import { prepareUpload } from "@/lib/craftflow/media";
import { useWorkspace } from "@/components/chrome";
import { Button, Field, Input, Textarea } from "@/components/ui";

export const Route = createFileRoute("/app/portfolio")({ component: PortfolioPage });

function PortfolioPage() {
  const { data } = useWorkspace();
  const { locale } = useLocale();
  const de = locale === "de";
  const [projects, setProjects] = useState<Awaited<ReturnType<typeof loadProjects>>>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [images, setImages] = useState<{ dataUrl: string; caption: string; kind: string }[]>([]);

  function load() {
    loadProjects().then(setProjects).catch((error) => toast.error(errorText(error)));
  }
  useEffect(() => { load(); }, []);

  if (!data.entitlements.portfolio) {
    return (
      <div>
        <h1 className="font-serif text-4xl">{de ? "Portfolio" : "Portfolio"}</h1>
        <p className="mt-2 max-w-lg text-sm leading-6 text-ink-soft">{de ? "Portfolio je dio Professional plana. Proba ga otključava dok traje." : "Portfolio is part of Professional. The trial unlocks it while it is active."}</p>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <h1 className="font-serif text-4xl">{de ? "Portfolio" : "Portfolio"}</h1>
      <form className="grid gap-3 rounded-2xl border border-line bg-surface p-4" onSubmit={(event) => {
        event.preventDefault();
        saveProject({ data: { title, description, category, images } })
          .then(() => { setTitle(""); setDescription(""); setCategory(""); setImages([]); load(); })
          .catch((error) => toast.error(errorText(error)));
      }}>
        <Field label={de ? "Projekt" : "Project"}><Input value={title} onChange={(event) => setTitle(event.target.value)} required /></Field>
        <Field label={de ? "Kategorija" : "Category"}><Input value={category} onChange={(event) => setCategory(event.target.value)} /></Field>
        <Textarea value={description} onChange={(event) => setDescription(event.target.value)} />
        <input type="file" accept="image/*" multiple onChange={(event) => {
          void (async () => {
            const next = [...images];
            for (const file of Array.from(event.target.files ?? [])) {
              const prepared = await prepareUpload(file);
              next.push({ dataUrl: prepared.dataUrl, caption: "", kind: "photo" });
            }
            setImages(next);
          })().catch(() => toast.error(de ? "Fotografija nije valjana." : "Invalid image."));
        }} />
        <div className="flex flex-wrap gap-2">
          {images.map((image, index) => (
            <button type="button" key={index} className="text-xs" onClick={() => setImages((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, kind: item.kind === "photo" ? "before" : item.kind === "before" ? "after" : "photo" } : item))}>
              <img src={image.dataUrl} alt="" className="h-20 w-20 rounded-lg object-cover" />
              {image.kind === "before" ? "Prije" : image.kind === "after" ? "Poslije" : "Fotografija"}
            </button>
          ))}
        </div>
        <Button type="submit">{de ? "Spremi projekt" : "Save project"}</Button>
      </form>
      <div className="grid gap-3 md:grid-cols-2">
        {projects.map((project) => (
          <article key={project.id} className="rounded-2xl border border-line bg-surface p-4">
            <div className="grid grid-cols-2 gap-2">
              {project.images.map((image, index) => <img key={index} src={image.url} alt={image.caption} className="h-24 w-full rounded-lg object-cover" />)}
            </div>
            <h2 className="mt-2 font-semibold">{project.title}</h2>
            <p className="text-sm text-ink-soft">{project.description}</p>
            <Button className="mt-2" variant="ghost" onClick={() => deleteProject({ data: { id: project.id } }).then(load).catch((error) => toast.error(errorText(error)))}>{de ? "Obriši" : "Delete"}</Button>
          </article>
        ))}
      </div>
    </div>
  );
}

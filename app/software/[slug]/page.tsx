import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import Image from "next/image";
import { LeadVideo } from "../../_ui/lead-video";
import { notFound } from "next/navigation";
import { Page, PageIntro, SiteFooter } from "../../_ui/layout";
import { LinkList } from "../../_ui/link";
import { PrevNext } from "../../_ui/detail";
import { ProjectBar } from "../../_ui/project-bar";
import { groupOf, itemOf, neighbours } from "../../work";
import { renderBody } from "../../lib/render-body";
import { splitLinks, localVideo, type Embed } from "../../lib/embed";
import { Embeds } from "../../lib/embeds";
import { softwareProjects } from "../projects";
import { demos, demosAfter, videoFirst } from "../../demos";

const SITE_URL = "https://amypretzel.com";

export function generateStaticParams() {
  return softwareProjects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const p = softwareProjects.find((p) => p.slug === slug);
  if (!p) return {};
  const url = `/software/${slug}`;
  const ogTitle = `${p.title}, Amy Zhou`;
  // Its own link preview (public/og/<slug>.jpg, made by scripts/make-og.py), else its cover.
  const og = `${SITE_URL}${existsSync(join(process.cwd(), "public", "og", `${slug}.jpg`)) ? `/og/${slug}.jpg` : p.picture?.image ?? "/og-image.png"}`;
  return {
    title: p.title,
    description: p.summary,
    alternates: { canonical: url },
    openGraph: { type: "article", url, title: ogTitle, description: p.summary, images: [{ url: og, width: 2400, height: 1260, alt: p.title }] },
    twitter: { card: "summary_large_image", title: ogTitle, description: p.summary, images: [og] },
  };
}

export default async function SoftwareProjectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = softwareProjects.find((p) => p.slug === slug);
  if (!project) notFound();

  const picture = project.picture;
  const Demo = demos[project.slug];
  const After = demosAfter[project.slug];
  // The page is headed by its homepage row (one line, the year) and walks
  // the homepage order with Previous and Next.
  const href = `/software/${project.slug}`;
  const item = itemOf(href);
  const around = neighbours(href);

  // Demos are already embed URLs or local clips; the rest of the links become
  // embeds where the destination allows framing.
  const demoEmbeds: Embed[] = (project.demos ?? []).map(demo => {
    const href = demo.href ?? demo.src;
    const domain = new URL(href, SITE_URL).hostname.replace(/^www\./, "");
    return demo.src.endsWith(".mp4")
      ? localVideo(demo.src, demo.label, href, domain)
      : { kind: "frame", src: demo.src, height: demo.height ?? 560, label: demo.label, href, domain };
  });
  const { embeds, rest: otherLinks } = splitLinks(
    project.links?.filter(l => l.embed !== false).map(l => ({ label: l.label, url: l.href })),
    [...(project.demos ?? []).map(d => d.src), ...(picture?.site ? [picture.site] : [])]
  );

  otherLinks.push(...(project.links ?? []).filter(l => l.embed === false).map(l => ({ label: l.label, url: l.href })));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: project.title,
    description: project.summary,
    url: `${SITE_URL}/software/${project.slug}`,
    creator: { "@type": "Person", name: "Amy Zhou", url: SITE_URL },
  };

  const group = groupOf(href);
  const bar = group && { href: `/#${group.id}`, title: group.short };

  return (
    <Page width="narrow" back={bar} bar={around && <ProjectBar group={bar} title={project.title} prev={around.prev} next={around.next} />}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PageIntro title={project.title} meta={item?.year}>{item?.text ?? project.summary}{item?.proof && <> <span className="ui-proof">{item.proof}</span></>}</PageIntro>

      {/* A page with a mini demo leads with it, the software itself first, and
          its demo video (if any) moves to just after the text, unless the
          video is the better of the two (videoFirst), when the demo sits
          right under it. Otherwise a
          short demo from Amy's post on X when there is one, or the same
          screenshot as its row on the homepage, whole. */}
      {Demo && picture?.video && videoFirst.has(project.slug) ? (
        <>
          <LeadVideo {...picture.video} label={`${project.title} demo`} />
          <Demo />
        </>
      ) : Demo ? (
        <Demo />
      ) : picture?.site ? (
        <div className="ui-media ui-lead-site">
          <iframe src={picture.site} title={`${project.title}, live`} />
        </div>
      ) : picture?.video ? (
        <LeadVideo {...picture.video} label={`${project.title} demo`} />
      ) : picture && (picture.lead ? (
        <div className={picture.cutout ? "ui-media ui-lead ui-cutout" : "ui-media ui-lead"}>
          <Image src={picture.lead} alt={project.title} fill sizes="(min-width: 860px) 764px, 100vw" priority />
        </div>
      ) : (
        <div className="ui-media ui-lead-photo">
          <Image src={picture.image} alt={project.title} width={1200} height={900} sizes="(min-width: 860px) 764px, 100vw" priority />
        </div>
      ))}

      <section className="ui-prose ui-detail-body">
        <div>{renderBody(project.body)}</div>
        {otherLinks.length > 0 && <LinkList label="Links" links={otherLinks.map(l => ({ href: l.url, label: l.label }))} />}
      </section>

      {Demo && picture?.video && !videoFirst.has(project.slug) && <LeadVideo {...picture.video} label={`${project.title} demo`} className={picture.video.height > picture.video.width ? "ui-media ui-lead-video ui-lead-video--tall ui-after-text" : "ui-media ui-lead-video ui-after-text"} />}

      {After && <After />}

      {project.photos && (
        <section className="ui-photo-pair">
          {project.photos.map((src, i) => src.endsWith(".mp4") ? (
            <LeadVideo key={src} src={src} poster={src.replace(/\.mp4$/, ".webp")} width={1280} height={720} label={`${project.title}, ${i + 1}`} className="ui-media ui-photo-video" />
          ) : (
            <Image key={src} src={src} alt={`${project.title}, ${i + 1}`} width={1200} height={1600} sizes="(min-width: 860px) 380px, 50vw" />
          ))}
        </section>
      )}

      <Embeds embeds={[...demoEmbeds, ...embeds]} />

      {around && <PrevNext label="More work" prev={around.prev} next={around.next} />}
      <SiteFooter />
    </Page>
  );
}

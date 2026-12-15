import type { ChangelogEntry } from "@/lib/types";
import { t, type Locale } from "@/lib/i18n";

export function ChangelogTimeline({
  entries,
  locale,
}: {
  entries: ChangelogEntry[];
  locale: Locale;
}) {
  const dict = t(locale);
  const tags = {
    added: { className: "tag-added", label: dict.changelog.added },
    updated: { className: "tag-updated", label: dict.changelog.updated },
    fixed: { className: "tag-fixed", label: dict.changelog.fixed },
    removed: { className: "tag-removed", label: dict.changelog.removed },
  };

  return (
    <ol className="timeline mx-auto w-full">
      {entries.map((entry) => (
        <li key={entry.date} className="timeline-item">
          <p className="timeline-date">{entry.date}</p>
          <ul className="mt-3 space-y-2.5">
            {entry.items.map((item, index) => (
              <li key={`${entry.date}-${index}`} className="flex items-start gap-4">
                <span className={tags[item.type].className}>{tags[item.type].label}</span>
                <p className="min-w-0 flex-1 pt-0.5 text-[0.9375rem] leading-7 text-ink-600">
                  {item.text[locale]}
                </p>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

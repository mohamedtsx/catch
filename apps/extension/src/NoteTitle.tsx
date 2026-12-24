export function NoteTitle({ title, subtitle }: { title: string; subtitle: string | undefined }) {
  return (
    <strong className="note-title" title={subtitle ? `${title} · ${subtitle}` : title}>
      <bdi>{title}</bdi>
      {subtitle && (
        <span className="target-context">
          {" · "}
          <bdi>{subtitle}</bdi>
        </span>
      )}
    </strong>
  );
}

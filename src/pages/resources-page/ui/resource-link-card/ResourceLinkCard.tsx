import type { ResourceLink } from "../../../../types/ResourceCategory";
import styles from "./ResourceLinkCard.module.css";

type ResourceLinkCardProps = {
  link: ResourceLink;
  onEdit: (link: ResourceLink) => void;
  onDelete: (linkId: number) => void;
};

export default function ResourceLinkCard({
  link,
  onEdit,
  onDelete,
}: ResourceLinkCardProps) {
  return (
    <article className={styles.resourceItem}>
      <div className={styles.resourceTopline}>
        <div className={styles.resourceTitleGroup}>
          <a
            className={styles.resourceTitle}
            href={link.url}
            target="_blank"
            rel="noreferrer"
          >
            {link.title}
          </a>
          <span className={styles.resourceUrl}>{link.url}</span>
        </div>

        <div className={styles.buttonRow}>
          <button
            className={styles.secondaryButton}
            type="button"
            onClick={() => onEdit(link)}
          >
            Edit
          </button>
          <button
            className={styles.dangerButton}
            type="button"
            onClick={() => onDelete(link.id)}
          >
            Delete
          </button>
        </div>
      </div>

      <div className={styles.tagRow}>
        <span className={styles.labelBadge}>{link.label}</span>
        {link.tags.map((tag) => (
          <span key={tag} className={styles.tag}>
            {tag}
          </span>
        ))}
      </div>
    </article>
  );
}

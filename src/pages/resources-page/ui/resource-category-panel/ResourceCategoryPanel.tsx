import { useMemo, useState, type FormEvent } from "react";
import type {
  ResourceCategory,
  ResourceLink,
} from "../../../../types/ResourceCategory";
import { linkMatchesSearch } from "../../data/resourceSearch";
import ResourceLinkCard from "../resource-link-card/ResourceLinkCard";
import styles from "./ResourceCategoryPanel.module.css";

type CategoryDraft = {
  name: string;
  description: string;
};

type LinkForm = {
  title: string;
  url: string;
  label: string;
  tags: string;
};

type ResourceCategoryPanelProps = {
  category: ResourceCategory;
  search: string;
  statusMessage: string;
  onStatusMessage: (message: string) => void;
  onUpdateCategory: (category: ResourceCategory) => Promise<void>;
  onDeleteCategory: (category: ResourceCategory) => Promise<void>;
};

const emptyLinkForm: LinkForm = {
  title: "",
  url: "",
  label: "",
  tags: "",
};

function parseTags(value: string) {
  return value
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function formatTags(tags: string[]) {
  return tags.join(", ");
}

function normalizeUrl(url: string) {
  const trimmedUrl = url.trim();
  if (trimmedUrl === "") {
    return "";
  }

  const hasProtocol = /^https?:\/\//i.test(trimmedUrl);
  return hasProtocol ? trimmedUrl : `https://${trimmedUrl}`;
}

export default function ResourceCategoryPanel({
  category,
  search,
  statusMessage,
  onStatusMessage,
  onUpdateCategory,
  onDeleteCategory,
}: ResourceCategoryPanelProps) {
  const [categoryDraft, setCategoryDraft] = useState<CategoryDraft>({
    name: category.name,
    description: category.description,
  });
  const [linkForm, setLinkForm] = useState<LinkForm>(emptyLinkForm);
  const [editingLinkId, setEditingLinkId] = useState<number | null>(null);
  const [isCategoryEditorOpen, setIsCategoryEditorOpen] = useState(false);
  const [isLinkFormOpen, setIsLinkFormOpen] = useState(false);

  const visibleLinks = useMemo(() => {
    return category.links.filter((link) => linkMatchesSearch(link, search));
  }, [category.links, search]);

  async function handleSaveCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = categoryDraft.name.trim();
    if (name === "") return;

    const updatedCategory: ResourceCategory = {
      ...category,
      name,
      description: categoryDraft.description.trim(),
    };

    await onUpdateCategory(updatedCategory);
    setIsCategoryEditorOpen(false);
    onStatusMessage("Category updated.");
  }

  async function handleSubmitLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const title = linkForm.title.trim();
    const url = normalizeUrl(linkForm.url);
    const label = linkForm.label.trim();

    if (title === "" || url === "") return;

    try {
      new URL(url);
    } catch {
      onStatusMessage("Please enter a valid website URL.");
      return;
    }

    const link: ResourceLink = {
      id: editingLinkId ?? Date.now(),
      title,
      url,
      label: label || title,
      tags: parseTags(linkForm.tags),
    };

    const updatedCategory: ResourceCategory = {
      ...category,
      links:
        editingLinkId === null
          ? [...category.links, link]
          : category.links.map((currentLink) =>
              currentLink.id === editingLinkId ? link : currentLink
            ),
    };

    await onUpdateCategory(updatedCategory);
    setEditingLinkId(null);
    setIsLinkFormOpen(false);
    setLinkForm(emptyLinkForm);
    onStatusMessage(editingLinkId === null ? "Link added." : "Link updated.");
  }

  async function handleDeleteLink(linkId: number) {
    const updatedCategory: ResourceCategory = {
      ...category,
      links: category.links.filter((link) => link.id !== linkId),
    };

    await onUpdateCategory(updatedCategory);
    onStatusMessage("Link deleted.");
  }

  function handleEditLink(link: ResourceLink) {
    setEditingLinkId(link.id);
    setLinkForm({
      title: link.title,
      url: link.url,
      label: link.label,
      tags: formatTags(link.tags),
    });
    setIsLinkFormOpen(true);
  }

  function handleCancelLinkForm() {
    setEditingLinkId(null);
    setIsLinkFormOpen(false);
    setLinkForm(emptyLinkForm);
  }

  return (
    <section className={styles.panel}>
      <section className={styles.sectionBlock}>
        <div className={styles.summaryCard}>
          <div className={styles.summaryCopy}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>{category.name}</h2>
              <span className={styles.counter}>
                {category.links.length}{" "}
                {category.links.length === 1 ? "link" : "links"}
              </span>
            </div>
            <p
              className={
                category.description
                  ? styles.categoryDescription
                  : styles.categoryDescriptionEmpty
              }
            >
              {category.description || "No description yet."}
            </p>
          </div>

          <div className={styles.buttonRow}>
            <button
              className={styles.secondaryButton}
              type="button"
              aria-expanded={isCategoryEditorOpen}
              onClick={() =>
                setIsCategoryEditorOpen((isCurrentlyOpen) => !isCurrentlyOpen)
              }
            >
              {isCategoryEditorOpen ? "Close" : "Edit Category"}
            </button>
            <button
              className={styles.dangerButton}
              type="button"
              onClick={() => {
                onDeleteCategory(category).catch((error) =>
                  console.error("Failed to delete category:", error)
                );
              }}
            >
              Delete Category
            </button>
          </div>
        </div>

        {isCategoryEditorOpen && (
          <form className={styles.collapsibleForm} onSubmit={handleSaveCategory}>
            <div className={styles.fieldRow}>
              <label className={styles.field}>
                <span className={styles.label}>Name</span>
                <input
                  className={styles.input}
                  value={categoryDraft.name}
                  onChange={(event) =>
                    setCategoryDraft((currentCategory) => ({
                      ...currentCategory,
                      name: event.target.value,
                    }))
                  }
                />
              </label>

              <label className={styles.field}>
                <span className={styles.label}>Description</span>
                <input
                  className={styles.input}
                  value={categoryDraft.description}
                  onChange={(event) =>
                    setCategoryDraft((currentCategory) => ({
                      ...currentCategory,
                      description: event.target.value,
                    }))
                  }
                />
              </label>
            </div>

            <div className={styles.buttonRow}>
              <button className={styles.button} type="submit">
                Save Category
              </button>
            </div>
          </form>
        )}
      </section>

      <section className={styles.sectionBlock}>
        <div className={styles.panelHeader}>
          <h2 className={styles.panelTitle}>Websites</h2>
          <button
            className={styles.button}
            type="button"
            aria-expanded={isLinkFormOpen}
            onClick={() => {
              setEditingLinkId(null);
              setLinkForm(emptyLinkForm);
              setIsLinkFormOpen((isCurrentlyOpen) => !isCurrentlyOpen);
            }}
          >
            {isLinkFormOpen && editingLinkId === null ? "Close" : "Add Website"}
          </button>
        </div>

        {isLinkFormOpen && (
          <form className={styles.collapsibleForm} onSubmit={handleSubmitLink}>
            <div className={styles.panelHeader}>
              <h3 className={styles.formTitle}>
                {editingLinkId === null ? "New Website" : "Edit Website"}
              </h3>
            </div>

            <div className={styles.fieldRow}>
              <label className={styles.field}>
                <span className={styles.label}>Website Name</span>
                <input
                  className={styles.input}
                  value={linkForm.title}
                  onChange={(event) =>
                    setLinkForm((currentLink) => ({
                      ...currentLink,
                      title: event.target.value,
                    }))
                  }
                  placeholder="How to Study Korean"
                />
              </label>

              <label className={styles.field}>
                <span className={styles.label}>URL</span>
                <input
                  className={styles.input}
                  value={linkForm.url}
                  onChange={(event) =>
                    setLinkForm((currentLink) => ({
                      ...currentLink,
                      url: event.target.value,
                    }))
                  }
                  placeholder="https://www.example.com"
                />
              </label>

              <label className={styles.field}>
                <span className={styles.label}>Label</span>
                <input
                  className={styles.input}
                  value={linkForm.label}
                  onChange={(event) =>
                    setLinkForm((currentLink) => ({
                      ...currentLink,
                      label: event.target.value,
                    }))
                  }
                  placeholder="Grammar reference"
                />
              </label>

              <label className={styles.field}>
                <span className={styles.label}>Tags</span>
                <input
                  className={styles.input}
                  value={linkForm.tags}
                  onChange={(event) =>
                    setLinkForm((currentLink) => ({
                      ...currentLink,
                      tags: event.target.value,
                    }))
                  }
                  placeholder="beginner, verbs, practice"
                />
              </label>
            </div>

            <div className={styles.buttonRow}>
              <button className={styles.button} type="submit">
                {editingLinkId === null ? "Add Link" : "Save Link"}
              </button>

              <button
                className={styles.secondaryButton}
                type="button"
                onClick={handleCancelLinkForm}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>

      <div className={styles.resourceList}>
        {visibleLinks.length === 0 ? (
          <p className={styles.emptyState}>No links match this view yet.</p>
        ) : (
          visibleLinks.map((link) => (
            <ResourceLinkCard
              key={link.id}
              link={link}
              onEdit={handleEditLink}
              onDelete={(linkId) => {
                handleDeleteLink(linkId).catch((error) =>
                  console.error("Failed to delete link:", error)
                );
              }}
            />
          ))
        )}
      </div>

      <p className={styles.statusText} aria-live="polite">
        {statusMessage}
      </p>
    </section>
  );
}

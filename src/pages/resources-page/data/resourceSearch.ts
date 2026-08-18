import type {
  ResourceCategory,
  ResourceLink,
} from "../../../types/ResourceCategory";

export function linkMatchesSearch(link: ResourceLink, search: string) {
  const normalizedSearch = search.trim().toLowerCase();

  if (normalizedSearch === "") {
    return true;
  }

  const linkText = [link.title, link.url, link.label, ...link.tags]
    .join(" ")
    .toLowerCase();

  return linkText.includes(normalizedSearch);
}

export function resourceMatchesSearch(
  category: ResourceCategory,
  search: string
) {
  const normalizedSearch = search.trim().toLowerCase();

  if (normalizedSearch === "") {
    return true;
  }

  const categoryText = `${category.name} ${category.description}`.toLowerCase();

  return (
    categoryText.includes(normalizedSearch) ||
    category.links.some((link) => linkMatchesSearch(link, normalizedSearch))
  );
}

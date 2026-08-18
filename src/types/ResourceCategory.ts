export type ResourceLink = {
  id: number;
  title: string;
  url: string;
  label: string;
  tags: string[];
};

export type ResourceCategory = {
  id: number;
  name: string;
  description: string;
  links: ResourceLink[];
};

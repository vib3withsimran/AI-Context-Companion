export function parseAndValidateLabelsYaml(yamlText: string): Array<{
  name: string;
  color: string;
  description: string;
}>;

export function syncLabels(opts: {
  github: any;
  owner: string;
  repo: string;
  yamlText: string;
  dryRun?: boolean;
}): Promise<{
  created: string[];
  updated: string[];
  unchanged: string[];
  preservedCount: number;
}>;
